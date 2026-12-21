import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";

import { devicesApi } from "../api/devices";
import { getInstallId } from "./installId";
import { ensureAndroidChannel, getPushPermission, isPushSupported } from "./permission";

const MIN_INTERVAL_MS = 30 * 60_000; // a API limita o registro a 30 req / 15 min por IP
const MIN_FORCED_GAP_MS = 15_000; // trava de segurança: nem o registro "forçado" repete em menos que isso
let lastRegisteredAt = 0;
let lastAttemptAt = 0;
let inFlight: Promise<void> | null = null;
let lastDeviceToken: string | null = null;

// Registra (ou renova) o aparelho na API — SÓ se a permissão já foi concedida: nunca pede nada aqui.
// Chamado após o login, a cada abertura do app (com intervalo mínimo), ao conceder a permissão e
// quando o token muda. Qualquer falha (sem rede, sem Firebase configurado, token indisponível) é
// silenciosa: push é um extra, não pode atrapalhar o app.
//
// Uma só chamada em voo por vez, e tentativas que falham também contam pro intervalo: no SDK 58
// `getExpoPushTokenAsync` reemite o evento de token, e sem essas travas o listener de
// `PushBootstrap` entrava em laço (centenas de POSTs, todos 429, travando a rede do app).
export function registerDeviceIfPermitted(options: { force?: boolean } = {}): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = registerNow(options).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

// Listener de troca do token nativo: só re-registra se o token realmente mudou.
export function onDevicePushTokenChanged(token: string): void {
  if (token === lastDeviceToken) return;
  lastDeviceToken = token;
  void registerDeviceIfPermitted({ force: true });
}

async function registerNow({ force = false }: { force?: boolean }): Promise<void> {
  if (!isPushSupported()) return;
  const sinceAttempt = Date.now() - lastAttemptAt;
  if (sinceAttempt < MIN_FORCED_GAP_MS) return;
  if (!force && Date.now() - lastRegisteredAt < MIN_INTERVAL_MS) return;

  try {
    const { status } = await getPushPermission();
    if (status !== "granted") return;
    lastAttemptAt = Date.now(); // só conta tentativa de verdade (com permissão), não a checagem
    await ensureAndroidChannel();

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);

    await devicesApi.register({
      token,
      platform: Platform.OS === "ios" ? "ios" : "android",
      installId: await getInstallId(),
      appVersion: Constants.expoConfig?.version,
      locale: "pt-BR",
    });
    lastRegisteredAt = Date.now();
  } catch {
    // ignora — tenta de novo na próxima abertura
  }
}

// Remove o aparelho da conta atual. Precisa do Bearer: chamar ANTES de encerrar a sessão (logout).
// Falhar não pode impedir o logout (sem rede, por exemplo): o servidor também limpa tokens mortos.
export async function unregisterDevice(): Promise<void> {
  if (!isPushSupported()) return;
  try {
    await devicesApi.unregister(await getInstallId());
  } catch {
    // ignora
  } finally {
    lastRegisteredAt = 0;
  }
}

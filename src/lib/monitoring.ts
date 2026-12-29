import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";

import { GLITCHTIP_DSN } from "./env";

// Monitoramento de erros: GlitchTip (open source, compatível com o SDK do Sentry). Só liga em build
// de release com o DSN configurado — em dev e sem DSN, tudo aqui vira no-op.
//
// Privacidade (LGPD): nada de PII. Sem e-mail/nome/IP (`sendDefaultPii: false`), sem corpo de
// requisição, sem query string nas URLs (lat/lng, cursor...) e sem tokens. Só o necessário pra
// reproduzir o bug: stack trace, versão do app e do aparelho.
const enabled = !__DEV__ && !!GLITCHTIP_DSN;

const NETWORK_CATEGORIES = new Set(["fetch", "xhr", "http"]);

function stripQuery(url: unknown): unknown {
  return typeof url === "string" ? url.split("?")[0] : url;
}

export function initMonitoring(): void {
  if (!enabled) return;
  Sentry.init({
    dsn: GLITCHTIP_DSN ?? undefined,
    sendDefaultPii: false,
    tracesSampleRate: 0, // só erros; sem performance tracing
    release: Constants.expoConfig?.version,
    environment: "production",
    beforeSend(event) {
      // Defesa extra: nunca enviar usuário, cookies, cabeçalhos ou corpo de requisição.
      delete event.user;
      if (event.request) {
        delete event.request.cookies;
        delete event.request.headers;
        delete event.request.data;
        if (event.request.url) event.request.url = stripQuery(event.request.url) as string;
        delete event.request.query_string;
      }
      return event;
    },
    beforeBreadcrumb(breadcrumb) {
      if (breadcrumb.category && NETWORK_CATEGORIES.has(breadcrumb.category) && breadcrumb.data) {
        breadcrumb.data = { ...breadcrumb.data, url: stripQuery(breadcrumb.data.url) };
      }
      return breadcrumb;
    },
  });
}

export function captureError(error: unknown, context?: Record<string, string>): void {
  if (!enabled) return;
  Sentry.captureException(error, context ? { tags: context } : undefined);
}

// Falha inesperada da API (5xx): agrupa por método + status + rota sem ids, pra não gerar um
// problema novo por foto/usuário.
export function captureApiFailure(method: string, path: string, status: number): void {
  if (!enabled) return;
  const route = path
    .split("?")[0]
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id");
  Sentry.captureMessage(`API ${status} ${method} ${route}`, {
    level: "error",
    tags: { kind: "api", status: String(status) },
    fingerprint: ["api", method, String(status), route],
  });
}

export const wrapWithMonitoring = Sentry.wrap;

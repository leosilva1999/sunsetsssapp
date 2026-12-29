import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Button } from "./ui/Button";
import { captureError } from "../lib/monitoring";
import { useTheme } from "../theme/useTheme";

interface AppErrorFallbackProps {
  error: Error;
  retry: () => Promise<void>;
}

// Tela de erro de rota (ErrorBoundary do Expo Router): em vez da tela técnica padrão, mostra uma
// mensagem amigável e manda o erro pro monitoramento (no-op sem DSN / em dev).
export function AppErrorFallback({ error, retry }: AppErrorFallbackProps) {
  const { colors, fonts, sunIconColor } = useTheme();

  useEffect(() => {
    captureError(error, { source: "route-error-boundary" });
  }, [error]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Ionicons name="cloud-offline-outline" size={48} color={sunIconColor} />
      <Text style={[styles.title, { color: colors.textPrimary, fontFamily: fonts.display }]}>Algo deu errado</Text>
      <Text style={[styles.text, { color: colors.textSecondary, fontFamily: fonts.body }]}>
        Tivemos um problema inesperado. O erro já foi registrado para a gente corrigir. Tente de novo.
      </Text>
      <Button label="Tentar de novo" onPress={() => void retry()} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 },
  title: { fontSize: 24, textAlign: "center" },
  text: { fontSize: 15, lineHeight: 22, textAlign: "center", marginBottom: 8 },
});

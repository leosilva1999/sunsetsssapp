import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { Stack, type ErrorBoundaryProps } from "expo-router";

import { AppErrorFallback } from "@/src/components/AppErrorFallback";
import { initMonitoring, wrapWithMonitoring } from "@/src/lib/monitoring";
import { fontsToLoad } from "@/src/theme/typography";
import { useTheme } from "@/src/theme/useTheme";
import { queryClient } from "@/src/lib/queryClient";
import { useAuthStore } from "@/src/stores/authStore";
import { getStoredSession } from "@/src/lib/secureStorage";
import { LegalAcceptanceGate } from "@/src/components/LegalAcceptanceGate";
import { AdsBootstrap } from "@/src/ads/AdsBootstrap";
import { PushBootstrap } from "@/src/push/PushBootstrap";
import { PushPrePrompt } from "@/src/push/PushPrePrompt";

void SplashScreen.preventAutoHideAsync();
initMonitoring();

export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <AppErrorFallback {...props} />;
}

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontsToLoad);
  const [hydrated, setHydrated] = useState(false);
  const hydrate = useAuthStore((s) => s.hydrate);
  const { scheme, colors } = useTheme();

  useEffect(() => {
    getStoredSession()
      .then(hydrate)
      .catch(() => hydrate(null))
      .finally(() => setHydrated(true));
  }, [hydrate]);

  useEffect(() => {
    if (fontError) console.warn("Falha ao carregar fontes:", fontError);
  }, [fontError]);

  const ready = (fontsLoaded || !!fontError) && hydrated;

  const onLayoutRootView = useCallback(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root} onLayout={onLayoutRootView}>
      <QueryClientProvider client={queryClient}>
        <View style={[styles.root, { backgroundColor: colors.background }]}>
          <StatusBar style={scheme === "dark" ? "light" : "dark"} />
          <Stack screenOptions={{ headerShown: false }} />
          <LegalAcceptanceGate />
          <AdsBootstrap />
          <PushBootstrap />
          <PushPrePrompt />

        </View>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

export default wrapWithMonitoring(RootLayout);

const styles = StyleSheet.create({
  root: { flex: 1 },
});

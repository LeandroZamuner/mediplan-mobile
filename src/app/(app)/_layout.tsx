import { Stack } from "expo-router";
import { useEffect } from "react";
import { registerPushToken, watchPushToken } from "@/notifications/push";

/** Zona principal (ya con onboarding resuelto): las pestañas y, encima, historial, recordatorios y detalle. */
export default function AppLayout() {
  // Registra el celular para recibir los avisos push del servidor (toma omitida de quien cuidás, stock bajo).
  useEffect(() => {
    void registerPushToken();
    return watchPushToken();
  }, []);
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="historial" />
      <Stack.Screen name="recordatorios" />
      <Stack.Screen name="medicamento" />
    </Stack>
  );
}

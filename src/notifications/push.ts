import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { api } from "@/lib/api";
import { ensureNotificationPermission } from "./setup";

const TOKEN_KEY = "mediplan.pushToken";

/**
 * Registra este celular en la API para recibir los avisos push (toma omitida de una persona que cuidás, stock bajo).
 * Usa el token de Firebase Cloud Messaging de Android. Si falta algo (permiso, configuración de Firebase en el APK),
 * no pasa nada: los avisos igual se ven al abrir la pestaña Avisos.
 */
export async function registerPushToken(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    if (!(await ensureNotificationPermission())) return false;
    const { data } = await Notifications.getDevicePushTokenAsync();
    if (typeof data !== "string" || data === "") return false;
    await api("/devices", { method: "POST", json: { token: data, platform: "android" } });
    await AsyncStorage.setItem(TOKEN_KEY, data);
    return true;
  } catch (e) {
    console.warn("[mediplan] no se pudo registrar el celular para avisos push:", e);
    return false;
  }
}

/**
 * Da de baja este celular (al cerrar sesión) para que no reciba avisos de otra cuenta. Si se llama justo antes de cerrar la
 * sesión, hay que pasar el token de acceso de la cuenta: después de cerrarla ya no habría con qué autenticar el pedido.
 */
export async function unregisterPushToken(authToken?: string | null): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (!token) return;
    await api("/devices", { method: "DELETE", json: { token }, headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined });
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch (e) {
    console.warn("[mediplan] no se pudo dar de baja el celular de los avisos push:", e);
  }
}

/** Firebase puede cambiar el token del celular: cuando pasa, se vuelve a registrar. Devuelve la función para dejar de escuchar. */
export function watchPushToken(): () => void {
  if (Platform.OS !== "android") return () => undefined;
  try {
    const sub = Notifications.addPushTokenListener(() => void registerPushToken());
    return () => sub.remove();
  } catch {
    return () => undefined;
  }
}

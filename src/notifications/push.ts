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
export async function registerPushToken(knownToken?: string): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    if (!(await ensureNotificationPermission())) return false;
    // Pedir el token (getDevicePushTokenAsync) avisa a quienes escuchan cambios de token: por eso el listener pasa el token que
    // recibió, así no vuelve a pedirlo (eso armaba un bucle de pedidos a la API que dejaba la app lenta).
    const data = knownToken ?? (await Notifications.getDevicePushTokenAsync()).data;
    if (typeof data !== "string" || data === "") return false;
    if ((await AsyncStorage.getItem(TOKEN_KEY)) === data) return true; // ya está registrado: no se repite el pedido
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
    const sub = Notifications.addPushTokenListener((t) => void registerPushToken(typeof t?.data === "string" ? t.data : undefined));
    return () => sub.remove();
  } catch {
    return () => undefined;
  }
}

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { api } from "@/lib/api";
import { registerPushToken, unregisterPushToken } from "./push";
import { ensureNotificationPermission } from "./setup";

jest.mock("@react-native-async-storage/async-storage", () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (k: string) => store.get(k) ?? null),
      setItem: jest.fn(async (k: string, v: string) => void store.set(k, v)),
      removeItem: jest.fn(async (k: string) => void store.delete(k)),
    },
  };
});
jest.mock("expo-notifications", () => ({ getDevicePushTokenAsync: jest.fn(), addPushTokenListener: jest.fn() }));
jest.mock("@/lib/api", () => ({ api: jest.fn() }));
jest.mock("./setup", () => ({ ensureNotificationPermission: jest.fn() }));

beforeEach(() => {
  (Platform as { OS: string }).OS = "android";
  jest.clearAllMocks();
  (ensureNotificationPermission as jest.Mock).mockResolvedValue(true);
  (api as jest.Mock).mockResolvedValue(undefined);
});

describe("registerPushToken", () => {
  it("dado un celular con permiso y Firebase configurado, cuando se registra, entonces manda el token a la API y lo guarda", async () => {
    (Notifications.getDevicePushTokenAsync as jest.Mock).mockResolvedValue({ type: "android", data: "token-fcm-1" });
    expect(await registerPushToken()).toBe(true);
    expect(api).toHaveBeenCalledWith("/devices", { method: "POST", json: { token: "token-fcm-1", platform: "android" } });
    expect(await AsyncStorage.getItem("mediplan.pushToken")).toBe("token-fcm-1");
  });

  it("dado un token que ya estaba registrado, cuando se vuelve a registrar, entonces no repite el pedido a la API", async () => {
    await AsyncStorage.setItem("mediplan.pushToken", "token-fcm-1");
    expect(await registerPushToken("token-fcm-1")).toBe(true);
    expect(api).not.toHaveBeenCalled();
  });

  it("dado un token recibido del listener, cuando se registra, entonces no vuelve a pedirlo al sistema (evita el bucle)", async () => {
    expect(await registerPushToken("token-fcm-2")).toBe(true);
    expect(Notifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(api).toHaveBeenCalledWith("/devices", { method: "POST", json: { token: "token-fcm-2", platform: "android" } });
  });

  it("dado que la persona no concedió el permiso de notificaciones, cuando se registra, entonces no se pide el token ni se llama a la API", async () => {
    (ensureNotificationPermission as jest.Mock).mockResolvedValue(false);
    expect(await registerPushToken()).toBe(false);
    expect(Notifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
  });

  it("dado un APK sin la configuración de Firebase, cuando se registra, entonces falla en silencio y la app sigue andando", async () => {
    (Notifications.getDevicePushTokenAsync as jest.Mock).mockRejectedValue(new Error("Default FirebaseApp is not initialized"));
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await registerPushToken()).toBe(false);
    expect(api).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("unregisterPushToken", () => {
  it("dado un celular registrado, cuando se cierra la sesión, entonces se da de baja el token en la API y se borra el guardado", async () => {
    await AsyncStorage.setItem("mediplan.pushToken", "token-fcm-1");
    await unregisterPushToken();
    expect(api).toHaveBeenCalledWith("/devices", { method: "DELETE", json: { token: "token-fcm-1" }, headers: undefined });
    expect(await AsyncStorage.getItem("mediplan.pushToken")).toBeNull();
  });

  it("dado el token de la cuenta que se está cerrando, cuando se da de baja, entonces el pedido lleva ese token (ya no habrá sesión para autenticarlo)", async () => {
    await AsyncStorage.setItem("mediplan.pushToken", "token-fcm-1");
    await unregisterPushToken("id-token-cuenta");
    expect(api).toHaveBeenCalledWith("/devices", { method: "DELETE", json: { token: "token-fcm-1" }, headers: { Authorization: "Bearer id-token-cuenta" } });
  });

  it("dado un celular que nunca se registró, cuando se cierra la sesión, entonces no llama a la API", async () => {
    await unregisterPushToken();
    expect(api).not.toHaveBeenCalled();
  });
});

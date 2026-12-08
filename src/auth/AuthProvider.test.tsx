import { fireEvent, render, screen, waitFor, act } from "@testing-library/react-native";
import { signOut as fbSignOut } from "firebase/auth";
import { Text } from "react-native";
import { AuthProvider, useAuth } from "./AuthProvider";
import { api } from "@/lib/api";

let emit: (u: unknown) => void = () => {};
jest.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth: unknown, cb: (u: unknown) => void) => {
    emit = cb;
    return () => {};
  },
  signOut: jest.fn(),
}));
jest.mock("@/lib/firebase", () => ({ firebaseAuth: () => ({ currentUser: null }) }));
jest.mock("@/lib/api", () => ({ api: jest.fn(), ApiError: class extends Error {} }));
jest.mock("swr", () => ({ useSWRConfig: () => ({ mutate: jest.fn() }) }));
jest.mock("@/lib/swr-cache", () => ({ clearPersisted: jest.fn() }));
// La baja del celular de los avisos push nunca responde (servidor dormido): no tiene que frenar el cierre de sesión.
jest.mock("@/notifications/push", () => ({ unregisterPushToken: jest.fn(() => new Promise(() => {})) }));
jest.mock("@/lib/google-signin", () => ({ googleSignOut: jest.fn(async () => undefined) }));

function Status() {
  return <Text testID="status">{useAuth().status}</Text>;
}

const verifiedUser = { uid: "u1", emailVerified: true, reload: async () => {}, getIdToken: async () => "t" };

it("dado que la carga de una sesión es lenta, cuando la persona sale de la cuenta antes de que termine, entonces la carga vieja no deja la app como si siguiera adentro", async () => {
  let finishMe: (v: unknown) => void = () => {};
  (api as jest.Mock).mockImplementation((path: string) => {
    if (path === "/me") return new Promise((resolve) => (finishMe = resolve));
    return Promise.resolve([]);
  });
  await render(<AuthProvider><Status /></AuthProvider>);
  await act(async () => emit(verifiedUser)); // empieza a cargar y queda esperando a la API
  await act(async () => emit(null)); // sale de la cuenta
  await waitFor(() => expect(screen.getByTestId("status").props.children).toBe("signedOut"));
  await act(async () => finishMe({ id: "u1", email: "a@b.com", role: "patient", timezone: "UTC" })); // llega tarde la respuesta vieja
  expect(screen.getByTestId("status").props.children).toBe("signedOut");
});

function Out() {
  const { signOut } = useAuth();
  return (
    <Text testID="out" onPress={() => void signOut()}>
      salir
    </Text>
  );
}

it("dado un servidor que tarda en responder, cuando se cierra la sesión, entonces se cierra enseguida sin esperar la baja de los avisos push", async () => {
  await render(<AuthProvider><Out /></AuthProvider>);
  await act(async () => {
    fireEvent.press(screen.getByTestId("out"));
  });
  await waitFor(() => expect(fbSignOut).toHaveBeenCalledTimes(1));
});

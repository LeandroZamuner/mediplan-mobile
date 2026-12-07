import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { googleSignOut, signInWithGoogle } from "./google-signin";

jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(), signIn: jest.fn(), signOut: jest.fn() },
  statusCodes: { SIGN_IN_CANCELLED: "SIGN_IN_CANCELLED" },
  isErrorWithCode: (e: unknown) => typeof e === "object" && e !== null && "code" in e,
}));
jest.mock("firebase/auth", () => ({
  GoogleAuthProvider: { credential: jest.fn((t: string) => ({ providerId: "google.com", idToken: t })) },
  signInWithCredential: jest.fn(),
}));
jest.mock("./firebase", () => ({ firebaseAuth: () => ({ name: "auth" }) }));

const signIn = GoogleSignin.signIn as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  (GoogleSignin.hasPlayServices as jest.Mock).mockResolvedValue(true);
});

describe("signInWithGoogle", () => {
  it("dada una cuenta de Google elegida, cuando se ingresa, entonces entra a Firebase con el identificador de Google", async () => {
    signIn.mockResolvedValue({ type: "success", data: { idToken: "id-token-google" } });
    expect(await signInWithGoogle()).toBe(true);
    expect(GoogleAuthProvider.credential).toHaveBeenCalledWith("id-token-google");
    expect(signInWithCredential).toHaveBeenCalledWith({ name: "auth" }, { providerId: "google.com", idToken: "id-token-google" });
  });

  it("dado el selector de cuentas cerrado sin elegir, cuando se ingresa, entonces no es un error y no se entra a Firebase", async () => {
    signIn.mockResolvedValue({ type: "cancelled", data: null });
    expect(await signInWithGoogle()).toBe(false);
    expect(signInWithCredential).not.toHaveBeenCalled();
  });

  it("dada una cancelación informada como error del sistema, cuando se ingresa, entonces tampoco es un error", async () => {
    signIn.mockRejectedValue({ code: "SIGN_IN_CANCELLED" });
    expect(await signInWithGoogle()).toBe(false);
  });

  it("dada una respuesta sin identificador, cuando se ingresa, entonces se informa el problema", async () => {
    signIn.mockResolvedValue({ type: "success", data: { idToken: null } });
    await expect(signInWithGoogle()).rejects.toThrow(/identificador/);
    expect(signInWithCredential).not.toHaveBeenCalled();
  });

  it("dado otro error (por ejemplo, sin Google Play), cuando se ingresa, entonces el error llega a la pantalla", async () => {
    signIn.mockRejectedValue({ code: "PLAY_SERVICES_NOT_AVAILABLE" });
    await expect(signInWithGoogle()).rejects.toEqual({ code: "PLAY_SERVICES_NOT_AVAILABLE" });
  });
});

describe("googleSignOut", () => {
  it("dado que no había ingresado con Google, cuando se cierra la sesión, entonces no falla", async () => {
    (GoogleSignin.signOut as jest.Mock).mockRejectedValue(new Error("no hay sesión"));
    await expect(googleSignOut()).resolves.toBeUndefined();
  });
});

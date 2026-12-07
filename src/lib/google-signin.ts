import { GoogleSignin, isErrorWithCode, statusCodes } from "@react-native-google-signin/google-signin";
import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { firebaseAuth } from "./firebase";

/**
 * Client ID de tipo “Web” del proyecto de Firebase (es público, no es un secreto). Firebase lo usa para validar el
 * identificador que entrega Google.
 */
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "258580820880-k68ui1khe4kmivdd8i4so1h3o9alp3hd.apps.googleusercontent.com";

let configured = false;

/**
 * Ingresa con una cuenta de Google: abre el selector de cuentas del celular y entra a Firebase con el resultado.
 * Devuelve false si la persona cerró el selector sin elegir (no es un error); cualquier otro problema se lanza.
 * La cuenta de Google ya trae el correo verificado.
 */
export async function signInWithGoogle(): Promise<boolean> {
  if (!configured) {
    GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
    configured = true;
  }
  try {
    await GoogleSignin.hasPlayServices();
    const result = await GoogleSignin.signIn();
    if (result.type !== "success") return false;
    const idToken = result.data.idToken;
    if (!idToken) throw new Error("Google no devolvió el identificador de la sesión.");
    await signInWithCredential(firebaseAuth(), GoogleAuthProvider.credential(idToken));
    return true;
  } catch (e) {
    if (isErrorWithCode(e) && e.code === statusCodes.SIGN_IN_CANCELLED) return false;
    throw e;
  }
}

/** Al cerrar la sesión también se suelta la cuenta de Google, así la próxima vez deja elegir cuál usar. */
export async function googleSignOut(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    /* si no había ingresado con Google no pasa nada */
  }
}

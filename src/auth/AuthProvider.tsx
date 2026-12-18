import AsyncStorage from "@react-native-async-storage/async-storage";
import { onAuthStateChanged, signOut as fbSignOut, type User } from "firebase/auth";
import { useSWRConfig } from "swr";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError, api } from "@/lib/api";
import { firebaseAuth } from "@/lib/firebase";
import type { CaregiverLink, Me, Plan } from "@/lib/types";
import { clearPersisted } from "@/lib/swr-cache";
import { googleSignOut } from "@/lib/google-signin";
import { unregisterPushToken } from "@/notifications/push";
import { needsOnboarding } from "./onboarding";

/** loading · signedOut · needsVerification (correo sin verificar) · ready (`me` disponible) · error */
export type AuthStatus = "loading" | "signedOut" | "needsVerification" | "ready" | "error";

type Value = {
  status: AuthStatus;
  firebaseUser: User | null;
  me: Me | null;
  error: string | null;
  /** null = todavía leyendo del celular. */
  onboarded: boolean | null;
  completeOnboarding: () => Promise<void>;
  recheck: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Hay una sesión recién iniciada cargándose (pantalla de acceso todavía visible). */
  signingIn: boolean;
  /** Se está cerrando la sesión. */
  signingOut: boolean;
};

const Ctx = createContext<Value | null>(null);

/** Preferencia elegida al crear la cuenta: solo decide la pantalla de inicio, no da permisos. */
export const ROLE_KEY = "mediplan.role";
const onboardedKey = (uid: string) => `mediplan.onboarded.${uid}`;

async function savedRole(): Promise<"patient" | "caregiver"> {
  try {
    return (await AsyncStorage.getItem(ROLE_KEY)) === "caregiver" ? "caregiver" : "patient";
  } catch {
    return "patient";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { mutate: swrMutate } = useSWRConfig(); // el mutate ligado a nuestra caché (no el global)
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const latestLoad = useRef(0);
  const statusRef = useRef<AuthStatus>("loading");
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const completeOnboarding = useCallback(async () => {
    setOnboarded(true);
    const uid = firebaseAuth().currentUser?.uid;
    if (uid) await AsyncStorage.setItem(onboardedKey(uid), "1").catch(() => {});
  }, []);

  const load = useCallback(async (user: User | null) => {
    // Cargar la sesión tarda (varias llamadas a la API): si mientras tanto cambió la sesión (por ejemplo, la persona salió de la cuenta),
    // el resultado de la carga vieja se descarta para que no pise al nuevo estado.
    const mine = ++latestLoad.current;
    const stale = () => mine !== latestLoad.current;
    setFirebaseUser(user);
    // Al iniciar sesión desde la pantalla de acceso, cargar la cuenta tarda: se avisa en pantalla (no si es solo una actualización con la app ya abierta).
    setSigningIn(!!user && statusRef.current === "signedOut");
    if (!user) {
      void clearPersisted();
      void swrMutate(() => true, undefined, { revalidate: false });
      setOnboarded(false);
      setMe(null);
      setStatus("signedOut");
      return;
    }
    try {
      if (!user.emailVerified) await user.reload();
      if (stale()) return;
      if (!user.emailVerified) {
        setMe(null);
        setStatus("needsVerification");
        setSigningIn(false);
        return;
      }
      await user.getIdToken(true);
      if (stale()) return;
      let profile: Me;
      try {
        profile = await api<Me>("/me");
      } catch (e) {
        if (e instanceof ApiError && e.status === 403 && /sin registrar/i.test(e.message)) {
          profile = await api<Me>("/auth/register", { method: "POST", json: { role: await savedRole() } });
        } else throw e;
      }
      const done = (await AsyncStorage.getItem(onboardedKey(user.uid)).catch(() => null)) === "1";
      const [plans, supervised, invitations] = await Promise.all([
        api<Plan[]>("/plans").catch(() => [] as Plan[]),
        api<Plan[]>("/plans/supervised").catch(() => [] as Plan[]),
        api<CaregiverLink[]>("/invitations").catch(() => [] as CaregiverLink[]),
      ]);
      if (stale()) return;
      // Lo que ya pedimos acá se comparte con las pantallas (no se vuelve a pedir al abrirlas).
      void swrMutate("/plans", plans, { revalidate: false });
      void swrMutate("/plans/supervised", supervised, { revalidate: false });
      void swrMutate("/invitations", invitations, { revalidate: false });
      setOnboarded(!needsOnboarding(done, { planCount: plans.length, supervisedCount: supervised.length, invitationCount: invitations.length }));
      setMe(profile);
      setError(null);
      setStatus("ready");
      setSigningIn(false);
    } catch (e) {
      if (stale()) return;
      setError(e instanceof Error ? e.message : "No pudimos conectar con MediPlan");
      setStatus("error");
      setSigningIn(false);
    }
  }, [swrMutate]);

  useEffect(() => onAuthStateChanged(firebaseAuth(), (u) => void load(u)), [load]);

  const recheck = useCallback(() => load(firebaseAuth().currentUser), [load]);
  const doSignOut = useCallback(async () => {
    const auth = firebaseAuth();
    // La baja del celular en la API puede tardar (el servidor gratuito tarda cerca de un minuto en despertar): se hace por detrás
    // y no frena el cierre de sesión. Se toma el token ahora, porque después de cerrar la sesión ya no se podría autenticar.
    const pending = auth.currentUser?.getIdToken().catch(() => null);
    const idToken = pending ? await Promise.race([pending, new Promise<null>((r) => setTimeout(() => r(null), 2000))]) : null;
    void unregisterPushToken(idToken);
    await googleSignOut();
    await fbSignOut(auth);
  }, []);
  const signOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await doSignOut();
    } finally {
      setSigningOut(false);
    }
  }, [doSignOut]);
  const value = useMemo(
    () => ({ status, firebaseUser, me, error, onboarded, completeOnboarding, recheck, signOut, signingIn, signingOut }),
    [status, firebaseUser, me, error, onboarded, completeOnboarding, recheck, signOut, signingIn, signingOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return v;
}

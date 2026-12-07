import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Login from "@/app/(auth)/login";
import { signInWithGoogle } from "@/lib/google-signin";

jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true } }));
jest.mock("firebase/auth", () => ({ signInWithEmailAndPassword: jest.fn() }));
jest.mock("@/lib/firebase", () => ({ firebaseAuth: () => ({}) }));
jest.mock("@/lib/google-signin", () => ({ signInWithGoogle: jest.fn() }));
jest.mock("@/ui/GradientScreen", () => ({ GradientScreen: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

beforeEach(() => jest.clearAllMocks());

describe("Ingresar con Google", () => {
  it("dado el inicio de sesión, cuando se toca 'Continuar con Google', entonces se abre el selector de cuentas de Google", async () => {
    (signInWithGoogle as jest.Mock).mockResolvedValue(true);
    await render(<Login />);
    await fireEvent.press(screen.getByText("Continuar con Google"));
    await waitFor(() => expect(signInWithGoogle).toHaveBeenCalledTimes(1));
  });

  it("dado un problema con Google (por ejemplo, el correo ya tiene cuenta con contraseña), cuando se toca el botón, entonces se explica qué pasó", async () => {
    (signInWithGoogle as jest.Mock).mockRejectedValue({ code: "auth/account-exists-with-different-credential" });
    await render(<Login />);
    await fireEvent.press(screen.getByText("Continuar con Google"));
    await waitFor(() => expect(screen.getByText("Ya existe una cuenta con ese correo. Ingresá con tu contraseña.")).toBeTruthy());
  });

  it("dado el selector cerrado sin elegir una cuenta, cuando se toca el botón, entonces no aparece ningún error", async () => {
    (signInWithGoogle as jest.Mock).mockResolvedValue(false);
    await render(<Login />);
    await fireEvent.press(screen.getByText("Continuar con Google"));
    await waitFor(() => expect(signInWithGoogle).toHaveBeenCalled());
    expect(screen.queryByText(/No pudimos completar/)).toBeNull();
  });
});

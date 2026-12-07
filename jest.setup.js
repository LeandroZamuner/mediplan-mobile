// AsyncStorage es un módulo nativo: en los tests se usa la versión simulada que trae la propia librería.
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

// Librería nativa de alarmas: en los tests se usa el mock oficial (no hay módulo nativo).
jest.mock("react-native-notify-kit", () => require("react-native-notify-kit/jest-mock"));

// Ingreso con Google (módulo nativo): en los tests se usa una versión simulada.
jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(async () => true), signIn: jest.fn(), signOut: jest.fn(async () => null) },
  statusCodes: { SIGN_IN_CANCELLED: "SIGN_IN_CANCELLED", PLAY_SERVICES_NOT_AVAILABLE: "PLAY_SERVICES_NOT_AVAILABLE" },
  isErrorWithCode: (e) => typeof e === "object" && e !== null && "code" in e,
}));

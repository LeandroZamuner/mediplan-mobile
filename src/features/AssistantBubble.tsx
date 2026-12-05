import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { showAssistantBubble } from "@/lib/premium";
import { colors } from "@/theme/tokens";
import { tabBarMetrics } from "./tab-bar";
import { usePreferences, useSubscription } from "./useSubscription";

/** Burbuja flotante que abre el asistente de IA. En cuentas gratis lleva a la pantalla que ofrece pasar a Premium. */
export function AssistantBubble() {
  const insets = useSafeAreaInsets();
  const sub = useSubscription();
  const prefs = usePreferences();
  if (!showAssistantBubble(sub.data, prefs.data)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Abrir el asistente"
      onPress={() => router.push("/asistente")}
      style={[s.bubble, { bottom: tabBarMetrics(insets.bottom).height + 16 }]}
    >
      <Feather name="message-circle" size={26} color="#fff" />
    </Pressable>
  );
}

const s = StyleSheet.create({
  bubble: {
    position: "absolute",
    right: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 10,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});

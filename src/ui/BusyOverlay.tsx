import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Text } from "@/ui/Text";

/** Cartel sobre toda la pantalla mientras la app hace algo que tarda (abrir o cerrar sesión), para que no parezca trabada. */
export function BusyOverlay({ title, body }: { title: string; body?: string }) {
  return (
    <View style={s.fill} accessibilityViewIsModal accessibilityLiveRegion="polite">
      <View style={s.card}>
        <ActivityIndicator color="#fff" size="large" />
        <Text style={s.title}>{title}</Text>
        {body ? <Text style={s.body}>{body}</Text> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(20,24,60,0.82)", alignItems: "center", justifyContent: "center", padding: 32, zIndex: 100 },
  card: { alignItems: "center", gap: 12 },
  title: { color: "#fff", fontSize: 20, fontWeight: "600", textAlign: "center" },
  body: { color: "#C9CDEB", fontSize: 13, lineHeight: 19, textAlign: "center" },
});

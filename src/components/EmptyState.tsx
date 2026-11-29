import { StyleSheet, Text, View } from "react-native";
import { colors, space } from "../theme.ts";

interface Props {
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
}

export function EmptyState({ title, message, action }: Props) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.art}>
        <View style={styles.lineOne} />
        <View style={styles.lineTwo} />
        <View style={styles.dot} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {action ? (
        <View style={styles.action}>
          <Text onPress={action.onPress} style={styles.actionText}>{action.label}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: "center", paddingHorizontal: space.lg, paddingTop: 64 },
  art: { height: 90, width: 120, alignItems: "center", justifyContent: "center", marginBottom: space.md },
  lineOne: { height: 5, width: 96, borderRadius: 4, backgroundColor: colors.outgoing, transform: [{ rotate: "-8deg" }] },
  lineTwo: { height: 5, width: 70, borderRadius: 4, backgroundColor: colors.primary, marginTop: 16, transform: [{ rotate: "8deg" }] },
  dot: { height: 14, width: 14, borderRadius: 7, backgroundColor: colors.accent, marginTop: 16 },
  title: { color: colors.ink, fontSize: 18, fontWeight: "800", textAlign: "center" },
  message: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: space.sm, textAlign: "center" },
  action: { marginTop: space.md },
  actionText: { color: colors.primary, fontSize: 15, fontWeight: "700" },
});

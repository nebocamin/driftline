import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, space } from "../theme.ts";

interface Props {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: { label: string; onPress: () => void };
}

export function ScreenHeader({ title, subtitle, onBack, action }: Props) {
  return (
    <View style={styles.row}>
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack} style={styles.back}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
      ) : null}
      <View style={styles.titles}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {action ? (
        <Pressable accessibilityRole="button" accessibilityLabel={action.label} onPress={action.onPress} style={styles.action}>
          <Text style={styles.actionText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 52 },
  titles: { flex: 1 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "800" },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 2 },
  back: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  backText: { color: colors.primary, fontSize: 34, lineHeight: 34, marginTop: -4 },
  action: { paddingHorizontal: space.sm, paddingVertical: space.xs },
  actionText: { color: colors.primary, fontSize: 15, fontWeight: "700" },
});

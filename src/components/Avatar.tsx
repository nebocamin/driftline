import { StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../theme.ts";

const shades = ["#1B7A72", "#3F6C93", "#A2624B", "#5C7491", "#4A8270", "#8A667F"];

export function Avatar({ name, size = 46 }: { name: string; size?: number }) {
  const initial = name.trim().slice(0, 1).toUpperCase() || "?";
  const index = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % shades.length;
  return (
    <View style={[styles.avatar, { backgroundColor: shades[index], width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.text, { fontSize: size * 0.42 }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: "center", justifyContent: "center" },
  text: { color: colors.surface, fontWeight: "800" },
});

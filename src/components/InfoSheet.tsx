import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radius, space } from "../theme.ts";

interface Props {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function InfoSheet({ visible, title, onClose, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close information" onPress={onClose} style={styles.backdrop}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.grabber} />
          <Text style={styles.title}>{title}</Text>
          <ScrollView style={styles.content}>{children}</ScrollView>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
            <Text style={styles.closeText}>Got it</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(9, 27, 38, 0.55)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large, padding: space.lg, maxHeight: "80%" },
  grabber: { alignSelf: "center", backgroundColor: colors.border, borderRadius: 3, height: 6, marginBottom: space.md, width: 44 },
  title: { color: colors.ink, fontSize: 20, fontWeight: "800", marginBottom: space.sm },
  content: { flexGrow: 0 },
  close: { alignItems: "center", backgroundColor: colors.primary, borderRadius: radius.medium, marginTop: space.lg, minHeight: 50, justifyContent: "center" },
  closeText: { color: colors.surface, fontSize: 16, fontWeight: "700" },
});

import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton } from "./AppButton.tsx";
import { TextField } from "./TextField.tsx";
import { validateContactName } from "../domain/contacts.ts";
import type { Contact } from "../domain/types.ts";
import { colors, radius, space } from "../theme.ts";

interface Props {
  visible: boolean;
  contact: Contact | null;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}

export function RenameContactSheet({ visible, contact, onClose, onSave }: Props) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && contact) {
      setName(contact.name);
      setError(null);
      setSaving(false);
    }
  }, [visible, contact?.id, contact?.name]);

  const submit = async () => {
    if (saving) return;
    const problem = validateContactName(name);
    setError(problem);
    if (problem) return;
    setSaving(true);
    try {
      await onSave(name.trim());
    } catch {
      setError("Could not save this name. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.keyboard}>
        <Pressable accessibilityLabel="Close rename dialog" onPress={onClose} style={styles.backdrop}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.grabber} />
            <Text style={styles.title}>Rename contact</Text>
            <Text style={styles.hint}>Choose how this person appears in your conversations.</Text>
            <TextField
              label="Name"
              value={name}
              onChangeText={(value) => { setName(value); setError(null); }}
              placeholder="e.g. Robin"
              error={error}
            />
            <View style={styles.actions}>
              <View style={styles.action}>
                <AppButton label="Cancel" variant="secondary" onPress={onClose} disabled={saving} />
              </View>
              <View style={styles.action}>
                <AppButton label="Save" onPress={() => void submit()} busy={saving} />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: "rgba(9, 27, 38, 0.55)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large, padding: space.lg },
  grabber: { alignSelf: "center", backgroundColor: colors.border, borderRadius: 3, height: 6, marginBottom: space.md, width: 44 },
  title: { color: colors.ink, fontSize: 20, fontWeight: "800", marginBottom: space.sm },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: space.lg },
  actions: { flexDirection: "row", gap: space.md, marginTop: space.lg },
  action: { flex: 1 },
});

import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, StatusBar, StyleSheet, Text, View } from "react-native";
import { AppButton } from "../components/AppButton.tsx";
import { InfoSheet } from "../components/InfoSheet.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { TextField } from "../components/TextField.tsx";
import { validateDisplayName } from "../domain/identity.ts";
import { colors, screenTop, space } from "../theme.ts";

interface Props {
  onBack: () => void;
  onSave: (name: string) => Promise<void>;
}

export function IdentityScreen({ onBack, onSave }: Props) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const submit = async () => {
    const problem = validateDisplayName(name);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await onSave(name.trim());
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader title="Your name" onBack={onBack} action={{ label: "Why?", onPress: () => setInfoOpen(true) }} />
          <Text style={styles.heading}>What should people see?</Text>
          <Text style={styles.body}>
            This name lives on your device. It is shown next to the messages you send — nothing is uploaded.
          </Text>
          <View style={styles.field}>
            <TextField label="Display name" value={name} onChangeText={(value) => { setName(value); setError(null); }} placeholder="e.g. Sam" error={error} />
          </View>
          <View style={styles.footer}>
            <AppButton label="Create my identity" onPress={submit} busy={busy} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <InfoSheet visible={infoOpen} title="No account, no phone number" onClose={() => setInfoOpen(false)}>
        <Text style={styles.infoText}>
          Driftline keeps your identity here on your phone. There is no sign-up, no password, and no company database holding your details.
        </Text>
        <Text style={[styles.infoText, styles.infoGap]}>
          Your address is generated on the device. Share it with someone to start a conversation.
        </Text>
      </InfoSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: space.lg, paddingTop: screenTop + 12 },
  heading: { color: colors.ink, fontSize: 28, fontWeight: "800", marginTop: space.lg },
  body: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: space.sm },
  field: { marginTop: space.xl },
  footer: { marginTop: "auto", paddingTop: space.xl },
  infoText: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  infoGap: { marginTop: space.md },
});

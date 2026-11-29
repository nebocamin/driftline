import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, StatusBar, StyleSheet, Text, View } from "react-native";
import { AppButton } from "../components/AppButton.tsx";
import { InfoSheet } from "../components/InfoSheet.tsx";
import { QrScannerSheet } from "../components/QrScannerSheet.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { TextField } from "../components/TextField.tsx";
import { createContact, normalizeAddress, validateAddress, validateContactName } from "../domain/contacts.ts";
import type { ContactQr } from "../domain/qr.ts";
import { findContactByAddress, openContact } from "../data/repository.ts";
import { colors, screenTop, space } from "../theme.ts";

interface Props {
  onBack: () => void;
  onCreated: (conversationId: string) => void;
  initialAddress?: string;
  initialName?: string;
}

export function NewContactScreen({ onBack, onCreated, initialAddress = "", initialName = "" }: Props) {
  const [name, setName] = useState(initialName);
  const [address, setAddress] = useState(initialAddress);
  const [errors, setErrors] = useState<{ name?: string | null; address?: string | null }>({});
  const [busy, setBusy] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const handleScan = (result: ContactQr) => {
    setName(result.name ?? "");
    setAddress(result.address);
    setErrors({});
    setScannerOpen(false);
  };

  const submit = async () => {
    const nameError = validateContactName(name);
    const addressError = validateAddress(address);
    setErrors({ name: nameError, address: addressError });
    if (nameError || addressError) return;
    setBusy(true);
    try {
      const normalized = normalizeAddress(address);
      const existing = await findContactByAddress(normalized);
      const contact = existing ?? createContact(name, normalized);
      const conversation = await openContact(contact);
      onCreated(conversation.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ScreenHeader title="New contact" onBack={onBack} action={{ label: "Help", onPress: () => setInfoOpen(true) }} />
          <Text style={styles.heading}>Who do you want to message?</Text>
          <Text style={styles.body}>Scan your friend's code, or enter the address they shared with you.</Text>
          <View style={styles.scanButton}>
            <AppButton label="Scan QR code" variant="secondary" onPress={() => setScannerOpen(true)} />
          </View>
          <View style={styles.fields}>
            <TextField label="Name" value={name} onChangeText={(value) => { setName(value); setErrors((current) => ({ ...current, name: null })); }} placeholder="e.g. Robin" error={errors.name} />
            <TextField label="Address" value={address} onChangeText={(value) => { setAddress(value); setErrors((current) => ({ ...current, address: null })); }} placeholder="32 or 64 hex characters" autoCapitalize="none" error={errors.address} multiline />
          </View>
          <View style={styles.footer}>
            <AppButton label="Start conversation" onPress={submit} busy={busy} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <QrScannerSheet visible={scannerOpen} onClose={() => setScannerOpen(false)} onScan={handleScan} />
      <InfoSheet visible={infoOpen} title="Where is the address?" onClose={() => setInfoOpen(false)}>
        <Text style={styles.infoText}>
          Every device creates its own address. Your friend can find theirs under Settings → My address and share it with you.
        </Text>
        <Text style={[styles.infoText, styles.infoGap]}>
          An address is a long string of numbers and letters. Driftline checks it for you before saving the contact.
        </Text>
      </InfoSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: space.lg, paddingTop: screenTop + 12 },
  heading: { color: colors.ink, fontSize: 26, fontWeight: "800", marginTop: space.lg },
  body: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: space.sm },
  scanButton: { marginTop: space.md },
  fields: { gap: space.md, marginTop: space.xl },
  footer: { marginTop: "auto", paddingTop: space.xl },
  infoText: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  infoGap: { marginTop: space.md },
});

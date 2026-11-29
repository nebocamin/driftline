import { useState } from "react";
import * as Clipboard from "expo-clipboard";
import { FlatList, KeyboardAvoidingView, Pressable, StatusBar, StyleSheet, Text, TextInput, View } from "react-native";
import { InfoSheet } from "../components/InfoSheet.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { shortAddress } from "../domain/contacts.ts";
import { formatClock, statusLabel } from "../domain/messages.ts";
import type { ConversationSummary, Message } from "../domain/types.ts";
import { colors, radius, screenTop, space } from "../theme.ts";

interface Props {
  summary: ConversationSummary | null;
  messages: Message[];
  onBack: () => void;
  onSend: (body: string) => void;
  onRetry: (message: Message) => void;
}

export function ChatScreen({ summary, messages, onBack, onSend, onRetry }: Props) {
  const [draft, setDraft] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const submit = () => {
    const body = draft.trim();
    if (!body) return;
    onSend(body);
    setDraft("");
  };

  const copyMessage = async (message: Message) => {
    await Clipboard.setStringAsync(message.body);
    setCopiedId(message.id);
    setTimeout(() => setCopiedId((current) => (current === message.id ? null : current)), 2000);
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <ScreenHeader
          title={summary?.contact.name ?? "Conversation"}
          subtitle={summary ? shortAddress(summary.contact.address) : undefined}
          onBack={onBack}
          action={{ label: "Info", onPress: () => setInfoOpen(true) }}
        />
      </View>
      <FlatList
        contentContainerStyle={styles.messages}
        data={[...messages].reverse()}
        inverted
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const outgoing = item.direction === "out";
          return (
            <Pressable
              accessibilityHint="Long press to copy"
              accessibilityRole={item.status === "failed" ? "button" : undefined}
              onPress={outgoing && item.status === "failed" ? () => onRetry(item) : undefined}
              onLongPress={() => void copyMessage(item)}
              style={[styles.bubble, outgoing ? styles.outgoing : styles.incoming, item.status === "failed" && styles.failed]}
            >
              <Text style={styles.body}>{item.body}</Text>
              <Text style={styles.meta}>
                {formatClock(item.createdAt)}
                {outgoing ? ` · ${statusLabel(item.status)}` : ""}
                {copiedId === item.id ? " · Copied" : ""}
              </Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Say hello</Text>
            <Text style={styles.emptyBody}>Messages are stored on this device. No account or internet needed.</Text>
          </View>
        }
      />
      <KeyboardAvoidingView behavior="padding">
        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="Message"
            multiline
            onChangeText={setDraft}
            placeholder="Write a message"
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={draft}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={!draft.trim()} onPress={submit} style={[styles.send, !draft.trim() && styles.sendDisabled]}>
            <Text style={styles.sendText}>↑</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      <InfoSheet visible={infoOpen} title="How this message travels" onClose={() => setInfoOpen(false)}>
        <Text style={styles.infoText}>
          Driftline sends messages directly through the chosen route instead of through a central service. On a real link, the message is encrypted for the person you are writing to.
        </Text>
        <Text style={[styles.infoText, styles.infoGap]}>
          This build uses Reticulum over Wi-Fi. Delivery labels show each step so you know what happened.
        </Text>
      </InfoSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: space.lg, paddingTop: screenTop + 8, borderBottomWidth: 1, borderColor: colors.border },
  messages: { paddingHorizontal: space.lg, paddingVertical: space.lg, flexGrow: 1, justifyContent: "flex-end" },
  bubble: { maxWidth: "82%", borderRadius: radius.medium, paddingHorizontal: space.md, paddingVertical: space.sm, marginBottom: 10 },
  incoming: { backgroundColor: colors.incoming, alignSelf: "flex-start", borderBottomLeftRadius: radius.small },
  outgoing: { backgroundColor: colors.outgoing, alignSelf: "flex-end", borderBottomRightRadius: radius.small },
  failed: { borderWidth: 1, borderColor: colors.danger },
  body: { color: colors.ink, fontSize: 16, lineHeight: 22 },
  meta: { color: colors.muted, fontSize: 11, marginTop: 5, alignSelf: "flex-end" },
  empty: { alignItems: "center", paddingTop: 80 },
  emptyTitle: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  emptyBody: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: space.sm, textAlign: "center" },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: space.sm, padding: space.md, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  input: { flex: 1, backgroundColor: colors.background, borderRadius: radius.medium, borderWidth: 1, borderColor: colors.border, color: colors.ink, fontSize: 16, maxHeight: 110, minHeight: 46, paddingHorizontal: space.md, paddingVertical: space.sm },
  send: { height: 46, width: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  sendDisabled: { backgroundColor: colors.border },
  sendText: { color: colors.surface, fontSize: 22, fontWeight: "700", marginTop: -2 },
  infoText: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  infoGap: { marginTop: space.md },
});

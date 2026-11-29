import { useState } from "react";
import { FlatList, Pressable, StatusBar, StyleSheet, Text, TextInput, View } from "react-native";
import { Avatar } from "../components/Avatar.tsx";
import { EmptyState } from "../components/EmptyState.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { filterConversations, formatListTime } from "../domain/messages.ts";
import { shortAddress } from "../domain/contacts.ts";
import type { ConversationSummary } from "../domain/types.ts";
import { colors, radius, screenTop, space } from "../theme.ts";

interface Props {
  summaries: ConversationSummary[];
  onOpen: (conversationId: string) => void;
  onNewContact: () => void;
  onSettings: () => void;
  onInfo: () => void;
  onLongPress: (conversationId: string) => void;
}

export function ConversationsScreen({ summaries, onOpen, onNewContact, onSettings, onInfo, onLongPress }: Props) {
  const [query, setQuery] = useState("");
  const visible = filterConversations(summaries, query);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <ScreenHeader title="Conversations" action={{ label: "Settings", onPress: onSettings }} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="About the network route" onPress={onInfo} style={styles.banner}>
        <View style={styles.bannerDot} />
        <Text style={styles.bannerText}>Wi-Fi route active — messages travel directly to contacts</Text>
        <Text style={styles.bannerMore}>Info</Text>
      </Pressable>
      <TextInput
        accessibilityLabel="Search conversations"
        onChangeText={setQuery}
        placeholder="Search conversations"
        placeholderTextColor={colors.muted}
        style={styles.search}
        value={query}
      />
      {summaries.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          message="Add someone by their address and your first chat will appear here."
          action={{ label: "Add a contact", onPress: onNewContact }}
        />
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={visible}
          keyExtractor={(item) => item.conversation.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const last = item.lastMessage;
            const preview = last ? `${last.direction === "out" ? "You: " : ""}${last.body}` : "No messages yet";
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open chat with ${item.contact.name}`}
                accessibilityHint="Long press for contact options"
                onPress={() => onOpen(item.conversation.id)}
                onLongPress={() => onLongPress(item.conversation.id)}
                style={styles.row}
              >
                <Avatar name={item.contact.name} />
                <View style={styles.rowBody}>
                  <View style={styles.rowTop}>
                    <Text style={styles.name} numberOfLines={1}>{item.contact.name}</Text>
                    <Text style={styles.time}>{last ? formatListTime(last.createdAt) : ""}</Text>
                  </View>
                  <View style={styles.rowBottom}>
                    <Text style={styles.preview} numberOfLines={1}>{preview}</Text>
                    {item.unreadCount > 0 ? (
                      <View style={styles.badge}><Text style={styles.badgeText}>{item.unreadCount}</Text></View>
                    ) : null}
                  </View>
                  <Text style={styles.address} numberOfLines={1}>{shortAddress(item.contact.address)}</Text>
                </View>
              </Pressable>
            );
          }}
        />
      )}
      {summaries.length > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Add a contact" onPress={onNewContact} style={styles.fab}>
          <Text style={styles.fabText}>＋</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: space.lg, paddingTop: screenTop + 8 },
  banner: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: space.lg, marginTop: space.sm, padding: space.sm, backgroundColor: "#E7F1ED", borderRadius: radius.small },
  bannerDot: { height: 8, width: 8, borderRadius: 4, backgroundColor: colors.primary },
  bannerText: { flex: 1, color: colors.ink, fontSize: 12 },
  bannerMore: { color: colors.primary, fontSize: 12, fontWeight: "700" },
  search: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.medium, borderWidth: 1, color: colors.ink, fontSize: 15, marginHorizontal: space.lg, marginTop: space.md, minHeight: 48, paddingHorizontal: space.md },
  list: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: 100 },
  row: { flexDirection: "row", gap: space.md, alignItems: "center", backgroundColor: colors.surface, borderRadius: radius.medium, marginBottom: 8, padding: space.md },
  rowBody: { flex: 1, gap: 3 },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  name: { color: colors.ink, fontSize: 16, fontWeight: "700", flexShrink: 1 },
  time: { color: colors.muted, fontSize: 11 },
  preview: { color: colors.muted, fontSize: 14, flexShrink: 1 },
  address: { color: "#95A6AA", fontSize: 11 },
  badge: { backgroundColor: colors.primary, borderRadius: 10, minWidth: 20, paddingHorizontal: 6, alignItems: "center" },
  badgeText: { color: colors.surface, fontSize: 11, fontWeight: "700" },
  fab: { position: "absolute", right: space.lg, bottom: space.lg, height: 58, width: 58, borderRadius: 29, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  fabText: { color: colors.surface, fontSize: 30, lineHeight: 32, marginTop: -3 },
});

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, BackHandler, StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { InfoSheet } from "../components/InfoSheet.tsx";
import { RenameContactSheet } from "../components/RenameContactSheet.tsx";
import { loadNetworkSettings } from "../data/networkSettings.ts";
import { appendMessage, deleteConversation, eraseAllData, findContactByAddress, getMessage, getSetting, listConversationInputs, listMessages, markConversationRead, openContact, saveIdentity, setMessageStatus, updateContactName, updateIdentityAddress } from "../data/repository.ts";
import { createContact, normalizeAddress } from "../domain/contacts.ts";
import { createIdentity } from "../domain/identity.ts";
import { DEFAULT_NETWORK_SETTINGS, type NetworkSettings, type NetworkStatus } from "../domain/network.ts";
import { createMessage, nextStatus, summarizeConversations } from "../domain/messages.ts";
import { encodeContactQr } from "../domain/qr.ts";
import type { Contact, ConversationSummary, Identity, Message } from "../domain/types.ts";
import { hasNotificationPermission, showMessageNotification } from "../notifications.ts";
import { ChatScreen } from "../screens/ChatScreen.tsx";
import { ConversationsScreen } from "../screens/ConversationsScreen.tsx";
import { IdentityScreen } from "../screens/IdentityScreen.tsx";
import { NewContactScreen } from "../screens/NewContactScreen.tsx";
import { SettingsScreen } from "../screens/SettingsScreen.tsx";
import { WelcomeScreen } from "../screens/WelcomeScreen.tsx";
import { createTransport } from "../transport/index.ts";
import type { TransportEvent, TransportTarget } from "../transport/types.ts";
import { colors, space } from "../theme.ts";

type Route =
  | { name: "welcome" }
  | { name: "identity" }
  | { name: "conversations" }
  | { name: "newContact"; address?: string; initialName?: string }
  | { name: "chat"; conversationId: string }
  | { name: "settings" };

interface Props {
  identity: Identity | null;
  onIdentityChange: (identity: Identity | null) => void;
}

interface RenameTarget {
  contact: Contact;
  conversationId: string;
}

export function AppNavigator({ identity, onIdentityChange }: Props) {
  const [stack, setStack] = useState<Route[]>([{ name: identity ? "conversations" : "welcome" }]);
  const [summaries, setSummaries] = useState<ConversationSummary[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [version, setVersion] = useState(0);
  const [infoOpen, setInfoOpen] = useState(false);
  const [qrContact, setQrContact] = useState<Contact | null>(null);
  const [renameTarget, setRenameTarget] = useState<RenameTarget | null>(null);
  const [networkSettings, setNetworkSettings] = useState<NetworkSettings>(DEFAULT_NETWORK_SETTINGS);
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>({ state: "off", message: "" });
  const activeConversation = useRef<string | null>(null);
  const identityRef = useRef(identity);
  const transport = useMemo(() => createTransport(identity), [identity?.deviceId, identity?.name]);
  const route = stack.at(-1)!;

  const refresh = useCallback(() => setVersion((current) => current + 1), []);
  const push = useCallback((next: Route) => setStack((current) => [...current, next]), []);
  const pop = useCallback(() => setStack((current) => (current.length > 1 ? current.slice(0, -1) : current)), []);

  useEffect(() => {
    listConversationInputs().then((inputs) => setSummaries(summarizeConversations(inputs)));
    if (route.name === "chat") {
      listMessages(route.conversationId).then(setMessages);
    } else {
      setMessages([]);
    }
  }, [version, route]);

  useEffect(() => {
    activeConversation.current = route.name === "chat" ? route.conversationId : null;
  }, [route]);

  useEffect(() => {
    identityRef.current = identity;
  }, [identity]);

  useEffect(() => {
    loadNetworkSettings().then((settings) => {
      setNetworkSettings(settings);
      void transport.configureNetwork?.(settings);
    });
  }, [transport]);

  const handleTransportEvent = useCallback(async (event: TransportEvent) => {
    if (event.kind === "ready") {
      const current = identityRef.current;
      if (!current || current.networkAddress === event.address) return;
      await updateIdentityAddress(event.address);
      const updated = { ...current, networkAddress: event.address };
      identityRef.current = updated;
      onIdentityChange(updated);
      return;
    }
    if (event.kind === "network") {
      setNetworkStatus({ state: event.state, message: event.message });
      return;
    }
    if (event.kind === "error") {
      Alert.alert("Network error", event.message);
      return;
    }
    if (event.kind === "status") {
      const current = await getMessage(event.messageId);
      if (!current) return;
      const status = nextStatus(current.status, event.status);
      if (status !== current.status) await setMessageStatus(current.id, status);
      refresh();
      return;
    }
    let conversationId = event.conversationId ?? null;
    if (!conversationId && event.address) {
      const normalized = normalizeAddress(event.address);
      const existing = await findContactByAddress(normalized);
      const contact = existing ?? createContact(event.name?.trim() || "Unknown", normalized);
      const conversation = await openContact(contact);
      conversationId = conversation.id;
    }
    if (!conversationId) return;
    const message = createMessage(conversationId, event.body, "in");
    await appendMessage(message);
    if (activeConversation.current !== conversationId) {
      const inputs = await listConversationInputs();
      const contact = summarizeConversations(inputs).find((item) => item.conversation.id === conversationId)?.contact;
      const enabled = (await getSetting("notificationsEnabled")) !== "off";
      if (contact && enabled && (await hasNotificationPermission())) {
        await showMessageNotification(contact.name, event.body);
      }
    }
    refresh();
  }, [refresh, onIdentityChange]);

  useEffect(() => {
    let alive = true;
    void transport.start(async (event) => {
      if (alive) await handleTransportEvent(event);
    });
    return () => {
      alive = false;
      void transport.stop();
    };
  }, [transport, handleTransportEvent]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (stack.length <= 1) return false;
      pop();
      return true;
    });
    return () => subscription.remove();
  }, [stack.length, pop]);

  useEffect(() => {
    if (!identity) setStack([{ name: "welcome" }]);
  }, [identity]);

  const save = async (name: string) => {
    const created = createIdentity(name);
    await saveIdentity(created);
    onIdentityChange(created);
    setStack([{ name: "conversations" }]);
  };

  const openConversation = async (conversationId: string) => {
    await markConversationRead(conversationId);
    refresh();
    push({ name: "chat", conversationId });
  };

  const sendMessage = async (conversationId: string, body: string, target: TransportTarget) => {
    const message = createMessage(conversationId, body, "out");
    await appendMessage(message);
    refresh();
    await transport.send(message, target);
  };

  const retryMessage = async (message: Message, target: TransportTarget) => {
    await setMessageStatus(message.id, "sending");
    refresh();
    await transport.retry(message, target);
  };

  const saveNetwork = async (settings: NetworkSettings) => {
    setNetworkSettings(settings);
    await transport.configureNetwork?.(settings);
  };

  const saveContactName = async (name: string) => {
    if (!renameTarget) return;
    await updateContactName(renameTarget.contact.id, name);
    setRenameTarget(null);
    refresh();
  };

  const showContactActions = (conversationId: string) => {
    const contact = summaries.find((item) => item.conversation.id === conversationId)?.contact;
    if (!contact) return;
    Alert.alert(
      contact.name,
      "Rename this contact, share their QR code, or delete the chat and contact. Deleted messages cannot be recovered.",
      [
        { text: "Rename contact", onPress: () => setRenameTarget({ contact, conversationId }) },
        { text: "Show QR code", onPress: () => setQrContact(contact) },
        {
          text: "Delete chat",
          style: "destructive",
          onPress: () => {
            void deleteConversation(conversationId).then(() => {
              if (activeConversation.current === conversationId) setStack([{ name: "conversations" }]);
              refresh();
            });
          },
        },
        { text: "Cancel", style: "cancel" },
      ],
    );
  };

  const erase = async () => {
    await transport.stop();
    await transport.reset?.();
    await eraseAllData();
    identityRef.current = null;
    onIdentityChange(null);
    refresh();
  };

  const chatSummary = route.name === "chat" ? summaries.find((item) => item.conversation.id === route.conversationId) ?? null : null;

  return (
    <View style={styles.root}>
      {route.name === "welcome" ? <WelcomeScreen onStart={() => push({ name: "identity" })} /> : null}
      {route.name === "identity" ? <IdentityScreen onBack={pop} onSave={save} /> : null}
      {route.name === "conversations" ? (
        <ConversationsScreen
          summaries={summaries}
          onOpen={openConversation}
          onNewContact={() => push({ name: "newContact" })}
          onSettings={() => push({ name: "settings" })}
          onInfo={() => setInfoOpen(true)}
          onLongPress={showContactActions}
        />
      ) : null}
      {route.name === "newContact" ? (
        <NewContactScreen
          onBack={pop}
          onCreated={(conversationId) => { refresh(); setStack([{ name: "conversations" }, { name: "chat", conversationId }]); }}
          initialAddress={route.address}
          initialName={route.initialName}
        />
      ) : null}
      {route.name === "chat" && chatSummary ? (
        <ChatScreen
          summary={chatSummary}
          messages={messages}
          onBack={pop}
          onSend={(body) => void sendMessage(route.conversationId, body, { conversationId: route.conversationId, address: chatSummary.contact.address, name: chatSummary.contact.name })}
          onRetry={(message) => void retryMessage(message, { conversationId: route.conversationId, address: chatSummary.contact.address, name: chatSummary.contact.name })}
        />
      ) : null}
      {route.name === "settings" && identity ? (
        <SettingsScreen
          identity={identity}
          networkSettings={networkSettings}
          networkStatus={networkStatus}
          onSaveNetwork={saveNetwork}
          onBack={pop}
          onNameChange={(name) => onIdentityChange({ ...identity, name })}
          onErase={() => void erase()}
        />
      ) : null}
      <InfoSheet visible={infoOpen} title="How messages travel" onClose={() => setInfoOpen(false)}>
        <Text style={styles.infoText}>
          Driftline uses Reticulum over Wi-Fi. You can also connect to a TCP hub and a propagation node. When no direct path is available, the node can hold a message until the other person collects it.
        </Text>
      </InfoSheet>
      <InfoSheet visible={qrContact !== null} title="Contact QR code" onClose={() => setQrContact(null)}>
        {qrContact ? (
          <>
            <Text style={styles.hint}>Let someone scan this code to add {qrContact.name}.</Text>
            <View style={styles.qrWrap}>
              <QRCode value={encodeContactQr(qrContact.address)} size={220} color={colors.ink} backgroundColor={colors.surface} ecl="M" />
            </View>
            <Text style={styles.qrAddress}>{qrContact.address}</Text>
          </>
        ) : null}
      </InfoSheet>
      <RenameContactSheet
        visible={renameTarget !== null}
        contact={renameTarget?.contact ?? null}
        onClose={() => setRenameTarget(null)}
        onSave={saveContactName}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  infoText: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  qrWrap: { alignItems: "center", marginVertical: space.lg },
  qrAddress: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" },
});

import { useEffect, useState } from "react";
import { Alert, ScrollView, StatusBar, StyleSheet, Switch, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import QRCode from "react-native-qrcode-svg";
import { AppButton } from "../components/AppButton.tsx";
import { InfoSheet } from "../components/InfoSheet.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { TextField } from "../components/TextField.tsx";
import { saveNetworkSettings } from "../data/networkSettings.ts";
import { getSetting, setSetting, updateIdentityName } from "../data/repository.ts";
import { validateDisplayName } from "../domain/identity.ts";
import { normalizedNetworkSettings, validateNetworkSettings, type NetworkField, type NetworkSettings, type NetworkStatus } from "../domain/network.ts";
import { encodeContactQr } from "../domain/qr.ts";
import { hasNotificationPermission, prepareNotifications } from "../notifications.ts";
import type { Identity } from "../domain/types.ts";
import { colors, radius, screenTop, space } from "../theme.ts";

function networkStatusText(status: NetworkStatus): string {
  if (status.state === "connected") return "TCP hub connected.";
  if (status.state === "connecting") return "Connecting to TCP hub…";
  if (status.state === "error") return `TCP hub is unreachable. ${status.message || "Reticulum will retry."}`;
  return "TCP hub is off.";
}

interface Props {
  identity: Identity;
  networkSettings: NetworkSettings;
  networkStatus: NetworkStatus;
  onSaveNetwork: (settings: NetworkSettings) => Promise<void>;
  onBack: () => void;
  onNameChange: (name: string) => void;
  onErase: () => void;
}

export function SettingsScreen({ identity, networkSettings, networkStatus, onSaveNetwork, onBack, onNameChange, onErase }: Props) {
  const [name, setName] = useState(identity.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState(true);
  const [infoOpen, setInfoOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tcpEnabled, setTcpEnabled] = useState(networkSettings.tcpEnabled);
  const [tcpHost, setTcpHost] = useState(networkSettings.tcpHost);
  const [tcpPort, setTcpPort] = useState(String(networkSettings.tcpPort));
  const [propagationNode, setPropagationNode] = useState(networkSettings.propagationNode);
  const [networkErrors, setNetworkErrors] = useState<Partial<Record<NetworkField, string | null>>>({});
  const [savingNetwork, setSavingNetwork] = useState(false);
  const [networkSaved, setNetworkSaved] = useState(false);
  const address = identity.networkAddress ?? "";
  const qrValue = address ? encodeContactQr(address) : "";

  useEffect(() => {
    getSetting("notificationsEnabled").then((value) => setNotifications(value !== "off"));
  }, []);

  useEffect(() => {
    setTcpEnabled(networkSettings.tcpEnabled);
    setTcpHost(networkSettings.tcpHost);
    setTcpPort(String(networkSettings.tcpPort));
    setPropagationNode(networkSettings.propagationNode);
  }, [networkSettings]);

  const saveName = async () => {
    const problem = validateDisplayName(name);
    setNameError(problem);
    if (problem) return;
    setSavingName(true);
    try {
      await updateIdentityName(name.trim());
      onNameChange(name.trim());
    } finally {
      setSavingName(false);
    }
  };

  const copyAddress = async () => {
    if (!address) return;
    await Clipboard.setStringAsync(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleNotifications = async (value: boolean) => {
    if (value) {
      const granted = await prepareNotifications();
      if (!granted) {
        Alert.alert("Notifications are off", "Allow alerts for Driftline in Android settings to receive them.");
        return;
      }
      await hasNotificationPermission();
    }
    setNotifications(value);
    await setSetting("notificationsEnabled", value ? "on" : "off");
  };

  const saveNetwork = async () => {
    const port = Number(tcpPort.trim());
    const settings = normalizedNetworkSettings({
      tcpEnabled,
      tcpHost,
      tcpPort: Number.isFinite(port) ? port : Number.NaN,
      propagationNode,
    });
    const errors = validateNetworkSettings(settings);
    setNetworkErrors(errors);
    if (Object.values(errors).some(Boolean)) return;
    setSavingNetwork(true);
    try {
      await saveNetworkSettings(settings);
      await onSaveNetwork(settings);
      setNetworkSaved(true);
      setTimeout(() => setNetworkSaved(false), 2000);
    } finally {
      setSavingNetwork(false);
    }
  };

  const confirmErase = () => {
    Alert.alert(
      "Erase everything?",
      "This removes your identity, contacts, messages and settings from this device. It cannot be undone.",
      [
        { text: "Keep my data", style: "cancel" },
        { text: "Erase", style: "destructive", onPress: onErase },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title="Settings" onBack={onBack} />
        <View style={styles.card}>
          <Text style={styles.section}>Your identity</Text>
          <TextField label="Display name" value={name} onChangeText={(value) => { setName(value); setNameError(null); }} error={nameError} />
          <AppButton label="Save name" onPress={saveName} variant="secondary" busy={savingName} />
          <Text style={styles.label}>Your address</Text>
          <Text style={styles.address}>{address || "Preparing your network address…"}</Text>
          <Text style={styles.hint}>
            {address ? "Share this with someone so they can message you." : "Your address appears once the Wi-Fi interface is ready."}
          </Text>
          <View style={styles.addressActions}>
            <AppButton label={copied ? "Copied!" : "Copy address"} variant="secondary" onPress={() => void copyAddress()} disabled={!address} />
            <AppButton label="Show QR code" variant="secondary" onPress={() => setQrOpen(true)} disabled={!address} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Network route</Text>
          <Text style={styles.rowTitle}>Reticulum over Wi-Fi</Text>
          <Text style={styles.hint}>Active now. Devices on the same Wi-Fi network can find each other directly.</Text>
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.rowTitle}>TCP hub</Text>
              <Text style={styles.hint}>Connect through a Reticulum hub when nearby devices are out of reach.</Text>
            </View>
            <Switch value={tcpEnabled} onValueChange={setTcpEnabled} accessibilityLabel="TCP hub" />
          </View>
          {tcpEnabled ? (
            <>
              <Text style={[styles.hint, networkStatus.state === "error" ? styles.statusError : networkStatus.state === "connected" ? styles.statusConnected : styles.statusConnecting]}>
                {networkStatusText(networkStatus)}
              </Text>
              <TextField label="Hub address" value={tcpHost} onChangeText={setTcpHost} error={networkErrors.tcpHost} placeholder="rns.reticulum.world" autoCapitalize="none" />
              <TextField label="Port" value={tcpPort} onChangeText={setTcpPort} error={networkErrors.tcpPort} placeholder="6666" autoCapitalize="none" />
            </>
          ) : null}
          <TextField label="Propagation node" value={propagationNode} onChangeText={setPropagationNode} error={networkErrors.propagationNode} autoCapitalize="none" />
          <Text style={styles.hint}>Use the node's 32-character address, or leave it blank to send only directly.</Text>
          <AppButton label={networkSaved ? "Network saved" : "Save network"} onPress={() => void saveNetwork()} variant="secondary" busy={savingNetwork} />
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Alerts</Text>
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.rowTitle}>New message alerts</Text>
              <Text style={styles.hint}>Show a notification when you are not in the chat.</Text>
            </View>
            <Switch value={notifications} onValueChange={(value) => void toggleNotifications(value)} accessibilityLabel="New message alerts" />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Learn</Text>
          <Text style={styles.link} onPress={() => setInfoOpen(true)}>How messages travel</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.section}>Your data</Text>
          <Text style={styles.hint}>Messages go directly to the people you add. Your contacts and history stay in this device's local storage.</Text>
          <View style={styles.eraseButton}>
            <AppButton label="Erase all local data" onPress={confirmErase} variant="danger" />
          </View>
        </View>
        <Text style={styles.version}>Driftline 1.1 · Off-grid by design</Text>
      </ScrollView>
      <InfoSheet visible={infoOpen} title="Plain-language explanation" onClose={() => setInfoOpen(false)}>
        <Text style={styles.infoText}>
          A route is the path a message takes to reach someone. Driftline is built for Reticulum, where devices pass messages along without a central server or an internet connection.
        </Text>
        <Text style={[styles.infoText, styles.infoGap]}>
          This build uses Wi-Fi discovery to find nearby devices. A TCP hub and propagation node can be added in Settings. Your messages are sent only to the address you choose.
        </Text>
      </InfoSheet>
      <InfoSheet visible={qrOpen} title="Your contact code" onClose={() => setQrOpen(false)}>
        <Text style={styles.hint}>Your full LXMF address. Let a friend scan this code to add you.</Text>
        {qrValue ? (
          <View style={styles.qrWrap}>
            <QRCode value={qrValue} size={220} color={colors.ink} backgroundColor={colors.surface} ecl="M" />
          </View>
        ) : null}
        <Text style={styles.qrAddress}>{address}</Text>
      </InfoSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: space.lg, paddingTop: screenTop + 8, paddingBottom: space.xl },
  card: { backgroundColor: colors.surface, borderRadius: radius.medium, padding: space.md, marginTop: space.md, gap: space.sm },
  section: { color: colors.primary, fontSize: 12, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  rowTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  label: { color: colors.ink, fontSize: 14, fontWeight: "700", marginTop: space.sm },
  address: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  statusConnecting: { color: colors.primary, fontWeight: "700" },
  statusConnected: { color: colors.primary, fontWeight: "700" },
  statusError: { color: colors.danger, fontWeight: "700" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  switchText: { flex: 1, gap: 4 },
  link: { color: colors.primary, fontSize: 15, fontWeight: "700" },
  eraseButton: { marginTop: space.sm },
  version: { color: "#95A6AA", fontSize: 12, textAlign: "center", marginTop: space.lg },
  infoText: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  infoGap: { marginTop: space.md },
  addressActions: { flexDirection: "row", gap: space.sm, marginTop: space.sm },
  qrWrap: { alignItems: "center", marginVertical: space.lg },
  qrAddress: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" },
});

import { useState } from "react";
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from "react-native";
import { AppButton } from "../components/AppButton.tsx";
import { InfoSheet } from "../components/InfoSheet.tsx";
import { colors, screenTop, space } from "../theme.ts";

export function WelcomeScreen({ onStart }: { onStart: () => void }) {
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.content} bounces={false}>
        <View style={styles.mark}>
          <View style={styles.markLineOne} />
          <View style={styles.markLineTwo} />
          <View style={styles.markDot} />
        </View>
        <Text style={styles.kicker}>OFF-GRID CHAT</Text>
        <Text style={styles.title}>Driftline</Text>
        <Text style={styles.tagline}>Messages that travel without the internet.</Text>

        <View style={styles.points}>
          <Text style={styles.point}>Works without mobile data or an internet connection</Text>
          <Text style={styles.point}>Private by design, with no central server</Text>
          <Text style={styles.point}>Plain words, not network jargon</Text>
        </View>

        <View style={styles.bottom}>
          <AppButton label="Get started" onPress={onStart} />
          <Pressable accessibilityRole="button" accessibilityLabel="What is Driftline" onPress={() => setInfoOpen(true)}>
            <Text style={styles.infoLink}>What is Driftline?</Text>
          </Pressable>
          <Text style={styles.footnote}>Free to use. No account to create.</Text>
        </View>
      </ScrollView>
      <InfoSheet visible={infoOpen} title="A quieter way to talk" onClose={() => setInfoOpen(false)}>
        <Text style={styles.infoText}>
          Driftline is a messaging app built around Reticulum, a network that lets devices talk directly instead of through a company server.
        </Text>
        <Text style={[styles.infoText, styles.infoGap]}>
          That means your conversations do not depend on mobile data, a phone number, or a single point of failure. This version uses Wi-Fi so nearby devices can talk directly.
        </Text>
      </InfoSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  content: { flexGrow: 1, padding: space.xl, paddingTop: screenTop + 48 },
  mark: { height: 82, width: 110, marginBottom: space.xl },
  markLineOne: { height: 7, width: 100, borderRadius: 5, backgroundColor: "#74DDC1", transform: [{ rotate: "-12deg" }] },
  markLineTwo: { height: 6, width: 74, borderRadius: 5, backgroundColor: "#F1F6F2", marginTop: 18, marginLeft: 14, transform: [{ rotate: "10deg" }] },
  markDot: { height: 16, width: 16, borderRadius: 8, backgroundColor: "#D57655", marginTop: 14, marginLeft: 76 },
  kicker: { color: "#74DDC1", fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  title: { color: "#F5F3EE", fontSize: 46, fontWeight: "800", marginTop: space.sm },
  tagline: { color: "#CFDCD9", fontSize: 18, lineHeight: 26, marginTop: space.sm },
  points: { gap: 14, marginTop: 44 },
  point: { color: "#E6EFEC", fontSize: 15, lineHeight: 22 },
  bottom: { marginTop: "auto", paddingTop: 48, gap: space.md },
  infoLink: { color: "#74DDC1", fontSize: 15, fontWeight: "700", textAlign: "center", paddingVertical: space.sm },
  footnote: { color: "#94AAAC", fontSize: 12, textAlign: "center" },
  infoText: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  infoGap: { marginTop: space.md },
});

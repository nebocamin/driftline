import { useEffect, useRef, useState } from "react";
import { Linking, Modal, StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import type { BarcodeScanningResult } from "expo-camera";
import { AppButton } from "./AppButton.tsx";
import { parseContactQr } from "../domain/qr.ts";
import type { ContactQr } from "../domain/qr.ts";
import { colors, radius, screenTop, space } from "../theme.ts";

interface Props {
  visible: boolean;
  onClose: () => void;
  onScan: (result: ContactQr) => void;
}

export function QrScannerSheet({ visible, onClose, onScan }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    if (!visible) return;
    handled.current = false;
    setError(null);
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [visible, permission, requestPermission]);

  const handleBarcode = ({ data }: BarcodeScanningResult) => {
    if (handled.current) return;
    const result = parseContactQr(data);
    if (!result) {
      setError("That is not a Driftline contact code.");
      return;
    }
    handled.current = true;
    onScan(result);
  };

  const requestCamera = () => {
    if (permission && !permission.canAskAgain) void Linking.openSettings();
    else void requestPermission();
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={visible && permission?.granted ? handleBarcode : undefined}
        />
        <View style={styles.shade} pointerEvents="box-none">
          <View>
            <Text style={styles.title}>Scan a contact code</Text>
            <Text style={styles.hint}>Point the camera at your friend's QR code.</Text>
          </View>
          <View style={styles.frame} />
          <View style={styles.footer}>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {permission && !permission.granted ? (
              <AppButton
                label={permission.canAskAgain ? "Allow camera" : "Open Android settings"}
                variant="secondary"
                onPress={requestCamera}
              />
            ) : null}
            <AppButton label="Close scanner" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navy },
  camera: { flex: 1 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(9, 27, 38, 0.38)", justifyContent: "space-between", padding: space.lg, paddingTop: screenTop + space.lg },
  title: { color: colors.surface, fontSize: 24, fontWeight: "800", textAlign: "center" },
  hint: { color: colors.surface, fontSize: 14, lineHeight: 20, marginTop: space.sm, textAlign: "center" },
  frame: { alignSelf: "center", borderColor: colors.surface, borderRadius: radius.large, borderWidth: 3, height: 240, width: 240 },
  footer: { gap: space.sm },
  error: { color: "#FFD7D3", fontSize: 14, fontWeight: "700", textAlign: "center" },
});

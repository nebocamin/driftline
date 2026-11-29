import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { AppNavigator } from "./src/navigation/AppNavigator.tsx";
import { getIdentity } from "./src/data/repository.ts";
import type { Identity } from "./src/domain/types.ts";
import { colors } from "./src/theme.ts";

void SplashScreen.preventAutoHideAsync();

export default function App() {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getIdentity()
      .then(setIdentity)
      .finally(() => {
        setLoaded(true);
        void SplashScreen.hideAsync();
      });
  }, []);

  if (!loaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return <AppNavigator identity={identity} onIdentityChange={setIdentity} />;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.navy },
});

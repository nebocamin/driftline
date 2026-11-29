import { Platform, StatusBar } from "react-native";

export const screenTop = Platform.OS === "android" ? (StatusBar.currentHeight ?? 24) : 0;

export const colors = {
  background: "#F5F3EE",
  surface: "#FFFFFF",
  ink: "#122A38",
  muted: "#62757D",
  primary: "#1B7A72",
  primaryDark: "#135E58",
  accent: "#D57655",
  border: "#DDE5E2",
  outgoing: "#DCEFE8",
  incoming: "#FFFFFF",
  danger: "#B0433C",
  navy: "#0E2735",
};

export const radius = {
  small: 10,
  medium: 16,
  large: 24,
};

export const space = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
};

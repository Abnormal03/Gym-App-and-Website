import { Alert, Platform } from "react-native";

export function confirmAction(
  title: string,
  message: string,
  actionLabel: string,
  onConfirm: () => void | Promise<void>,
) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`)) {
      void onConfirm();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: actionLabel, style: "destructive", onPress: () => void onConfirm() },
  ]);
}

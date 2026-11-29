import * as Notifications from "expo-notifications";

const CHANNEL = "messages";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function prepareNotifications(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: "New messages",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 180, 90, 180],
    description: "Alerts for messages from your contacts",
  });
  const status = await Notifications.getPermissionsAsync();
  if (status.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function hasNotificationPermission(): Promise<boolean> {
  const status = await Notifications.getPermissionsAsync();
  return status.granted;
}

export async function showMessageNotification(name: string, body: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: name,
      body,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 1,
    },
  });
}

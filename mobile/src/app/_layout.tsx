import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { snoozeOptions } from "@shared/schedule";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { Appearance, AppState, Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { snooze, toggle } from "@/lib/actions";
import { setUpNotifications, supported, syncReminders } from "@/lib/notifications";
import { usePrefs, usePrefsReady } from "@/lib/prefs";
import { getTasks, useTasks, useTasksReady } from "@/lib/tasks";
import { useColors } from "@/lib/theme";

void setUpNotifications().catch((error) => console.warn("Notifications", error));

/** Keeps the phone's pending reminders matching the list. */
function useReminderSync(ready: boolean) {
  const tasks = useTasks();
  const { reminders } = usePrefs();
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => syncReminders(tasks, reminders), 600);
    // Permission may have changed while the app was in the background.
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") syncReminders(tasks, reminders);
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, [ready, tasks, reminders]);
}

/** Tapping a reminder opens the task; its buttons finish or snooze it. */
function useReminderTaps(ready: boolean) {
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef("");
  useEffect(() => {
    if (!ready || !response) return;
    const key = `${response.notification.request.identifier}:${response.notification.date}:${response.actionIdentifier}`;
    if (handled.current === key) return;
    handled.current = key;
    Notifications.clearLastNotificationResponse();

    const id = response.notification.request.content.data?.taskId;
    const task = getTasks().find((t) => t.id === id);
    if (!task) return;
    if (response.actionIdentifier === "done") {
      if (!task.done) toggle(task);
    } else if (response.actionIdentifier === "snooze") {
      snooze(task, snoozeOptions(Date.now())[0].at);
    } else {
      router.push({ pathname: "/task/[id]", params: { id: task.id } });
    }
  }, [ready, response]);
}

// Notifications don't exist in a browser; the choice never changes while the app runs.
const useTaps: (ready: boolean) => void = supported ? useReminderTaps : () => {};

export default function RootLayout() {
  const c = useColors();
  const { theme } = usePrefs();
  const tasksReady = useTasksReady();
  const prefsReady = usePrefsReady();
  const ready = tasksReady && prefsReady;
  useTasks();

  // Keeps native pieces (keyboard, date pickers) in the chosen theme too.
  useEffect(() => {
    if (Platform.OS !== "web") Appearance.setColorScheme(theme === "system" ? "unspecified" : theme);
  }, [theme]);

  useReminderSync(ready);
  useTaps(ready);

  // The typeface ships with the app; if it ever fails to load, the system font stands in.
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold });
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.surface }}>
      <SafeAreaProvider>
        <StatusBar style={c.dark ? "light" : "dark"} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.surface } }}>
          <Stack.Screen name="index" />
          {/* A card over the list, like the web app's dialog. */}
          <Stack.Screen
            name="task/[id]"
            options={{ presentation: "transparentModal", animation: "fade", contentStyle: { backgroundColor: "transparent" } }}
          />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useColors } from "@/lib/theme";
import { hideToast, useToast } from "@/lib/toast";
import { T } from "./ui";

export function ToastBar() {
  const c = useColors();
  const toast = useToast();
  if (!toast) return null;
  return (
    <Animated.View
      key={toast.id}
      entering={FadeInDown.duration(400)}
      exiting={FadeOutDown.duration(200)}
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor: c.toast }]}
    >
      <T numberOfLines={1} color={c.toastInk} style={styles.message}>
        {toast.lead ? `${toast.lead} ` : ""}
        <T weight="semibold" color={c.toastInk}>
          {toast.title}
        </T>
        {toast.detail ? (
          <T color={c.toastInk} style={{ opacity: 0.6 }}>
            {" "}
            · {toast.detail}
          </T>
        ) : null}
      </T>
      <View style={styles.actions}>
        {toast.actions.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              hideToast();
              action.run();
            }}
            style={[styles.action, { backgroundColor: c.toastButton }]}
          >
            <T weight="medium" color={c.toastInk}>
              {action.label}
            </T>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    alignSelf: "center",
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 20,
    paddingRight: 12,
    paddingVertical: 10,
    borderRadius: 999,
    boxShadow: "0px 12px 40px -10px rgba(12,13,18,0.5)",
  },
  message: { flexShrink: 1 },
  actions: { flexDirection: "row", gap: 6 },
  action: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
});

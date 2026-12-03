import { BlurView } from "expo-blur";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeIn, Keyframe } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/lib/theme";
import { EASE } from "./ui";

const rise = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.96 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: EASE },
});

/** A rounded card over a dimmed, blurred page, like the web app's dialogs. */
export function Dialog({
  label,
  onClose,
  align = "center",
  scroll = true,
  style,
  children,
}: {
  label: string;
  onClose: () => void;
  align?: "center" | "top";
  /** Turn off when the content scrolls by itself. */
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View entering={FadeIn.duration(250)} style={StyleSheet.absoluteFill}>
        <BlurView intensity={14} tint={c.dark ? "dark" : "default"} style={StyleSheet.absoluteFill} />
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          style={[StyleSheet.absoluteFill, { backgroundColor: c.dark ? "rgba(0,0,0,0.5)" : "rgba(12,13,18,0.3)" }]}
        />
      </Animated.View>
      <KeyboardAvoidingView
        pointerEvents="box-none"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[
          styles.frame,
          { paddingTop: insets.top + (align === "top" ? 52 : 12), paddingBottom: Math.max(insets.bottom, 12) },
          align === "top" ? styles.top : styles.center,
        ]}
      >
        <Animated.View
          entering={rise.duration(380)}
          accessibilityViewIsModal
          accessibilityLabel={label}
          style={[styles.card, { backgroundColor: c.card, borderColor: c.edge }, style]}
        >
          {scroll ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} bounces={false}>
              {children}
            </ScrollView>
          ) : (
            children
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, paddingHorizontal: 16, alignItems: "center" },
  center: { justifyContent: "center" },
  top: { justifyContent: "flex-start" },
  card: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "100%",
    flexShrink: 1,
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    boxShadow: "0px 30px 80px -20px rgba(10,15,40,0.45)",
  },
  content: { padding: 22 },
});

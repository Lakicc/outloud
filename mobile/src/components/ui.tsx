import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Rect } from "react-native-svg";
import { font, useColors, type Weight } from "@/lib/theme";
import type { Icon } from "./Icons";

export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/** Text in the app's typeface. */
export function T({
  size = 14,
  weight = "regular",
  color,
  style,
  ...props
}: TextProps & { size?: number; weight?: Weight; color?: string }) {
  const c = useColors();
  return <Text {...props} style={[{ fontFamily: font[weight], fontSize: size, color: color ?? c.ink }, style]} />;
}

/** The logo mark from the web app. */
export function LogoMark({ size = 28 }: { size?: number }) {
  const c = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Rect width="32" height="32" rx="9" fill={c.brand} />
      <Rect x="7" y="13" width="3.6" height="6" rx="1.8" fill="#fff" />
      <Rect x="14.2" y="8" width="3.6" height="16" rx="1.8" fill="#fff" />
      <Rect x="21.4" y="11" width="3.6" height="10" rx="1.8" fill="#fff" />
    </Svg>
  );
}

export function IconButton({ icon: Glyph, label, onPress, active }: { icon: Icon; label: string; onPress: () => void; active?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, (pressed || active) && { backgroundColor: c.hover }]}
    >
      <Glyph size={20} color={active ? c.ink : c.inkDim} />
    </Pressable>
  );
}

/** Pill buttons, as in the web dialogs. */
export function Button({
  label,
  icon: Glyph,
  onPress,
  kind = "plain",
  disabled,
  style,
}: {
  label: string;
  icon?: Icon;
  onPress: () => void;
  kind?: "primary" | "plain" | "outline" | "danger";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const color = kind === "primary" ? "#fff" : kind === "danger" ? c.alert : kind === "outline" ? c.inkSoft : c.muted;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        kind === "primary" && { backgroundColor: c.brand },
        kind === "outline" && { borderWidth: 1, borderColor: c.edge, height: 34, paddingHorizontal: 14 },
        pressed && { opacity: 0.75, transform: [{ scale: 0.97 }] },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {Glyph && <Glyph size={16} color={color} />}
      <T size={kind === "outline" ? 13 : 14} weight="medium" color={color}>
        {label}
      </T>
    </Pressable>
  );
}

/**
 * A segmented control whose highlight slides between choices.
 * "pill" is the small All / Today switch; "field" fills its row, as in menus and forms.
 */
export function Segmented<V extends string>({
  value,
  options,
  onChange,
  variant = "field",
}: {
  value: V;
  options: { value: V; label: string }[];
  onChange: (value: V) => void;
  variant?: "pill" | "field";
}) {
  const c = useColors();
  const pill = variant === "pill";
  const pad = pill ? 2 : 4;
  const [width, setWidth] = useState(0);
  const segment = width ? (width - pad * 2) / options.length : 0;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withTiming(index * segment, { duration: 320, easing: EASE }));
  }, [index, segment, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const radius = pill ? 999 : 8;

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        styles.segmented,
        { padding: pad, borderRadius: pill ? 999 : 12 },
        pill ? { backgroundColor: c.hover, width: options.length * 62 + pad * 2 } : { backgroundColor: c.surface, borderWidth: 1, borderColor: c.edge },
      ]}
    >
      {segment > 0 && (
        <Animated.View
          style={[styles.thumb, { left: pad, top: pad, bottom: pad, width: segment, borderRadius: radius, backgroundColor: c.thumb, borderColor: c.edge }, thumb]}
        />
      )}
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          accessibilityRole="button"
          accessibilityState={{ selected: o.value === value }}
          hitSlop={pill ? 6 : 0}
          style={[styles.segment, { height: pill ? 26 : 32 }]}
        >
          <T size={13} weight="medium" color={o.value === value ? c.ink : c.muted}>
            {o.label}
          </T>
        </Pressable>
      ))}
    </View>
  );
}

export function Switch({ value, onChange, label }: { value: boolean; onChange: (next: boolean) => void; label: string }) {
  const c = useColors();
  const x = useSharedValue(value ? 16 : 0);
  useEffect(() => {
    x.set(withTiming(value ? 16 : 0, { duration: 260, easing: EASE }));
  }, [value, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      hitSlop={10}
      style={[styles.switch, { backgroundColor: value ? c.brand : c.dark ? "rgba(123,126,141,0.5)" : "rgba(134,137,150,0.5)" }]}
    >
      <Animated.View style={[styles.knob, knob]} />
    </Pressable>
  );
}

/** A soft panel inside a dialog. */
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.edge }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  iconButton: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  button: { height: 40, paddingHorizontal: 18, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  segmented: { flexDirection: "row" },
  thumb: { position: "absolute", borderWidth: 1, boxShadow: "0px 1px 2px rgba(16,18,40,0.1)" },
  segment: { flex: 1, alignItems: "center", justifyContent: "center" },
  switch: { width: 38, height: 22, borderRadius: 11, padding: 3 },
  knob: { width: 16, height: 16, borderRadius: 8, backgroundColor: "#fff", boxShadow: "0px 1px 2px rgba(0,0,0,0.2)" },
  panel: { borderRadius: 16, borderWidth: 1, padding: 16 },
});

import { LinearGradient } from "expo-linear-gradient";
import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { useColors } from "@/lib/theme";

const HEIGHT = 460;

/** One soft blob of colour that slowly drifts. */
function Blob({
  id,
  color,
  opacity,
  cx,
  cy,
  rx,
  ry,
  drift,
}: {
  id: string;
  color: string;
  opacity: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** Seconds for one swing; 0 keeps it still. */
  drift: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (drift) t.set(withRepeat(withTiming(1, { duration: drift * 500, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [drift, t]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: t.get() * rx * 0.12 }, { translateY: t.get() * ry * 0.08 }, { scale: 1 + t.get() * 0.06 }],
  }));
  return (
    <Animated.View style={[styles.blob, { left: cx - rx, top: cy - ry, width: rx * 2, height: ry * 2, opacity }, style]}>
      <Svg width={rx * 2} height={ry * 2}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="0.5" stopColor={color} stopOpacity={0.55} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={rx} cy={ry} rx={rx} ry={ry} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** The pastel wash behind the top of the screen, same as the web app. */
export function Wash() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 900);
  return (
    <View pointerEvents="none" style={styles.wash}>
      <View style={[StyleSheet.absoluteFill, { opacity: c.dark ? 0.3 : 1 }]}>
        <Blob id="blue" color="#aab9f2" opacity={0.85} cx={w * 0.22} cy={138} rx={w * 0.42} ry={300} drift={26} />
        <Blob id="pink" color="#f5cbd6" opacity={0.75} cx={w * 0.82} cy={184} rx={w * 0.37} ry={260} drift={32} />
        <Blob id="violet" color="#eadcf6" opacity={0.65} cx={w * 0.52} cy={207} rx={w * 0.3} ry={210} drift={0} />
      </View>
      {/* Fades the wash into the page. */}
      <LinearGradient
        colors={[c.dark ? "rgba(15,16,20,0)" : "rgba(244,245,249,0)", c.surface]}
        locations={[0.35, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wash: { position: "absolute", left: 0, right: 0, top: 0, height: HEIGHT, overflow: "hidden" },
  blob: { position: "absolute" },
});

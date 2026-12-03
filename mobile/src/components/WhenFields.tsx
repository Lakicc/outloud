import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { timeLabel } from "@shared/format";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useColors } from "@/lib/theme";
import { T } from "./ui";

export interface When {
  due: number | null;
  hasTime: boolean;
}

/** A date or time box that opens the phone's own picker. */
function Field({
  label,
  value,
  mode,
  empty,
  disabled,
  onAdd,
  onPick,
}: {
  label: string;
  value: number | null;
  mode: "date" | "time";
  empty: string;
  disabled?: boolean;
  onAdd: () => void;
  onPick: (date: Date) => void;
}) {
  const c = useColors();
  const text =
    value == null
      ? empty
      : mode === "time"
        ? timeLabel(value)
        : new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <View style={styles.column}>
      <T size={13} weight="medium" color={c.muted}>
        {label}
      </T>
      {value != null && Platform.OS === "ios" ? (
        <View style={[styles.field, styles.picker, { backgroundColor: c.surface, borderColor: c.edge }]}>
          <DateTimePicker
            value={new Date(value)}
            mode={mode}
            display="compact"
            themeVariant={c.dark ? "dark" : "light"}
            accentColor={c.brand}
            onValueChange={(_event, picked) => onPick(picked)}
          />
        </View>
      ) : (
        <Pressable
          disabled={disabled}
          onPress={() => {
            if (value == null) onAdd();
            else if (Platform.OS === "android") {
              DateTimePickerAndroid.open({ value: new Date(value), mode, onValueChange: (_event, picked) => onPick(picked) });
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${text}`}
          style={[styles.field, { backgroundColor: c.surface, borderColor: c.edge }, disabled && { opacity: 0.5 }]}
        >
          <T size={15} color={value == null ? c.muted : c.ink} numberOfLines={1}>
            {text}
          </T>
        </Pressable>
      )}
    </View>
  );
}

/** Date and time, side by side. */
export function WhenFields({ due, hasTime, onChange }: When & { onChange: (next: When) => void }) {
  const c = useColors();

  const pickDate = (picked: Date) => {
    const next = new Date(due ?? picked);
    next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
    if (!hasTime) next.setHours(0, 0, 0, 0);
    onChange({ due: next.getTime(), hasTime });
  };

  const withTime = (hours: number, minutes: number) => {
    const next = new Date(due ?? Date.now());
    next.setHours(hours, minutes, 0, 0);
    onChange({ due: next.getTime(), hasTime: true });
  };

  return (
    <View style={{ gap: 8 }}>
      <View style={styles.pair}>
        <Field label="Date" mode="date" value={due} empty="Add date" onAdd={() => pickDate(new Date())} onPick={pickDate} />
        <Field
          label="Time"
          mode="time"
          value={hasTime ? due : null}
          empty="Add time"
          disabled={due == null}
          onAdd={() => withTime(9, 0)}
          onPick={(d) => withTime(d.getHours(), d.getMinutes())}
        />
      </View>
      {due != null && (
        <View style={styles.clears}>
          <Pressable onPress={() => onChange({ due: null, hasTime: false })} accessibilityRole="button" hitSlop={8}>
            <T size={13} color={c.muted}>
              Clear date
            </T>
          </Pressable>
          {hasTime && (
            <Pressable
              onPress={() => {
                const day = new Date(due);
                day.setHours(0, 0, 0, 0);
                onChange({ due: day.getTime(), hasTime: false });
              }}
              accessibilityRole="button"
              hitSlop={8}
            >
              <T size={13} color={c.muted}>
                Clear time
              </T>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: 12 },
  column: { flex: 1, gap: 6 },
  field: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, justifyContent: "center" },
  picker: { paddingHorizontal: 4, alignItems: "flex-start" },
  clears: { flexDirection: "row", gap: 16 },
});

/**
 * Shared UI primitives.
 *
 * Screens compose these rather than restyling Views, so spacing, surfaces and
 * press feedback stay identical everywhere. The rules they encode live in
 * docs/design-system.md; the ones that matter most here:
 *
 *   - Rows sit on the page, separated by space or a hairline. `Card` is for
 *     the rare block that genuinely is a separate object.
 *   - The primary Button is always ivory. Accent colours mean something
 *     (category, guide, state) and never fill a button.
 *   - Haptics mark a decision, not every touch: medium for committing
 *     something (logging a habit), selection for choosing, nothing for
 *     scrolling or navigating.
 */

import { ReactNode, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeIn,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { color, motion, radius, shadow, space, tint, type } from "../theme";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ─── Text ─────────────────────────────────────────────────────────────────────
type TypeVariant = keyof typeof type;

export function Txt({
  variant = "body",
  c = color.text,
  style,
  children,
  numberOfLines,
  accessibilityRole,
}: {
  variant?: TypeVariant;
  /** Colour. Named `c` because `color` is the imported palette. */
  c?: string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
  accessibilityRole?: "header" | "text";
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      accessibilityRole={accessibilityRole}
      style={[type[variant] as TextStyle, { color: c }, style]}
    >
      {children}
    </Text>
  );
}

/** Section label. Sentence case: a quiet heading, not an eyebrow. */
export function Label({ children, c = color.textMuted }: { children: ReactNode; c?: string }) {
  return (
    <Text accessibilityRole="header" style={[type.label as TextStyle, { color: c }]}>
      {children}
    </Text>
  );
}

/** A hairline between rows. Inset to the text column by default. */
export function Divider({ inset = 0 }: { inset?: number }) {
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: color.border,
        marginLeft: inset,
      }}
    />
  );
}

// ─── Surfaces ─────────────────────────────────────────────────────────────────
/**
 * A separate object on the page. Tonal, flat, no border and no shadow. Use
 * sparingly: if removing the card loses nothing, remove it.
 */
export function Card({
  children,
  accent,
  style,
  padded = true,
}: {
  children: ReactNode;
  /** Tints the fill faintly. Only when the colour means something. */
  accent?: string;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  return (
    <View
      style={[
        styles.card,
        padded && { padding: space.xl },
        accent ? { backgroundColor: tint(accent, 0.08) } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Press feedback shared by everything tappable: a small, quick settle. */
function usePressScale(to = 0.98) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    animated,
    onPressIn: () => {
      scale.value = withSpring(to, motion.spring);
    },
    onPressOut: () => {
      scale.value = withSpring(1, motion.spring);
    },
  };
}

/** Card that responds to touch. */
export function PressCard({
  children,
  onPress,
  accent,
  style,
  disabled,
  haptic = "none",
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress: () => void;
  accent?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  haptic?: "light" | "medium" | "none";
  accessibilityLabel?: string;
}) {
  const press = usePressScale();
  return (
    <AnimatedPressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        if (haptic !== "none") {
          void Haptics.impactAsync(
            haptic === "medium"
              ? Haptics.ImpactFeedbackStyle.Medium
              : Haptics.ImpactFeedbackStyle.Light
          );
        }
        onPress();
      }}
      style={[
        styles.card,
        { padding: space.xl },
        accent ? { backgroundColor: tint(accent, 0.08) } : null,
        disabled && { opacity: 0.45 },
        press.animated,
        style,
      ]}
    >
      {children}
    </AnimatedPressable>
  );
}

/**
 * A tappable list row that sits on the page: no container, a hairline below.
 * The workhorse for settings, lists and "go somewhere" links.
 */
export function Row({
  title,
  detail,
  leading,
  trailing,
  onPress,
  divider = true,
  accessibilityLabel,
}: {
  title: string;
  detail?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  divider?: boolean;
  accessibilityLabel?: string;
}) {
  const body = (
    <View style={styles.row}>
      {leading}
      <View style={{ flex: 1 }}>
        <Txt variant="body">{title}</Txt>
        {detail ? (
          <Txt variant="small" c={color.textMuted} style={{ marginTop: 2 }}>
            {detail}
          </Txt>
        ) : null}
      </View>
      {trailing ??
        (onPress ? <Ionicons name="chevron-forward" size={16} color={color.textFaint} /> : null)}
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? title}
          style={({ pressed }) => [pressed && { opacity: 0.55 }]}
        >
          {body}
        </Pressable>
      ) : (
        body
      )}
      {divider ? <Divider /> : null}
    </View>
  );
}

// ─── Actions ──────────────────────────────────────────────────────────────────
export function Button({
  label,
  onPress,
  variant = "primary",
  accent,
  icon,
  loading,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  /**
   * primary   ivory fill — the one thing to do on this screen
   * secondary hairline outline — an equal alternative
   * ghost     text only — a lesser alternative
   */
  variant?: "primary" | "secondary" | "ghost";
  /** Text colour for secondary and ghost. Never fills a button. */
  accent?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const press = usePressScale(0.97);
  const isOff = disabled || loading;
  const ink =
    variant === "primary" ? color.onInk : variant === "ghost" ? (accent ?? color.text) : color.text;

  return (
    <AnimatedPressable
      disabled={isOff}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isOff, busy: !!loading }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        if (variant === "primary") {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
        onPress();
      }}
      style={[
        styles.btn,
        variant === "primary" && { backgroundColor: color.ink },
        variant === "secondary" && {
          borderWidth: 1,
          borderColor: color.borderStrong,
        },
        variant === "ghost" && { minHeight: 44, paddingHorizontal: space.md },
        isOff && { opacity: 0.4 },
        press.animated,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={ink} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={ink} /> : null}
          <Text style={[type.bodyStrong as TextStyle, { color: ink }]}>{label}</Text>
        </>
      )}
    </AnimatedPressable>
  );
}

/** An inline text action inside a paragraph or a block. No arrow glyphs. */
export function TextLink({
  label,
  onPress,
  c = color.text,
  muted,
}: {
  label: string;
  onPress: () => void;
  c?: string;
  muted?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={10}
      style={({ pressed }) => [pressed && { opacity: 0.5 }]}
    >
      <Text
        style={[
          type.small as TextStyle,
          {
            color: muted ? color.textMuted : c,
            fontWeight: muted ? "400" : "600",
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// ─── Chip ─────────────────────────────────────────────────────────────────────
/** A choice among several. Not a pill: a small, squared tag. */
export function Chip({
  label,
  accent = color.text,
  selected,
  onPress,
  icon,
}: {
  label: string;
  accent?: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const content = (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: selected ? tint(accent, 0.16) : color.surfaceAlt,
        },
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={selected ? accent : color.textMuted} /> : null}
      <Text
        style={[
          type.small as TextStyle,
          { color: selected ? accent : color.textMuted, fontWeight: selected ? "600" : "400" },
        ]}
      >
        {label}
      </Text>
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
    >
      {content}
    </Pressable>
  );
}

// ─── Text input ───────────────────────────────────────────────────────────────
/**
 * Labelled text field.
 *
 * The mic on the user's own keyboard is the dictation path throughout the app,
 * which is why multiline fields are generous — a spoken journal entry arrives
 * as one long run of text and shouldn't be fought by the field it lands in.
 */
export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  maxLength,
  accent = color.text,
  autoFocus,
  hint,
  quiet,
}: {
  label: string;
  value: string;
  onChangeText: (next: string) => void;
  placeholder?: string;
  multiline?: boolean;
  maxLength?: number;
  accent?: string;
  autoFocus?: boolean;
  hint?: string;
  /** The heading above already asks the question: keep the label for screen readers only. */
  quiet?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const counting = Boolean(maxLength && value.length > maxLength * 0.75);

  return (
    <View style={{ gap: space.sm }}>
      {!quiet || counting ? (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {quiet ? null : <Label>{label}</Label>}
          <View style={{ flex: 1 }} />
          {counting ? (
            <Txt variant="mono" c={color.textFaint}>
              {value.length}/{maxLength}
            </Txt>
          ) : null}
        </View>
      ) : null}

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={color.textFaint}
        multiline={multiline}
        maxLength={maxLength}
        autoFocus={autoFocus}
        accessibilityLabel={label}
        selectionColor={accent}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoCapitalize={multiline ? "sentences" : "none"}
        textAlignVertical={multiline ? "top" : "center"}
        style={[
          type.body as TextStyle,
          styles.input,
          focused && { borderColor: color.borderStrong },
          { minHeight: multiline ? 120 : 50 },
        ]}
      />

      {hint ? (
        <Txt variant="small" c={color.textFaint}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

// ─── Scale ────────────────────────────────────────────────────────────────────
/**
 * A 1–10 picker rendered as ten bars.
 *
 * Bars rather than a slider: a slider invites a value nobody meant, and an
 * unset scale stays visibly unset rather than defaulting to the middle.
 */
export function Scale({
  value,
  onChange,
  accent,
  lowLabel,
  highLabel,
}: {
  value: number | null;
  onChange: (next: number) => void;
  accent: string;
  lowLabel: string;
  highLabel: string;
}) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
          const active = value !== null && n <= value;
          return (
            <Pressable
              key={n}
              accessibilityRole="adjustable"
              accessibilityLabel={`${n} out of 10`}
              accessibilityState={{ selected: value === n }}
              onPress={() => {
                void Haptics.selectionAsync();
                onChange(n);
              }}
              style={{ flex: 1, paddingVertical: space.sm }}
            >
              <View
                style={{
                  height: 28 + n * 1.6,
                  alignSelf: "stretch",
                  marginTop: "auto",
                  borderRadius: 3,
                  backgroundColor: active ? accent : color.surfaceAlt,
                }}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Txt variant="small" c={color.textFaint}>
          {lowLabel}
        </Txt>
        <View style={{ flex: 1, alignItems: "center" }}>
          {value !== null ? (
            <Txt variant="small" c={color.text} style={{ fontWeight: "600" }}>
              {value}
            </Txt>
          ) : null}
        </View>
        <Txt variant="small" c={color.textFaint}>
          {highLabel}
        </Txt>
      </View>
    </View>
  );
}

/**
 * A small factual status: "Beta", "Connected". Only when it changes what the
 * person can expect — never as decoration.
 */
export function Badge({ label, accent }: { label: string; accent: string }) {
  return (
    <View
      style={{
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        backgroundColor: tint(accent, 0.14),
      }}
    >
      <Txt variant="mono" c={accent}>
        {label}
      </Txt>
    </View>
  );
}

// ─── Screen scaffolding ───────────────────────────────────────────────────────
/** Large serif title, the way a native large-title header reads. */
export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        {subtitle ? (
          <Txt variant="small" c={color.textMuted} style={{ marginBottom: space.xs }}>
            {subtitle}
          </Txt>
        ) : null}
        <Txt variant="display" accessibilityRole="header">
          {title}
        </Txt>
      </View>
      {right}
    </View>
  );
}

export function SectionTitle({
  children,
  accent,
  style,
}: {
  children: ReactNode;
  accent?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ marginBottom: space.md, marginTop: space.xxl }, style]}>
      <Label c={accent ?? color.textMuted}>{children}</Label>
    </View>
  );
}

/** Empty / zero-data state. Honest, plain, and on the page — not boxed. */
export function EmptyState({
  icon,
  title,
  body,
  accent = color.textMuted,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  accent?: string;
}) {
  return (
    <View style={{ alignItems: "flex-start", paddingVertical: space.xl, gap: space.sm }}>
      <Ionicons name={icon} size={22} color={accent} />
      <Txt variant="heading">{title}</Txt>
      <Txt variant="small" c={color.textMuted} style={{ maxWidth: 300 }}>
        {body}
      </Txt>
    </View>
  );
}

/**
 * Retired: the aurora wash was decoration. Kept as a no-op so any screen not
 * yet cleaned up still compiles; new code must not use it.
 *
 * @deprecated
 */
export function AuroraBackdrop(_props: { accent?: string }) {
  return null;
}

/** Three-dot typing indicator. */
export function TypingDots({ accent }: { accent: string }) {
  return (
    <View
      style={{ flexDirection: "row", gap: 5, alignItems: "center" }}
      accessibilityLabel="Writing a reply"
    >
      {[0, 1, 2].map((i) => (
        <Dot key={i} accent={accent} delay={i * 160} />
      ))}
    </View>
  );
}

function Dot({ accent, delay }: { accent: string; delay: number }) {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(1, { duration: 420 }), withTiming(0.3, { duration: 420 })),
        -1,
        false
      )
    );
  }, [delay, opacity]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[{ width: 6, height: 6, borderRadius: 3, backgroundColor: accent }, animated]}
    />
  );
}

// ─── Navigation ───────────────────────────────────────────────────────────────
/**
 * Bottom inset for scrollable tab screens. On iOS the tab bar floats over the
 * content (so it can blur what's beneath), which means the last row needs
 * this much room to scroll clear of it.
 */
export const TAB_BAR_CLEARANCE = Platform.OS === "ios" ? 120 : space.xxxl;

/** Back control for screens that draw their own header. A chevron, not a pill. */
export function BackButton({ onPress, label }: { onPress?: () => void; label?: string }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? "Back"}
      hitSlop={12}
      onPress={() => {
        if (onPress) onPress();
        else if (router.canGoBack()) router.back();
        else router.replace("/(tabs)" as never);
      }}
      style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.5 }]}
    >
      <Ionicons name="chevron-back" size={24} color={color.text} />
      {label ? <Txt variant="body">{label}</Txt> : null}
    </Pressable>
  );
}

// ─── Bottom sheet ─────────────────────────────────────────────────────────────
/**
 * A native-feeling bottom sheet: slides up, follows the finger, and dismisses
 * on a downward flick, a tap on the scrim, or the system back gesture.
 */
export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useSharedValue(height);

  useEffect(() => {
    y.value = visible ? withSpring(0, motion.springSoft) : height;
  }, [visible, height, y]);

  const close = () => {
    y.value = withTiming(height, { duration: motion.normal }, () => runOnJS(onClose)());
  };

  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((e) => {
      // Follows the finger down; resists going up past its resting place.
      y.value = e.translationY > 0 ? e.translationY : e.translationY * 0.15;
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        y.value = withTiming(height, { duration: motion.fast }, () => runOnJS(onClose)());
      } else {
        y.value = withSpring(0, motion.spring);
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      {/* Modals render outside the app's root view, so gestures need their own. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
      <Pressable style={styles.scrim} onPress={close} accessibilityLabel="Close" />
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[styles.sheet, { paddingBottom: insets.bottom + space.xl }, sheetStyle]}
          accessibilityViewIsModal
        >
          <View style={styles.grabber} />
          {title ? (
            <Txt variant="title" style={{ marginBottom: space.lg }}>
              {title}
            </Txt>
          ) : null}
          {children}
        </Animated.View>
      </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

// ─── Loading ──────────────────────────────────────────────────────────────────
/** Placeholder block in the shape of what's coming. */
export function Skeleton({
  height = 16,
  width = "100%",
  style,
}: {
  height?: number;
  width?: ViewStyle["width"];
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useSharedValue(0.5);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.9, { duration: 900 }), -1, true);
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[
        { height, width, borderRadius: 4, backgroundColor: color.surfaceAlt },
        animated,
        style,
      ]}
    />
  );
}

/** A row-shaped skeleton, matching Row's rhythm. */
export function SkeletonCard({ lines = 2 }: { lines?: number }) {
  return (
    <View style={{ gap: space.sm, paddingVertical: space.lg }}>
      <Skeleton height={18} width="55%" />
      {Array.from({ length: lines - 1 }, (_, i) => (
        <Skeleton key={i} height={12} width={i === lines - 2 ? "70%" : "100%"} />
      ))}
    </View>
  );
}

// ─── Brand ────────────────────────────────────────────────────────────────────
/** The Kinextion mark: two interlocking rings, the two guides. */
export function BrandMark({ size = 64, animate = true }: { size?: number; animate?: boolean }) {
  const breath = useSharedValue(1);
  useEffect(() => {
    if (!animate) return;
    // Slow enough to read as breathing, not as a loading spinner.
    breath.value = withRepeat(
      withSequence(withTiming(1.04, { duration: 2400 }), withTiming(1, { duration: 2400 })),
      -1,
      false
    );
  }, [animate, breath]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: breath.value }] }));
  const ring = size * 0.62;
  const stroke = Math.max(1.5, size * 0.045);

  return (
    <Animated.View
      style={[{ width: size, height: size, alignItems: "center", justifyContent: "center" }, animated]}
      accessibilityLabel="Kinextion"
    >
      <View style={{ width: ring * 1.45, height: ring }}>
        <View
          style={{
            position: "absolute",
            left: 0,
            width: ring,
            height: ring,
            borderRadius: ring / 2,
            borderWidth: stroke,
            borderColor: color.green,
          }}
        />
        <View
          style={{
            position: "absolute",
            right: 0,
            width: ring,
            height: ring,
            borderRadius: ring / 2,
            borderWidth: stroke,
            borderColor: color.purple,
          }}
        />
      </View>
    </Animated.View>
  );
}

/** Text input with a leading icon and optional reveal toggle — auth forms. */
export function IconField({
  icon,
  value,
  onChangeText,
  placeholder,
  secure,
  accent = color.text,
  inputProps,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  onChangeText: (next: string) => void;
  placeholder: string;
  secure?: boolean;
  accent?: string;
  inputProps?: Omit<TextInputProps, "value" | "onChangeText" | "placeholder" | "secureTextEntry">;
}) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={[styles.iconField, focused && { borderColor: color.borderStrong }]}>
      <Ionicons name={icon} size={18} color={focused ? color.text : color.textFaint} />
      <TextInput
        {...inputProps}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={color.textFaint}
        accessibilityLabel={placeholder}
        secureTextEntry={secure && !revealed}
        selectionColor={accent}
        onFocus={(e) => {
          setFocused(true);
          inputProps?.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          inputProps?.onBlur?.(e);
        }}
        style={[type.body as TextStyle, { flex: 1, color: color.text, paddingVertical: 15 }]}
      />
      {secure ? (
        <Pressable
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={revealed ? "Hide password" : "Show password"}
          onPress={() => setRevealed((r) => !r)}
        >
          <Ionicons
            name={revealed ? "eye-off-outline" : "eye-outline"}
            size={18}
            color={color.textFaint}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Inline error/notice. A tinted line, not a boxed alert. */
export function Notice({
  children,
  accent = color.red,
  icon = "alert-circle-outline",
}: {
  children: ReactNode;
  accent?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      accessibilityRole="alert"
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        gap: space.sm,
        padding: space.md,
        borderRadius: radius.md,
        backgroundColor: tint(accent, 0.1),
      }}
    >
      <Ionicons name={icon} size={16} color={accent} style={{ marginTop: 1 }} />
      <Txt variant="small" c={color.text} style={{ flex: 1 }}>
        {children}
      </Txt>
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    ...shadow.card,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.lg,
    minHeight: 52,
  },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    minHeight: 52,
    paddingHorizontal: space.xxl,
    borderRadius: radius.md,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
  },
  input: {
    color: color.text,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: space.xl,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 2,
    minWidth: 44,
    height: 44,
    marginLeft: -space.sm,
    marginBottom: space.sm,
  },
  iconField: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: radius.md,
  },
  scrim: {
    flex: 1,
    backgroundColor: color.scrim,
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: space.gutter,
    paddingTop: space.sm,
    ...shadow.lifted,
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: color.borderStrong,
    marginBottom: space.lg,
  },
});

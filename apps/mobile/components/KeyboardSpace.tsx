/**
 * Keeps what's inside above the keyboard, under any header. The header's
 * height differs from phone to phone, so this measures where it starts
 * instead of assuming a number.
 */

import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";

export function KeyboardSpace({ children }: { children: ReactNode }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const [top, setTop] = useState(0);
  return (
    <View ref={box} collapsable={false} style={{ flex: 1 }} onLayout={() => box.current?.measureInWindow((_x, y) => setTop(y))}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={Platform.OS === "ios" ? top : 0}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}

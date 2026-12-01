/**
 * Apple Health / Health Connect on You.
 *
 * One row for this phone's health store. With a build that can read it:
 * connect (the phone asks for permission), then it syncs whenever Today
 * opens. Without one yet, it says so plainly rather than showing a button
 * that does nothing.
 */

import { useEffect, useState } from "react";
import { View } from "react-native";
import * as Haptics from "expo-haptics";

import { Row, TextLink, Txt } from "./ui";
import { useApi } from "../hooks/useApi";
import { PHONE_HEALTH, healthSource, readRecentDays } from "../lib/health";
import { color, space } from "../theme";

export function PhoneHealthRow() {
  const api = useApi();
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const readable = healthSource() !== null;

  useEffect(() => {
    if (!PHONE_HEALTH) return;
    api
      .listIntegrations()
      .then((l) =>
        setConnected(l.integrations.some((i) => i.provider === PHONE_HEALTH!.provider && i.status !== "disconnected"))
      )
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!PHONE_HEALTH) return null;
  const { provider, label } = PHONE_HEALTH;

  const connect = async () => {
    const source = healthSource();
    if (!source) return;
    setBusy(true);
    setNote(null);
    try {
      if (!(await source.requestAccess())) {
        setNote(`${label} access is off. You can turn it on in your phone's settings.`);
        return;
      }
      await api.connectDeviceHealth(provider);
      const days = await readRecentDays();
      if (days.length) await api.ingestDeviceHealth(provider, days);
      setConnected(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setNote("Couldn't connect just now. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Row
        title={label}
        detail={
          busy
            ? "Asking your phone"
            : connected && readable
              ? "Connected. Steps and workouts sync when you open Today."
              : readable
                ? "Steps and workouts, read on your phone. No extra account."
                : "Coming in the next app update"
        }
        trailing={readable && !connected && !busy ? <TextLink label="Connect" onPress={() => void connect()} /> : connected ? <ConnectedMark /> : null}
      />
      {note ? (
        <Txt variant="small" c={color.textMuted} style={{ marginTop: space.sm }}>
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

/** Connected: a small dot in green, the colour for "working". */
export function ConnectedMark() {
  return <View accessibilityLabel="Connected" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.green }} />;
}

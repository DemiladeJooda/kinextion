/**
 * Apple Health / Health Connect on You.
 *
 * One row for this phone's health store. With a build that can read it:
 * connect (the phone asks for permission), then it syncs whenever Today
 * opens. Without one yet, it says so plainly rather than showing a button
 * that does nothing.
 */

import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import * as Haptics from "expo-haptics";

import { Divider, Row, TextLink, Txt } from "./ui";
import { useApi } from "../hooks/useApi";
import { PHONE_HEALTH, connectPhoneHealth, healthSource } from "../lib/health";
import { color, space } from "../theme";

export function PhoneHealthRow() {
  const api = useApi();
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const readable = healthSource() !== null;

  useEffect(() => {
    if (!PHONE_HEALTH) return;
    // Connected on the account, and asked on this phone: a new phone starts over.
    Promise.all([api.listIntegrations(), healthSource()?.hasAsked() ?? true])
      .then(([l, asked]) =>
        setConnected(asked && l.integrations.some((i) => i.provider === PHONE_HEALTH!.provider && i.status !== "disconnected"))
      )
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!PHONE_HEALTH) return null;
  const { provider, label } = PHONE_HEALTH;

  const connect = async () => {
    setBusy(true);
    setNote(null);
    try {
      const found = await connectPhoneHealth(api);
      if (found === null) {
        setNote(`${label} access is off. You can turn it on in your phone's settings.`);
        return;
      }
      if (found === 0) setNote(`No readings from the last week. If that's a surprise, check that Kinextion is allowed to read them in ${label}.`);
      setConnected(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setNote("Couldn't connect just now. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    setNote(null);
    try {
      await api.disconnectIntegration(provider);
      setConnected(false);
      setNote(`Disconnected, and what it sent is gone. To take back the permission too, open ${label} on your phone.`);
    } catch {
      setNote("Couldn't disconnect just now. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const manage = () =>
    Alert.alert(label, "Disconnecting also removes the readings it sent.", [
      { text: "Disconnect", style: "destructive", onPress: () => void disconnect() },
      { text: "Cancel", style: "cancel" },
    ]);

  return (
    <View>
      <Row
        title={label}
        divider={false}
        onPress={connected && !busy ? manage : undefined}
        accessibilityLabel={connected ? `${label}, connected. Manage` : undefined}
        detail={
          busy
            ? connected
              ? "Working on it"
              : "Asking your phone"
            : connected && readable
              ? "Connected. Steps, workouts and sleep sync when you open Today."
              : readable
                ? "Steps, workouts and sleep, read on your phone. No extra account."
                : "Coming in the next app update"
        }
        trailing={readable && !connected && !busy ? <TextLink label="Connect" onPress={() => void connect()} /> : connected ? <ConnectedMark /> : null}
      />
      {note ? (
        <Txt variant="small" c={color.textMuted} style={{ marginBottom: space.lg }}>
          {note}
        </Txt>
      ) : null}
      <Divider />
    </View>
  );
}

/** Connected: a small dot in green, the colour for "working". */
export function ConnectedMark() {
  return <View accessibilityLabel="Connected" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.green }} />;
}

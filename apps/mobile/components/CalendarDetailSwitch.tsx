/**
 * The second, separate calendar permission.
 *
 * Connecting a calendar shares only the shape of the day (when it starts, how
 * booked it is, where the gap is). This switch is the step beyond that: the
 * guides may read today's and tomorrow's event titles and times while they
 * answer, so "before your 2pm" or "you're flying Thursday" is possible. Read
 * live, never stored, never who or where. Off until someone turns it on.
 */

import { useEffect, useState } from "react";
import { Switch, View } from "react-native";
import * as Haptics from "expo-haptics";

import { Txt } from "./ui";
import { useApi } from "../hooks/useApi";
import { color, space, tint } from "../theme";

const CALENDARS = new Set(["google_calendar", "outlook_calendar"]);

export function CalendarDetailSwitch() {
  const api = useApi();
  const [on, setOn] = useState(false);
  const [hasCalendar, setHasCalendar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void api
      .getMyProfile()
      .then((me) => setOn(me.profile?.preferences?.calendarDetail === true))
      .catch(() => {});
    void api
      .listIntegrations()
      .then((r) => setHasCalendar(r.integrations.some((i) => CALENDARS.has(i.provider) && i.status === "connected")))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = async (next: boolean) => {
    void Haptics.selectionAsync();
    setOn(next); // optimistic; reverted below if the save fails
    setSaving(true);
    setFailed(false);
    try {
      await api.updateProfile({ preferences: { calendarDetail: next } });
    } catch {
      setOn(!next);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ marginTop: space.lg, gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Txt variant="body" c={hasCalendar ? color.text : color.textMuted}>
            Let your guides see today&apos;s events
          </Txt>
          <Txt variant="small" c={color.textMuted} style={{ marginTop: 2 }}>
            {hasCalendar
              ? "Titles and times for today and tomorrow, read while they answer. Never saved, and never who or where."
              : "Connect a calendar above first."}
          </Txt>
        </View>
        <Switch
          value={on}
          disabled={!hasCalendar || saving}
          onValueChange={(v) => void change(v)}
          accessibilityLabel="Let your guides see today's events"
          trackColor={{ false: color.surfaceAlt, true: tint(color.green, 0.6) }}
          thumbColor={color.text}
          ios_backgroundColor={color.surfaceAlt}
        />
      </View>
      {failed ? (
        <Txt variant="small" c={color.red}>
          That didn&apos;t save. Try again.
        </Txt>
      ) : null}
    </View>
  );
}

/**
 * People you've blocked in the community, and a way to change your mind.
 * Blocking hides their responses and comments from you; they aren't told,
 * and they aren't told when you unblock them either.
 */

import { useCallback, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useFocusEffect } from "expo-router";

import { Button, Row, Txt } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import type { BlockedPerson } from "../../services/community";
import { color, space } from "../../theme";

export default function BlockedScreen() {
  const api = useApi();
  const [people, setPeople] = useState<BlockedPerson[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    api.listBlocks().then(setPeople, () => setFailed(true));
  }, [api]);

  useFocusEffect(load);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["bottom"]}>
      <Stack.Screen options={{ title: "Blocked people" }} />
      <ScrollView contentContainerStyle={{ padding: space.xl, paddingBottom: space.xxxl }}>
        <Txt variant="body" c={color.textMuted}>
          You don&apos;t see responses or comments from anyone here. They aren&apos;t told you blocked them.
        </Txt>
        <View style={{ marginTop: space.xl }}>
          {failed ? (
            <View style={{ gap: space.md }}>
              <Txt variant="small" c={color.textMuted}>
                Couldn&apos;t load this list.
              </Txt>
              <Button label="Try again" variant="secondary" onPress={load} />
            </View>
          ) : people === null ? (
            <Txt variant="small" c={color.textFaint}>
              Loading…
            </Txt>
          ) : people.length === 0 ? (
            <Txt variant="small" c={color.textMuted}>
              Nobody. To block someone, tap ⋯ on their response or comment.
            </Txt>
          ) : (
            people.map((p, i) => (
              <Row
                key={p.userId}
                title={p.displayName ?? "A member"}
                detail={`Blocked ${new Date(p.since).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}
                divider={i < people.length - 1}
                trailing={
                  <Button
                    label="Unblock"
                    variant="secondary"
                    onPress={() =>
                      Alert.alert(`Unblock ${p.displayName ?? "them"}?`, "You'll see their responses and comments again.", [
                        { text: "Cancel", style: "cancel" },
                        {
                          text: "Unblock",
                          onPress: () =>
                            void api.unblock(p.userId).then(
                              () => setPeople((list) => (list ?? []).filter((x) => x.userId !== p.userId)),
                              () => Alert.alert("That didn't go through", "Try again in a moment.")
                            ),
                        },
                      ])
                    }
                  />
                }
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

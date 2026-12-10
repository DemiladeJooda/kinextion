/**
 * A listen the guide offered mid-conversation: two quiet rows under the reply.
 *
 * A show, or playlists, opened in the app they use. "Not now" folds it away.
 * It sits in the thread like a receipt, so it never takes over.
 */

import { useState } from "react";
import { View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { connectTopic, playlistsUrl, showUrl } from "@kinextion/shared";

import { Divider, Row, TextLink } from "./ui";
import { listenWith } from "../lib/listening";
import { color, space } from "../theme";

export function ConnectOffer({ topicId, reason }: { topicId: string; reason?: string }) {
  const [hidden, setHidden] = useState(false);
  const topic = connectTopic(topicId);
  if (!topic || hidden) return null;
  const show = topic.shows[0];
  const opens = <Ionicons name="open-outline" size={16} color={color.textFaint} />;

  return (
    <Animated.View entering={FadeIn.duration(240)} exiting={FadeOut.duration(160)}>
      <Divider />
      <Row
        leading={<Ionicons name="musical-notes-outline" size={18} color={color.teal} />}
        title={`${topic.label} playlists`}
        detail={reason}
        trailing={opens}
        onPress={() => void listenWith((app) => playlistsUrl(topic, app))}
      />
      {show ? (
        <Row
          leading={<Ionicons name="mic-outline" size={18} color={color.teal} />}
          title={show.name}
          detail={show.why}
          trailing={opens}
          onPress={() => void listenWith((app) => showUrl(show, app))}
        />
      ) : null}
      <View style={{ paddingVertical: space.md, alignItems: "flex-start" }}>
        <TextLink label="Not now" muted onPress={() => setHidden(true)} />
      </View>
    </Animated.View>
  );
}

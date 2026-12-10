/**
 * Find a conversation.
 *
 * Every public question from this week, one row each: search for what you want
 * to hear about ("love"), tap a topic, or let it surprise you. A row opens that
 * conversation in the feed, one answer at a time.
 *
 * It's about the conversation, not where it happened, and nothing is ranked by
 * popularity: the order is the same seeded shuffle Discover uses.
 */

import { useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Keyboard, Pressable, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Crypto from "expo-crypto";
import type { DiscoverRow } from "@kinextion/shared";

import { Chip, EmptyState, Txt } from "../../components/ui";
import { VideoCover } from "../../components/VideoCover";
import { PreviewTag, feedHref } from "../../components/CommunityDiscover";
import { TOPICS, matching, useDiscover } from "../../hooks/useDiscover";
import { isPreview } from "../../lib/discover-preview";
import { color, font, radius, space } from "../../theme";

export default function ConversationsScreen() {
  const router = useRouter();
  const seed = useRef(Crypto.randomUUID());
  const rows = useDiscover(seed.current);
  const [query, setQuery] = useState("");

  const shown = useMemo(() => (rows ? matching(rows, query) : []), [rows, query]);
  const open = (row: DiscoverRow) => {
    Keyboard.dismiss();
    router.push(feedHref(row.topic.topicKey) as never);
  };
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/community" as never));

  const surprise = () => {
    if (!rows?.length) return;
    void Haptics.selectionAsync();
    open(rows[Math.floor(Math.random() * rows.length)]!);
  };

  const header = (
    <View style={{ paddingHorizontal: space.xl, paddingBottom: space.lg }}>
      <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} style={{ alignSelf: "flex-start", padding: space.sm, marginLeft: -space.sm, borderRadius: radius.pill }}>
        <Ionicons name="chevron-back" size={22} color={color.text} />
      </Pressable>
      <Txt variant="title" style={{ fontFamily: font.serif, fontSize: 34, lineHeight: 40, marginTop: space.sm }}>
        Conversations
      </Txt>
      <Txt variant="body" c={color.textMuted} style={{ marginTop: space.xs }}>
        What communities talked about this week. Pick a question and hear their answers.
      </Txt>

      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.xl, paddingHorizontal: space.md, height: 46, borderRadius: radius.md, backgroundColor: color.surface }}>
        <Ionicons name="search" size={18} color={color.textFaint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search a topic, like love or rest"
          placeholderTextColor={color.textFaint}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search conversations"
          style={{ flex: 1, color: color.text, fontSize: 16 }}
        />
        {query ? (
          <Pressable onPress={() => setQuery("")} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={color.textFaint} />
          </Pressable>
        ) : null}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.md }}>
        <Chip label="Surprise me" icon="shuffle" accent={color.teal} onPress={surprise} />
        {TOPICS.map((t) => (
          <Chip key={t.label} label={t.label} selected={query.toLowerCase() === t.label.toLowerCase()} onPress={() => setQuery((q) => (q.toLowerCase() === t.label.toLowerCase() ? "" : t.label))} />
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["top", "bottom"]}>
      {!rows ? (
        <>
          {header}
          <ActivityIndicator color={color.textFaint} style={{ marginTop: space.xl }} />
        </>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(r) => `${r.community.slug}-${r.topic.topicKey}`}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: space.section }}
          ListEmptyComponent={
            <View style={{ paddingHorizontal: space.xl }}>
              <EmptyState icon="chatbubbles-outline" title={`Nobody's talked about "${query.trim()}" yet`} body="Try another word, or tap Surprise me." />
            </View>
          }
          renderItem={({ item: row }) => <ConversationRow row={row} onPress={() => open(row)} />}
        />
      )}
    </SafeAreaView>
  );
}

function ConversationRow({ row, onPress }: { row: DiscoverRow; onPress: () => void }) {
  const first = row.responses[0]!;
  const count = row.responses.length;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${row.topic.text}. ${row.community.name}. ${count} answers.`}
      style={({ pressed }) => [{ flexDirection: "row", gap: space.lg, paddingHorizontal: space.xl, paddingVertical: space.md }, pressed && { opacity: 0.7 }]}
    >
      <VideoCover id={first.id} style={{ width: 72, height: 96, borderRadius: radius.md, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="play" size={14} color="#05081A" style={{ marginLeft: 2 }} />
        </View>
      </VideoCover>
      <View style={{ flex: 1, justifyContent: "center", gap: 4 }}>
        <Txt variant="heading" numberOfLines={3} style={{ fontFamily: font.serif, fontSize: 19, lineHeight: 24 }}>
          {row.topic.text}
        </Txt>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Txt variant="small" c={color.textMuted} style={{ flexShrink: 1 }} numberOfLines={1}>
            {`${row.community.name} · ${count} answer${count === 1 ? "" : "s"}`}
          </Txt>
          {isPreview(first.id) ? <PreviewTag /> : null}
        </View>
      </View>
    </Pressable>
  );
}

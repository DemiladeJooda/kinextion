/**
 * kinextion://invite/<token>: someone asked you to help found a community.
 *
 * Shows what the invite is for before anything happens; joining is one tap
 * after that. Signed-out people go through sign-in first (the root layout's
 * guard), and the link brings them back here.
 */

import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

import { BackButton, ScreenHeader } from "../../components/ui";
import { JoinWithInvite } from "../../components/CommunityStart";
import { color, space } from "../../theme";

export default function InviteScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/community" as never));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.xl }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <BackButton onPress={leave} />
        <ScreenHeader title="An invite" />
        <JoinWithInvite initialToken={token} onJoined={() => router.replace("/(tabs)/community" as never)} onCancel={leave} />
      </ScrollView>
    </SafeAreaView>
  );
}

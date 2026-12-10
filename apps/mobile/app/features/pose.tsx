/** Live pose: your outline, joints and angles as you move. No exercise, no judging. */

import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";

import { PoseCamera } from "../../components/pose/PoseCamera";
import { Row, Txt } from "../../components/ui";
import { color, space } from "../../theme";

export default function LivePoseScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["bottom"]}>
      <Stack.Screen options={{ title: "", headerStyle: { backgroundColor: color.bg }, headerShadowVisible: false, headerTintColor: color.text }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxxl }} showsVerticalScrollIndicator={false}>
        <Txt variant="display" accessibilityRole="header">
          Live pose
        </Txt>
        <Txt variant="small" c={color.textMuted} style={{ marginTop: space.xs, marginBottom: space.xl }}>
          Your outline and joint angles as you move. It all happens on your phone.
        </Txt>
        <PoseCamera height={540} />
        <View style={{ marginTop: space.xl }}>
          <Row title="Check an exercise" detail="Counts reps and tells you what to fix." onPress={() => router.push("/features/form" as never)} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Report and block, the same way everywhere.
 *
 * Apple requires a way to flag anything a person or the AI says, and a way
 * to block someone abusive (App Review 1.2). One menu for every response,
 * comment and guide reply:
 *
 *   ⋯ → Report… → why → "Thanks. Block them too?"
 *     → Block {name}
 *
 * Reports go to the team (GET /api/admin/reports). Blocking hides that
 * person's responses and comments from you at once; they aren't told.
 */

import { ActionSheetIOS, Alert, Platform } from "react-native";

export interface Choice<T extends string> {
  value: T;
  label: string;
  destructive?: boolean;
}

/** A short list to pick from: an action sheet on iOS, an alert elsewhere. */
export function choose<T extends string>(title: string, choices: Choice<T>[], message?: string): Promise<T | null> {
  return new Promise((resolve) => {
    if (Platform.OS === "ios") {
      const destructive = choices.map((c, i) => (c.destructive ? i : -1)).filter((i) => i >= 0);
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title,
          message,
          options: [...choices.map((c) => c.label), "Cancel"],
          cancelButtonIndex: choices.length,
          destructiveButtonIndex: destructive.length ? destructive : undefined,
        },
        (i) => resolve(i < choices.length ? choices[i]!.value : null)
      );
      return;
    }
    Alert.alert(
      title,
      message,
      [
        ...choices.map((c) => ({ text: c.label, style: c.destructive ? ("destructive" as const) : ("default" as const), onPress: () => resolve(c.value) })),
        { text: "Cancel", style: "cancel" as const, onPress: () => resolve(null) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) }
    );
  });
}

const PERSON_REASONS: Choice<string>[] = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "hate", label: "Hate or discrimination" },
  { value: "sexual", label: "Sexual content" },
  { value: "self_harm", label: "Self-harm or suicide" },
  { value: "not_genuine", label: "Spam or not genuine" },
  { value: "other", label: "Something else" },
];

const GUIDE_REASONS: Choice<"harmful" | "wrong" | "inappropriate" | "other">[] = [
  { value: "harmful", label: "Harmful or unsafe" },
  { value: "wrong", label: "Wrong or misleading" },
  { value: "inappropriate", label: "Inappropriate" },
  { value: "other", label: "Something else" },
];

const THANKS = "Thanks for telling us. Someone on the Kinextion team reads every report, usually within a day.";

/**
 * The ⋯ menu for something a person in the community said. `report` sends
 * the report (blocking too when asked); `block` blocks without reporting.
 * `onBlocked` runs after either path blocks, so the screen can hide them.
 */
export async function reportOrBlockPerson({
  name,
  report,
  block,
  onBlocked,
}: {
  name: string | null;
  report: (input: { reason: string; block?: boolean }) => Promise<unknown>;
  block: () => Promise<unknown>;
  onBlocked?: () => void;
}): Promise<void> {
  const who = name ?? "this person";
  const action = await choose("", [
    { value: "report", label: "Report…" },
    { value: "block", label: `Block ${who}`, destructive: true },
  ]);
  if (!action) return;

  try {
    if (action === "block") {
      const sure = await choose(`Block ${who}?`, [{ value: "yes", label: "Block", destructive: true }], "You won't see their responses or comments any more. They won't be told.");
      if (!sure) return;
      await block();
      onBlocked?.();
      return;
    }

    const reason = await choose("Why are you reporting this?", PERSON_REASONS);
    if (!reason) return;
    await report({ reason });
    const also = await choose(THANKS, [{ value: "block", label: `Also block ${who}`, destructive: true }, { value: "done", label: "Done" }]);
    if (also === "block") {
      await block();
      onBlocked?.();
    }
  } catch {
    Alert.alert("That didn't go through", "Check your connection and try again.");
  }
}

/** Report something a guide said. */
export async function reportGuideReply(send: (reason: "harmful" | "wrong" | "inappropriate" | "other") => Promise<unknown>): Promise<void> {
  const reason = await choose("What's wrong with this reply?", GUIDE_REASONS);
  if (!reason) return;
  try {
    await send(reason);
    Alert.alert(
      "Reported",
      reason === "harmful" ? `${THANKS} If you're not safe right now, call or text 988 in the US, or your local emergency number.` : THANKS
    );
  } catch {
    Alert.alert("That didn't go through", "Check your connection and try again.");
  }
}

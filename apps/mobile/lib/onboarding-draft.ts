/**
 * Setup's answers so far, kept on this phone, so a closed app or a flat
 * battery doesn't cost someone ten minutes of honest answers. Held in the
 * phone's encrypted store because the answers are personal, tied to the
 * account that gave them, and deleted the moment setup finishes.
 */

import * as SecureStore from "expo-secure-store";

const KEY = "kx_onboarding_draft";
/** After this long it's kinder to start fresh than to resume. */
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

interface Saved<T> {
  userId: string;
  at: number;
  answers: T;
}

export async function loadDraft<T>(userId: string): Promise<T | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Saved<T>;
    if (saved.userId === userId && Date.now() - saved.at < KEEP_MS) return saved.answers;
    await clearDraft();
  } catch {
    // Unreadable: setup starts from the top, as it would without a draft.
  }
  return null;
}

export async function saveDraft<T>(userId: string, answers: T) {
  const saved: Saved<T> = { userId, at: Date.now(), answers };
  await SecureStore.setItemAsync(KEY, JSON.stringify(saved)).catch(() => undefined);
}

export async function clearDraft() {
  await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
}

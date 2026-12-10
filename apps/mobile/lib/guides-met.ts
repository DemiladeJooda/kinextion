/**
 * Whether a guide has introduced themselves on this phone. Meeting them in
 * setup counts, so the first chat carries on instead of saying hello again.
 */

import * as SecureStore from "expo-secure-store";

const key = (guide: string) => `chat.met.${guide}`;

export const hasMet = async (guide: string) => Boolean(await SecureStore.getItemAsync(key(guide)));

export const markMet = (guide: string) => void SecureStore.setItemAsync(key(guide), "1").catch(() => {});

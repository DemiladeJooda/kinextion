/**
 * Kinextion's public pages: the privacy policy and terms the App Store and
 * the sign-up screen point to. They live on the website, so the address is
 * the site's (EXPO_PUBLIC_SITE_URL, set per build in eas.json).
 */

import * as WebBrowser from "expo-web-browser";

export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL?.trim() || "https://kinextion.com").replace(/\/$/, "");

export const LINKS = {
  privacy: `${SITE_URL}/privacy`,
  terms: `${SITE_URL}/terms`,
} as const;

/** Opens one of the site's pages in an in-app browser sheet. */
export function openPage(url: string): void {
  void WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => {});
}

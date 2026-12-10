import { describe, expect, it } from "vitest";
import { CONNECT_FALLBACK, CONNECT_TOPICS, connectTopic, connectTopicsFor, playlistLink, playlistsUrl, showUrl, spotifyAppLink } from "./index";

const ids = (working: string[], limit?: number) => connectTopicsFor(working, limit).map((m) => m.topic.id);

describe("connectTopicsFor", () => {
  it("matches habits and goals in the person's own words", () => {
    expect(ids(["Morning run"])).toEqual(["running"]);
    expect(ids(["I want to run three mornings a week and feel less wired at night."])).toContain("running");
    expect(ids(["Couch to 5k"])).toEqual(["running"]);
  });

  it("doesn't find a goal inside another word", () => {
    expect(ids(["Brunch with mum", "Bake bread", "Set a reminder", "Training the dog", "Window cleaning"])).toEqual(["habits"]);
  });

  it("says which habit it's there for", () => {
    const [first] = connectTopicsFor(["Drink water", "Evening walk"]);
    expect(first).toMatchObject({ because: "Evening walk" });
  });

  it("puts the goal they work on most first, and keeps it short", () => {
    expect(ids(["Sleep by 11", "Bedtime stretch", "Lift weights"])[0]).toBe("sleep");
    expect(ids(["run", "lift", "sleep", "focus", "meditate"], 2)).toHaveLength(2);
  });

  it("has something for someone new", () => {
    expect(connectTopicsFor([])).toEqual([{ topic: CONNECT_FALLBACK, because: null }]);
    expect(connectTopic("habits")).toBe(CONNECT_FALLBACK);
  });
});

describe("links out", () => {
  const running = CONNECT_TOPICS[0];

  it("opens the app they listen with", () => {
    expect(showUrl(running.shows[0], "apple")).toBe("https://podcasts.apple.com/podcast/id593751261");
    expect(showUrl(running.shows[0], "spotify")).toBe(`https://open.spotify.com/search/results/${encodeURIComponent(running.shows[0].name)}`);
    expect(playlistsUrl(running, "spotify")).toBe("https://open.spotify.com/search/results/running%20playlist");
    expect(spotifyAppLink(playlistsUrl(running, "spotify"))).toBe("spotify:search:running%20playlist");
    expect(spotifyAppLink("https://open.spotify.com/playlist/37i9dQZF1DX0")).toBeNull();
    expect(playlistsUrl(running, "apple")).toBe("https://music.apple.com/search?term=running");
    expect(playlistsUrl(running, "youtube")).toContain("q=running%20playlist");
  });
});

describe("playlistLink", () => {
  it("takes a playlist from any of the three apps and drops the tracking", () => {
    expect(playlistLink("https://open.spotify.com/playlist/37i9dQZF1DX0?si=abc123")).toBe("https://open.spotify.com/playlist/37i9dQZF1DX0");
    expect(playlistLink("Listen to this https://music.apple.com/gb/playlist/run/pl.u-abc?ls=1")).toBe("https://music.apple.com/gb/playlist/run/pl.u-abc");
    expect(playlistLink("https://music.youtube.com/playlist?list=PLx_1-2&si=zz")).toBe("https://music.youtube.com/playlist?list=PLx_1-2");
  });

  it("refuses everything else", () => {
    for (const bad of [
      "my running mix",
      "http://open.spotify.com/playlist/abc",
      "https://open.spotify.com.evil.com/playlist/abc",
      "https://evil.com/open.spotify.com/playlist/abc",
      "https://open.spotify.com@evil.com/playlist/abc",
      "https://open.spotify.com/user/someone",
      "https://music.youtube.com/playlist",
      "javascript:alert(1)",
    ]) {
      expect(playlistLink(bad)).toBeNull();
    }
  });
});

/**
 * How Clerk's sign-in and sign-up look.
 *
 * These are the variable names Clerk 7 reads. The older ones (`colorText`,
 * `colorTextSecondary`, `colorInputBackground`) are ignored, which left dark
 * text on the dark card.
 */
export const clerkAppearance = {
  variables: {
    colorPrimary: "#00C47A",
    colorPrimaryForeground: "#04140D",
    colorBackground: "#0B1220",
    colorForeground: "#F4F7FA",
    colorMuted: "#111A2B",
    colorMutedForeground: "#A9B4C4",
    colorNeutral: "#FFFFFF",
    colorInput: "#141E31",
    colorInputForeground: "#F4F7FA",
    colorRing: "#0ABAB5",
    colorDanger: "#FCA5A5",
    borderRadius: "12px",
  },
};

/** Says Kinextion whatever the Clerk application happens to be called. */
export const clerkWords = {
  signIn: { start: { title: "Welcome back", subtitle: "Sign in to Kinextion" } },
  signUp: { start: { title: "Join Kinextion", subtitle: "A few details and you're in" } },
};

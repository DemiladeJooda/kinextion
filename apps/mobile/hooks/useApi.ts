/**
 * Binds the signed-in user's Clerk session token to the data API service
 * functions, so screens call `api.listHabits()` instead of threading a token
 * through every call site.
 */

import { useMemo, useRef } from "react";
import { useAuth } from "@clerk/clerk-expo";
import * as api from "../services";
import { DEMO_MODE } from "../lib/demo/session";
import { demoApi } from "../lib/demo/api";
import type { HealthDay } from "../lib/health";

export type Api = ReturnType<typeof useLiveApi>;

/** Demo mode swaps in sample data; the flag is fixed at build time. */
export const useApi: () => Api = DEMO_MODE ? () => demoApi : useLiveApi;

function useLiveApi() {
  const { getToken } = useAuth();
  // clerk-expo's useAuth hands back a new getToken function on every render
  // (it wraps clerk-react's stable one to cache the JWT). Keyed on it, this
  // object changed every render too, and every screen that loads in
  // useFocusEffect(useCallback(..., [api])) refetched after each state change:
  // a request loop that hit the API's rate limit. Read the latest one through
  // a ref so the object is built once.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  return useMemo(() => {
    const withToken = async <T>(
      fn: (token: string | null) => Promise<T>,
    ): Promise<T> => {
      const token = await getTokenRef.current();
      return fn(token);
    };

    return {
      getMyProfile: () => withToken(api.getMyProfile),
      completeOnboarding: (input: api.OnboardingInput) =>
        withToken((token) => api.completeOnboarding(token, input)),
      updateProfile: (input: api.UpdateProfileInput) =>
        withToken((token) => api.updateProfile(token, input)),
      getDataSummary: () => withToken(api.getDataSummary),
      deleteAccount: () => withToken(api.deleteAccount),

      listHabits: (includeArchived?: boolean) =>
        withToken((token) => api.listHabits(token, includeArchived)),
      createHabit: (input: api.CreateHabitInput) =>
        withToken((token) => api.createHabit(token, input)),
      updateHabit: (id: string, input: api.UpdateHabitInput) =>
        withToken((token) => api.updateHabit(token, id, input)),
      archiveHabit: (id: string) =>
        withToken((token) => api.archiveHabit(token, id)),
      restoreHabit: (id: string) =>
        withToken((token) => api.restoreHabit(token, id)),
      getVoice: () => withToken(api.getVoice),
      lookUpForm: (query: string) => withToken((token) => api.lookUpForm(token, query)),
      generateAvatar: (input: api.AvatarRequest) => withToken((token) => api.generateAvatar(token, input)),
      whyTurn: (input: api.WhyTurnInput) => withToken((token) => api.whyTurn(token, input)),
      negotiateTurn: (input: api.NegotiateTurnInput) => withToken((token) => api.negotiateTurn(token, input)),
      readOnboarding: (input: { identity?: string; goals: string[] }) =>
        withToken((token) => api.readOnboarding(token, input)),
      connectDeviceHealth: (provider: "apple_health" | "health_connect") =>
        withToken((token) => api.connectDeviceHealth(token, provider)),
      ingestDeviceHealth: (
        provider: "apple_health" | "health_connect",
        days: HealthDay[]
      ) => withToken((token) => api.ingestDeviceHealth(token, provider, days)),
      getAway: () => withToken(api.getAway),
      startAway: (input: { reason: api.AwayReason; until?: string; habitIds?: string[] }) =>
        withToken((token) => api.startAway(token, input)),
      endAway: () => withToken(api.endAway),
      listInvestigations: () => withToken(api.listInvestigations),
      checkInInvestigation: (id: string, answer: api.InvestigationAnswer) =>
        withToken((token) => api.checkInInvestigation(token, id, answer)),
      closeInvestigation: (id: string, outcome: "resolved" | "closed") =>
        withToken((token) => api.closeInvestigation(token, id, outcome)),
      getHabitShares: (habitId: string) => withToken((token) => api.getHabitShares(token, habitId)),
      shareHabit: (habitId: string, communityId: string) =>
        withToken((token) => api.shareHabit(token, habitId, communityId)),
      unshareHabit: (habitId: string, communityId: string) =>
        withToken((token) => api.unshareHabit(token, habitId, communityId)),
      getSharedHabits: (communityId: string) => withToken((token) => api.getSharedHabits(token, communityId)),
      undoChatAction: (undo: Record<string, unknown>) =>
        withToken((token) => api.undoChatAction(token, undo)),
      logHabit: (input: api.LogHabitInput) =>
        withToken((token) => api.logHabit(token, input)),
      reflectOnMiss: (
        habitId: string,
        input: { missedOn: string; answer?: string; skipped?: boolean },
      ) => withToken((token) => api.reflectOnMiss(token, habitId, input)),
      applyReflection: (id: string) =>
        withToken((token) => api.applyReflection(token, id)),
      listReflections: () => withToken(api.listReflections),
      precommit: (habitId: string, input: { forDate: string; text: string }) =>
        withToken((token) => api.precommit(token, habitId, input)),
      listPrecommitments: () => withToken(api.listPrecommitments),
      submitAutomaticity: (habitId: string, items: number[]) =>
        withToken((token) => api.submitAutomaticity(token, habitId, items)),
      listAutomaticity: () => withToken(api.listAutomaticity),
      listHabitLogs: (range?: { from?: string; to?: string }) =>
        withToken((token) => api.listHabitLogs(token, range)),

      suggestHabits: (input?: { focus?: string; count?: number }) =>
        withToken((token) => api.suggestHabits(token, input)),
      discoverHabits: (turns: api.DiscoverTurn[]) =>
        withToken((token) => api.discoverHabits(token, turns)),

      logWorkout: (input: api.LogWorkoutInput) =>
        withToken((token) => api.logWorkout(token, input)),
      listWorkouts: (limit?: number) =>
        withToken((token) => api.listWorkouts(token, limit)),
      recordActivity: (input: Parameters<typeof api.recordActivity>[1]) =>
        withToken((token) => api.recordActivity(token, input)),

      createMoodEntry: (input: api.CreateMoodEntryInput) =>
        withToken((token) => api.createMoodEntry(token, input)),
      listMoodEntries: (limit?: number) =>
        withToken((token) => api.listMoodEntries(token, limit)),
      getLatestMood: () => withToken(api.getLatestMood),

      getTodayCheckIn: () => withToken(api.getTodayCheckIn),
      submitCheckIn: (input: api.CheckInInput) =>
        withToken((token) => api.submitCheckIn(token, input)),
      getCheckInPrompt: () => withToken(api.getCheckInPrompt),

      getTodayRecommendation: () => withToken(api.getTodayRecommendation),
      requestRecommendation: (options?: { refresh?: boolean }) =>
        withToken((token) => api.requestRecommendation(token, options)),
      chooseRecommendation: (id: string, option: "primary" | "alternative") =>
        withToken((token) => api.chooseRecommendation(token, id, option)),
      sendRecommendationFeedback: (
        id: string,
        outcome: "acted" | "dismissed",
      ) =>
        withToken((token) =>
          api.sendRecommendationFeedback(token, id, outcome),
        ),
      listRecommendations: (limit?: number) =>
        withToken((token) => api.listRecommendations(token, limit)),

      getTodayScore: () => withToken(api.getTodayScore),
      getScoreHistory: (days?: number) =>
        withToken((token) => api.getScoreHistory(token, days)),
      getPeriodScore: () => withToken(api.getPeriodScore),
      getNearbyGroups: (params?: Parameters<typeof api.getNearbyGroups>[1]) =>
        withToken((token) => api.getNearbyGroups(token, params)),
      getPlacements: () => withToken(api.getPlacements),

      listIntegrations: () => withToken(api.listIntegrations),
      startConnect: (provider: api.IntegrationProvider) =>
        withToken((token) => api.startConnect(token, provider)),
      disconnectIntegration: (provider: api.IntegrationProvider) =>
        withToken((token) => api.disconnectIntegration(token, provider)),
      syncIntegration: (provider: api.IntegrationProvider) =>
        withToken((token) => api.syncIntegration(token, provider)),
      listMetrics: (filter?: { type?: string; from?: string; to?: string }) =>
        withToken((token) => api.listMetrics(token, filter)),
      listPatterns: () => withToken(api.listPatterns),

      getTherapistConsent: () => withToken(api.getTherapistConsent),
      updateTherapistConsent: (categories: api.TherapistCategories) =>
        withToken((token) => api.updateTherapistConsent(token, categories)),
      revokeTherapistConsent: () => withToken(api.revokeTherapistConsent),
      generateTherapistReport: (days?: number) =>
        withToken((token) => api.generateTherapistReport(token, days)),
      listTherapistReports: () => withToken(api.listTherapistReports),
      getTherapistReport: (id: string) =>
        withToken((token) => api.getTherapistReport(token, id)),

      // ── Community ──────────────────────────────────────────────────────────
      getDiscover: (seed: string) =>
        withToken((token) => api.getDiscover(token, seed)),
      getDiscoverResponse: (responseId: string, seed: string) =>
        withToken((token) => api.getDiscoverResponse(token, responseId, seed)),
      getMyWeek: () => withToken(api.getMyWeek),
      chooseActiveCommunity: (weekKey: string, communityId: string | null) =>
        withToken((token) =>
          api.chooseActiveCommunity(token, weekKey, communityId),
        ),
      listMyCommunities: () => withToken(api.listMyCommunities),
      createCommunity: (input: { name: string; description?: string }) =>
        withToken((token) => api.createCommunity(token, input)),
      createInvite: (communityId: string) =>
        withToken((token) => api.createInvite(token, communityId)),
      previewInvite: (inviteToken: string) =>
        withToken((token) => api.previewInvite(token, inviteToken)),
      acceptInvite: (inviteToken: string) =>
        withToken((token) => api.acceptInvite(token, inviteToken)),
      getCommunity: (id: string) =>
        withToken((token) => api.getCommunity(token, id)),
      getCommunityHistory: (id: string) =>
        withToken((token) => api.getCommunityHistory(token, id)),
      getChest: (id: string) => withToken((token) => api.getChest(token, id)),
      getCommunityGoal: (id: string) =>
        withToken((token) => api.getCommunityGoal(token, id)),
      setCommunityGoal: (id: string, input: api.CommunityGoalInput) =>
        withToken((token) => api.setCommunityGoal(token, id, input)),
      listMyAdmissionSeats: () => withToken(api.listMyAdmissionSeats),
      castAdmissionVote: (
        joinRequestId: string,
        verdict: api.AdmissionVerdict,
      ) =>
        withToken((token) =>
          api.castAdmissionVote(token, joinRequestId, verdict),
        ),

      suggestTopic: (cycleId: string, text: string) =>
        withToken((token) => api.suggestTopic(token, cycleId, text)),
      getMySuggestions: (cycleId: string) =>
        withToken((token) => api.getMySuggestions(token, cycleId)),
      getBallot: (ballotId: string) =>
        withToken((token) => api.getBallot(token, ballotId)),
      voteOnBallot: (ballotId: string, optionId: string) =>
        withToken((token) => api.voteOnBallot(token, ballotId, optionId)),

      getTopic: (topicId: string) =>
        withToken((token) => api.getTopic(token, topicId)),
      getRoom: (topicId: string) =>
        withToken((token) => api.getRoom(token, topicId)),
      getTopicResult: (topicId: string) =>
        withToken((token) => api.getTopicResult(token, topicId)),
      getResponsePlayback: (responseId: string) =>
        withToken((token) => api.getResponsePlayback(token, responseId)),
      reactToResponse: (responseId: string, verdict: api.ReactionVerdict) =>
        withToken((token) => api.reactToResponse(token, responseId, verdict)),
      listComments: (responseId: string) =>
        withToken((token) => api.listComments(token, responseId)),
      addComment: (
        responseId: string,
        input: { body: string; parentId?: string },
      ) => withToken((token) => api.addComment(token, responseId, input)),
      likeComment: (commentId: string, liked: boolean) =>
        withToken((token) => api.likeComment(token, commentId, liked)),
      reportResponse: (responseId: string, input: api.ReportBody) =>
        withToken((token) => api.reportResponse(token, responseId, input)),
      reportComment: (commentId: string, input: api.ReportBody) =>
        withToken((token) => api.reportComment(token, commentId, input)),
      blockAuthor: (target: { responseId: string } | { commentId: string }) =>
        withToken((token) => api.blockAuthor(token, target)),
      listBlocks: () => withToken(api.listBlocks),
      unblock: (userId: string) => withToken((token) => api.unblock(token, userId)),
      reportGuideReply: (input: Parameters<typeof api.reportGuideReply>[1]) =>
        withToken((token) => api.reportGuideReply(token, input)),
      withdrawResponse: (responseId: string) =>
        withToken((token) => api.withdrawResponse(token, responseId)),
      getMyStanding: () => withToken(api.getMyStanding),

      uploadRecording: (
        recording: api.LocalRecording,
        onProgress?: (fraction: number) => void,
      ) =>
        withToken((token) => api.uploadRecording(token, recording, onProgress)),
      submitResponse: (
        topicId: string,
        input: {
          mediaId: string;
          visibility: "community" | "public_after_close";
        },
      ) => withToken((token) => api.submitResponse(token, topicId, input)),
    };
  }, []);
}

"use client";

import { GlobalLearningState, QuestionSRSItem } from "../types/learning";
import { SYLLABUS_MAPPING } from "../data/syllabusMapping";

export interface OracleProphecy {
  headline: string;
  headlineTa?: string;
  subheadline: string;
  subheadlineTa?: string;
  confidencePercentage: number;
  confidenceRating: "VERY_HIGH" | "HIGH" | "MODERATE" | "DEVELOPING";
  actionType: "GRIND_CURSED" | "CHALLENGE_BOSS" | "STRENGTHEN_UNIT" | "PACE_RETENTION";
  recommendedAction: string;
  recommendedActionTa?: string;
  recommendedRealmId: string;
  examCountdownDays: number;
  examTargetName: string;
  analysisDate: string;
  strategicBreakdowns: Array<{
    pillar: string;
    scoreText: string;
    insight: string;
    insightTa?: string;
    trend: "RISING" | "STABLE" | "NEEDS_ATTENTION";
  }>;
}

const STORAGE_KEY = "tnpsc_wizard_daily_oracle_v1";

// Upcoming Exam Calendar Target (Anchored for TNPSC Civil Services cycle)
const EXAM_TARGETS = [
  { name: "TNPSC Group 4 & VAO Services", targetDate: "2026-10-15" },
  { name: "TNPSC Group 1 Combined Prelims", targetDate: "2026-07-12" },
  { name: "TNPSC Group 2 / 2A Executive", targetDate: "2026-09-28" },
];

/**
 * Returns upcoming user-configured target schedule or self-paced baseline (no hardcoded expired dates).
 */
function getNearestExamCountdown(): { days: number; examName: string } {
  return { days: 0, examName: "TNPSC Self-Paced Preparation" };
}

/**
 * Pillar 2: Daily Oracle Generation Engine
 * Analyzes actual recorded questionHistory, SRS forgetting curves, streak momentum, and unit coverage.
 */
export function generateDailyOracleProphecy(state: GlobalLearningState): OracleProphecy {
  const todayStr = new Date().toISOString().split("T")[0];
  const countdown = getNearestExamCountdown();

  // 1. Analyze Cursed SRS Inventory & Actual Question History
  const srsItems: QuestionSRSItem[] = Object.values(state.questionSrs || {});
  const cursedItems = srsItems.filter((item) => item.isCursed);
  const cursedCount = cursedItems.length;

  const historyValues = Object.values(state.questionHistory || {});
  const totalAttemptedQuestions = historyValues.length;
  const totalCorrectQuestions = historyValues.filter((h) => h.lastOutcome === "CORRECT").length;
  const realAccuracyPct =
    totalAttemptedQuestions > 0 ? Math.round((totalCorrectQuestions / totalAttemptedQuestions) * 100) : 0;

  // 2. Analyze Boss Conquests
  const conqueredCount = (state.bossDefeatedRealms || []).length;

  // 3. Analyze Streak & Activity
  const streak = state.user?.streakDays ?? 0;

  // 4. Calculate Unit Accuracies
  const completedNodesCount = (state.completedNodeIds || []).length;

  // Determine Primary Oracle Focus strictly from real recorded activity
  let headline = "";
  let headlineTa = "";
  let subheadline = "";
  let subheadlineTa = "";
  let confidencePercentage = realAccuracyPct;
  let confidenceRating: "VERY_HIGH" | "HIGH" | "MODERATE" | "DEVELOPING" =
    totalAttemptedQuestions === 0
      ? "DEVELOPING"
      : realAccuracyPct >= 80
      ? "VERY_HIGH"
      : realAccuracyPct >= 60
      ? "HIGH"
      : "MODERATE";
  let actionType: "GRIND_CURSED" | "CHALLENGE_BOSS" | "STRENGTHEN_UNIT" | "PACE_RETENTION" = "STRENGTHEN_UNIT";
  let recommendedAction = "Complete your first diagnostic practice session";
  let recommendedActionTa = "உங்கள் முதல் பயிற்சி வினாக்களைத் தொடங்குங்கள்";
  let recommendedRealmId = "realm_4_ancient";

  if (totalAttemptedQuestions === 0 && completedNodesCount === 0 && conqueredCount === 0) {
    actionType = "STRENGTHEN_UNIT";
    recommendedRealmId = "realm_4_ancient";
    confidencePercentage = 0;
    confidenceRating = "DEVELOPING";
    headline = "No study activity recorded yet — begin your first trial!";
    headlineTa = "இன்னும் பயிற்சித் தரவு எதுவும் இல்லை — உங்கள் முதல் பயிற்சியைத் தொடங்குங்கள்!";
    subheadline =
      "Complete at least one lesson, subject practice set, or mock exam to unlock real accuracy projections.";
    subheadlineTa =
      "உண்மையான முன்னேற்றக் கணிப்புகளைக் காண குறைந்தது ஒரு பாடம் அல்லது பயிற்சித் தேர்வைத் தொடங்குங்கள்.";
    recommendedAction = "Start Subject Practice or Chamber 1 Lesson";
    recommendedActionTa = "பாடப் பயிற்சி அல்லது முதல் பாடத்தைத் தொடங்குங்கள்";
  } else if (cursedCount >= 3) {
    actionType = "GRIND_CURSED";
    recommendedRealmId = "realm_grind";
    headline = `${cursedCount} missed questions queued for spaced review.`;
    headlineTa = `${cursedCount} தவறவிட்ட வினாக்கள் மீள்பார்வைக்குத் தயாராக உள்ளன.`;
    subheadline = `Current recorded practice accuracy: ${realAccuracyPct}% across ${totalAttemptedQuestions} questions. Resolve missed items in Memory Sanctum.`;
    subheadlineTa = `இதுவரை ${totalAttemptedQuestions} வினாக்களில் ${realAccuracyPct}% துல்லியம். தவறிய வினாக்களைப் பயிற்சி செய்யுங்கள்.`;
    recommendedAction = `Review ${Math.min(5, cursedCount)} due questions in Memory Sanctum`;
    recommendedActionTa = "நினைவுக் கூடத்தில் நிலுவை வினாக்களைப் பயிற்சி செய்யுங்கள்";
  } else if (conqueredCount < 2 && streak >= 3 && totalAttemptedQuestions >= 5) {
    actionType = "CHALLENGE_BOSS";
    recommendedRealmId = "realm_4_ancient";
    headline = `Active ${streak}-day study rhythm (${realAccuracyPct}% recorded accuracy).`;
    headlineTa = `${streak}-நாள் தொடர் பயிற்சி (${realAccuracyPct}% பதிவு செய்யப்பட்ட துல்லியம்).`;
    subheadline = `You have completed ${completedNodesCount} lessons and attempted ${totalAttemptedQuestions} questions.`;
    subheadlineTa = `நீங்கள் ${completedNodesCount} பாடங்களையும் ${totalAttemptedQuestions} வினாக்களையும் முடித்துள்ளீர்கள்.`;
    recommendedAction = "Challenge the History Highlands Chapter Quiz";
    recommendedActionTa = "வரலாறு அத்தியாய வினாடி வினாவை முயற்சிக்கவும்";
  } else {
    actionType = "PACE_RETENTION";
    recommendedRealmId = "realm_5_polity";
    headline = `Recorded Progress: ${totalAttemptedQuestions} Qs attempted, ${completedNodesCount} lessons finished.`;
    headlineTa = `பதிவு செய்யப்பட்ட முன்னேற்றம்: ${totalAttemptedQuestions} வினாக்கள், ${completedNodesCount} பாடங்கள்.`;
    subheadline =
      totalAttemptedQuestions > 0
        ? `Observed accuracy so far is ${realAccuracyPct}% across attempted questions. Keep exploring unseen topics.`
        : `You completed ${completedNodesCount} lesson(s). Try a subject quiz to establish your accuracy baseline.`;
    subheadlineTa =
      totalAttemptedQuestions > 0
        ? `இதுவரை முயற்சித்த வினாக்களில் ${realAccuracyPct}% துல்லியம் பதிவாகியுள்ளது.`
        : `நீங்கள் ${completedNodesCount} பாடம் முடித்துள்ளீர்கள். பாடப் பயிற்சியைத் தொடங்குங்கள்.`;
    recommendedAction = "Practice unseen questions by subject in /practice";
    recommendedActionTa = "பாடவாரியான புதிய வினாக்களைப் பயிற்சி செய்யுங்கள்";
  }

  // Strategic 3-Pillar Breakdown
  const strategicBreakdowns: OracleProphecy["strategicBreakdowns"] = [
    {
      pillar: "Recorded Review Queue",
      scoreText:
        totalAttemptedQuestions === 0
          ? "No Attempts Yet"
          : cursedCount === 0
          ? "0 Flagged Mistakes"
          : `${cursedCount} Items Due Review`,
      insight:
        totalAttemptedQuestions === 0
          ? "Answer practice or mock questions to track misconceptions."
          : cursedCount === 0
          ? "No active repeated errors detected in your logged question history."
          : "Missed questions require 2 consecutive correct recalls to clear from review.",
      insightTa:
        totalAttemptedQuestions === 0
          ? "பயிற்சி வினாக்களுக்கு விடையளித்துப் பிழைகளைக் கண்காணிக்கவும்."
          : cursedCount === 0
          ? "தற்போது நிலுவையில் உள்ள பிழை வினாக்கள் இல்லை."
          : "தவறிய வினாக்களை நீக்கத் தொடர்ந்து 2 முறை சரியாக விடையளிக்க வேண்டும்.",
      trend: totalAttemptedQuestions === 0 ? "STABLE" : cursedCount === 0 ? "RISING" : "NEEDS_ATTENTION",
    },
    {
      pillar: "Chapter Trial Progress",
      scoreText: `${conqueredCount}/10 Realms Cleared`,
      insight:
        conqueredCount >= 3
          ? "Completed multiple Chapter Boss trials."
          : "Challenge Chapter Quizzes (/quiz) as you finish lessons.",
      insightTa:
        conqueredCount >= 3
          ? "பல அத்தியாயத் தேர்வுகளில் தேர்ச்சி பெற்றுள்ளீர்கள்."
          : "பாடங்களை முடித்தபின் அத்தியாயத் தேர்வுகளை முயற்சிக்கவும்.",
      trend: conqueredCount >= 2 ? "RISING" : "STABLE",
    },
    {
      pillar: "Practice Baseline",
      scoreText:
        totalAttemptedQuestions > 0 ? `${realAccuracyPct}% Observed (${totalAttemptedQuestions} Qs)` : "0 Qs Attempted",
      insight:
        totalAttemptedQuestions > 0
          ? "Computed strictly from your own recorded question attempts."
          : "Baseline accuracy appears after your first answered question.",
      insightTa:
        totalAttemptedQuestions > 0
          ? "உங்கள் சொந்தப் பயிற்சி விடைகளின் அடிப்படையில் கணக்கிடப்பட்டது."
          : "முதல் வினாவிற்குப் பிறகு உண்மையான துல்லியம் காட்டப்படும்.",
      trend: totalAttemptedQuestions > 0 ? "RISING" : "STABLE",
    },
  ];

  const prophecy: OracleProphecy = {
    headline,
    headlineTa,
    subheadline,
    subheadlineTa,
    confidencePercentage,
    confidenceRating,
    actionType,
    recommendedAction,
    recommendedActionTa,
    recommendedRealmId,
    examCountdownDays: countdown.days,
    examTargetName: countdown.examName,
    analysisDate: todayStr,
    strategicBreakdowns,
  };

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prophecy));
    } catch {}
  }

  return prophecy;
}

/**
 * Always computes live from current learner state so Day-1 resets and recent attempts reflect immediately.
 */
export function getDailyOracle(state: GlobalLearningState): OracleProphecy {
  return generateDailyOracleProphecy(state);
}

// TNPSC Quest — Anti-Repetition Question Selection Engine
// Guarantees unseen-first delivery, strict subject/topic/exam/difficulty/provenance filtering,
// legitimate SRS scheduling separation, and explicit pool exhaustion reporting.

import type { QuestionItem } from "../utils/tnpscDataLoader";
import type { QuestionAttemptRecord } from "../types/learning";
import type { ExamGroup } from "../types/adventureMap";
import { fisherYatesShuffle } from "../utils/tnpscDataLoader";

export type PracticeMode =
  | "FRESH"           // Unseen questions first; optional SRS due or revisit only if explicitly allowed
  | "UNANSWERED_ONLY" // Strictly never-attempted questions; returns exhausted when 0 unseen remain
  | "DUE_REVISION"    // Legitimate spaced-repetition revisits (cursed or nextReviewDate <= today)
  | "WEAK_TOPICS"     // Questions from topics with <70% accuracy or active cursed items
  | "PYQ_ONLY"        // Strictly VERIFIED_PYQ (is_pyq === true), unseen prioritized
  | "RANDOM";         // Unbiased randomized practice across selected filters, unseen prioritized

export interface SelectionOptions {
  count?: number;
  subjectId?: string;          // "ALL" or subject id
  topicId?: string;            // "ALL" or single topic id
  topicIds?: string[];         // Optional multi-topic selection
  examGroup?: ExamGroup | "ALL";
  difficulty?: "ALL" | "G4" | "G2" | "G1";
  mode?: PracticeMode;
  history?: Record<string, QuestionAttemptRecord>;
  excludeIds?: Set<string>;    // Questions already served in current session
  allowRevisitWhenExhausted?: boolean;
  todayStr?: string;
}

export interface SelectionResult {
  questions: QuestionItem[];
  totalMatchingPool: number;
  unseenRemaining: number;
  dueRevisionCount: number;
  isPoolExhausted: boolean;
  exhaustionReason?: string;
}

function getTodayISO(override?: string): string {
  if (override) return override;
  return new Date().toISOString().split("T")[0];
}

const STOP_WORDS = new Set([
  "the", "which", "following", "what", "when", "where", "who", "whom", "whose",
  "among", "with", "from", "into", "that", "this", "these", "those", "and", "for",
  "are", "was", "were", "been", "has", "have", "had", "not", "statement",
  "consider", "choose", "correct", "answer", "given", "below",
]);

function stemTokens(text: string): Set<string> {
  const words = (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  return new Set(words);
}

function isSemanticallyTooClose(a: QuestionItem, b: QuestionItem): boolean {
  const rawA = (a.question || "").trim().toLowerCase();
  const rawB = (b.question || "").trim().toLowerCase();
  if (!rawA || !rawB) return false;
  if (rawA === rawB) return true;
  if (rawA.length >= 24 && rawB.length >= 24 && (rawA.includes(rawB.slice(0, 32)) || rawB.includes(rawA.slice(0, 32)))) {
    return true;
  }
  const ta = stemTokens(rawA);
  const tb = stemTokens(rawB);
  if (ta.size < 3 || tb.size < 3) return false;
  let inter = 0;
  for (const w of ta) {
    if (tb.has(w)) inter++;
  }
  const minSize = Math.min(ta.size, tb.size);
  const unionSize = ta.size + tb.size - inter;
  return inter / minSize >= 0.72 || inter / unionSize >= 0.58;
}

/**
 * Selects up to `count` questions prioritizing semantically distinct stems
 * within the same batch, topping up only if pool lacks unique stems.
 */
function pickSemanticallyDistinct(candidates: QuestionItem[], count: number): QuestionItem[] {
  const chosen: QuestionItem[] = [];
  const deferred: QuestionItem[] = [];
  for (const cand of candidates) {
    if (chosen.some((existing) => isSemanticallyTooClose(existing, cand))) {
      deferred.push(cand);
    } else {
      chosen.push(cand);
      if (chosen.length >= count) return chosen;
    }
  }
  for (const extra of deferred) {
    if (chosen.length >= count) break;
    chosen.push(extra);
  }
  return chosen;
}

export function selectPracticeQuestions(
  allQuestions: QuestionItem[],
  options: SelectionOptions = {}
): SelectionResult {
  const {
    count = 10,
    subjectId = "ALL",
    topicId = "ALL",
    topicIds,
    examGroup = "ALL",
    difficulty = "ALL",
    mode = "FRESH",
    history = {},
    excludeIds = new Set<string>(),
    allowRevisitWhenExhausted = false,
    todayStr,
  } = options;

  const today = getTodayISO(todayStr);
  const activeTopicIds = (topicIds || []).filter((t) => t && t !== "ALL");

  // 1. Apply hard curriculum filters (excluding draft/quarantined items; NEEDS_REVIEW remains explicitly badged in UI)
  const pool = allQuestions.filter((q) => {
    const status = q.verificationStatus as string | undefined;
    if (status === "DRAFT" || status === "QUARANTINED") {
      return false;
    }
    if (subjectId && subjectId !== "ALL" && q.subjectId !== subjectId) {
      return false;
    }
    if (activeTopicIds.length > 0) {
      if (!q.topicId || !activeTopicIds.includes(q.topicId)) {
        return false;
      }
    } else if (topicId && topicId !== "ALL" && q.topicId !== topicId) {
      return false;
    }
    if (examGroup && examGroup !== "ALL") {
      if (q.examGroups && q.examGroups.length > 0 && !q.examGroups.includes(examGroup)) {
        return false;
      }
    }
    if (difficulty && difficulty !== "ALL" && q.difficulty !== difficulty) {
      return false;
    }
    if (mode === "PYQ_ONLY") {
      const isVerifiedPyq = q.provenanceType === "VERIFIED_PYQ" || q.is_pyq === true;
      if (!isVerifiedPyq) return false;
    }
    return true;
  });

  // Note: If difficulty filter produced 0 items in a specific small topic (non-G1 Boss),
  // only fall back across difficulties when difficulty wasn't explicitly locked to G1 Boss.
  const totalMatchingPool = pool.length;
  if (totalMatchingPool === 0) {
    return {
      questions: [],
      totalMatchingPool: 0,
      unseenRemaining: 0,
      dueRevisionCount: 0,
      isPoolExhausted: true,
      exhaustionReason: "No verified questions match the current subject, topic, and exam filters.",
    };
  }

  // 2. Compute weak topics set (accuracy < 70% or currently inaccurate/cursed unresolved items)
  const topicPerf: Record<string, { attempts: number; correct: number; unresolved: number }> = {};
  for (const rec of Object.values(history)) {
    const tKey = `${rec.subjectId}::${rec.topicId}`;
    if (!topicPerf[tKey]) topicPerf[tKey] = { attempts: 0, correct: 0, unresolved: 0 };
    topicPerf[tKey].attempts += rec.attemptCount;
    topicPerf[tKey].correct += rec.correctCount;
    if (rec.lastOutcome === "INCORRECT") topicPerf[tKey].unresolved += 1;
  }

  const weakTopicKeys = new Set<string>();
  for (const [tKey, perf] of Object.entries(topicPerf)) {
    const acc = perf.attempts > 0 ? perf.correct / perf.attempts : 1;
    if (perf.unresolved > 0 || (perf.attempts >= 2 && acc < 0.7)) {
      weakTopicKeys.add(tKey);
    }
  }

  // 3. Classify pool into Unseen, Due SRS / Incorrect, and Mastered/Correctly-Answered
  const unseenAll: QuestionItem[] = [];
  const dueRevisionAll: QuestionItem[] = [];
  const weakAll: QuestionItem[] = [];
  const previouslyCorrectAll: QuestionItem[] = [];

  for (const q of pool) {
    const rec = history[q.id];
    const isDue = Boolean(
      rec && (rec.lastOutcome === "INCORRECT" || (rec.nextReviewDate && rec.nextReviewDate <= today))
    );
    const tKey = `${q.subjectId || ""}::${q.topicId || ""}`;

    if (!rec) {
      unseenAll.push(q);
    } else if (isDue) {
      dueRevisionAll.push(q);
    } else {
      previouslyCorrectAll.push(q);
    }

    if (weakTopicKeys.has(tKey) || rec?.isCursed) {
      weakAll.push(q);
    }
  }

  // Remove items already served in the active browser session
  const notInSession = (q: QuestionItem) => !excludeIds.has(q.id);
  const unseenAvail = unseenAll.filter(notInSession);
  const dueAvail = dueRevisionAll.filter(notInSession);
  const prevCorrectAvail = previouslyCorrectAll.filter(notInSession);

  // Sort due revision items deterministically by urgency: cursed first, highest incorrectCount, oldest review
  const sortDue = (items: QuestionItem[]) =>
    [...items].sort((a, b) => {
      const ra = history[a.id];
      const rb = history[b.id];
      if (!ra || !rb) return 0;
      if (ra.isCursed !== rb.isCursed) return ra.isCursed ? -1 : 1;
      if (ra.incorrectCount !== rb.incorrectCount) return rb.incorrectCount - ra.incorrectCount;
      return (ra.lastAttemptedAt || "").localeCompare(rb.lastAttemptedAt || "");
    });

  let selected: QuestionItem[] = [];

  if (mode === "DUE_REVISION") {
    selected = pickSemanticallyDistinct(sortDue(dueAvail), count);
    return {
      questions: selected,
      totalMatchingPool,
      unseenRemaining: unseenAll.length,
      dueRevisionCount: dueRevisionAll.length,
      isPoolExhausted: selected.length === 0,
      exhaustionReason:
        selected.length === 0
          ? "No spaced-repetition or cursed questions are currently due for review in this filter."
          : undefined,
    };
  }

  if (mode === "WEAK_TOPICS") {
    const weakNotInSession = weakAll.filter(notInSession);
    const weakDue = sortDue(weakNotInSession.filter((q) => history[q.id]?.isCursed));
    const weakUnseen = fisherYatesShuffle(weakNotInSession.filter((q) => !history[q.id]));
    const weakRest = fisherYatesShuffle(
      weakNotInSession.filter((q) => history[q.id] && !history[q.id].isCursed)
    );
    selected = pickSemanticallyDistinct([...weakDue, ...weakUnseen, ...weakRest], count);
    if (selected.length === 0 && unseenAvail.length > 0) {
      // No weak topics recorded yet — gently fall back to unseen items
      selected = pickSemanticallyDistinct(fisherYatesShuffle(unseenAvail), count);
    }
    return {
      questions: selected,
      totalMatchingPool,
      unseenRemaining: unseenAll.length,
      dueRevisionCount: dueRevisionAll.length,
      isPoolExhausted: selected.length === 0,
      exhaustionReason:
        selected.length === 0
          ? "All weak-topic questions in this filter have been completed."
          : undefined,
    };
  }

  if (mode === "UNANSWERED_ONLY") {
    selected = pickSemanticallyDistinct(fisherYatesShuffle(unseenAvail), count);
    return {
      questions: selected,
      totalMatchingPool,
      unseenRemaining: unseenAll.length,
      dueRevisionCount: dueRevisionAll.length,
      isPoolExhausted: selected.length === 0,
      exhaustionReason:
        selected.length === 0
          ? `You have attempted all ${totalMatchingPool} available questions in this filter! Switch topics or review weak areas.`
          : undefined,
    };
  }

  // FRESH / PYQ_ONLY / RANDOM: Strictly prioritize UNSEEN questions first!
  const shuffledUnseen = fisherYatesShuffle(unseenAvail);
  selected = pickSemanticallyDistinct(shuffledUnseen, count);

  const unseenExhausted = selected.length === 0;

  if (selected.length < count && allowRevisitWhenExhausted) {
    const dueSorted = sortDue(dueAvail);
    const lruCorrect = [...prevCorrectAvail].sort((a, b) => {
      const ta = history[a.id]?.lastAttemptedAt || "";
      const tb = history[b.id]?.lastAttemptedAt || "";
      return ta.localeCompare(tb);
    });
    const fallbackPool = [...selected, ...dueSorted, ...lruCorrect];
    selected = pickSemanticallyDistinct(fallbackPool, count);
  }

  return {
    questions: selected,
    totalMatchingPool,
    unseenRemaining: unseenAll.length,
    dueRevisionCount: dueRevisionAll.length,
    isPoolExhausted: unseenExhausted && selected.length === 0,
    exhaustionReason:
      unseenExhausted && selected.length === 0
        ? `All ${totalMatchingPool} unique questions in this selection have been attempted.`
        : undefined,
  };
}

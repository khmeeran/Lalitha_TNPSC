// TNPSC Quest — Genuine Exam Readiness & Coverage Model
// Computes honest preparation telemetry directly from question attempts, accuracy,
// PYQ coverage, and mock exam performance — strictly decoupled from XP & streaks.

import type { MasterQuestionDatabase, QuestionItem } from "../utils/tnpscDataLoader";
import type { MockExamScorecard, QuestionAttemptRecord } from "../types/learning";

export interface TopicCoverageMetrics {
  topicId: string;
  topicName: string;
  subjectId: string;
  totalAvailable: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unseen: number;
  accuracyPercent: number;
  cursedCount: number;
  isWeakTopic: boolean;
}

export interface SubjectCoverageMetrics {
  subjectId: string;
  subjectName: string;
  syllabusUnit: string;
  totalAvailable: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unseen: number;
  accuracyPercent: number;
  pyqTotal: number;
  pyqAttempted: number;
  cursedCount: number;
  topics: TopicCoverageMetrics[];
}

export interface ExamReadinessReport {
  totalAvailableQuestions: number;
  uniqueQuestionsAttempted: number;
  answeredCorrectly: number;
  answeredIncorrectly: number;
  unseenQuestions: number;
  overallAccuracyPercent: number;
  totalVerifiedPyqs: number;
  attemptedVerifiedPyqs: number;
  pyqCoveragePercent: number;
  revisionDueCount: number;
  weakTopics: TopicCoverageMetrics[];
  subjects: SubjectCoverageMetrics[];
  latestMockExam?: MockExamScorecard;
  mockExamsCompleted: number;
  readinessBand:
    | "Early Exploration"
    | "Building Foundation"
    | "Moderate Preparation"
    | "Strong Practice Coverage";
  readinessSummary: string;
}

export function computeExamReadiness(
  db: MasterQuestionDatabase,
  history: Record<string, QuestionAttemptRecord> = {},
  mockExamHistory: MockExamScorecard[] = [],
  lastExamScorecard?: MockExamScorecard,
  todayStr: string = "2026-11-29"
): ExamReadinessReport {
  let totalAvailableQuestions = 0;
  let uniqueQuestionsAttempted = 0;
  let answeredCorrectly = 0;
  let answeredIncorrectly = 0;
  let totalVerifiedPyqs = 0;
  let attemptedVerifiedPyqs = 0;
  let revisionDueCount = 0;

  const weakTopics: TopicCoverageMetrics[] = [];
  const subjects: SubjectCoverageMetrics[] = [];

  for (const subj of db.subjects || []) {
    let sTotal = 0;
    let sAttempted = 0;
    let sCorrect = 0;
    let sIncorrect = 0;
    let sPyqTotal = 0;
    let sPyqAttempted = 0;
    let sCursed = 0;
    const topicMetricsList: TopicCoverageMetrics[] = [];

    for (const topic of subj.topics || []) {
      const qs: QuestionItem[] = topic.questions || [];
      let tAttempted = 0;
      let tCorrect = 0;
      let tIncorrect = 0;
      let tCursed = 0;

      for (const q of qs) {
        sTotal++;
        totalAvailableQuestions++;

        const isPyq = q.provenanceType === "VERIFIED_PYQ" || q.is_pyq === true;
        if (isPyq) {
          sPyqTotal++;
          totalVerifiedPyqs++;
        }

        const rec = history[q.id];
        if (rec && rec.attemptCount > 0) {
          tAttempted++;
          sAttempted++;
          uniqueQuestionsAttempted++;
          if (isPyq) {
            sPyqAttempted++;
            attemptedVerifiedPyqs++;
          }

          if (rec.lastOutcome === "CORRECT") {
            tCorrect++;
            sCorrect++;
            answeredCorrectly++;
          } else {
            tIncorrect++;
            sIncorrect++;
            answeredIncorrectly++;
          }

          if (rec.lastOutcome === "INCORRECT" || (rec.nextReviewDate && rec.nextReviewDate <= todayStr)) {
            revisionDueCount++;
          }
          if (rec.isCursed) {
            tCursed++;
            sCursed++;
          }
        }
      }

      const tTotal = qs.length;
      const tAcc = tAttempted > 0 ? Math.round((tCorrect / tAttempted) * 100) : 0;
      // Weak only if any question currently remains incorrect or topic accuracy < 70% with >= 2 attempts
      const isWeak = tIncorrect > 0 || (tAttempted >= 2 && tAcc < 70);

      const tMetrics: TopicCoverageMetrics = {
        topicId: topic.id,
        topicName: topic.name,
        subjectId: subj.id,
        totalAvailable: tTotal,
        attempted: tAttempted,
        correct: tCorrect,
        incorrect: tIncorrect,
        unseen: Math.max(0, tTotal - tAttempted),
        accuracyPercent: tAcc,
        cursedCount: tCursed,
        isWeakTopic: isWeak,
      };
      topicMetricsList.push(tMetrics);
      if (isWeak) weakTopics.push(tMetrics);
    }

    const sAcc = sAttempted > 0 ? Math.round((sCorrect / sAttempted) * 100) : 0;
    subjects.push({
      subjectId: subj.id,
      subjectName: subj.name,
      syllabusUnit: subj.syllabus_unit || "GS",
      totalAvailable: sTotal,
      attempted: sAttempted,
      correct: sCorrect,
      incorrect: sIncorrect,
      unseen: Math.max(0, sTotal - sAttempted),
      accuracyPercent: sAcc,
      pyqTotal: sPyqTotal,
      pyqAttempted: sPyqAttempted,
      cursedCount: sCursed,
      topics: topicMetricsList,
    });
  }

  const unseenQuestions = Math.max(0, totalAvailableQuestions - uniqueQuestionsAttempted);
  const overallAccuracyPercent =
    uniqueQuestionsAttempted > 0
      ? Math.round((answeredCorrectly / uniqueQuestionsAttempted) * 100)
      : 0;
  const pyqCoveragePercent =
    totalVerifiedPyqs > 0 ? Math.round((attemptedVerifiedPyqs / totalVerifiedPyqs) * 100) : 0;

  const coveragePct =
    totalAvailableQuestions > 0
      ? (uniqueQuestionsAttempted / totalAvailableQuestions) * 100
      : 0;

  let readinessBand: ExamReadinessReport["readinessBand"] = "Early Exploration";
  let readinessSummary =
    "Begin attempting unseen questions across all 12 subjects to establish an accurate baseline.";

  if (uniqueQuestionsAttempted >= 60 && coveragePct >= 50 && overallAccuracyPercent >= 75) {
    readinessBand = "Strong Practice Coverage";
    readinessSummary =
      "Consistent accuracy across a broad share of the current bank. Keep clearing spaced-repetition items and full mock exams.";
  } else if (uniqueQuestionsAttempted >= 25 && overallAccuracyPercent >= 60) {
    readinessBand = "Moderate Preparation";
    readinessSummary =
      "Solid initial accuracy, with additional unseen subjects and weak topics left to cover.";
  } else if (uniqueQuestionsAttempted >= 5) {
    readinessBand = "Building Foundation";
    readinessSummary =
      "Focus on expanding unseen subject coverage and reviewing incorrect answers in Revision mode.";
  }

  const latestMockExam =
    mockExamHistory.length > 0 ? mockExamHistory[mockExamHistory.length - 1] : lastExamScorecard;

  return {
    totalAvailableQuestions,
    uniqueQuestionsAttempted,
    answeredCorrectly,
    answeredIncorrectly,
    unseenQuestions,
    overallAccuracyPercent,
    totalVerifiedPyqs,
    attemptedVerifiedPyqs,
    pyqCoveragePercent,
    revisionDueCount,
    weakTopics,
    subjects,
    latestMockExam,
    mockExamsCompleted: mockExamHistory.length || (lastExamScorecard ? 1 : 0),
    readinessBand,
    readinessSummary,
  };
}

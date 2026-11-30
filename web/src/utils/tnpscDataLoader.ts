// TNPSC Quest - Client-Side Question Data Loader
// Consumes /data/tnpsc_questions.json with normalization, deduplication, caching, and error resilience.

import type { ProvenanceType, VerificationStatus } from "../types/learning";

export interface QuestionItem {
  id: string;
  subjectId?: string;
  subjectName?: string;
  topicId?: string;
  topicName?: string;
  subtopic?: string;
  year: number;
  group: string;
  questionNumber?: number;
  examGroups?: Array<"GROUP_1" | "GROUP_2_2A" | "GROUP_4_VAO" | "CTSE">;
  question: string;
  questionTa?: string;
  options: string[];
  optionsTa?: string[];
  correct_answer: number;
  explanation: string;
  explanationTa?: string;
  difficulty?: "G4" | "G2" | "G1";
  language?: "BILINGUAL" | "EN" | "TA";
  provenanceType?: ProvenanceType;
  verificationStatus?: VerificationStatus;
  source?: string;
  is_pyq?: boolean;
  syllabus_unit?: string;
  lastVerifiedDate?: string;
  error_analysis?: Record<string, string>;
  error_analysisTa?: Record<string, string>;
}

export type Question = QuestionItem;

export interface TopicItem {
  id: string;
  name: string;
  questions: QuestionItem[];
}

export interface SubjectItem {
  id: string;
  name: string;
  syllabus_unit?: string;
  topics: TopicItem[];
}

export interface MasterQuestionDatabase {
  subjects: SubjectItem[];
}

let cachedDatabase: MasterQuestionDatabase | null = null;
let pendingFetchPromise: Promise<{
  data: MasterQuestionDatabase;
  isFallback: boolean;
  error?: string;
}> | null = null;

// Fallback emergency seed questions if network/JSON fails to load
const FALLBACK_DATABASE: MasterQuestionDatabase = {
  subjects: [
    {
      id: "indian_history",
      name: "Indian History & Culture",
      syllabus_unit: "UNIT_IV",
      topics: [
        {
          id: "ashoka_edicts",
          name: "Mauryan Empire & Ashoka's Edicts",
          questions: [
            {
              id: "q_0001",
              subjectId: "indian_history",
              subjectName: "Indian History & Culture",
              topicId: "ashoka_edicts",
              topicName: "Mauryan Empire & Ashoka's Edicts",
              syllabus_unit: "UNIT_IV",
              examGroups: ["GROUP_1", "GROUP_2_2A", "GROUP_4_VAO"],
              year: 2018,
              group: "Group 2",
              question: "Which of the following rock edicts of Ashoka mentions the Kalinga war?",
              options: [
                "Rock Edict I",
                "Rock Edict XIII",
                "Rock Edict V",
                "Rock Edict II",
              ],
              correct_answer: 1,
              explanation:
                "Rock Edict XIII contains the vivid description of the Kalinga war and Ashoka's remorse.",
              difficulty: "G4",
              provenanceType: "ADAPTED_PYQ",
              verificationStatus: "VERIFIED",
              is_pyq: false,
              source: "PYQ_2018_G2",
            },
            {
              id: "q_0002",
              subjectId: "indian_history",
              subjectName: "Indian History & Culture",
              topicId: "ashoka_edicts",
              topicName: "Mauryan Empire & Ashoka's Edicts",
              syllabus_unit: "UNIT_IV",
              examGroups: ["GROUP_1", "GROUP_2_2A", "GROUP_4_VAO"],
              year: 2022,
              group: "Group 1",
              question: "The script predominantly used in Ashoka's major rock edicts found in India is",
              options: ["Brahmi", "Kharosthi", "Aramaic", "Greek"],
              correct_answer: 0,
              explanation:
                "Most of Ashoka's inscriptions in India were written in the Prakrit language using the Brahmi script.",
              difficulty: "G4",
              provenanceType: "ADAPTED_PYQ",
              verificationStatus: "VERIFIED",
              is_pyq: false,
              source: "PYQ_2022_G1",
            },
          ],
        },
      ],
    },
  ],
};

function normalizeStem(text: string): string {
  return (text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes hierarchical subject/topic metadata and enforces runtime duplicate protection.
 */
export function normalizeDatabase(raw: MasterQuestionDatabase): MasterQuestionDatabase {
  const seenIds = new Set<string>();
  const seenStems = new Set<string>();

  const subjects: SubjectItem[] = (raw.subjects || []).map((subj) => {
    const topics: TopicItem[] = (subj.topics || []).map((topic) => {
      const cleanQuestions: QuestionItem[] = [];
      for (const q of topic.questions || []) {
        if (!q || !q.id || !Array.isArray(q.options) || q.options.length !== 4) continue;
        if (q.verificationStatus === "DRAFT" || (q.verificationStatus as string) === "QUARANTINED") continue;
        const nk = normalizeStem(q.question);
        if (!nk || seenIds.has(q.id) || seenStems.has(nk)) continue;
        seenIds.add(q.id);
        seenStems.add(nk);

        const provenanceType: ProvenanceType =
          q.provenanceType || (q.is_pyq ? "VERIFIED_PYQ" : "ORIGINAL_PRACTICE");

        cleanQuestions.push({
          ...q,
          subjectId: q.subjectId || subj.id,
          subjectName: q.subjectName || subj.name,
          topicId: q.topicId || topic.id,
          topicName: q.topicName || topic.name,
          syllabus_unit: q.syllabus_unit || subj.syllabus_unit || "UNIT_IV",
          examGroups:
            q.examGroups && q.examGroups.length > 0
              ? q.examGroups
              : ["GROUP_1", "GROUP_2_2A", "GROUP_4_VAO"],
          provenanceType,
          verificationStatus: q.verificationStatus || "VERIFIED",
          is_pyq: provenanceType === "VERIFIED_PYQ",
          difficulty: q.difficulty || "G4",
        });
      }
      return {
        ...topic,
        questions: cleanQuestions,
      };
    });

    return {
      ...subj,
      topics,
    };
  });

  return { subjects };
}

/**
 * Loads the master TNPSC questions database from /data/tnpsc_questions.json
 */
export async function loadMasterTNPSCQuestions(): Promise<{
  data: MasterQuestionDatabase;
  isFallback: boolean;
  error?: string;
}> {
  if (cachedDatabase) {
    return { data: cachedDatabase, isFallback: false };
  }

  if (typeof window === "undefined") {
    return { data: FALLBACK_DATABASE, isFallback: true };
  }

  if (pendingFetchPromise) {
    return pendingFetchPromise;
  }

  pendingFetchPromise = (async () => {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 5000) : null;

    try {
      const response = await fetch("/data/tnpsc_questions.json", {
        cache: "no-cache",
        headers: { Accept: "application/json" },
        signal: controller?.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const rawJson: MasterQuestionDatabase = await response.json();
      if (!rawJson.subjects || !Array.isArray(rawJson.subjects)) {
        throw new Error("Invalid question database format.");
      }

      const normalized = normalizeDatabase(rawJson);
      cachedDatabase = normalized;
      return { data: normalized, isFallback: false };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Unknown error";
      console.warn("Could not load /data/tnpsc_questions.json, using fallback library:", errorMsg);
      return {
        data: FALLBACK_DATABASE,
        isFallback: true,
        error: `Loading Library... (Using verified offline cache)`,
      };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      pendingFetchPromise = null;
    }
  })();

  return pendingFetchPromise;
}

/**
 * Flatten all normalized questions from MasterQuestionDatabase
 */
export function flattenQuestions(db: MasterQuestionDatabase): QuestionItem[] {
  return (db.subjects || []).flatMap((s) =>
    (s.topics || []).flatMap((t) => t.questions || [])
  );
}

/**
 * Get all questions for a given subject
 */
export async function getQuestionsBySubject(subjectId: string): Promise<QuestionItem[]> {
  const { data } = await loadMasterTNPSCQuestions();
  const subject = data.subjects.find((s) => s.id === subjectId);
  if (!subject) return [];
  return subject.topics.flatMap((t) => t.questions);
}

/**
 * Unbiased Fisher-Yates shuffle
 */
export function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Get random questions across the syllabus or for a specific subject, excluding given IDs
 */
export async function getRandomQuestions(
  count: number = 10,
  subjectId?: string,
  excludeIds: Set<string> = new Set()
): Promise<QuestionItem[]> {
  const { data } = await loadMasterTNPSCQuestions();
  let pool: QuestionItem[] = [];

  if (subjectId && subjectId !== "ALL") {
    const subject = data.subjects.find((s) => s.id === subjectId);
    if (subject) {
      pool = subject.topics.flatMap((t) => t.questions);
    }
  } else {
    pool = flattenQuestions(data);
  }

  const filtered = excludeIds.size > 0 ? pool.filter((q) => !excludeIds.has(q.id)) : pool;
  if (filtered.length === 0) return [];

  return fisherYatesShuffle(filtered).slice(0, count);
}

// TNPSC Quest - Official Syllabus Mapping & Open Subject Progression Logic
// Connects Game Realms, Nodes, and Boss Challenges to TNPSC Group 1, Group 2/2A & Group 4 Units

export interface StoryHook {
  narrativeEn: string;
  narrativeTa?: string;
  investigatorGoal: string;
  investigatorGoalTa?: string;
}

export interface SyllabusNode {
  nodeId: string;
  title: string;
  titleTa?: string;
  subClause: string;
  levelRequirement: number;
  difficultyTier: "G4" | "G2" | "G1";
  isBoss: boolean;
  storyHook?: StoryHook;
}

export interface SyllabusUnit {
  unitNumber: number;
  unitCode: string;
  officialTitle: string;
  officialTitleTa?: string;
  realmId: string;
  realmName: string;
  realmNameTa?: string;
  bossQuizId: string;
  nodes: SyllabusNode[];
}

export interface SyllabusMappingData {
  version: string;
  provenance: string;
  totalUnits: number;
  masteryPassThreshold: number;
  difficultyScaling: {
    tier1_early: { levelRange: string; difficulty: "G4"; style: string; targetGroup: string };
    tier2_mid: { levelRange: string; difficulty: "G2"; style: string; targetGroup: string };
    tier3_high: { levelRange: string; difficulty: "G1"; style: string; targetGroup: string };
  };
  pyqPriorityPolicy: {
    minimumPyqRatio: number;
    practiceRatio: number;
    lastYearsSpan: number;
  };
  units: SyllabusUnit[];
}

import rawSyllabusData from "../../public/data/syllabus_mapping.json";

export const SYLLABUS_MAPPING: SyllabusMappingData = rawSyllabusData as SyllabusMappingData;

/**
 * Bidirectional mapping between Adventure Realms and Question Bank Subject IDs
 */
export const REALM_TO_SUBJECT_MAP: Record<string, string> = {
  realm_4_ancient: "indian_history",
  realm_5_polity: "indian_polity",
  realm_5_constitution: "indian_polity",
  realm_3_geography: "geography",
  realm_10_aptitude: "aptitude_mental_ability",
  realm_1_science: "general_science",
  realm_7_freedom: "indian_national_movement",
  realm_8_heritage: "tamil_nadu_heritage",
  realm_6_economy: "indian_economy",
  realm_2_current_affairs: "current_events",
  realm_2_chrono: "current_events",
  realm_9_admin: "tamil_nadu_development_admin",
  realm_part_a_tamil: "general_tamil",
  realm_part_a_english: "general_english",
};

export const SUBJECT_TO_REALM_MAP: Record<string, { realmId: string; unitLabel: string }> = {
  indian_history: { realmId: "realm_4_ancient", unitLabel: "Unit IV" },
  indian_polity: { realmId: "realm_5_polity", unitLabel: "Unit V" },
  geography: { realmId: "realm_3_geography", unitLabel: "Unit III" },
  aptitude_mental_ability: { realmId: "realm_10_aptitude", unitLabel: "Unit X" },
  general_science: { realmId: "realm_1_science", unitLabel: "Unit I" },
  indian_national_movement: { realmId: "realm_7_freedom", unitLabel: "Unit VII" },
  tamil_nadu_heritage: { realmId: "realm_8_heritage", unitLabel: "Unit VIII" },
  indian_economy: { realmId: "realm_6_economy", unitLabel: "Unit VI" },
  current_events: { realmId: "realm_2_current_affairs", unitLabel: "Unit II" },
  tamil_nadu_development_admin: { realmId: "realm_9_admin", unitLabel: "Unit IX" },
  general_tamil: { realmId: "realm_part_a_tamil", unitLabel: "Part A" },
  general_english: { realmId: "realm_part_a_english", unitLabel: "Part A" },
};

/**
 * Calculates syllabus node coverage based on completed nodes.
 */
export function calculateSyllabusCoverage(completedNodeIds: string[]) {
  const completedSet = new Set(completedNodeIds);

  const unitDetails = SYLLABUS_MAPPING.units.map((unit) => {
    const totalNodes = unit.nodes.length;
    const completedInUnit = unit.nodes.filter((n) => completedSet.has(n.nodeId)).length;
    const isCovered = completedInUnit > 0;
    const masteryRatio = totalNodes > 0 ? completedInUnit / totalNodes : 0;

    return {
      unitNumber: unit.unitNumber,
      unitCode: unit.unitCode,
      officialTitle: unit.officialTitle,
      realmId: unit.realmId,
      realmName: unit.realmName,
      totalNodes,
      completedNodes: completedInUnit,
      isCovered,
      masteryPercentage: Math.round(masteryRatio * 100),
    };
  });

  const coveredUnitsCount = unitDetails.filter((u) => u.isCovered).length;
  const overallCoveragePercentage = Math.round((coveredUnitsCount / SYLLABUS_MAPPING.totalUnits) * 100);

  return {
    totalUnits: SYLLABUS_MAPPING.totalUnits,
    coveredUnitsCount,
    overallCoveragePercentage,
    unitDetails,
  };
}

/**
 * Difficulty Scaling helper (G4 -> G2 -> G1)
 */
export function getDifficultyForLevel(level: number, isBoss: boolean = false): "G4" | "G2" | "G1" {
  if (isBoss || level >= 21) {
    return "G1";
  }
  if (level >= 11) {
    return "G2";
  }
  return "G4";
}

/**
 * Returns the node's storyHook or a safe fallback narrative.
 */
export function getNodeStoryHook(node?: SyllabusNode | null): StoryHook {
  if (node?.storyHook?.narrativeEn && node.storyHook.narrativeEn.trim().length > 0) {
    return node.storyHook;
  }
  return {
    narrativeEn: "Velan is guiding you through this core TNPSC syllabus topic.",
    investigatorGoal: "Master the core concepts and test your recall with verified questions.",
  };
}

/**
 * Realm Progression Chain (Advisory sequence; all realms remain openly accessible for exploration)
 */
export const REALM_PROGRESSION_CHAIN = [
  { realmId: "realm_4_ancient", name: "History Highlands", nameTa: "வரலாற்றுச் சிகரங்கள்", bossQuizId: "quiz_ancient_boss" },
  { realmId: "realm_5_polity", name: "Polity Peak", nameTa: "ஆட்சியியல் முகடு", bossQuizId: "quiz_polity_boss" },
  { realmId: "realm_3_geography", name: "Geography Valley", nameTa: "புவியியல் பள்ளத்தாக்கு", bossQuizId: "quiz_geo_boss" },
  { realmId: "realm_10_aptitude", name: "Aptitude Arena", nameTa: "திறனறிவுக் களம்", bossQuizId: "quiz_apt_boss" },
  { realmId: "realm_1_science", name: "Science Sanctuary", nameTa: "அறிவியல் சரணாலயம்", bossQuizId: "quiz_science_boss" },
  { realmId: "realm_7_freedom", name: "Freedom Fortress", nameTa: "விடுதலைக் கோட்டை", bossQuizId: "quiz_freedom_boss" },
  { realmId: "realm_8_heritage", name: "Tamil Heritage Sanctum", nameTa: "தமிழ் மரபு மையம்", bossQuizId: "quiz_heritage_boss" },
  { realmId: "realm_6_economy", name: "Treasury Citadel", nameTa: "பொருளாதாரக் கோட்டை", bossQuizId: "quiz_econ_boss" },
  { realmId: "realm_2_current_affairs", name: "Current Affairs Cave", nameTa: "நடப்பு நிகழ்வுக் குகை", bossQuizId: "quiz_current_boss" },
  { realmId: "realm_9_admin", name: "Administration Spire", nameTa: "நிர்வாகக் கோபுரம்", bossQuizId: "quiz_admin_boss" },
];

/**
 * Open Exploration Mastery Advisory:
 * Realms are NEVER blocked from learner exploration. Instead, this returns whether
 * the recommended predecessor Boss Challenge has been cleared (for quest badges).
 */
export function checkRealmMasteryLock(
  targetRealmId: string,
  bossDefeatedRealms: string[]
): {
  isUnlocked: boolean;
  recommendedPrereqCleared: boolean;
  requiredBossRealm?: string;
  requiredBossName?: string;
  passThreshold: number;
} {
  const targetIndex = REALM_PROGRESSION_CHAIN.findIndex((r) => r.realmId === targetRealmId);

  if (targetIndex <= 0) {
    return { isUnlocked: true, recommendedPrereqCleared: true, passThreshold: 80 };
  }

  const predecessor = REALM_PROGRESSION_CHAIN[targetIndex - 1];
  const isPredecessorDefeated = bossDefeatedRealms.includes(predecessor.realmId);

  return {
    isUnlocked: true, // Open syllabus exploration — never hard-lock subjects
    recommendedPrereqCleared: isPredecessorDefeated,
    requiredBossRealm: predecessor.realmId,
    requiredBossName: predecessor.name,
    passThreshold: 80,
  };
}

function shuffleFisherYates<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Unbiased PYQ-prioritized question selector (legacy compatibility wrapper).
 * Uses Fisher-Yates shuffle and optional seenIds exclusion.
 */
export function selectGuaranteedQuestions<
  T extends { id?: string; source?: string; is_pyq?: boolean; difficulty?: string }
>(
  allQuestions: T[],
  count: number = 5,
  targetDifficulty?: "G4" | "G2" | "G1",
  excludeIds?: Set<string>
): T[] {
  if (!allQuestions || allQuestions.length === 0) return [];

  const base = excludeIds && excludeIds.size > 0
    ? allQuestions.filter((q) => !q.id || !excludeIds.has(q.id))
    : allQuestions;

  let pool = targetDifficulty
    ? base.filter((q) => q.difficulty === targetDifficulty)
    : base;

  if (pool.length === 0 && targetDifficulty !== "G1") {
    pool = base;
  }

  if (pool.length === 0) return [];

  const pyqQuestions = shuffleFisherYates(
    pool.filter((q) => q.is_pyq || (q.source && q.source.startsWith("PYQ")))
  );
  const practiceQuestions = shuffleFisherYates(
    pool.filter((q) => !q.is_pyq && (!q.source || !q.source.startsWith("PYQ")))
  );

  const minPyqCount = Math.min(pyqQuestions.length, Math.ceil(count * 0.7));
  const practiceCount = Math.min(practiceQuestions.length, count - minPyqCount);

  const selected: T[] = [
    ...pyqQuestions.slice(0, minPyqCount),
    ...practiceQuestions.slice(0, practiceCount),
  ];

  if (selected.length < count) {
    const existingIds = new Set(selected.map((q) => q.id));
    const remainder = shuffleFisherYates(pool.filter((q) => !existingIds.has(q.id)));
    selected.push(...remainder.slice(0, count - selected.length));
  }

  if (targetDifficulty === "G1") {
    return shuffleFisherYates(selected.filter((q) => q.difficulty === "G1"));
  }

  return shuffleFisherYates(selected);
}

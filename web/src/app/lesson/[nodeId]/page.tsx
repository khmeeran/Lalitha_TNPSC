"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Compass, ArrowLeft } from "lucide-react";
import { MOCK_LESSONS } from "../../../data/mockLessonsData";
import {
  SYLLABUS_MAPPING,
  getNodeStoryHook,
  REALM_TO_SUBJECT_MAP,
} from "../../../data/syllabusMapping";
import { MicroLessonPlayer } from "../../../components/lesson/MicroLessonPlayer";
import { MicroLessonPayload } from "../../../types/learning";
import { RealmId } from "../../../types/adventureMap";
import { loadMasterTNPSCQuestions, QuestionItem } from "../../../utils/tnpscDataLoader";

function buildDynamicSyllabusLesson(
  nodeId: string,
  subjectQuestions: QuestionItem[]
): MicroLessonPayload | null {
  for (const unit of SYLLABUS_MAPPING.units) {
    const node = unit.nodes.find((n) => n.nodeId === nodeId);
    if (!node) continue;

    const hook = getNodeStoryHook(node);
    const sampleQ = subjectQuestions[0];
    const secondQ = subjectQuestions[1];

    const checkpoint = sampleQ
      ? {
          questionId: `cp_${node.nodeId}_${sampleQ.id}`,
          questionTa: sampleQ.questionTa || sampleQ.question,
          questionEn: sampleQ.question,
          options: (["A", "B", "C", "D"] as const).map((optId, idx) => ({
            optionId: optId,
            textTa: sampleQ.optionsTa?.[idx] || sampleQ.options[idx] || "",
            textEn: sampleQ.options[idx] || "",
          })),
          correctOptionId: (["A", "B", "C", "D"] as const)[sampleQ.correct_answer] || "A",
          explanationTa: sampleQ.explanationTa || sampleQ.explanation,
          explanationEn: sampleQ.explanation,
          socraticHintTa: `பாடப்பிரிவு: ${unit.officialTitleTa || unit.officialTitle}`,
          socraticHintEn: `Focus on ${node.title} (${node.subClause}).`,
          pyqProvenanceBadge: sampleQ.source || `${unit.unitCode}`,
        }
      : {
          questionId: `cp_${node.nodeId}`,
          questionTa: `${node.titleTa || node.title} — முக்கிய கருத்து சரிபார்ப்பு`,
          questionEn: `Which official TNPSC syllabus unit governs "${node.title}"?`,
          options: [
            { optionId: "A" as const, textTa: unit.officialTitleTa || unit.officialTitle, textEn: unit.officialTitle },
            { optionId: "B" as const, textTa: "Aptitude & Mental Ability", textEn: "Aptitude & Mental Ability" },
            { optionId: "C" as const, textTa: "General English Grammar", textEn: "General English Grammar" },
            { optionId: "D" as const, textTa: "Unclassified Module", textEn: "Unclassified Module" },
          ],
          correctOptionId: "A" as const,
          explanationTa: hook.investigatorGoalTa || hook.investigatorGoal,
          explanationEn: `${node.title} belongs to ${unit.unitCode}: ${unit.officialTitle}.`,
          socraticHintTa: node.subClause,
          socraticHintEn: node.subClause,
          pyqProvenanceBadge: `${unit.unitCode} • ${node.difficultyTier}`,
        };

    return {
      nodeId: node.nodeId,
      realmId: unit.realmId as RealmId,
      realmNameTa: unit.realmNameTa || unit.realmName,
      realmNameEn: unit.realmName,
      unitNumber: unit.unitNumber,
      topicId: node.nodeId,
      topicTitleTa: node.titleTa || node.title,
      topicTitleEn: node.title,
      subClause: node.subClause,
      estimatedMinutes: 5,
      xpRewardBase: 40,
      xpRewardCheckpoint: 10,
      isAlreadyCleared: false,
      cards: [
        {
          stepIndex: 0,
          cardType: "STORY_HOOK",
          headlineTa: node.titleTa || node.title,
          headlineEn: node.title,
          bodyTa: hook.narrativeTa || hook.narrativeEn,
          bodyEn: hook.narrativeEn,
          lalithaMood: "CURIOUS_EXPLORER",
          velanMood: "GREETING",
          velanDialogueTa: hook.investigatorGoalTa || hook.investigatorGoal,
          velanDialogueEn: hook.investigatorGoal,
        },
        {
          stepIndex: 1,
          cardType: "CORE_CONCEPT",
          headlineTa: `${unit.officialTitleTa || unit.officialTitle} — அடிப்படைக் கருத்து`,
          headlineEn: `${unit.officialTitle} — Core Concept`,
          bodyTa: sampleQ
            ? `${sampleQ.explanationTa || sampleQ.explanation}`
            : `இந்தப் பாடம் TNPSC ${node.subClause} பிரிவின் கீழ் உள்ள முக்கியக் கருத்துகளை உள்ளடக்கியது.`,
          bodyEn: sampleQ
            ? sampleQ.explanation
            : `This chamber covers ${node.title} under ${node.subClause} (${node.difficultyTier} standard).`,
          lalithaMood: "SCHOLAR_STUDY",
          velanMood: "STUDY",
          velanDialogueTa: "முக்கியக் கருத்துகளைத் தெளிவாகப் புரிந்துகொண்டு அடுத்த படிக்குச் செல்வோம்.",
          velanDialogueEn: "Anchor the core concept clearly before moving to high-yield exam facts.",
        },
        {
          stepIndex: 2,
          cardType: "FACT_FLASH",
          headlineTa: "தேர்வுக்கான முக்கியக் குறிப்புகள்",
          headlineEn: "High-Yield Exam Facts",
          bodyTa: secondQ
            ? secondQ.explanationTa || secondQ.explanation
            : `பாடப்பிரிவு ${unit.unitCode}: ${unit.officialTitleTa || unit.officialTitle}.`,
          bodyEn: secondQ
            ? secondQ.explanation
            : `Syllabus Alignment: ${unit.unitCode} — ${unit.officialTitle} (${node.subClause}).`,
          lalithaMood: "SCHOLAR_STUDY",
          velanMood: "STUDY",
          factPillars: [
            {
              titleTa: "பாடத்திட்ட அலகு",
              titleEn: "Syllabus Unit",
              descriptionTa: `${unit.unitCode}: ${unit.officialTitleTa || unit.officialTitle}`,
              descriptionEn: `${unit.unitCode}: ${unit.officialTitle}`,
            },
            {
              titleTa: "தேர்வுத் தரம்",
              titleEn: "Difficulty Standard",
              descriptionTa: `${node.difficultyTier} நிலை வினாக்கள்`,
              descriptionEn: `Calibrated for ${node.difficultyTier} TNPSC standard`,
            },
            {
              titleTa: "துணைப் பிரிவு",
              titleEn: "Clause Reference",
              descriptionTa: node.subClause,
              descriptionEn: node.subClause,
            },
          ],
        },
        {
          stepIndex: 3,
          cardType: "EXAM_LENS",
          headlineTa: "TNPSC தேர்வுக் கண்ணோட்டம்",
          headlineEn: `TNPSC Exam Lens: ${node.title}`,
          bodyTa:
            secondQ?.explanationTa ||
            hook.investigatorGoalTa ||
            `${unit.unitCode} (${node.subClause}) பிரிவில் நேரடித் தரவுகள், ஆண்டுகள் மற்றும் சட்ட விதிகளை ஒப்பிட்டுப் படிக்கவும்.`,
          bodyEn: secondQ?.explanation
            ? `Key Commission Insight for ${node.title}: ${secondQ.explanation}`
            : `Study anchor for ${unit.unitCode} (${node.subClause}): ${hook.investigatorGoal} Verify chronology, Articles, and Tamil Nadu state board statutory specifics.`,
          lalithaMood: "DEEP_THINKING",
          velanMood: "ENCOURAGING",
          examMnemonicTa: `${unit.unitCode} • ${node.titleTa || node.title}`,
          examMnemonicEn: `${unit.unitCode} • ${node.title} (${node.difficultyTier})`,
        },
        {
          stepIndex: 4,
          cardType: "CHECKPOINT_CHALLENGE",
          headlineTa: "நினைவாற்றல் சோதனை",
          headlineEn: `Active Recall: ${node.title}`,
          bodyTa: checkpoint.questionTa,
          bodyEn: checkpoint.questionEn,
          lalithaMood: "DEEP_THINKING",
          velanMood: "STUDY",
          checkpoint,
        },
        {
          stepIndex: 5,
          cardType: "VICTORY_CELEBRATION",
          headlineTa: `${node.titleTa || node.title} — நிறைவடைந்தது!`,
          headlineEn: `Chamber Cleared: ${node.title}`,
          bodyTa: "இந்தப் பாடக் கருத்தை வெற்றிகரமாக முடித்துவிட்டீர்கள். இப்போது வினாத்தாள் பயிற்சியைத் தொடரலாம்.",
          bodyEn: `You have completed the study chamber for ${node.title}. Continue practicing unseen questions in the Arena!`,
          lalithaMood: "TRIUMPHANT_JOY",
          velanMood: "CELEBRATING",
        },
      ],
    };
  }
  return null;
}

function LessonContent() {
  const params = useParams();
  const nodeId = typeof params?.nodeId === "string" ? params.nodeId : "";
  const [subjectQuestions, setSubjectQuestions] = useState<QuestionItem[]>([]);

  useEffect(() => {
    const unit = SYLLABUS_MAPPING.units.find((u) =>
      u.nodes.some((n) => n.nodeId === nodeId)
    );
    const subjId = unit ? REALM_TO_SUBJECT_MAP[unit.realmId] : undefined;
    if (!subjId || MOCK_LESSONS[nodeId]) return;

    loadMasterTNPSCQuestions().then(({ data }) => {
      const subj = data.subjects.find((s) => s.id === subjId);
      if (subj) {
        setSubjectQuestions(subj.topics.flatMap((t) => t.questions));
      }
    });
  }, [nodeId]);

  const lesson =
    MOCK_LESSONS[nodeId] || buildDynamicSyllabusLesson(nodeId, subjectQuestions);

  if (!lesson) {
    return (
      <div className="min-h-screen bg-[#0F0320] text-[#FFF8DC] flex flex-col items-center justify-center p-6 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-[#1C053A] border-2 border-[#FFD700]/60 flex items-center justify-center text-3xl shadow-xl">
          📜
        </div>
        <div className="space-y-2 max-w-md">
          <h1 className="font-fantasy-header text-xl text-[#FFD700]">404 — Chamber Not Found</h1>
          <p className="text-sm text-slate-300 font-body">
            The requested syllabus chamber (<code className="text-amber-300">{nodeId || "unknown"}</code>) does not exist in the TNPSC archive.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="px-4 py-2 rounded-xl bg-[#FFD700] text-[#1C053A] text-xs font-black flex items-center gap-1.5 shadow-lg hover:brightness-110 transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Sanctuary</span>
          </Link>
          <Link
            href="/realms"
            className="px-4 py-2 rounded-xl bg-[#1C053A] border border-[#FFD700]/50 text-[#FFD700] text-xs font-bold flex items-center gap-1.5 hover:bg-[#6A0DAD]/40 transition-all"
          >
            <Compass className="w-4 h-4" />
            <span>Explore Realms Map</span>
          </Link>
        </div>
      </div>
    );
  }

  return <MicroLessonPlayer lesson={lesson} />;
}

export default function LessonPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-amber-300">
          Loading lesson...
        </div>
      }
    >
      <LessonContent />
    </Suspense>
  );
}

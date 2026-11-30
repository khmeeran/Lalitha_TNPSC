"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Compass,
  MapPin,
  Sparkles,
  BookOpen,
  Sword,
  CheckCircle2,
  Lock,
  ChevronRight,
  Shield,
  Layers,
  ArrowRight,
} from "lucide-react";
import { GameShell } from "../../components/game/GameShell";
import { LalithaAvatar } from "../../components/mascot/LalithaAvatar";
import { useLearning } from "../../context/LearningContext";
import { useLanguage } from "../../context/LanguageContext";
import { TranslationToggle } from "../../components/translation/TranslationToggle";
import {
  REALM_PROGRESSION_CHAIN,
  SYLLABUS_MAPPING,
  getNodeStoryHook,
  REALM_TO_SUBJECT_MAP,
} from "../../data/syllabusMapping";
import { mockAdventureRealms } from "../../data/mockAdventureMapData";
import { AdventureRealm, MapNode, RealmId, LalithaMood } from "../../types/adventureMap";
import { loadMasterTNPSCQuestions, flattenQuestions, QuestionItem } from "../../utils/tnpscDataLoader";

export default function LivingAtlasWorldMapPage() {
  const router = useRouter();
  const { state } = useLearning();
  const { isTamil } = useLanguage();

  const [masterQuestions, setMasterQuestions] = useState<QuestionItem[]>([]);
  const [activeRealmId, setActiveRealmId] = useState<RealmId>("realm_4_ancient");
  const [selectedNode, setSelectedNode] = useState<MapNode | null>(null);
  const [lalithaMood, setLalithaMood] = useState<LalithaMood>("CURIOUS_EXPLORER");

  useEffect(() => {
    loadMasterTNPSCQuestions()
      .then(({ data }) => setMasterQuestions(flattenQuestions(data)))
      .catch(() => {});
  }, []);

  const realms = useMemo<AdventureRealm[]>(() => {
    const historyValues = Object.values(state.questionHistory || {});
    return mockAdventureRealms.map((realm) => {
      const subjectId = REALM_TO_SUBJECT_MAP[realm.id];
      const subjectQuestions = subjectId
        ? masterQuestions.filter((q) => q.subjectId === subjectId)
        : [];
      const correctHistoryIds = new Set(
        historyValues
          .filter((rec) => rec.subjectId === subjectId && rec.lastOutcome === "CORRECT")
          .map((rec) => rec.questionId)
      );
      const correctQuestionCount =
        subjectQuestions.length > 0
          ? subjectQuestions.filter((q) => correctHistoryIds.has(q.id)).length
          : correctHistoryIds.size;

      const bossDefeated = state.bossDefeatedRealms.includes(realm.id);
      const nonBossNodes = realm.nodes.filter(
        (n) => n.nodeType !== "CHAPTER_BOSS" && n.status !== "CHAPTER_BOSS"
      );
      const completedLessonsCount = nonBossNodes.filter((n) =>
        state.completedNodeIds.includes(n.id)
      ).length;

      const hasRealActivity =
        completedLessonsCount > 0 || correctQuestionCount > 0 || bossDefeated;

      let masteryPercentage = 0;
      if (hasRealActivity) {
        const lessonPct =
          nonBossNodes.length > 0 ? (completedLessonsCount / nonBossNodes.length) * 40 : 0;
        const questionPct =
          subjectQuestions.length > 0
            ? (correctQuestionCount / subjectQuestions.length) * 50
            : correctQuestionCount > 0
            ? Math.min(50, correctQuestionCount * 5)
            : 0;
        const bossPct = bossDefeated ? 10 : 0;
        masteryPercentage = Math.min(100, Math.max(1, Math.round(lessonPct + questionPct + bossPct)));
      }

      const nodes: MapNode[] = realm.nodes.map((node) => {
        const isBossNode = node.nodeType === "CHAPTER_BOSS" || node.status === "CHAPTER_BOSS";
        const isDone = isBossNode
          ? bossDefeated
          : state.completedNodeIds.includes(node.id);
        return {
          ...node,
          status: isDone ? "COMPLETED" : isBossNode ? "CHAPTER_BOSS" : "UNLOCKED",
        };
      });

      return {
        ...realm,
        masteryPercentage,
        nodes,
      };
    });
  }, [masterQuestions, state.completedNodeIds, state.questionHistory, state.bossDefeatedRealms]);

  const currentRealm = realms.find((r) => r.id === activeRealmId) || realms[0];
  const syllabusUnit = SYLLABUS_MAPPING.units.find((u) => u.unitNumber === currentRealm.unitNumber);
  const realmChainEntry = REALM_PROGRESSION_CHAIN.find((r) => r.realmId === currentRealm.id);
  const displayRealmName = isTamil
    ? (syllabusUnit?.realmNameTa || realmChainEntry?.nameTa || currentRealm.nameEn)
    : currentRealm.nameEn;

  useEffect(() => {
    const firstPending =
      currentRealm.nodes.find((n) => n.status !== "COMPLETED") || currentRealm.nodes[0];
    setSelectedNode(firstPending);
  }, [activeRealmId, currentRealm]);

  const handleNodeClick = (node: MapNode) => {
    setSelectedNode(node);
    if (node.status === "IN_PROGRESS") {
      setLalithaMood("CURIOUS_EXPLORER");
    } else if (node.status === "COMPLETED") {
      setLalithaMood("TRIUMPHANT_JOY");
    } else if (node.status === "CHAPTER_BOSS") {
      setLalithaMood("DETERMINED");
    } else {
      setLalithaMood("DEEP_THINKING");
    }
  };

  const handleLaunchNode = (node: MapNode) => {
    if (node.status === "CHAPTER_BOSS" || node.nodeType === "CHAPTER_BOSS") {
      const subjId = REALM_TO_SUBJECT_MAP[currentRealm.id];
      router.push(subjId ? `/?subject=${subjId}&difficulty=G1` : "/quiz");
    } else {
      router.push(`/lesson/${node.id}`);
    }
  };

  const handlePracticeRealmQuestions = () => {
    const subjId = REALM_TO_SUBJECT_MAP[currentRealm.id];
    router.push(subjId ? `/?subject=${subjId}` : "/");
  };

  return (
    <GameShell
      activeRealmTitleTa={`உலகம்: ${syllabusUnit?.realmNameTa || realmChainEntry?.nameTa || currentRealm.nameEn}`}
      activeRealmTitleEn={`Realm: ${currentRealm.nameEn}`}
      companionSnippet={`This realm (${displayRealmName}) contains ${currentRealm.nodes.length} syllabus stations. ${
        currentRealm.masteryPercentage > 0
          ? `Current mastery: ${currentRealm.masteryPercentage}%.`
          : "Select any open station to begin exploring!"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Direct Unrestricted Subject Practice Banner (Includes Part A General Tamil & English) */}
        <div className="rounded-2xl bg-gradient-to-r from-[#2D0A4E] to-[#1C053A] border border-[#FFD700]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-lg">
          <div className="text-xs text-amber-100">
            <strong className="text-[#FFD700]">Unrestricted Exam Prep:</strong>{" "}
            Jump straight to any of the <strong>12 TNPSC subjects</strong> (including General Tamil &amp; General English Part A) &amp; build custom topic tests without realm prerequisites.
          </div>
          <button
            onClick={() => router.push("/practice")}
            className="shrink-0 px-3.5 py-1.5 rounded-xl bg-[#FFD700] text-[#1C053A] text-xs font-black hover:brightness-110 transition-all"
          >
            Open 12 Subjects &amp; Test Builder →
          </button>
        </div>

        {/* 1. REALM SELECTOR STRIP (The 10 Realms Carousel) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <div className="shrink-0 text-xs font-bold text-amber-400 flex items-center gap-1.5 px-2">
            <span>🗺️</span>
            <span>{isTamil ? "உலகங்கள்:" : "Realms:"}</span>
          </div>
          {realms.map((realm) => {
            const isSelected = realm.id === activeRealmId;
            const unitMeta = SYLLABUS_MAPPING.units.find((u) => u.unitNumber === realm.unitNumber);
            const rTitle = isTamil ? (unitMeta?.realmNameTa || realm.nameEn) : realm.nameEn;
            return (
              <button
                key={realm.id}
                onClick={() => setActiveRealmId(realm.id)}
                className={`shrink-0 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-2 ${
                  isSelected
                    ? "bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20 scale-105"
                    : "bg-slate-900/80 text-slate-300 border-amber-900/40 hover:border-amber-600 hover:text-amber-200"
                }`}
              >
                <span>Unit {realm.unitNumber}</span>
                <span className="truncate max-w-[140px]">{rTitle}</span>
                <span className="text-[10px] opacity-75">{realm.masteryPercentage}%</span>
              </button>
            );
          })}
        </div>

        {/* 2. LIVING MAP CANVAS & INTERACTIVE NODE TRAIL */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Main Map Canvas (2 Columns) */}
          <div className="lg:col-span-2 rounded-3xl bg-slate-900/90 border-2 border-amber-600/40 p-6 shadow-2xl relative overflow-hidden min-h-[480px] flex flex-col justify-between">
            {/* Top Canvas Bar */}
            <div className="flex items-center justify-between pb-4 border-b border-amber-800/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-xl">
                  🏛️
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-amber-100">{displayRealmName}</h2>
                  <p className="text-xs text-amber-300 font-serif">
                    {isTamil && syllabusUnit?.officialTitleTa ? syllabusUnit.officialTitleTa : currentRealm.officialSourceExam} • {currentRealm.syllabusCode}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-amber-400">{currentRealm.masteryPercentage}% Mastered</span>
                <div className="w-28 h-2 bg-slate-950 rounded-full mt-1 overflow-hidden border border-amber-800/40">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full"
                    style={{ width: `${currentRealm.masteryPercentage}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Path Nodes Display (Open Syllabus Exploration — All Nodes Accessible) */}
            <div className="py-8 grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-10">
              {currentRealm.nodes.map((node, index) => {
                const isSelected = selectedNode?.id === node.id;
                const isBoss = node.nodeType === "CHAPTER_BOSS" || node.status === "CHAPTER_BOSS";
                const isCompleted = isBoss
                  ? state.bossDefeatedRealms.includes(currentRealm.id)
                  : state.completedNodeIds.includes(node.id);
                const isInProgress = !isCompleted && !isBoss && state.activeNodeId === node.id;

                return (
                  <div
                    key={node.id}
                    onClick={() => handleNodeClick(node)}
                    data-testid="map-node"
                    className={`cursor-pointer rounded-2xl border-2 p-4 transition-all relative ${
                      isSelected
                        ? "bg-amber-950/80 border-amber-400 shadow-xl shadow-amber-500/20 scale-[1.02]"
                        : "bg-slate-950/70 border-amber-900/40 hover:border-amber-600 hover:bg-slate-900"
                    }`}
                  >
                    {/* Node Header */}
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-900 border border-amber-800/40 text-amber-300">
                        Level {index + 1}
                      </span>
                      {isCompleted && (
                        <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mastered</span>
                        </span>
                      )}
                      {isInProgress && (
                        <span className="flex items-center gap-1 text-[11px] font-bold text-amber-400 animate-pulse">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Recommended</span>
                        </span>
                      )}
                      {isBoss && (
                        <span className="flex items-center gap-1 text-[11px] font-black text-red-400">
                          <Sword className="w-3.5 h-3.5" />
                          <span>Boss Trial</span>
                        </span>
                      )}
                      {!isCompleted && !isInProgress && !isBoss && (
                        <span className="flex items-center gap-1 text-[11px] font-bold text-sky-400">
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Open</span>
                        </span>
                      )}
                    </div>

                    {(() => {
                      const sNode = syllabusUnit?.nodes?.[index];
                      const titleTa = sNode?.titleTa || (node.titleTa !== node.titleEn ? node.titleTa : undefined);
                      return (
                        <TranslationToggle
                          englishText={node.titleEn}
                          tamilText={titleTa}
                          compact
                          className="text-sm font-bold text-amber-100"
                        />
                      );
                    })()}
                    <p className="text-xs text-slate-400 font-serif italic mt-0.5">{node.subClause}</p>

                    <div className="mt-3 flex items-center justify-between text-xs text-amber-300/80 pt-2 border-t border-amber-900/30">
                      <span>+{node.xpReward} XP</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLaunchNode(node);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                          isBoss
                            ? "bg-red-500 hover:bg-red-400 text-slate-950 font-black shadow-md shadow-red-500/20"
                            : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20"
                        }`}
                      >
                        {isBoss ? "Boss Battle" : "Explore"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom World Map Canvas Footer */}
            <div className="pt-4 border-t border-amber-800/30 flex items-center justify-between text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <span>🧭</span>
                <span>Map Navigation: Select the next historical node to start investigating.</span>
              </div>
              <div className="text-amber-400 font-bold">10 Realms Ready</div>
            </div>
          </div>

          {/* Right Inspection Stele / Explorer Drawer */}
          {selectedNode && (
            <div className="rounded-3xl bg-slate-900/90 border-2 border-amber-600/40 p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-amber-800/30">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  Stele Dossier
                </span>
                <span className="text-xs font-mono text-slate-400">#{selectedNode.id}</span>
              </div>

              {/* Node Title & Lore */}
              {(() => {
                const sNodeIdx = currentRealm.nodes.findIndex((n) => n.id === selectedNode.id);
                const sNode = syllabusUnit?.nodes?.[sNodeIdx];
                const hook = getNodeStoryHook(sNode);
                const nodeTitleTa = sNode?.titleTa || (selectedNode.titleTa !== selectedNode.titleEn ? selectedNode.titleTa : undefined);
                return (
                  <div className="space-y-2">
                    <TranslationToggle
                      englishText={selectedNode.titleEn}
                      tamilText={nodeTitleTa}
                      className="text-lg font-extrabold text-amber-100"
                    />
                    <p className="text-xs text-amber-300 font-serif italic">{selectedNode.subClause}</p>
                    <TranslationToggle
                      englishText={sNode ? hook.narrativeEn : selectedNode.velanTipEn}
                      tamilText={sNode ? hook.narrativeTa : (selectedNode.velanTipTa !== selectedNode.velanTipEn ? selectedNode.velanTipTa : undefined)}
                      className="text-xs text-slate-300 mt-2 leading-relaxed"
                    />
                  </div>
                );
              })()}

              {/* Lalitha Explorer Stance */}
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-amber-700/40 flex items-center gap-3">
                <div className="w-12 h-14 shrink-0 flex items-center justify-center">
                  <LalithaAvatar mood={lalithaMood} size="sm" />
                </div>
                <div className="text-xs text-slate-300">
                  <span className="font-bold text-amber-300 block">Lalitha's Notes:</span>
                  "Every question we master here guarantees higher marks in the TNPSC examination!"
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 space-y-2">
                <button
                  onClick={() => handleLaunchNode(selectedNode)}
                  className={`w-full py-3 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-transform shadow-xl ${
                    selectedNode.status === "CHAPTER_BOSS" || selectedNode.nodeType === "CHAPTER_BOSS"
                      ? "bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white shadow-red-500/20 active:scale-95"
                      : "bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-amber-500/20 active:scale-95"
                  }`}
                >
                  {selectedNode.status === "CHAPTER_BOSS" || selectedNode.nodeType === "CHAPTER_BOSS" ? (
                    <>
                      <Sword className="w-4 h-4" />
                      <span>Start Boss Battle</span>
                    </>
                  ) : (
                    <>
                      <BookOpen className="w-4 h-4" />
                      <span>Enter Chamber</span>
                    </>
                  )}
                </button>
                <button
                  onClick={handlePracticeRealmQuestions}
                  className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-950 hover:bg-slate-800 border border-amber-500/50 text-amber-300 flex items-center justify-center gap-2 transition-all"
                >
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Practice Subject Questions</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </GameShell>
  );
}

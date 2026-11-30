"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Trophy,
  Flame,
  CheckCircle2,
  Lock,
  ArrowLeft,
  Target,
  AlertTriangle,
  BookOpen,
  ArrowRight,
  BarChart3,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import { GameShell } from "../game/GameShell";
import { WizardStats } from "../dashboard/WizardStats";
import { loadMasterTNPSCQuestions, MasterQuestionDatabase } from "../../utils/tnpscDataLoader";
import { computeExamReadiness } from "../../lib/examReadiness";

export const ProgressDashboard: React.FC = () => {
  const { state } = useLearning();
  const [masterDb, setMasterDb] = useState<MasterQuestionDatabase | null>(null);
  const [todayStr, setTodayStr] = useState<string>("2026-11-29");

  useEffect(() => {
    setTodayStr(new Date().toISOString().split("T")[0]);
    loadMasterTNPSCQuestions().then(({ data }) => setMasterDb(data));
  }, []);

  const readiness = useMemo(() => {
    if (!masterDb) return null;
    return computeExamReadiness(
      masterDb,
      state.questionHistory || {},
      state.mockExamHistory || [],
      state.lastExamScorecard,
      todayStr
    );
  }, [masterDb, state.questionHistory, state.mockExamHistory, state.lastExamScorecard, todayStr]);

  const completedNodesCount = (state.completedNodeIds || []).length;
  const streak = state.user?.streakDays ?? 0;
  const attemptedTotal = Object.keys(state.questionHistory || {}).length;
  const manaPoints =
    completedNodesCount > 0 || attemptedTotal > 0
      ? Math.min(100, streak * 15 + attemptedTotal * 2 + completedNodesCount * 10)
      : 0;

  return (
    <GameShell
      activeRealmTitleTa="Reliquary • Achievement & Exam Readiness"
      activeRealmTitleEn="Mastery Reliquary & Exam Readiness Telemetry"
      companionSnippet="Measure true exam readiness through unique question accuracy, subject coverage, and PYQ mastery."
    >
      <div data-testid="progress-dashboard" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        {/* Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900/90 border border-amber-600/40 text-amber-300 text-xs font-bold hover:bg-slate-800 transition-all shadow-md"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Practice Arena</span>
          </Link>
          <span className="text-xs font-serif italic text-amber-300/80">
            TNPSC Wizard Readiness & Reliquary • Level {state.user.level} {state.user.levelTitle}
          </span>
        </div>

        {/* 1. GENUINE EXAM READINESS & COVERAGE TELEMETRY (Decoupled from XP/Streaks) */}
        {readiness && (
          <section
            data-testid="exam-readiness-panel"
            className="bg-slate-900/95 rounded-3xl border-2 border-emerald-500/40 p-6 sm:p-8 shadow-2xl space-y-6"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-emerald-800/30 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-emerald-400" />
                  <h2 className="text-lg sm:text-xl font-black text-emerald-100">
                    Actual Exam Preparation & Question Coverage
                  </h2>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {readiness.readinessSummary} Note: Preparation metrics track verified practice progress and never guarantee exam outcomes.
                </p>
              </div>
              <span className="px-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 self-start md:self-auto">
                {readiness.readinessBand}
              </span>
            </div>

            {/* Key Quantitative KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                <span className="block text-2xl font-black text-amber-300 tabular-nums">
                  {readiness.totalAvailableQuestions}
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Active Question Bank</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                <span className="block text-2xl font-black text-sky-300 tabular-nums">
                  {readiness.uniqueQuestionsAttempted}
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Unique Attempted</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                <span className="block text-2xl font-black text-emerald-400 tabular-nums">
                  {readiness.answeredCorrectly}
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Answered Correctly</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                <span className="block text-2xl font-black text-rose-400 tabular-nums">
                  {readiness.answeredIncorrectly}
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Needs Fix</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                <span className="block text-2xl font-black text-amber-400 tabular-nums">
                  {readiness.overallAccuracyPercent}%
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">True Accuracy</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                <span className="block text-2xl font-black text-purple-300 tabular-nums">
                  {readiness.attemptedVerifiedPyqs}/{readiness.totalVerifiedPyqs}
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">PYQ Coverage</span>
              </div>
            </div>

            {/* Weak Areas & Revision Due Action Strip */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-950/90 border border-amber-700/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    Weak Topics ({readiness.weakTopics.length})
                  </span>
                  <Link
                    href="/?mode=WEAK_TOPICS"
                    className="text-xs font-bold text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <span>Practice Weak Areas</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                {readiness.weakTopics.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No weak topics flagged yet. Practice unseen questions across subjects to diagnose gaps.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {readiness.weakTopics.slice(0, 6).map((wt) => (
                      <Link
                        key={`${wt.subjectId}_${wt.topicId}`}
                        href={`/?subject=${wt.subjectId}&topic=${wt.topicId}&mode=WEAK_TOPICS`}
                        className="px-2.5 py-1 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[11px] font-bold hover:bg-rose-900/60"
                      >
                        {wt.topicName} ({wt.accuracyPercent}%)
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-950/90 border border-amber-700/30 flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-sky-300 block">
                    Revision Due & Mock Exams
                  </span>
                  <p className="text-xs text-slate-300 mt-1">
                    <strong>{readiness.revisionDueCount}</strong>{" "}
                    {readiness.revisionDueCount === 1 ? "question" : "questions"} due for spaced repetition •{" "}
                    <strong>{readiness.mockExamsCompleted}</strong>{" "}
                    {readiness.mockExamsCompleted === 1 ? "mock exam" : "mock exams"} completed
                    {readiness.latestMockExam ? ` (Last: ${readiness.latestMockExam.percentage}%)` : ""}
                  </p>
                </div>
                <Link
                  href="/exam"
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
                >
                  Take Mock Exam
                </Link>
              </div>
            </div>

            {/* Subject-wise Mastery & Coverage Matrix (All 12 Subjects) */}
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300 mb-3 flex items-center gap-1.5">
                <Target className="w-4 h-4" />
                <span>Subject-Wise Bank Coverage (12 Subjects)</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {readiness.subjects.map((subj) => (
                  <Link
                    key={subj.subjectId}
                    href={`/practice?subject=${subj.subjectId}`}
                    className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-amber-500/60 transition-all block space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-100 truncate">
                        {subj.subjectName}
                      </span>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded bg-slate-900 text-amber-300 border border-amber-700/40 shrink-0">
                        {subj.syllabusUnit}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        Attempted: <strong className="text-slate-200">{subj.attempted}/{subj.totalAvailable}</strong> ({subj.unseen} unseen)
                      </span>
                      <span className={subj.accuracyPercent >= 70 ? "text-emerald-400 font-bold" : "text-amber-300 font-bold"}>
                        {subj.attempted > 0 ? `${subj.accuracyPercent}% acc` : "Unstarted"}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 rounded-full"
                        style={{
                          width: `${subj.totalAvailable > 0 ? Math.round((subj.attempted / subj.totalAvailable) * 100) : 0}%`,
                        }}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 2. Scholar Explorer Credential Pedestal */}
        <section className="bg-slate-900/95 rounded-3xl border-2 border-amber-600/40 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="flex flex-col md:flex-row items-center gap-6 justify-between relative z-10">
            <div className="flex items-center gap-4 sm:gap-6">
              <div className="relative">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-amber-400 bg-slate-950 shadow-xl flex items-center justify-center">
                  <img
                    src="/assets/lalitha_character.png"
                    alt="Lalitha"
                    width={96}
                    height={96}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <span className="absolute -bottom-1 -right-1 w-7 h-7 bg-amber-500 text-slate-950 rounded-full flex items-center justify-center font-black text-xs shadow-md border-2 border-slate-950">
                  {state.user.level}
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300 bg-amber-500/20 px-2.5 py-0.5 rounded-full border border-amber-400/40">
                    Level {state.user.level} • {state.user.levelTitle}
                  </span>
                  <span className="flex items-center gap-1 text-xs font-bold text-orange-300 bg-orange-500/20 px-2 py-0.5 rounded-full border border-orange-500/40">
                    <Flame className="w-3.5 h-3.5 fill-orange-400 text-orange-400 animate-pulse" />
                    {streak} Days Streak
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-amber-100">
                  {state.user.name}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-amber-300/80 font-serif italic">
                  {state.user.levelTitle} • TNPSC Commission Aspirant Scholar
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-amber-700/40 text-center min-w-[90px]">
                <span className="block text-2xl font-black text-amber-400">{state.user.currentXp}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">XP ESSENCE</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-cyan-700/40 text-center min-w-[90px]">
                <span className="block text-2xl font-black text-cyan-300">{manaPoints}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">COGNITIVE MANA</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-emerald-700/40 text-center min-w-[90px]">
                <span className="block text-2xl font-black text-emerald-400">{completedNodesCount}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">TOMES UNSEALED</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. GAMIFIED WIZARD STATS & DAILY ORACLE */}
        <WizardStats />

        {/* 4. SACRED RELIC PEDESTALS */}
        <section className="bg-slate-900/90 rounded-3xl border-2 border-amber-600/40 p-6 shadow-2xl space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-4 border-b border-amber-800/30">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-amber-400 bg-slate-950 shadow-lg shrink-0">
                <img
                  src="/assets/prop_relic_urn.png"
                  alt="Sacred Keeladi Urn Relic"
                  width={64}
                  height={64}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-amber-100 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <span>Sacred Relic Pedestals</span>
                </h3>
                <p className="text-xs text-amber-300/80 font-serif italic">
                  Historical insignias earned from Keeladi through the Chola Golden Age
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-amber-400 px-3 py-1 bg-amber-500/10 rounded-full border border-amber-400/30">
              {state.badges.filter((b) => b.isUnlocked).length} / {state.badges.length} Unlocked
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {state.badges.map((badge) => (
              <div
                key={badge.id}
                className={`p-4 rounded-2xl border text-center transition-all flex flex-col items-center justify-between min-h-[140px] ${
                  badge.isUnlocked
                    ? "bg-slate-950/80 border-amber-400/80 shadow-lg shadow-amber-500/10 scale-[1.02]"
                    : "bg-slate-950/40 border-slate-800 opacity-50"
                }`}
              >
                <div className="text-3xl mb-2">{badge.icon}</div>
                <div>
                  <h4 className="text-xs font-bold text-amber-200">{badge.titleTa}</h4>
                  <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">{badge.descriptionTa}</p>
                </div>
                {badge.isUnlocked ? (
                  <span className="mt-2 text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Unlocked</span>
                  </span>
                ) : (
                  <span className="mt-2 text-[10px] font-bold text-slate-500 flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Locked</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </GameShell>
  );
};

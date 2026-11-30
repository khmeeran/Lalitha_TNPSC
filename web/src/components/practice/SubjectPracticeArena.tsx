"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { GameShell } from "../game/GameShell";
import { useLearning } from "../../context/LearningContext";
import { useLanguage } from "../../context/LanguageContext";
import { AudioSpeakButton } from "../audio/AudioSpeakButton";
import {
  flattenQuestions,
  loadMasterTNPSCQuestions,
  MasterQuestionDatabase,
  QuestionItem,
} from "../../utils/tnpscDataLoader";
import { PracticeMode, selectPracticeQuestions } from "../../lib/questionSelector";
import type { ExamGroup } from "../../types/adventureMap";

type ArenaPhase = "BROWSE" | "RUNNING" | "REVIEW";
type ReviewFilter = "ALL" | "INCORRECT" | "CORRECT";
const hasTamilScript = (txt?: string) => Boolean(txt && /[\u0B80-\u0BFF]/.test(txt));

const QUESTION_COUNTS = [5, 10, 20, 25, 50];

const EXAM_OPTIONS: Array<{ value: ExamGroup | "ALL"; label: string; note: string }> = [
  { value: "ALL", label: "All TNPSC Exams", note: "Shows all 12 subjects (General Studies, Aptitude, General Tamil & General English)." },
  { value: "GROUP_1", label: "Group I Prelims", note: "Includes all 10 GS + Aptitude subjects (Part A Tamil/English is tested in Mains eligibility, not Prelims)." },
  { value: "GROUP_2_2A", label: "Group II / IIA", note: "Includes all 12 subjects: General Studies, Aptitude & Part A Language." },
  { value: "GROUP_4_VAO", label: "Group IV / VAO", note: "Includes all 12 subjects tailored for SSLC/VAO standards." },
  { value: "CTSE", label: "CTSE (Technical)", note: "Includes all 10 common General Studies & Aptitude units." },
];

export const SubjectPracticeArena: React.FC = () => {
  const searchParams = useSearchParams();
  const { state, isHydrated, recordQuestionAttempt } = useLearning();
  const { isTamil } = useLanguage();

  const [masterDb, setMasterDb] = useState<MasterQuestionDatabase | null>(null);
  const [allQuestions, setAllQuestions] = useState<QuestionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("ALL");
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [selectedExamGroup, setSelectedExamGroup] = useState<ExamGroup | "ALL">("ALL");
  const [selectedDifficulty, setSelectedDifficulty] = useState<"ALL" | "G4" | "G2" | "G1">("ALL");
  const [selectedMode, setSelectedMode] = useState<PracticeMode>("FRESH");
  const [questionCount, setQuestionCount] = useState<number>(20);
  const [allowRevisit, setAllowRevisit] = useState<boolean>(false);

  const [phase, setPhase] = useState<ArenaPhase>("BROWSE");
  const [testQuestions, setTestQuestions] = useState<QuestionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showTamilText, setShowTamilText] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("ALL");
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);

  useEffect(() => {
    setShowTamilText(isTamil);
  }, [isTamil]);

  useEffect(() => {
    const subjParam = searchParams.get("subject");
    const topicParam = searchParams.get("topic");
    const modeParam = searchParams.get("mode") as PracticeMode | null;
    const examParam = searchParams.get("exam") as ExamGroup | "ALL" | null;
    const diffParam = searchParams.get("difficulty") as "ALL" | "G4" | "G2" | "G1" | null;

    if (subjParam) setSelectedSubjectId(subjParam);
    if (topicParam && topicParam !== "ALL") setSelectedTopicIds([topicParam]);
    if (modeParam && ["FRESH", "UNANSWERED_ONLY", "DUE_REVISION", "WEAK_TOPICS", "PYQ_ONLY", "RANDOM"].includes(modeParam)) {
      setSelectedMode(modeParam);
    }
    if (examParam && ["ALL", "GROUP_1", "GROUP_2_2A", "GROUP_4_VAO", "CTSE"].includes(examParam)) {
      setSelectedExamGroup(examParam);
    }
    if (diffParam && ["ALL", "G4", "G2", "G1"].includes(diffParam)) {
      setSelectedDifficulty(diffParam);
    }
  }, [searchParams]);

  useEffect(() => {
    let mounted = true;
    loadMasterTNPSCQuestions()
      .then(({ data }) => {
        if (!mounted) return;
        setMasterDb(data);
        setAllQuestions(flattenQuestions(data));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (phase !== "RUNNING") return;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const history = state.questionHistory || {};

  const matchesExamAndDifficulty = (q: QuestionItem) => {
    if (selectedExamGroup !== "ALL" && q.examGroups && q.examGroups.length > 0) {
      if (!q.examGroups.includes(selectedExamGroup)) return false;
    }
    if (selectedDifficulty !== "ALL" && q.difficulty !== selectedDifficulty) {
      return false;
    }
    return true;
  };

  // Compute live per-subject telemetry
  const subjectSummaries = useMemo(() => {
    if (!masterDb) return [];
    return masterDb.subjects.map((subj) => {
      let totalAll = 0;
      let available = 0;
      let attempted = 0;
      let correct = 0;
      let incorrect = 0;
      let unseen = 0;

      for (const top of subj.topics) {
        for (const q of top.questions) {
          totalAll++;
          if (!matchesExamAndDifficulty(q)) continue;
          available++;
          const rec = history[q.id];
          if (!rec) {
            unseen++;
          } else {
            attempted++;
            if (rec.lastOutcome === "INCORRECT") {
              incorrect++;
            } else {
              correct++;
            }
          }
        }
      }
      return {
        id: subj.id,
        name: subj.name,
        syllabusUnit: subj.syllabus_unit || "UNIT",
        topicCount: subj.topics.length,
        totalAll,
        available,
        attempted,
        correct,
        incorrect,
        unseen,
      };
    });
  }, [masterDb, history, selectedExamGroup, selectedDifficulty]);

  const activeSubject = useMemo(
    () => masterDb?.subjects.find((s) => s.id === selectedSubjectId) || null,
    [masterDb, selectedSubjectId]
  );

  // Per-topic telemetry for activeSubject
  const topicSummaries = useMemo(() => {
    if (!activeSubject) return [];
    return activeSubject.topics.map((topic) => {
      let totalAll = 0;
      let available = 0;
      let attempted = 0;
      let correct = 0;
      let incorrect = 0;
      let unseen = 0;
      let pyqCount = 0;

      for (const q of topic.questions) {
        totalAll++;
        if (!matchesExamAndDifficulty(q)) continue;
        available++;
        if (q.provenanceType === "VERIFIED_PYQ" || q.is_pyq) pyqCount++;
        const rec = history[q.id];
        if (!rec) {
          unseen++;
        } else {
          attempted++;
          if (rec.lastOutcome === "INCORRECT") {
            incorrect++;
          } else {
            correct++;
          }
        }
      }
      return {
        id: topic.id,
        name: topic.name,
        totalAll,
        available,
        attempted,
        correct,
        incorrect,
        unseen,
        pyqCount,
      };
    });
  }, [activeSubject, history, selectedExamGroup, selectedDifficulty]);

  // Live preview of matching pool for current test builder settings
  const previewSelection = useMemo(() => {
    if (!isHydrated || allQuestions.length === 0) {
      return { totalMatchingPool: 0, unseenRemaining: 0, dueRevisionCount: 0, questions: [] as QuestionItem[], isPoolExhausted: false, exhaustionReason: "" };
    }
    return selectPracticeQuestions(allQuestions, {
      count: questionCount,
      subjectId: selectedSubjectId,
      topicIds: selectedTopicIds,
      examGroup: selectedExamGroup,
      difficulty: selectedDifficulty,
      mode: selectedMode,
      history,
      allowRevisitWhenExhausted: allowRevisit,
    });
  }, [
    isHydrated,
    allQuestions,
    questionCount,
    selectedSubjectId,
    selectedTopicIds,
    selectedExamGroup,
    selectedDifficulty,
    selectedMode,
    history,
    allowRevisit,
  ]);

  const handleSelectSubject = (subjId: string) => {
    setSelectedSubjectId(subjId);
    setSelectedTopicIds([]);
    setAllowRevisit(false);
    setLaunchNotice(null);
    setPhase("BROWSE");
  };

  const handleToggleTopic = (topicId: string) => {
    setSelectedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
    setLaunchNotice(null);
  };

  const handleStartTest = (overrideMode?: PracticeMode, overrideAllowRevisit?: boolean) => {
    const modeToUse = overrideMode || selectedMode;
    const revisitToUse = overrideAllowRevisit !== undefined ? overrideAllowRevisit : allowRevisit;
    const result = selectPracticeQuestions(allQuestions, {
      count: questionCount,
      subjectId: selectedSubjectId,
      topicIds: selectedTopicIds,
      examGroup: selectedExamGroup,
      difficulty: selectedDifficulty,
      mode: modeToUse,
      history,
      allowRevisitWhenExhausted: revisitToUse,
    });

    if (result.questions.length === 0) {
      setLaunchNotice(
        result.exhaustionReason ||
          "No unseen questions match the current filters. Try switching Mode to Random Mix, enabling Revisit, or broadening filters."
      );
      return;
    }

    setLaunchNotice(null);
    setTestQuestions(result.questions);
    setActiveIndex(0);
    setAnswers({});
    setElapsedSeconds(0);
    setReviewFilter("ALL");
    setPhase("RUNNING");
  };

  const handleChooseOption = (q: QuestionItem, optIndex: number) => {
    if (answers[q.id] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [q.id]: optIndex }));
    const isCorrect = optIndex === q.correct_answer;
    recordQuestionAttempt(q.id, isCorrect, {
      subjectId: q.subjectId,
      topicId: q.topicId,
    });
  };

  const handleFinishTest = () => {
    setPhase("REVIEW");
  };

  const scoreMetrics = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;
    for (const q of testQuestions) {
      const chosen = answers[q.id];
      if (chosen === undefined) {
        unanswered++;
      } else if (chosen === q.correct_answer) {
        correct++;
      } else {
        incorrect++;
      }
    }
    const total = testQuestions.length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { total, correct, incorrect, unanswered, pct };
  }, [testQuestions, answers]);

  const reviewedItems = useMemo(() => {
    return testQuestions.filter((q) => {
      const chosen = answers[q.id];
      if (reviewFilter === "INCORRECT") return chosen !== undefined && chosen !== q.correct_answer;
      if (reviewFilter === "CORRECT") return chosen === q.correct_answer;
      return true;
    });
  }, [testQuestions, answers, reviewFilter]);

  const activeExamMeta = EXAM_OPTIONS.find((e) => e.value === selectedExamGroup) || EXAM_OPTIONS[0];

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const currentQuestion = testQuestions[activeIndex];
  const currentChosen = currentQuestion ? answers[currentQuestion.id] : undefined;

  return (
    <GameShell
      activeRealmTitleTa="12 TNPSC பாடங்கள் • நேரடி தேர்வு பயிற்சி"
      activeRealmTitleEn="Unrestricted Subject Practice & Custom Test Arena"
      companionSnippet="Choose any subject, select one or multiple topics, pick question count, and start practicing immediately!"
    >
      <div data-testid="subject-practice-arena" className="max-w-7xl mx-auto w-full px-3 sm:px-6 py-5 space-y-5">
        {/* Top Bar: Breadcrumb + Exam Filter + Direct Subject Quick-Switcher */}
        <div className="bg-slate-900/95 border-2 border-[#FFD700]/40 rounded-2xl p-4 shadow-xl space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-[#FFD700]/40 text-[#FFD700] text-xs font-bold hover:bg-slate-800"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Sanctuary Home</span>
              </Link>
              {selectedSubjectId !== "ALL" && (
                <button
                  onClick={() => handleSelectSubject("ALL")}
                  data-testid="back-to-all-subjects-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#6A0DAD]/60 border border-[#FFD700]/40 text-amber-100 text-xs font-bold hover:brightness-110"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>All 12 Subjects</span>
                </button>
              )}
              <span className="text-xs font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 px-2.5 py-1 rounded-full">
                {allQuestions.length} Active Questions • Zero Locks
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Filter className="w-4 h-4 text-[#FFD700]" />
              <label htmlFor="global-exam-filter" className="text-xs font-bold text-amber-200">
                Target Exam:
              </label>
              <select
                id="global-exam-filter"
                aria-label="Target Exam Filter"
                value={selectedExamGroup}
                onChange={(e) => {
                  setSelectedExamGroup(e.target.value as ExamGroup | "ALL");
                  setAllowRevisit(false);
                }}
                className="bg-slate-950 text-[#FFD700] border border-[#FFD700]/40 rounded-xl px-3 py-1.5 text-xs font-bold"
              >
                {EXAM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-[11px] text-slate-300">{activeExamMeta.note}</p>

          {/* Persistent 12-Subject Quick Switcher Strip (Desktop & Mobile Horizontal Scroll) */}
          <div
            data-testid="subject-quick-switcher"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-slate-800"
          >
            <button
              onClick={() => handleSelectSubject("ALL")}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                selectedSubjectId === "ALL"
                  ? "bg-[#FFD700] text-slate-950 border-[#FFD700]"
                  : "bg-slate-950 text-slate-300 border-slate-800 hover:border-amber-500/50"
              }`}
            >
              All 12 Subjects
            </button>
            {subjectSummaries.map((subj) => {
              const active = selectedSubjectId === subj.id;
              return (
                <button
                  key={subj.id}
                  data-testid={`quick-switch-${subj.id}`}
                  onClick={() => handleSelectSubject(subj.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                    active
                      ? "bg-[#FFD700] text-slate-950 border-[#FFD700] shadow"
                      : "bg-slate-950 text-slate-200 border-slate-800 hover:border-amber-500/60"
                  }`}
                >
                  <span>{subj.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      active ? "bg-slate-900/20 text-slate-950" : "bg-slate-800 text-amber-300"
                    }`}
                  >
                    {subj.available}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {loading && (
          <div className="p-8 text-center text-sm font-bold text-amber-300 bg-slate-900/80 rounded-2xl border border-amber-700/30">
            Loading active TNPSC question bank across all 12 subjects...
          </div>
        )}

        {/* VIEW 1: ALL 12 SUBJECTS DIRECTORY */}
        {!loading && phase === "BROWSE" && selectedSubjectId === "ALL" && (
          <section data-testid="all-subjects-grid" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-black text-[#FFD700]">
                  All 12 TNPSC Syllabus Subjects (Open Access)
                </h2>
                <p className="text-xs text-slate-300">
                  Pick any subject directly to inspect topics, view unseen/correct/incorrect progress, and launch a custom practice test.
                </p>
              </div>
              <button
                onClick={() => handleStartTest()}
                data-testid="quick-mixed-test-btn"
                className="self-start sm:self-auto px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start {questionCount}-Q Mixed Test Across Subjects</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {subjectSummaries.map((subj) => {
                const pctAttempted =
                  subj.available > 0 ? Math.round((subj.attempted / subj.available) * 100) : 0;
                const isExcludedByExam = subj.available === 0 && subj.totalAll > 0;
                return (
                  <div
                    key={subj.id}
                    data-testid={`subject-card-${subj.id}`}
                    className="bg-slate-900/95 rounded-2xl border-2 border-slate-800 hover:border-[#FFD700]/60 p-4 flex flex-col justify-between gap-3 transition-all shadow-lg"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-amber-100 leading-snug">
                          {subj.name}
                        </h3>
                        <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded bg-purple-950 text-purple-200 border border-purple-500/40">
                          {subj.syllabusUnit}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] pt-1">
                        <div className="bg-slate-950 rounded-lg p-1.5 border border-slate-800">
                          <span className="block font-black text-amber-300 text-xs">{subj.available}</span>
                          <span className="text-slate-400">Avail</span>
                        </div>
                        <div className="bg-slate-950 rounded-lg p-1.5 border border-slate-800">
                          <span className="block font-black text-sky-300 text-xs">{subj.unseen}</span>
                          <span className="text-slate-400">Unseen</span>
                        </div>
                        <div className="bg-slate-950 rounded-lg p-1.5 border border-slate-800">
                          <span className="block font-black text-emerald-400 text-xs">{subj.correct}</span>
                          <span className="text-slate-400">Correct</span>
                        </div>
                        <div className="bg-slate-950 rounded-lg p-1.5 border border-slate-800">
                          <span className="block font-black text-rose-400 text-xs">{subj.incorrect}</span>
                          <span className="text-slate-400">Wrong</span>
                        </div>
                      </div>

                      {isExcludedByExam ? (
                        <p className="text-[11px] text-amber-300/90 bg-amber-950/40 border border-amber-700/30 rounded-lg px-2.5 py-1.5">
                          {subj.totalAll} Qs exist, not part of {activeExamMeta.label}. Select &quot;All TNPSC Exams&quot; or Group II/IV to access.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>{subj.topicCount} canonical topics</span>
                            <span>{pctAttempted}% attempted</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 rounded-full"
                              style={{ width: `${pctAttempted}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => handleSelectSubject(subj.id)}
                      data-testid={`open-subject-${subj.id}`}
                      className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-all flex items-center justify-center gap-1.5"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Choose Topics &amp; Test ({subj.topicCount})</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* VIEW 2: TOPIC EXPLORER & CUSTOM PRACTICE TEST BUILDER */}
        {!loading && phase === "BROWSE" && activeSubject && (
          <div data-testid="subject-topic-builder" className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
            {/* Left 2 Columns: Topics in Subject */}
            <div className="lg:col-span-2 bg-slate-900/95 border-2 border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black px-2 py-0.5 rounded bg-purple-950 text-purple-200 border border-purple-500/40">
                      {activeSubject.syllabus_unit}
                    </span>
                    <h2 className="text-base sm:text-lg font-black text-[#FFD700]">
                      {activeSubject.name} — Topics ({topicSummaries.length})
                    </h2>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Select one or multiple topics below (or leave unselected to test across all topics in {activeSubject.name}).
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedTopicIds(topicSummaries.map((t) => t.id))}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-amber-200 text-[11px] font-bold hover:bg-slate-700"
                  >
                    Select All
                  </button>
                  <button
                    onClick={() => setSelectedTopicIds([])}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold hover:bg-slate-700"
                  >
                    Clear ({selectedTopicIds.length})
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {topicSummaries.map((topic) => {
                  const isSelected = selectedTopicIds.includes(topic.id);
                  const isExhausted = topic.available > 0 && topic.unseen === 0;
                  const isEmpty = topic.available === 0;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => handleToggleTopic(topic.id)}
                      data-testid={`topic-card-${topic.id}`}
                      aria-pressed={isSelected}
                      className={`text-left p-3.5 rounded-2xl border-2 transition-all space-y-2 ${
                        isSelected
                          ? "bg-amber-950/60 border-[#FFD700] shadow-lg shadow-amber-500/10"
                          : "bg-slate-950/80 border-slate-800 hover:border-amber-500/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs sm:text-sm font-bold text-amber-100 leading-snug">
                          {isSelected ? "☑ " : "☐ "}
                          {topic.name}
                        </span>
                        {isEmpty ? (
                          <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                            EMPTY IN FILTER
                          </span>
                        ) : isExhausted ? (
                          <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded bg-amber-900/60 text-amber-300 border border-amber-600/40">
                            EXHAUSTED
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-600/40">
                            {topic.unseen} UNSEEN
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300">
                        <span>Total: <strong>{topic.available}</strong></span>
                        <span>Attempted: <strong>{topic.attempted}</strong></span>
                        <span className="text-emerald-400">Correct: <strong>{topic.correct}</strong></span>
                        <span className="text-rose-400">Wrong: <strong>{topic.incorrect}</strong></span>
                        {topic.pyqCount > 0 && (
                          <span className="text-amber-300">PYQs: <strong>{topic.pyqCount}</strong></span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Custom Practice Test Builder */}
            <div
              data-testid="test-config-panel"
              className="bg-slate-900/95 border-2 border-[#FFD700]/50 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
                <Target className="w-5 h-5 text-[#FFD700]" />
                <h3 className="text-base font-black text-[#FFD700]">Create Practice Test</h3>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label htmlFor="cfg-count" className="block font-bold text-slate-300 mb-1">
                    Number of Questions
                  </label>
                  <select
                    id="cfg-count"
                    aria-label="Number of Questions"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-bold text-amber-200"
                  >
                    {QUESTION_COUNTS.map((cnt) => (
                      <option key={cnt} value={cnt}>
                        {cnt} Questions
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cfg-difficulty" className="block font-bold text-slate-300 mb-1">
                    Difficulty Level
                  </label>
                  <select
                    id="cfg-difficulty"
                    aria-label="Test Difficulty"
                    value={selectedDifficulty}
                    onChange={(e) => {
                      setSelectedDifficulty(e.target.value as "ALL" | "G4" | "G2" | "G1");
                      setAllowRevisit(false);
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-bold text-purple-200"
                  >
                    <option value="ALL">Mixed (All Tiers)</option>
                    <option value="G4">Easy (Group IV Standard)</option>
                    <option value="G2">Medium (Group II Analytical)</option>
                    <option value="G1">Hard (Group I Degree)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cfg-mode" className="block font-bold text-slate-300 mb-1">
                    Question Selection Mode
                  </label>
                  <select
                    id="cfg-mode"
                    aria-label="Test Question Mode"
                    value={selectedMode}
                    onChange={(e) => {
                      setSelectedMode(e.target.value as PracticeMode);
                      setAllowRevisit(false);
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 font-bold text-emerald-300"
                  >
                    <option value="FRESH">Fresh (Unseen First)</option>
                    <option value="UNANSWERED_ONLY">Unanswered Only</option>
                    <option value="DUE_REVISION">Revision (Due SRS)</option>
                    <option value="WEAK_TOPICS">Weak Topics</option>
                    <option value="PYQ_ONLY">Verified PYQ Only</option>
                    <option value="RANDOM">Random Mix</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={allowRevisit}
                    onChange={(e) => setAllowRevisit(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  <span>Allow revisits if unseen questions are exhausted</span>
                </label>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Selected Scope:</span>
                  <span className="font-bold text-amber-200">
                    {selectedTopicIds.length > 0
                      ? `${selectedTopicIds.length} topic(s)`
                      : `All ${topicSummaries.length} topics`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Matching Pool:</span>
                  <span className="font-bold text-slate-200">{previewSelection.totalMatchingPool} Qs</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Unseen Available:</span>
                  <span className="font-bold text-emerald-400">{previewSelection.unseenRemaining} Qs</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Questions Ready to Serve:</span>
                  <span className="font-black text-[#FFD700]">{previewSelection.questions.length} Qs</span>
                </div>
              </div>

              {launchNotice && (
                <div
                  data-testid="empty-pool-notice"
                  className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 space-y-2"
                >
                  <p>{launchNotice}</p>
                  {previewSelection.totalMatchingPool > 0 && (
                    <button
                      onClick={() => handleStartTest("RANDOM", true)}
                      className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px]"
                    >
                      Practice Existing Pool Anyway
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                data-testid="start-practice-test-btn"
                onClick={() => handleStartTest()}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FFD700] to-[#F59E0B] text-slate-950 font-black text-sm shadow-lg hover:brightness-110 transition-all flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>Start Test ({previewSelection.questions.length || 0} Qs)</span>
              </button>
            </div>
          </div>
        )}

        {/* VIEW 3: ACTIVE TEST RUNNER */}
        {phase === "RUNNING" && currentQuestion && (
          <div data-testid="practice-test-runner" className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-start">
            {/* Left 3 Columns: Question Card */}
            <div
              data-testid="practice-question-card"
              className="lg:col-span-3 bg-slate-900/95 border-2 border-[#FFD700]/50 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-1 rounded-lg bg-[#FFD700]/20 border border-[#FFD700]/50 text-[#FFD700] text-xs font-black">
                    Question {activeIndex + 1} / {testQuestions.length}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-amber-200 text-xs font-bold">
                    {currentQuestion.subjectName} • {currentQuestion.topicName}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-purple-950 text-purple-200 border border-purple-500/40 text-[10px] font-black">
                    {currentQuestion.difficulty || "G2"}
                  </span>
                  {currentQuestion.is_pyq || currentQuestion.provenanceType === "VERIFIED_PYQ" ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 text-[10px] font-black">
                      VERIFIED PYQ
                    </span>
                  ) : currentQuestion.verificationStatus === "VERIFIED" ? (
                    <span className="px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-500/40 text-[10px] font-black">
                      VERIFIED PRACTICE
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-500/40 text-[10px] font-black">
                      PRACTICE (UNREVIEWED)
                    </span>
                  )}
                  {!hasTamilScript(currentQuestion.questionTa) && (
                    <span
                      data-testid="en-only-badge"
                      className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-600/60 text-[10px] font-bold"
                      title="Tamil translation not yet available for this question"
                    >
                      EN only
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 text-xs font-mono text-amber-300 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDuration(elapsedSeconds)}
                  </span>
                  <button
                    onClick={() => setShowTamilText(!showTamilText)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-amber-200 text-xs font-bold hover:bg-slate-700"
                  >
                    {showTamilText ? "EN View" : "தமிழ் View"}
                  </button>
                  <AudioSpeakButton
                    textEn={currentQuestion.question}
                    textTa={currentQuestion.questionTa || currentQuestion.question}
                    labelEn="Read"
                    labelTa="கேட்க"
                    variant="gold"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p
                  data-testid="practice-question-stem"
                  className="text-base sm:text-lg font-bold text-white leading-relaxed"
                >
                  {showTamilText && hasTamilScript(currentQuestion.questionTa)
                    ? currentQuestion.questionTa
                    : currentQuestion.question}
                </p>
                {showTamilText && !hasTamilScript(currentQuestion.questionTa) && (
                  <p className="text-[11px] text-amber-300/90 italic">
                    Tamil translation is not yet available for this question — showing English.
                  </p>
                )}
                {showTamilText &&
                  hasTamilScript(currentQuestion.questionTa) &&
                  currentQuestion.questionTa !== currentQuestion.question && (
                  <p className="text-xs text-slate-400">{currentQuestion.question}</p>
                )}
                <p className="text-[11px] text-slate-400">
                  Source:{" "}
                  {/\.(parquet|csv|json)$/i.test(currentQuestion.source || "") ||
                  /(hf_|cais|mmlu|prophecy|braingrain|acq_|tamil_pyq_)/i.test(currentQuestion.source || "")
                    ? currentQuestion.provenanceType === "VERIFIED_PYQ" || currentQuestion.is_pyq
                      ? "Verified TNPSC PYQ Archive"
                      : "TNPSC Curriculum Practice"
                    : currentQuestion.source || "TNPSC Curriculum Practice"}
                </p>
              </div>

              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const displayOpt =
                    showTamilText && currentQuestion.optionsTa?.[idx] ? currentQuestion.optionsTa[idx] : opt;
                  const isAnswered = currentChosen !== undefined;
                  const isSelected = currentChosen === idx;
                  const isCorrectOpt = idx === currentQuestion.correct_answer;

                  let style = "bg-slate-950 border-slate-800 text-slate-100 hover:border-amber-500/60";
                  if (isAnswered) {
                    if (isCorrectOpt) {
                      style = "bg-emerald-950/70 border-emerald-400 text-emerald-100";
                    } else if (isSelected) {
                      style = "bg-rose-950/70 border-rose-400 text-rose-100";
                    } else {
                      style = "bg-slate-950/50 border-slate-800/60 text-slate-400";
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleChooseOption(currentQuestion, idx)}
                      data-testid={`practice-option-${idx}`}
                      className={`w-full text-left p-3.5 rounded-xl border-2 transition-all flex items-center justify-between gap-3 ${style}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-xs font-black shrink-0">
                          {["A", "B", "C", "D"][idx]}
                        </span>
                        <span className="text-sm font-medium">{displayOpt}</span>
                      </div>
                      {isAnswered && isCorrectOpt && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                      {isAnswered && isSelected && !isCorrectOpt && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Instant Explanation Banner */}
              {currentChosen !== undefined && (
                <div
                  data-testid="instant-explanation-box"
                  className={`p-4 rounded-xl border text-xs space-y-1 ${
                    currentChosen === currentQuestion.correct_answer
                      ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-100"
                      : "bg-amber-950/40 border-amber-500/40 text-amber-100"
                  }`}
                >
                  <div className="font-black flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {currentChosen === currentQuestion.correct_answer ? "Correct!" : "Review Explanation:"}
                    </span>
                  </div>
                  <p className="leading-relaxed">
                    {showTamilText && currentQuestion.explanationTa
                      ? currentQuestion.explanationTa
                      : currentQuestion.explanation}
                  </p>
                </div>
              )}

              {/* Footer Nav */}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 disabled:opacity-40 text-slate-200 text-xs font-bold flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center gap-2">
                  {activeIndex < testQuestions.length - 1 ? (
                    <button
                      type="button"
                      data-testid="next-question-btn"
                      onClick={() => setActiveIndex((i) => Math.min(testQuestions.length - 1, i + 1))}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    data-testid="finish-test-btn"
                    onClick={handleFinishTest}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
                  >
                    Finish &amp; Score Test
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Question Palette */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-amber-200">
                <span>Question Palette</span>
                <span>
                  {Object.keys(answers).length}/{testQuestions.length}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {testQuestions.map((q, idx) => {
                  const ans = answers[q.id];
                  const isCurr = idx === activeIndex;
                  let cls = "bg-slate-950 border-slate-800 text-slate-300";
                  if (ans !== undefined) {
                    cls =
                      ans === q.correct_answer
                        ? "bg-emerald-600/30 border-emerald-400 text-emerald-200"
                        : "bg-rose-600/30 border-rose-400 text-rose-200";
                  }
                  if (isCurr) cls += " ring-2 ring-[#FFD700]";
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`h-8 rounded-lg border text-xs font-bold ${cls}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setPhase("BROWSE")}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Cancel / Switch Subject
              </button>
            </div>
          </div>
        )}

        {/* VIEW 4: POST-TEST SCORECARD & EXPLANATIONS */}
        {phase === "REVIEW" && (
          <div data-testid="test-scorecard" className="space-y-5">
            <div className="bg-slate-900/95 border-2 border-[#FFD700]/50 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-black text-[#FFD700]">Practice Test Completed!</h2>
                  <p className="text-xs text-slate-300">
                    {activeSubject?.name || "Mixed Subjects"} • Time: {formatDuration(elapsedSeconds)}
                  </p>
                </div>
                <div className="text-3xl font-black text-emerald-400 tabular-nums">
                  {scoreMetrics.correct} / {scoreMetrics.total} ({scoreMetrics.pct}%)
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40">
                  <span className="block text-xl font-black text-emerald-400">{scoreMetrics.correct}</span>
                  <span className="text-slate-300">Correct</span>
                </div>
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/40">
                  <span className="block text-xl font-black text-rose-400">{scoreMetrics.incorrect}</span>
                  <span className="text-slate-300">Incorrect</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="block text-xl font-black text-slate-300">{scoreMetrics.unanswered}</span>
                  <span className="text-slate-400">Unanswered</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  data-testid="retry-unseen-btn"
                  onClick={() => handleStartTest("UNANSWERED_ONLY", false)}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Using Unseen Questions</span>
                </button>
                <button
                  type="button"
                  data-testid="reconfigure-test-btn"
                  onClick={() => setPhase("BROWSE")}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
                >
                  Change Topic / Count
                </button>
                <button
                  type="button"
                  data-testid="switch-subject-btn"
                  onClick={() => handleSelectSubject("ALL")}
                  className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold"
                >
                  Switch Subject (All 12)
                </button>
                <Link
                  href="/progress"
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-200 text-xs font-bold"
                >
                  View Readiness Progress
                </Link>
              </div>
            </div>

            {/* Answer & Explanation Review List */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-amber-200">Answer Review &amp; Explanations</h3>
                <div className="flex items-center gap-1.5 text-xs">
                  {(["ALL", "INCORRECT", "CORRECT"] as ReviewFilter[]).map((rf) => (
                    <button
                      key={rf}
                      onClick={() => setReviewFilter(rf)}
                      data-testid={`review-filter-${rf.toLowerCase()}`}
                      className={`px-3 py-1 rounded-lg font-bold border ${
                        reviewFilter === rf
                          ? "bg-[#FFD700] text-slate-950 border-[#FFD700]"
                          : "bg-slate-950 text-slate-300 border-slate-800"
                      }`}
                    >
                      {rf === "ALL"
                        ? `All (${testQuestions.length})`
                        : rf === "INCORRECT"
                        ? `Incorrect (${scoreMetrics.incorrect})`
                        : `Correct (${scoreMetrics.correct})`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {reviewedItems.map((q, idx) => {
                  const chosen = answers[q.id];
                  const isCorrect = chosen === q.correct_answer;
                  return (
                    <div
                      key={q.id}
                      data-testid="reviewed-question-item"
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-amber-300">
                          #{idx + 1} • {q.topicName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-black ${
                            chosen === undefined
                              ? "bg-slate-800 text-slate-300"
                              : isCorrect
                              ? "bg-emerald-950 text-emerald-300"
                              : "bg-rose-950 text-rose-300"
                          }`}
                        >
                          {chosen === undefined ? "UNANSWERED" : isCorrect ? "CORRECT" : "INCORRECT"}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-white">{q.question}</p>
                      <div className="flex flex-wrap gap-3 text-xs">
                        <span className="text-slate-300">
                          Your answer:{" "}
                          <strong>{chosen !== undefined ? q.options[chosen] : "Not answered"}</strong>
                        </span>
                        <span className="text-emerald-400">
                          Correct answer: <strong>{q.options[q.correct_answer]}</strong>
                        </span>
                      </div>
                      <p className="text-slate-300 leading-relaxed bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                        {q.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
};

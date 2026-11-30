"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Search,
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import { useLanguage } from "../../context/LanguageContext";
import { TranslationToggle } from "../translation/TranslationToggle";
import { AudioSpeakButton } from "../audio/AudioSpeakButton";
import { MOCK_PYQS } from "../../data/mockPYQData";
import { GameShell } from "../game/GameShell";
import { loadMasterTNPSCQuestions, flattenQuestions } from "../../utils/tnpscDataLoader";

interface UnifiedPYQItem {
  id: string;
  subjectId: string;
  subjectName: string;
  topicId: string;
  examGroup: string;
  examGroups?: string[];
  year: number;
  paperName: string;
  questionNumber?: number;
  topicTitle: string;
  questionTa: string;
  questionEn: string;
  options: Array<{ id: "A" | "B" | "C" | "D"; textTa: string; textEn: string }>;
  correctOptionId: "A" | "B" | "C" | "D";
  officialCitation: string;
  explanationTa: string;
  explanationEn: string;
}

function normStem(t: string): string {
  return (t || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
}

export const PYQExplorer: React.FC = () => {
  const { state, togglePYQBookmark, recordQuestionAttempt } = useLearning();
  const { isTamil } = useLanguage();

  const [bankPyqs, setBankPyqs] = useState<UnifiedPYQItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string>("ALL");
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [unansweredOnly, setUnansweredOnly] = useState<boolean>(false);
  const [userSelections, setUserSelections] = useState<Record<string, string>>({});
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    loadMasterTNPSCQuestions().then(({ data }) => {
      const optLetters: Array<"A" | "B" | "C" | "D"> = ["A", "B", "C", "D"];
      const verifiedFromBank: UnifiedPYQItem[] = flattenQuestions(data)
        .filter((q) => q.provenanceType === "VERIFIED_PYQ" || q.is_pyq === true)
        .map((q) => {
          const groups = q.examGroups || [];
          const primaryGroup = groups.includes("CTSE")
            ? "CTSE"
            : q.group?.includes("4") || groups.includes("GROUP_4_VAO")
            ? "GROUP_4_VAO"
            : q.group?.includes("2") || groups.includes("GROUP_2_2A")
            ? "GROUP_2_2A"
            : "GROUP_1";
          return {
            id: q.id,
            subjectId: q.subjectId || "general",
            subjectName: q.subjectName || "General Studies",
            topicId: q.topicId || "general",
            examGroup: primaryGroup,
            examGroups: groups,
            year: q.year || 2022,
            paperName: q.subjectName || "General Studies",
            questionNumber: q.questionNumber,
            topicTitle: q.topicName || q.group || "TNPSC PYQ",
            questionTa: q.questionTa || q.question,
            questionEn: q.question,
            options: optLetters.map((letter, idx) => ({
              id: letter,
              textTa: q.optionsTa?.[idx] || q.options[idx] || "",
              textEn: q.options[idx] || "",
            })),
            correctOptionId: optLetters[q.correct_answer] || "A",
            officialCitation: q.source || `TNPSC ${q.group} ${q.year}`,
            explanationTa: q.explanationTa || q.explanation,
            explanationEn: q.explanation,
          };
        });

      // Keep archive total strictly aligned with Verified PYQ count on Progress Dashboard
      setBankPyqs(verifiedFromBank);
    });
  }, []);

  const allPyqs = useMemo<UnifiedPYQItem[]>(() => {
    if (bankPyqs.length > 0) return bankPyqs;
    return MOCK_PYQS.map((m) => ({
      id: m.id,
      subjectId: m.realmId,
      subjectName: m.topicTitle,
      topicId: m.realmId,
      examGroup: m.examGroup,
      year: m.year,
      paperName: m.paperName,
      questionNumber: m.questionNumber,
      topicTitle: m.topicTitle,
      questionTa: m.questionTa,
      questionEn: m.questionEn,
      options: m.options,
      correctOptionId: m.correctOptionId,
      officialCitation: m.officialCitation,
      explanationTa: m.explanationTa,
      explanationEn: m.explanationEn,
    }));
  }, [bankPyqs]);

  const availableSubjects = useMemo(() => {
    const map = new Map<string, string>();
    allPyqs.forEach((q) => map.set(q.subjectId, q.subjectName));
    return Array.from(map.entries());
  }, [allPyqs]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    allPyqs.forEach((q) => set.add(String(q.year)));
    return ["ALL", ...Array.from(set).sort((a, b) => Number(b) - Number(a))];
  }, [allPyqs]);

  const filteredQuestions = allPyqs.filter((q) => {
    if (selectedGroup !== "ALL") {
      if (selectedGroup === "CTSE") {
        const ctseMatch =
          q.examGroup === "CTSE" || Boolean(q.examGroups?.includes("CTSE"));
        if (!ctseMatch) return false;
      } else {
        const matchesGroup =
          q.examGroup === selectedGroup || Boolean(q.examGroups?.includes(selectedGroup));
        if (!matchesGroup) return false;
      }
    }
    if (selectedYear !== "ALL" && q.year.toString() !== selectedYear) return false;
    if (selectedSubject !== "ALL" && q.subjectId !== selectedSubject) return false;
    if (unansweredOnly && state.questionHistory?.[q.id]) return false;
    if (searchQuery.trim()) {
      const qLower = searchQuery.toLowerCase();
      const matchTa = (q.questionTa || "").toLowerCase().includes(qLower);
      const matchEn = (q.questionEn || "").toLowerCase().includes(qLower);
      const matchTopic = q.topicTitle.toLowerCase().includes(qLower);
      const matchNum = q.questionNumber ? q.questionNumber.toString().includes(qLower) : false;
      if (!matchTa && !matchEn && !matchTopic && !matchNum) return false;
    }
    return true;
  });

  const handleSelectOption = (question: UnifiedPYQItem, optionId: string) => {
    setUserSelections((prev) => ({
      ...prev,
      [question.id]: optionId,
    }));
    setRevealedKeys((prev) => ({
      ...prev,
      [question.id]: true,
    }));
    recordQuestionAttempt(question.id, optionId === question.correctOptionId, {
      subjectId: question.subjectId,
      topicId: question.topicId,
    });
  };

  const handleToggleReveal = (questionId: string) => {
    setRevealedKeys((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  return (
    <GameShell
      activeRealmTitleTa="Royal Archives • Verified Previous Year Questions"
      activeRealmTitleEn="Royal Commission Archives • Verified PYQ Vault"
      companionSnippet="Practice only verified TNPSC Previous Year Questions with official citations."
    >
      <div data-testid="pyq-explorer" className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <section className="bg-slate-900/90 rounded-3xl border-2 border-amber-600/40 p-5 sm:p-6 shadow-2xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-xl font-extrabold text-amber-100 flex items-center gap-2">
                <span>📜</span>
                <span>Verified Previous Year Questions (PYQs)</span>
              </h2>
              <p className="text-xs text-amber-300/80 font-serif italic">
                Strictly verified TNPSC Group 1, Group 2/2A & Group 4/VAO archive items — original practice questions are excluded here.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/?mode=PYQ_ONLY"
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Arena PYQ Mode</span>
              </Link>
              <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                {filteredQuestions.length} Archive Questions
              </span>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search verified PYQs, topics, or citations..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-amber-700/40 text-amber-100 placeholder:text-slate-500 text-xs sm:text-sm focus:outline-hidden focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-amber-800/30">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-amber-300 mr-1">Exam:</span>
              {[
                { id: "ALL", label: "All" },
                { id: "GROUP_4_VAO", label: "Group 4" },
                { id: "GROUP_2_2A", label: "Group 2" },
                { id: "GROUP_1", label: "Group 1" },
                { id: "CTSE", label: "CTSE" },
              ].map((grp) => (
                <button
                  key={grp.id}
                  onClick={() => setSelectedGroup(grp.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    selectedGroup === grp.id
                      ? "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20"
                      : "bg-slate-950 text-slate-400 border border-amber-800/40 hover:text-amber-200"
                  }`}
                >
                  {grp.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                aria-label="Filter PYQs by subject"
                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-amber-800/40 text-amber-200 text-xs font-bold"
              >
                <option value="ALL">All Subjects</option>
                {availableSubjects.map(([sid, sname]) => (
                  <option key={sid} value={sid}>
                    {sname}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="Filter PYQs by year"
                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-amber-800/40 text-amber-200 text-xs font-bold"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr === "ALL" ? "All Years" : yr}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setUnansweredOnly((p) => !p)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                  unansweredOnly
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                    : "bg-slate-950 border-amber-800/40 text-slate-400 hover:text-amber-200"
                }`}
              >
                {unansweredOnly ? "✓ Unanswered Only" : "Unanswered Only"}
              </button>
            </div>
          </div>
        </section>

        <div className="space-y-4">
          {filteredQuestions.length === 0 && (
            <div className="bg-slate-900/90 rounded-2xl border-2 border-amber-600/30 p-6 text-center space-y-2">
              <p className="text-sm font-bold text-amber-200">
                No verified archive PYQs match the selected filter ({selectedGroup === "CTSE" ? "CTSE" : selectedGroup}).
              </p>
              <p className="text-xs text-slate-400">
                {selectedGroup === "CTSE"
                  ? "No verified Q#-cited CTSE official paper items have been ingested into this archive yet. Switch filter to All or practice syllabus topics under Subject Tests (/practice)."
                  : "Try clearing your search or switching Exam Group / Year / Subject filters above."}
              </p>
            </div>
          )}
          {filteredQuestions.map((q) => {
            const isRevealed = !!revealedKeys[q.id];
            const userChoice = userSelections[q.id];
            const isBookmarked = state.pyqBookmarks.includes(q.id);
            const previouslyAttempted = state.questionHistory?.[q.id];

            return (
              <article
                key={q.id}
                data-testid="pyq-item"
                className="bg-slate-900/90 rounded-2xl border-2 border-amber-600/30 hover:border-amber-500/60 p-5 sm:p-6 shadow-xl transition-all space-y-4"
              >
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-amber-800/30 flex-wrap">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      {q.examGroup.replace(/_/g, " ")} • {q.year}
                    </span>
                    {q.questionNumber && (
                      <span className="text-xs font-bold text-slate-300">Q.{q.questionNumber}</span>
                    )}
                    <span className="text-xs font-mono text-amber-400">[{q.paperName}]</span>
                    {!/[\u0B80-\u0BFF]/.test(q.questionTa || "") && (
                      <span
                        data-testid="en-only-badge"
                        className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-600/60"
                      >
                        EN only
                      </span>
                    )}
                    {previouslyAttempted && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Attempted ({previouslyAttempted.lastOutcome})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <AudioSpeakButton
                      textEn={`${q.questionEn || q.questionTa}. ${q.options.map((o) => `Option ${o.id}: ${o.textEn}`).join(". ")}`}
                      textTa={`${q.questionTa || q.questionEn}. ${q.options.map((o) => `விருப்பம் ${o.id}: ${o.textTa || o.textEn}`).join(". ")}`}
                      labelEn="Listen"
                      labelTa="கேட்க"
                      variant="gold"
                    />
                    <button
                      onClick={() => togglePYQBookmark(q.id)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        isBookmarked
                          ? "bg-amber-500 text-slate-950 border-amber-400"
                          : "bg-slate-950 border-amber-800/40 text-slate-400 hover:text-amber-300"
                      }`}
                      title={isBookmarked ? "Remove Bookmark" : "Bookmark Question"}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleToggleReveal(q.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-amber-700/40 text-amber-300 text-xs font-bold flex items-center gap-1 transition-colors"
                    >
                      {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{isRevealed ? "Hide Answer" : "Reveal Answer"}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <TranslationToggle
                    englishText={q.questionEn || q.questionTa}
                    tamilText={q.questionTa !== q.questionEn ? q.questionTa : undefined}
                    className="text-sm sm:text-base font-bold text-amber-100 leading-snug"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt) => {
                    const isSelected = userChoice === opt.id;
                    const isCorrect = opt.id === q.correctOptionId;

                    let btnClass = "bg-slate-950 border-amber-800/40 text-slate-300 hover:border-amber-500";
                    if (isRevealed && isCorrect) {
                      btnClass = "bg-emerald-950/90 border-emerald-400 text-emerald-200 ring-1 ring-emerald-400/40";
                    } else if (isSelected && !isCorrect && isRevealed) {
                      btnClass = "bg-red-950/90 border-red-400 text-red-200";
                    } else if (isSelected) {
                      btnClass = "bg-amber-950/80 border-amber-400 text-amber-200";
                    }

                    return (
                      <button
                        key={opt.id}
                        onClick={() => handleSelectOption(q, opt.id)}
                        className={`p-3 rounded-xl border text-left transition-all text-xs sm:text-sm flex items-start gap-2.5 ${btnClass}`}
                      >
                        <span className="w-5 h-5 rounded-lg bg-slate-900 border border-amber-700/40 flex items-center justify-center text-[10px] font-bold text-amber-300 shrink-0 mt-0.5">
                          {opt.id}
                        </span>
                        <div className="flex-1">
                          <div className={`font-semibold text-amber-100 ${isTamil ? "font-tamil text-base" : ""}`}>
                            {isTamil && opt.textTa && opt.textTa !== opt.textEn ? opt.textTa : opt.textEn}
                          </div>
                        </div>
                        {isRevealed && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isRevealed && (
                  <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-600/40 text-xs text-amber-100 space-y-1 animate-in fade-in duration-150">
                    <div className="font-bold text-amber-300 flex items-center gap-1.5">
                      <span>💡</span>
                      <span>Official Commission Annotation:</span>
                    </div>
                    <TranslationToggle
                      englishText={q.explanationEn || q.explanationTa}
                      tamilText={q.explanationTa !== q.explanationEn ? q.explanationTa : undefined}
                      className="leading-relaxed font-sans"
                    />
                    <div className="pt-1 text-[11px] text-amber-400 font-mono">
                      Source: {q.officialCitation}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
};

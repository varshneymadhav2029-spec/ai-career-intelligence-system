import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, History, Mic, RotateCcw, Send } from 'lucide-react';
import { interviewApi } from '../lib/api.ts';
import type { MockInterviewRecord, UserProfile } from '../types/career.ts';
import { HorizontalBarMeter, RadialGauge } from './Charts.tsx';

interface MockInterviewViewProps {
  user: UserProfile;
  onInterviewComplete: () => void;
}

export function MockInterviewView({ user, onInterviewComplete }: MockInterviewViewProps) {
  const [jobRole, setJobRole] = useState(user.targetRole || 'Software Engineer');
  const [experienceLevel, setExperienceLevel] = useState('Entry-Level (0–2 years)');
  const [focusArea, setFocusArea] = useState('Balanced (Technical + Behavioral)');
  const [questionCount, setQuestionCount] = useState(5);

  const [history, setHistory] = useState<MockInterviewRecord[]>([]);
  const [activeSession, setActiveSession] = useState<MockInterviewRecord | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [showLatestFeedback, setShowLatestFeedback] = useState(false);

  const [starting, setStarting] = useState(false);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user.targetRole) {
      setJobRole(user.targetRole);
    }
  }, [user.targetRole]);

  useEffect(() => {
    let active = true;
    interviewApi
      .getHistory()
      .then((res) => {
        if (!active) return;
        setHistory(res.history);
        if (res.history.length > 0) {
          setActiveSession(res.history[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStarting(true);
    setShowLatestFeedback(false);
    setAnswerText('');
    try {
      const res = await interviewApi.start({
        jobRole,
        experienceLevel,
        focusArea,
        questionCount,
      });
      setHistory((prev) => [res.interview, ...prev]);
      setActiveSession(res.interview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start mock interview.');
    } finally {
      setStarting(false);
    }
  }

  async function handleAnswerSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSession || !answerText.trim()) return;
    setError(null);
    setSubmittingAnswer(true);
    try {
      const res = await interviewApi.submitAnswer(activeSession.id, answerText.trim());
      setActiveSession(res.interview);
      setHistory((prev) =>
        prev.map((item) => (item.id === res.interview.id ? res.interview : item)),
      );
      setAnswerText('');
      setShowLatestFeedback(true);
      if (res.interview.status === 'completed') {
        onInterviewComplete();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate your answer.');
    } finally {
      setSubmittingAnswer(false);
    }
  }

  const currentQuestionIndex = activeSession ? activeSession.turns.length : 0;
  const currentQuestion =
    activeSession && activeSession.status === 'in_progress'
      ? activeSession.questions[currentQuestionIndex]
      : null;
  const latestTurn =
    activeSession && activeSession.turns.length > 0
      ? activeSession.turns[activeSession.turns.length - 1]
      : null;

  return (
    <div className="space-y-6 animate-panel-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Mock Interview
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Free text-based interview simulator · One question at a time with instant feedback and
            a comprehensive performance report.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {history.length > 0 ? (
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-slate-400 shrink-0" />
              <select
                aria-label="Select interview session"
                value={activeSession?.id ?? ''}
                onChange={(e) => {
                  const found = history.find((item) => item.id === e.target.value);
                  if (found) {
                    setActiveSession(found);
                    setShowLatestFeedback(false);
                  }
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E38] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-violet-600 focus:outline-none max-w-[240px]"
              >
                {history.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.jobRole} (
                    {item.status === 'completed'
                      ? `${item.overallScore ?? 0}/100`
                      : `${item.turns.length}/${item.questions.length}`}
                    )
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {activeSession ? (
            <button
              type="button"
              onClick={() => {
                setActiveSession(null);
                setShowLatestFeedback(false);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>New Session</span>
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      ) : null}

      {/* Setup Form */}
      {!activeSession ? (
        <form
          onSubmit={handleStart}
          className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-5"
        >
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Configure Interview Session
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Text-based mock interviews are unlimited and completely free.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Job Role
              </label>
              <input
                type="text"
                required
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                placeholder="e.g., Backend Engineer, Marketing Analyst, Product Designer"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Experience Level
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
              >
                <option>Student / Internship</option>
                <option>Entry-Level (0–2 years)</option>
                <option>Mid-Level (2–5 years)</option>
                <option>Senior / Lead (5+ years)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Interview Focus
              </label>
              <select
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
              >
                <option>Balanced (Technical + Behavioral)</option>
                <option>Role-Specific Technical</option>
                <option>Behavioral & Leadership</option>
                <option>Case & Problem Solving</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Number of Questions
              </label>
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
              >
                <option value={3}>3 Questions (Quick Practice)</option>
                <option value={5}>5 Questions (Standard)</option>
                <option value={7}>7 Questions (Deep Panel)</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={starting}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Mic className="h-4 w-4" />
            <span>{starting ? 'Preparing Interview...' : 'Start Text Mock Interview'}</span>
          </button>
        </form>
      ) : null}

      {/* Active One-Question-at-a-Time Session */}
      {activeSession && activeSession.status === 'in_progress' && currentQuestion ? (
        <div className="space-y-6">
          {/* Step Progress Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-5">
            <div className="flex items-center justify-between text-xs mb-2.5">
              <span className="font-semibold text-slate-900 dark:text-white">
                {activeSession.jobRole} · {activeSession.experienceLevel}
              </span>
              <span className="font-mono font-semibold text-violet-600 dark:text-violet-400 tabular-nums">
                Question {currentQuestionIndex + 1} of {activeSession.questions.length}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-violet-600 transition-all duration-300"
                style={{
                  width: `${Math.round((currentQuestionIndex / activeSession.questions.length) * 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Latest Answer Evaluation Banner (after submitting previous question) */}
          {showLatestFeedback && latestTurn ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Question {latestTurn.questionIndex} Evaluated
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                    {latestTurn.question}
                  </p>
                </div>
                <span className="font-mono text-lg font-bold text-violet-600 dark:text-violet-400 tabular-nums shrink-0">
                  {latestTurn.score}/100
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white mb-1">What Worked</p>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {latestTurn.strengths}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white mb-1">
                    Constructive Feedback
                  </p>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {latestTurn.constructiveFeedback}
                  </p>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-[#0B1528] p-4 text-xs">
                <p className="font-semibold text-slate-900 dark:text-white mb-1">
                  Model Strong Response
                </p>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {latestTurn.sampleStrongAnswer}
                </p>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowLatestFeedback(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <span>Proceed to Question {currentQuestionIndex + 1}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleAnswerSubmit}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-4"
            >
              <div>
                <p className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                  {currentQuestion.category} · Question {currentQuestion.index}
                </p>
                <h2 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                  {currentQuestion.question}
                </h2>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Your Answer
                </label>
                <textarea
                  rows={6}
                  required
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Write a structured, concrete answer (e.g., context, action, outcome)..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {currentQuestionIndex + 1 === activeSession.questions.length
                    ? 'Final question — submitting generates your full performance report.'
                    : 'Your answer will be graded before advancing.'}
                </span>
                <button
                  type="submit"
                  disabled={submittingAnswer}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {submittingAnswer ? 'Evaluating Answer...' : 'Submit Answer'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      ) : null}

      {/* Final Performance Report */}
      {activeSession && activeSession.status === 'completed' && activeSession.finalReport ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 flex items-center justify-center">
              <RadialGauge
                value={activeSession.finalReport.overallScore}
                label="Final Interview Score"
                sublabel={activeSession.jobRole}
              />
            </div>

            <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>Performance Verdict · {activeSession.finalReport.verdict}</span>
              </div>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {activeSession.finalReport.summary}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <HorizontalBarMeter
                  label="Communication"
                  value={activeSession.finalReport.communicationScore}
                />
                <HorizontalBarMeter
                  label="Technical Accuracy"
                  value={activeSession.finalReport.technicalAccuracyScore}
                />
                <HorizontalBarMeter
                  label="Problem Solving"
                  value={activeSession.finalReport.problemSolvingScore}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-5">
              <h3 className="font-display text-sm font-semibold text-emerald-700 dark:text-emerald-400 mb-2.5">
                Key Strengths
              </h3>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside">
                {activeSession.finalReport.keyStrengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-5">
              <h3 className="font-display text-sm font-semibold text-amber-700 dark:text-amber-400 mb-2.5">
                Priority Improvements
              </h3>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside">
                {activeSession.finalReport.priorityImprovements.map((imp, i) => (
                  <li key={i}>{imp}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-5">
              <h3 className="font-display text-sm font-semibold text-violet-700 dark:text-violet-400 mb-2.5">
                Recommended Next Steps
              </h3>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside">
                {activeSession.finalReport.nextSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Question-by-Question Review Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Question-by-Question Transcript & Grading
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">#</th>
                    <th className="py-2.5 px-4">Question & Your Answer</th>
                    <th className="py-2.5 px-4">Feedback & Model Answer</th>
                    <th className="py-2.5 px-5 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeSession.turns.map((turn) => (
                    <tr key={turn.questionIndex}>
                      <td className="py-3 px-5 font-mono font-semibold text-slate-500 align-top">
                        Q{turn.questionIndex}
                      </td>
                      <td className="py-3 px-4 align-top space-y-1.5 max-w-sm">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {turn.question}
                        </p>
                        <p className="text-slate-600 dark:text-slate-400">{turn.answer}</p>
                      </td>
                      <td className="py-3 px-4 align-top space-y-1.5 max-w-md">
                        <p className="text-slate-700 dark:text-slate-300">
                          <span className="font-semibold">Feedback:</span>{' '}
                          {turn.constructiveFeedback}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          <span className="font-semibold">Strong Example:</span>{' '}
                          {turn.sampleStrongAnswer}
                        </p>
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-bold text-violet-600 dark:text-violet-400 tabular-nums align-top">
                        {turn.score}/100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

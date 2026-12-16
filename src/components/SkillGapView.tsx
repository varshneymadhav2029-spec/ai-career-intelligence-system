import { useEffect, useState } from 'react';
import { History, Layers, Plus, X } from 'lucide-react';
import { skillGapApi } from '../lib/api.ts';
import type { SkillGapRecord, UserProfile } from '../types/career.ts';
import { RadialGauge } from './Charts.tsx';

interface SkillGapViewProps {
  user: UserProfile;
  initialTargetRole?: string;
  onAnalysisComplete: () => void;
}

export function SkillGapView({
  user,
  initialTargetRole,
  onAnalysisComplete,
}: SkillGapViewProps) {
  const [targetRole, setTargetRole] = useState(
    initialTargetRole || user.targetRole || 'Full-Stack Software Engineer',
  );
  const [skills, setSkills] = useState<string[]>(user.skills);
  const [skillInput, setSkillInput] = useState('');
  const [history, setHistory] = useState<SkillGapRecord[]>([]);
  const [selected, setSelected] = useState<SkillGapRecord | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialTargetRole) {
      setTargetRole(initialTargetRole);
    } else if (user.targetRole) {
      setTargetRole(user.targetRole);
    }
    setSkills(user.skills);
  }, [initialTargetRole, user.targetRole, user.skills]);

  useEffect(() => {
    let active = true;
    skillGapApi
      .getHistory()
      .then((res) => {
        if (!active) return;
        setHistory(res.history);
        if (res.history.length > 0) setSelected(res.history[0]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function addSkill() {
    const trimmed = skillInput.trim();
    if (!trimmed || skills.includes(trimmed)) return;
    setSkills([...skills, trimmed]);
    setSkillInput('');
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAnalyzing(true);
    try {
      const res = await skillGapApi.analyze({
        targetRole,
        currentSkills: skills,
        educationStream: user.educationStream,
      });
      setHistory((prev) => [res.record, ...prev]);
      setSelected(res.record);
      onAnalysisComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze skill gaps.');
    } finally {
      setAnalyzing(false);
    }
  }

  const data = selected?.analysis;

  return (
    <div className="space-y-6 animate-panel-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Skill Gap Analyser
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Benchmark your strengths against industry expectations and get an encouraging,
            step-by-step learning roadmap.
          </p>
        </div>

        {history.length > 0 ? (
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              aria-label="Select previous skill gap report"
              value={selected?.id ?? ''}
              onChange={(e) => {
                const found = history.find((item) => item.id === e.target.value);
                if (found) setSelected(found);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E38] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-violet-600 focus:outline-none max-w-[260px]"
            >
              {history.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.targetRole} ({item.readinessScore}%)
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      ) : null}

      <form
        onSubmit={handleAnalyze}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-5"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Target Job Role
            </label>
            <input
              type="text"
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Product Manager, Data Analyst, Cloud Architect"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-7">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Your Current Skills
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                placeholder="Add skill and press Enter"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={addSkill}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
              <button
                type="submit"
                disabled={analyzing}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{analyzing ? 'Analyzing...' : 'Analyze Skill Gap'}</span>
              </button>
            </div>
            {skills.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132240] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => setSkills(skills.filter((s) => s !== skill))}
                      aria-label={`Remove ${skill}`}
                      className="text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </form>

      {selected && data ? (
        <div className="space-y-6">
          {/* Readiness & Encouraging Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 flex items-center justify-center">
              <RadialGauge
                value={data.readinessScore}
                label="Role Readiness"
                sublabel={selected.targetRole}
              />
            </div>

            <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 flex flex-col justify-center">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Encouraging Growth Assessment
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {data.encouragingSummary}
              </p>
            </div>
          </div>

          {/* Strengths & Missing Skills Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Existing Strengths
                </h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Skill</th>
                    <th className="py-2.5 px-5">How It Accelerates You</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.strengths.map((s, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-5 font-semibold text-emerald-700 dark:text-emerald-400 align-top">
                        <p>{s.skill}</p>
                        <p className="font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                          {s.proficiencyNote}
                        </p>
                      </td>
                      <td className="py-3 px-5 text-slate-700 dark:text-slate-300 align-top">
                        {s.howItHelps}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Missing Skills to Acquire
                </h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Skill & Priority</th>
                    <th className="py-2.5 px-4">Why It Matters</th>
                    <th className="py-2.5 px-5 text-right">Est. Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.missingSkills.map((m, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-5 align-top">
                        <p className="font-semibold text-slate-900 dark:text-white">{m.skill}</p>
                        <p className="text-violet-600 dark:text-violet-400 font-medium mt-0.5">
                          {m.priority}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 align-top">
                        {m.industryReason}
                      </td>
                      <td className="py-3 px-5 text-right font-mono text-slate-600 dark:text-slate-400 align-top whitespace-nowrap">
                        {m.estimatedTime}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Development Areas */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Development Areas
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Focus Area</th>
                    <th className="py-2.5 px-4">Current Level</th>
                    <th className="py-2.5 px-4">Target Level</th>
                    <th className="py-2.5 px-5">Actionable Next Step</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.developmentAreas.map((area, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white">
                        {area.area}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {area.currentLevel}
                      </td>
                      <td className="py-3 px-4 font-medium text-violet-600 dark:text-violet-400">
                        {area.targetLevel}
                      </td>
                      <td className="py-3 px-5 text-slate-700 dark:text-slate-300">
                        {area.actionTip}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Personalized Learning Roadmap */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Personalized Learning Roadmap
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Step</th>
                    <th className="py-2.5 px-4">Duration</th>
                    <th className="py-2.5 px-4">Skills Covered</th>
                    <th className="py-2.5 px-4">Milestone Project</th>
                    <th className="py-2.5 px-5">Resources</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.learningRoadmap.map((step) => (
                    <tr key={step.step}>
                      <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white align-top">
                        0{step.step}. {step.title}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 align-top whitespace-nowrap">
                        {step.duration}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 align-top">
                        {step.skillsCovered.join(' · ')}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 align-top">
                        {step.milestoneProject}
                      </td>
                      <td className="py-3 px-5 text-slate-600 dark:text-slate-400 align-top">
                        {step.freeResources.join(' · ')}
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

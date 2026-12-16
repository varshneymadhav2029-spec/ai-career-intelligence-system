import { useEffect, useState } from 'react';
import { History, Search, Sparkles } from 'lucide-react';
import { jobApi } from '../lib/api.ts';
import type {
  JobExplorationRecord,
  JobMatchData,
  JobRoleGuideData,
  UserProfile,
} from '../types/career.ts';
import { RadialGauge } from './Charts.tsx';

interface JobExplorerViewProps {
  user: UserProfile;
  onExplorationComplete: () => void;
}

const SUGGESTED_ROLES = [
  'Software Engineer',
  'Product Manager',
  'Financial Analyst',
  'Data Scientist',
  'UX Researcher',
  'Management Consultant',
];

export function JobExplorerView({ user, onExplorationComplete }: JobExplorerViewProps) {
  const [tab, setTab] = useState<'role_guide' | 'jd_match'>('role_guide');
  const [roleTitle, setRoleTitle] = useState(user.targetRole || '');
  const [jdRoleTitle, setJdRoleTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [history, setHistory] = useState<JobExplorationRecord[]>([]);
  const [selected, setSelected] = useState<JobExplorationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user.targetRole && !roleTitle) {
      setRoleTitle(user.targetRole);
    }
  }, [user.targetRole, roleTitle]);

  useEffect(() => {
    let active = true;
    jobApi
      .getHistory()
      .then((res) => {
        if (!active) return;
        setHistory(res.history);
        if (res.history.length > 0) {
          setSelected(res.history[0]);
          setTab(res.history[0].mode);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleExploreRole(e: React.FormEvent) {
    e.preventDefault();
    if (!roleTitle.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await jobApi.exploreRole(roleTitle.trim());
      setHistory((prev) => [res.record, ...prev]);
      setSelected(res.record);
      onExplorationComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to explore role.');
    } finally {
      setLoading(false);
    }
  }

  async function handleMatchJd(e: React.FormEvent) {
    e.preventDefault();
    if (!jobDescription.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await jobApi.matchDescription({
        roleTitle: jdRoleTitle.trim(),
        jobDescription: jobDescription.trim(),
      });
      setHistory((prev) => [res.record, ...prev]);
      setSelected(res.record);
      onExplorationComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze job description.');
    } finally {
      setLoading(false);
    }
  }

  const roleGuide =
    selected && selected.mode === 'role_guide' ? (selected.result as JobRoleGuideData) : null;
  const jdMatch =
    selected && selected.mode === 'jd_match' ? (selected.result as JobMatchData) : null;

  return (
    <div className="space-y-6 animate-panel-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Job Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Explore role blueprints and career ladders, or paste a job description to score
            compatibility with your profile and interests.
          </p>
        </div>

        {history.length > 0 ? (
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              aria-label="Select previous job exploration"
              value={selected?.id ?? ''}
              onChange={(e) => {
                const found = history.find((item) => item.id === e.target.value);
                if (found) {
                  setSelected(found);
                  setTab(found.mode);
                }
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E38] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-violet-600 focus:outline-none max-w-[260px]"
            >
              {history.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.roleTitle} ({item.mode === 'jd_match' ? `${item.compatibilityScore}% match` : 'Role Guide'})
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

      {/* Mode Switcher */}
      <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#132240] p-1">
        <button
          type="button"
          onClick={() => setTab('role_guide')}
          className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'role_guide'
              ? 'bg-white dark:bg-[#1C2F54] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Explore Any Role
        </button>
        <button
          type="button"
          onClick={() => setTab('jd_match')}
          className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'jd_match'
              ? 'bg-white dark:bg-[#1C2F54] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Analyze Job Description Fit
        </button>
      </div>

      {tab === 'role_guide' ? (
        <form
          onSubmit={handleExploreRole}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Enter any role title (e.g., Solutions Architect, Corporate Strategist, Clinical Data Manager)"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{loading ? 'Exploring...' : 'Explore Role'}</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Popular roles:</span>
            {SUGGESTED_ROLES.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleTitle(role)}
                className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-slate-700 dark:text-slate-300 hover:border-violet-500 cursor-pointer"
              >
                {role}
              </button>
            ))}
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleMatchJd}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Role Title (optional)
            </label>
            <input
              type="text"
              value={jdRoleTitle}
              onChange={(e) => setJdRoleTitle(e.target.value)}
              placeholder="e.g., Associate Product Manager"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Paste Full Job Description
            </label>
            <textarea
              rows={6}
              required
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the responsibilities, qualifications, and company description here..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{loading ? 'Analyzing Fit...' : 'Analyze Compatibility'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Role Guide Output */}
      {tab === 'role_guide' && roleGuide ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {roleGuide.roleTitle}
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {roleGuide.industryOverview}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              Work Environment: {roleGuide.workEnvironment}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Core Responsibilities
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300 list-disc list-inside">
                {roleGuide.coreResponsibilities.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Qualifications
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside">
                  {roleGuide.qualifications.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <p className="font-semibold text-slate-900 dark:text-white">Must-Have Skills</p>
                <p className="mt-1 text-slate-700 dark:text-slate-300">
                  {roleGuide.mustHaveSkills.join(' · ')}
                </p>
                <p className="mt-3 font-semibold text-slate-900 dark:text-white">Nice-to-Have Skills</p>
                <p className="mt-1 text-slate-500 dark:text-slate-400">
                  {roleGuide.niceToHaveSkills.join(' · ')}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Career Progression Path
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Stage</th>
                    <th className="py-2.5 px-4">Typical Title</th>
                    <th className="py-2.5 px-4">Experience</th>
                    <th className="py-2.5 px-5">Primary Scope</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {roleGuide.careerProgression.map((lvl, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-5 font-semibold text-violet-600 dark:text-violet-400">
                        {lvl.stage}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {lvl.title}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {lvl.typicalExperience}
                      </td>
                      <td className="py-3 px-5 text-slate-700 dark:text-slate-300">{lvl.focus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* JD Compatibility Output */}
      {tab === 'jd_match' && jdMatch ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 flex items-center justify-center">
              <RadialGauge
                value={jdMatch.compatibilityScore}
                label="Profile Compatibility"
                sublabel={jdMatch.roleTitle}
              />
            </div>

            <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-3">
              <p className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                Application Verdict · {jdMatch.applicationVerdict}
              </p>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Interest & Profile Alignment
              </h2>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {jdMatch.interestAlignment}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6">
              <h3 className="font-display text-sm font-semibold text-emerald-700 dark:text-emerald-400 mb-3">
                Matching Strengths
              </h3>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside">
                {jdMatch.matchingStrengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6">
              <h3 className="font-display text-sm font-semibold text-amber-700 dark:text-amber-400 mb-3">
                Gaps to Address
              </h3>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside">
                {jdMatch.gapsToAddress.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
                Tailored Application Pitch
              </h3>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {jdMatch.tailoredPitch}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2">
                Recommended Interview Prep Focus
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside">
                {jdMatch.interviewPrepFocus.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

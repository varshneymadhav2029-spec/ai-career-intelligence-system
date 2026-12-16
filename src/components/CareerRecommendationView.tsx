import { useEffect, useState } from 'react';
import { ArrowRight, Compass, History } from 'lucide-react';
import { careerApi } from '../lib/api.ts';
import type { CareerRecommendationRecord, NavSection, UserProfile } from '../types/career.ts';

const STREAMS = [
  'Computer Science & IT',
  'Engineering & Technology',
  'Commerce, Finance & Accounting',
  'Management & Business (BBA/MBA)',
  'Arts, Humanities & Social Sciences',
  'Medical, Healthcare & Life Sciences',
  'Law, Policy & Governance',
  'Design, Media & Communication',
  'Pure Sciences & Mathematics',
  'Vocational & Applied Trades',
  'Other / Multidisciplinary',
];

interface CareerRecommendationViewProps {
  user: UserProfile;
  onRecommendationGenerated: () => void;
  onLaunchSkillGap: (roleTitle: string) => void;
  onNavigate: (section: NavSection) => void;
}

export function CareerRecommendationView({
  user,
  onRecommendationGenerated,
  onLaunchSkillGap,
  onNavigate,
}: CareerRecommendationViewProps) {
  const [educationStream, setEducationStream] = useState(
    user.educationStream || 'Computer Science & IT',
  );
  const [degree, setDegree] = useState(user.degree || '');
  const [skillsText, setSkillsText] = useState(user.skills.join(', '));
  const [experience, setExperience] = useState(
    user.currentRole
      ? `${user.currentRole} (${user.experienceYears} years)`
      : `${user.experienceYears} years`,
  );
  const [interestsText, setInterestsText] = useState(user.interests.join(', '));
  const [managementAbilities, setManagementAbilities] = useState(user.managementAbilities || '');
  const [careerGoals, setCareerGoals] = useState(user.careerGoals || '');

  const [history, setHistory] = useState<CareerRecommendationRecord[]>([]);
  const [selected, setSelected] = useState<CareerRecommendationRecord | null>(null);
  const [activeRoleIdx, setActiveRoleIdx] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEducationStream(user.educationStream || 'Computer Science & IT');
    setDegree(user.degree || '');
    setSkillsText(user.skills.join(', '));
    setExperience(
      user.currentRole
        ? `${user.currentRole} (${user.experienceYears} years)`
        : `${user.experienceYears} years`,
    );
    setInterestsText(user.interests.join(', '));
    setManagementAbilities(user.managementAbilities || '');
    setCareerGoals(user.careerGoals || '');
  }, [user]);

  useEffect(() => {
    let active = true;
    careerApi
      .getHistory()
      .then((res) => {
        if (!active) return;
        setHistory(res.history);
        if (res.history.length > 0) setSelected(res.history[0]);
      })
      .catch(() => {
        // non-blocking history load
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const interests = interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await careerApi.recommend({
        educationStream,
        degree,
        skills,
        experience,
        interests,
        managementAbilities,
        careerGoals,
      });
      setHistory((prev) => [res.record, ...prev]);
      setSelected(res.record);
      setActiveRoleIdx(0);
      onRecommendationGenerated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate career recommendations.');
    } finally {
      setGenerating(false);
    }
  }

  const activeRec = selected?.data.recommendations[activeRoleIdx] ?? null;

  return (
    <div className="space-y-6 animate-panel-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Career Recommendations
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Tailored across every educational stream using your qualifications, skills, interests,
            and management strengths.
          </p>
        </div>

        {history.length > 0 ? (
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              aria-label="Select saved career recommendation report"
              value={selected?.id ?? ''}
              onChange={(e) => {
                const found = history.find((item) => item.id === e.target.value);
                if (found) {
                  setSelected(found);
                  setActiveRoleIdx(0);
                }
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E38] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-violet-600 focus:outline-none max-w-[260px]"
            >
              {history.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.educationStream} · {new Date(item.createdAt).toLocaleDateString()}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Candidate Inputs
            </h2>
            {user.skills.length === 0 && !user.degree ? (
              <button
                type="button"
                onClick={() => onNavigate('resume')}
                className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
              >
                Auto-fill from Resume
              </button>
            ) : (
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                Auto-filled from profile
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Educational Stream
            </label>
            <select
              value={educationStream}
              onChange={(e) => setEducationStream(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            >
              {STREAMS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Degree / Specialization
            </label>
            <input
              type="text"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              placeholder="e.g., B.Com Finance, B.Tech CSE, BA Psychology"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Skills (comma-separated)
            </label>
            <textarea
              rows={2}
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="e.g., Financial Modeling, Excel, SQL, Public Speaking"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Experience Level
            </label>
            <input
              type="text"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="e.g., 1 internship, 2 years analyst"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Interests (comma-separated)
            </label>
            <input
              type="text"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder="e.g., Strategy, Healthcare Tech, Sustainability"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Management & Leadership Abilities
            </label>
            <textarea
              rows={2}
              value={managementAbilities}
              onChange={(e) => setManagementAbilities(e.target.value)}
              placeholder="e.g., Led 6-person college committee, stakeholder coordination"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Long-Term Goals
            </label>
            <textarea
              rows={2}
              value={careerGoals}
              onChange={(e) => setCareerGoals(e.target.value)}
              placeholder="Optional target industries or work style"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Compass className="h-4 w-4" />
            <span>{generating ? 'Generating Recommendations...' : 'Generate Career Paths'}</span>
          </button>
        </form>

        {/* Results Panel */}
        <div className="lg:col-span-8 space-y-5">
          {!selected ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-10 text-center">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Discover roles built for your stream
              </p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Fill in your educational stream, skills, interests, and management strengths to
                receive tailored career matches and structured roadmaps.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-5">
                <p className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                  Stream Outlook · {selected.educationStream}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {selected.data.streamInsights}
                </p>
              </div>

              {/* Role Switcher Tabs */}
              <div className="flex flex-wrap gap-2">
                {selected.data.recommendations.map((rec, idx) => (
                  <button
                    key={rec.roleTitle}
                    type="button"
                    onClick={() => setActiveRoleIdx(idx)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      idx === activeRoleIdx
                        ? 'border-violet-600 bg-violet-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E38] text-slate-700 dark:text-slate-200 hover:border-violet-400'
                    }`}
                  >
                    <span>{rec.roleTitle}</span>
                    <span className="ml-2 font-mono tabular-nums opacity-85">
                      {rec.matchPercentage}%
                    </span>
                  </button>
                ))}
              </div>

              {activeRec ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {activeRec.industry} · {activeRec.salaryOutlook}
                      </p>
                      <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                        {activeRec.roleTitle}
                      </h3>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-lg font-bold text-violet-600 dark:text-violet-400 tabular-nums">
                        {activeRec.matchPercentage}% Match
                      </span>
                      <button
                        type="button"
                        onClick={() => onLaunchSkillGap(activeRec.roleTitle)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                      >
                        <span>Check Skill Gaps</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
                    <div>
                      <h4 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                        Why It Fits Your Profile
                      </h4>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {activeRec.whyItFits}
                      </p>
                    </div>
                    <div>
                      <h4 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                        Day-to-Day Scope
                      </h4>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {activeRec.dayToDaySummary}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs border-t border-slate-100 dark:border-slate-800 pt-5">
                    <div>
                      <h4 className="font-display font-semibold text-slate-900 dark:text-white mb-2">
                        Required Qualifications
                      </h4>
                      <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc list-inside">
                        {activeRec.requiredQualifications.map((q, idx) => (
                          <li key={idx}>{q}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-display font-semibold text-slate-900 dark:text-white mb-2">
                        Core Competencies Needed
                      </h4>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {activeRec.keySkills.join(' · ')}
                      </p>
                    </div>
                  </div>

                  {/* Career Roadmap Table */}
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
                    <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                      Structured Career Roadmap
                    </h4>
                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                            <th className="py-2.5 px-4">Phase</th>
                            <th className="py-2.5 px-4">Timeframe</th>
                            <th className="py-2.5 px-4">Key Objectives</th>
                            <th className="py-2.5 px-4">Suggested Resources</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {activeRec.careerRoadmap.map((step, idx) => (
                            <tr key={idx}>
                              <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white align-top">
                                {step.phase}
                              </td>
                              <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 align-top whitespace-nowrap">
                                {step.timeframe}
                              </td>
                              <td className="py-3 px-4 text-slate-700 dark:text-slate-300 align-top">
                                <ul className="space-y-1 list-disc list-inside">
                                  {step.objectives.map((o, i) => (
                                    <li key={i}>{o}</li>
                                  ))}
                                </ul>
                              </td>
                              <td className="py-3 px-4 text-slate-600 dark:text-slate-400 align-top">
                                {step.resources.join(' · ')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

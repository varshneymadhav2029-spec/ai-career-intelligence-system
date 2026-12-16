import { ArrowUpRight, Compass, FileText, Layers, MessageSquare, Mic, Search } from 'lucide-react';
import type { DashboardSummary, NavSection, UserProfile } from '../types/career.ts';
import { HorizontalBarMeter, ProgressTrajectoryChart, RadialGauge } from './Charts.tsx';

interface DashboardViewProps {
  user: UserProfile;
  summary: DashboardSummary | null;
  loading: boolean;
  onNavigate: (section: NavSection) => void;
}

export function DashboardView({ user, summary, loading, onNavigate }: DashboardViewProps) {
  const quickModules: Array<{
    id: NavSection;
    title: string;
    description: string;
    action: string;
    icon: typeof FileText;
  }> = [
    {
      id: 'resume',
      title: 'AI Resume Analyser',
      description: 'Upload a PDF resume to extract structured tables, missing sections, and ATS score.',
      action: 'Upload Resume',
      icon: FileText,
    },
    {
      id: 'careers',
      title: 'Career Recommendations',
      description: 'Discover role matches and multi-stage roadmaps tailored to any academic stream.',
      action: 'Get Paths',
      icon: Compass,
    },
    {
      id: 'skills',
      title: 'Skill Gap Analyser',
      description: 'Compare current abilities with target role standards and build a learning plan.',
      action: 'Analyze Gaps',
      icon: Layers,
    },
    {
      id: 'jobs',
      title: 'AI Job Explorer',
      description: 'Inspect career progressions or paste a job description to score compatibility.',
      action: 'Explore Jobs',
      icon: Search,
    },
    {
      id: 'interview',
      title: 'AI Mock Interview',
      description: 'Practice one question at a time with instant answer grading and final report.',
      action: 'Start Interview',
      icon: Mic,
    },
    {
      id: 'assistant',
      title: 'AI Career Assistant',
      description: 'Chat with an advisor that remembers your profile, resume, and career goals.',
      action: 'Open Assistant',
      icon: MessageSquare,
    },
  ];

  const kpis = [
    {
      label: 'Latest Resume Score',
      value:
        summary?.latestResumeScore !== null && summary?.latestResumeScore !== undefined
          ? `${summary.latestResumeScore}/100`
          : '—',
      detail: `${summary?.totalResumesAnalyzed ?? 0} analyzed`,
      target: 'resume' as NavSection,
    },
    {
      label: 'Skill Readiness',
      value:
        summary?.latestReadinessScore !== null && summary?.latestReadinessScore !== undefined
          ? `${summary.latestReadinessScore}%`
          : '—',
      detail: `${summary?.totalSkillGapsAnalyzed ?? 0} role benchmarks`,
      target: 'skills' as NavSection,
    },
    {
      label: 'Mock Interview Avg',
      value:
        summary?.averageInterviewScore !== null && summary?.averageInterviewScore !== undefined
          ? `${summary.averageInterviewScore}/100`
          : '—',
      detail: `${summary?.totalInterviewsCompleted ?? 0} completed`,
      target: 'interview' as NavSection,
    },
    {
      label: 'Profile Completeness',
      value: `${summary?.profileCompleteness ?? 0}%`,
      detail: user.targetRole ? `Target: ${user.targetRole}` : 'Complete your career profile',
      target: 'profile' as NavSection,
    },
  ];

  const latestResume = summary?.latestResume ?? null;

  return (
    <div className="space-y-8 animate-panel-enter">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {user.educationStream || 'Career Workspace'} · {user.currentRole || 'Personal Trajectory'}
          </p>
          <h1
            className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
            style={{ textWrap: 'balance' }}
          >
            Welcome back, {user.name.split(' ')[0]}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E38] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162746] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Edit Profile
          </button>
          <button
            type="button"
            onClick={() => onNavigate('resume')}
            className="rounded-lg bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Analyze PDF Resume
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate(kpi.target)}
            className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-5 hover:border-violet-400 dark:hover:border-violet-500 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {kpi.label}
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors" />
            </div>
            <p className="mt-3 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {loading ? '...' : kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
              {kpi.detail}
            </p>
          </button>
        ))}
      </div>

      {/* Extracted Resume Information & Analysis Snapshot */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Extracted Resume Profile & Analysis
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {latestResume
                ? `${latestResume.fileName} · Analyzed ${new Date(latestResume.createdAt).toLocaleDateString()}`
                : 'Upload your PDF resume once to automatically extract your credentials and analysis here.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('resume')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer whitespace-nowrap"
          >
            <span>{latestResume ? 'Open Full Resume Tables' : 'Upload PDF Resume'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {latestResume ? (
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-3 flex justify-center">
                <RadialGauge
                  value={latestResume.score}
                  label="Resume Score"
                  sublabel={latestResume.analysis.inferredStream || 'Overall Quality'}
                  size={116}
                />
              </div>
              <div className="lg:col-span-9 space-y-4">
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {latestResume.analysis.executiveSummary}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <HorizontalBarMeter
                    label="Clarity"
                    value={latestResume.analysis.sectionScores.clarity}
                  />
                  <HorizontalBarMeter
                    label="Impact"
                    value={latestResume.analysis.sectionScores.impact}
                  />
                  <HorizontalBarMeter
                    label="Completeness"
                    value={latestResume.analysis.sectionScores.completeness}
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 w-48">Extracted Field</th>
                    <th className="py-2.5 px-4">Details from Resume</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      Candidate & Contact
                    </td>
                    <td className="py-2.5 px-4 text-slate-900 dark:text-slate-100">
                      {[
                        latestResume.analysis.personalInfo.name,
                        latestResume.analysis.personalInfo.email,
                        latestResume.analysis.personalInfo.phone,
                        latestResume.analysis.personalInfo.location,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Not specified'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      Education
                    </td>
                    <td className="py-2.5 px-4 text-slate-900 dark:text-slate-100">
                      {latestResume.analysis.education.length > 0
                        ? latestResume.analysis.education
                            .map((e) =>
                              [e.degree, e.institution, e.year].filter(Boolean).join(' — '),
                            )
                            .join(' | ')
                        : 'No education entries detected'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      Technical & Domain Skills
                    </td>
                    <td className="py-2.5 px-4 text-slate-900 dark:text-slate-100">
                      {latestResume.analysis.skills.length > 0
                        ? latestResume.analysis.skills.join(' · ')
                        : 'None extracted'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      Programming Languages
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-900 dark:text-slate-100">
                      {latestResume.analysis.programmingLanguages.length > 0
                        ? latestResume.analysis.programmingLanguages.join(' · ')
                        : 'None detected'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      Priority Improvements
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      {latestResume.analysis.improvementSuggestions.length > 0
                        ? latestResume.analysis.improvementSuggestions.slice(0, 3).join(' · ')
                        : 'No critical issues detected'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="px-6 py-8 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No resume uploaded yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Upload a PDF resume in Resume Analyser to display your extracted skills, education,
              and diagnostics right here.
            </p>
          </div>
        )}
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Assessment & Readiness Progression
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Combined trajectory across Resume Scores, Skill Gap Readiness, and Mock Interviews
              </p>
            </div>
          </div>
          <ProgressTrajectoryChart points={summary?.scoreHistory ?? []} />
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Workspace Progress
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Completion across core career readiness benchmarks
            </p>

            <div className="mt-5 space-y-4">
              <HorizontalBarMeter
                label="Profile Foundation"
                value={summary?.profileCompleteness ?? 0}
              />
              <HorizontalBarMeter
                label="Resume Quality"
                value={summary?.latestResumeScore ?? 0}
              />
              <HorizontalBarMeter
                label="Target Role Readiness"
                value={summary?.latestReadinessScore ?? 0}
              />
              <HorizontalBarMeter
                label="Interview Performance"
                value={summary?.averageInterviewScore ?? 0}
              />
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Career Paths Explored</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              {(summary?.totalRecommendationsGenerated ?? 0) + (summary?.totalJobsExplored ?? 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Six Modules Quick Launch Grid */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Career Intelligence Modules
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Select any module to run an analysis
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-5"
              >
                <div>
                  <div className="flex items-center gap-2.5 text-slate-900 dark:text-white">
                    <Icon className="h-4 w-4 text-violet-600 dark:text-violet-400 shrink-0" />
                    <h3 className="font-display text-sm font-semibold">{mod.title}</h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {mod.description}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => onNavigate(mod.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 cursor-pointer"
                  >
                    <span>{mod.action}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent Activity Log
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest saved evaluations across your Career Intelligence workspace
            </p>
          </div>
        </div>

        {summary && summary.recentActivity.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-6">Module</th>
                  <th className="py-2.5 px-4">Subject</th>
                  <th className="py-2.5 px-4 text-right">Result</th>
                  <th className="py-2.5 px-6 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {summary.recentActivity.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-[#132240]/60 transition-colors"
                  >
                    <td className="py-3 px-6 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {item.module}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-900 dark:text-slate-100 font-medium">
                      {item.title}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-violet-600 dark:text-violet-400 tabular-nums whitespace-nowrap">
                      {item.metric}
                    </td>
                    <td className="py-3 px-6 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No saved activity yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Start by uploading a resume or updating your profile to populate your activity history.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Check, FileUp, History, Sparkles, Upload } from 'lucide-react';
import { profileApi, resumeApi } from '../lib/api.ts';
import type { ResumeAnalysisRecord, UserProfile } from '../types/career.ts';
import { HorizontalBarMeter, RadialGauge } from './Charts.tsx';

interface ResumeAnalyserViewProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onAnalysisComplete: () => void;
}

export function ResumeAnalyserView({
  user,
  onUserUpdated,
  onAnalysisComplete,
}: ResumeAnalyserViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [history, setHistory] = useState<ResumeAnalysisRecord[]>([]);
  const [selected, setSelected] = useState<ResumeAnalysisRecord | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [syncingProfile, setSyncingProfile] = useState(false);
  const [syncedNotice, setSyncedNotice] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    resumeApi
      .getHistory()
      .then((res) => {
        if (!active) return;
        setHistory(res.history);
        if (res.history.length > 0) setSelected(res.history[0]);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load resume history.');
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function processFile(file: File) {
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Please upload a PDF file (.pdf).');
      return;
    }
    setError(null);
    setUploading(true);
    setSyncedNotice(false);
    try {
      const res = await resumeApi.analyzePdf(file);
      setHistory((prev) => [res.record, ...prev]);
      setSelected(res.record);
      onUserUpdated(res.user);
      setSyncedNotice(true);
      onAnalysisComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume analysis failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSyncToProfile() {
    if (!selected) return;
    setSyncingProfile(true);
    setError(null);
    try {
      const data = selected.analysis;
      const mergedSkills = Array.from(
        new Set([...data.skills, ...data.programmingLanguages, ...data.softSkills, ...user.skills]),
      ).slice(0, 60);
      const firstEdu = data.education[0];
      const extractedName = data.personalInfo?.name?.trim();
      const res = await profileApi.update({
        name:
          extractedName && extractedName.toLowerCase() !== 'not found'
            ? extractedName
            : user.name,
        educationStream: data.inferredStream || user.educationStream,
        skills: mergedSkills,
        interests: Array.from(new Set([...(data.inferredInterests ?? []), ...user.interests])).slice(
          0,
          40,
        ),
        degree: firstEdu?.degree || user.degree,
        graduationYear: firstEdu?.year || user.graduationYear,
        currentRole: data.inferredCurrentRole || user.currentRole,
        experienceYears:
          typeof data.inferredExperienceYears === 'number'
            ? data.inferredExperienceYears
            : user.experienceYears,
        managementAbilities: data.inferredManagementAbilities || user.managementAbilities,
        targetRole: user.targetRole || data.inferredTargetRole || '',
      });
      onUserUpdated(res.user);
      setSyncedNotice(true);
      setTimeout(() => setSyncedNotice(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sync skills to profile.');
    } finally {
      setSyncingProfile(false);
    }
  }

  const a = selected?.analysis;

  return (
    <div className="space-y-6 animate-panel-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Resume Analyser
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Upload a PDF resume to extract structured tables, uncover missing details, and get an
            actionable score breakdown.
          </p>
        </div>

        {history.length > 0 ? (
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              aria-label="Select previous resume analysis"
              value={selected?.id ?? ''}
              onChange={(e) => {
                const found = history.find((item) => item.id === e.target.value);
                if (found) setSelected(found);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1E38] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-violet-600 focus:outline-none max-w-[240px]"
            >
              {history.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.fileName} ({item.score}/100)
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

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) processFile(dropped);
        }}
        className={`rounded-xl border-2 border-dashed p-7 text-center transition-colors ${
          dragActive
            ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1E38]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) processFile(file);
          }}
        />
        <div className="mx-auto flex max-w-md flex-col items-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
            <FileUp className="h-5 w-5" />
          </div>
          <h2 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
            {uploading ? 'Analyzing PDF resume with Gemini AI...' : 'Upload PDF Resume'}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Drag and drop a PDF file here (up to 10 MB). Your name, education, skills, interests,
            and experience are automatically applied to your profile.
          </p>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Extracting & Scoring...' : 'Choose PDF File'}</span>
          </button>
        </div>
      </div>

      {loadingHistory && !selected ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading saved resume reports...
        </div>
      ) : null}

      {selected && a ? (
        <div className="space-y-6">
          {/* Score Overview & Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 flex flex-col items-center justify-center">
              <RadialGauge
                value={a.overallScore}
                label="Overall Resume Score"
                sublabel={selected.fileName}
              />
              <button
                type="button"
                disabled={syncingProfile}
                onClick={handleSyncToProfile}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {syncedNotice ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Profile Updated Automatically</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                    <span>{syncingProfile ? 'Applying...' : 'Re-apply Resume to Profile'}</span>
                  </>
                )}
              </button>
            </div>

            <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-5">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Executive Evaluation
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {a.executiveSummary}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <HorizontalBarMeter label="Formatting & Readability" value={a.sectionScores.formatting} />
                <HorizontalBarMeter label="Clarity & Conciseness" value={a.sectionScores.clarity} />
                <HorizontalBarMeter label="Quantifiable Impact" value={a.sectionScores.impact} />
                <HorizontalBarMeter label="Technical / Domain Depth" value={a.sectionScores.technicalDepth} />
                <HorizontalBarMeter label="Completeness" value={a.sectionScores.completeness} />
              </div>
            </div>
          </div>

          {/* Table 1: Personal Information & Skill Inventory */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Extracted Personal Information
                </h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-2.5 px-5 font-semibold text-slate-500 dark:text-slate-400 w-32">Name</td>
                    <td className="py-2.5 px-5 text-slate-900 dark:text-slate-100">{a.personalInfo.name || 'Not found'}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-5 font-semibold text-slate-500 dark:text-slate-400">Email</td>
                    <td className="py-2.5 px-5 text-slate-900 dark:text-slate-100">{a.personalInfo.email || 'Not found'}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-5 font-semibold text-slate-500 dark:text-slate-400">Phone</td>
                    <td className="py-2.5 px-5 font-mono text-slate-900 dark:text-slate-100">{a.personalInfo.phone || 'Not found'}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-5 font-semibold text-slate-500 dark:text-slate-400">Location</td>
                    <td className="py-2.5 px-5 text-slate-900 dark:text-slate-100">{a.personalInfo.location || 'Not found'}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-5 font-semibold text-slate-500 dark:text-slate-400">Links</td>
                    <td className="py-2.5 px-5 text-slate-900 dark:text-slate-100">
                      {a.personalInfo.links.length > 0 ? a.personalInfo.links.join(' · ') : 'None listed'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Extracted Skills Breakdown
                </h3>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="py-3 px-5 font-semibold text-slate-500 dark:text-slate-400 w-40 align-top">
                      Technical & Domain Skills
                    </td>
                    <td className="py-3 px-5 text-slate-900 dark:text-slate-100 leading-relaxed">
                      {a.skills.length > 0 ? a.skills.join(' · ') : 'None extracted'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 px-5 font-semibold text-slate-500 dark:text-slate-400 align-top">
                      Programming Languages
                    </td>
                    <td className="py-3 px-5 font-mono text-slate-900 dark:text-slate-100 leading-relaxed">
                      {a.programmingLanguages.length > 0 ? a.programmingLanguages.join(' · ') : 'None detected'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 px-5 font-semibold text-slate-500 dark:text-slate-400 align-top">
                      Soft Skills
                    </td>
                    <td className="py-3 px-5 text-slate-900 dark:text-slate-100 leading-relaxed">
                      {a.softSkills.length > 0 ? a.softSkills.join(' · ') : 'None explicitly listed'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 2: Education */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Education Table
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Degree</th>
                    <th className="py-2.5 px-4">Institution</th>
                    <th className="py-2.5 px-4">Year</th>
                    <th className="py-2.5 px-5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {a.education.length > 0 ? (
                    a.education.map((edu, idx) => (
                      <tr key={idx}>
                        <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white">{edu.degree}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{edu.institution}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-400">{edu.year}</td>
                        <td className="py-3 px-5 text-slate-600 dark:text-slate-300">{edu.details}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-4 px-5 text-slate-500 dark:text-slate-400">
                        No education entries detected.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 3: Projects & Internships */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Projects Table
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-5">Project</th>
                      <th className="py-2.5 px-4">Tech Stack</th>
                      <th className="py-2.5 px-5">Impact / Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {a.projects.length > 0 ? (
                      a.projects.map((proj, idx) => (
                        <tr key={idx}>
                          <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white align-top">
                            {proj.title}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 align-top">
                            {proj.techStack}
                          </td>
                          <td className="py-3 px-5 text-slate-700 dark:text-slate-300 align-top">
                            <p>{proj.summary}</p>
                            {proj.impact ? (
                              <p className="mt-1 text-slate-500 dark:text-slate-400">
                                Impact: {proj.impact}
                              </p>
                            ) : null}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-4 px-5 text-slate-500 dark:text-slate-400">
                          No projects found in resume.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Internships & Work Experience
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-5">Role & Company</th>
                      <th className="py-2.5 px-4">Duration</th>
                      <th className="py-2.5 px-5">Highlights</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {a.internships.length > 0 ? (
                      a.internships.map((intern, idx) => (
                        <tr key={idx}>
                          <td className="py-3 px-5 align-top">
                            <p className="font-semibold text-slate-900 dark:text-white">{intern.role}</p>
                            <p className="text-slate-500 dark:text-slate-400">{intern.company}</p>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 align-top whitespace-nowrap">
                            {intern.duration}
                          </td>
                          <td className="py-3 px-5 text-slate-700 dark:text-slate-300 align-top">
                            {intern.highlights}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-4 px-5 text-slate-500 dark:text-slate-400">
                          No internships or work experience listed.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Table 4: Certifications */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Certifications Table
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Certification</th>
                    <th className="py-2.5 px-4">Issuer</th>
                    <th className="py-2.5 px-5 text-right">Year</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {a.certifications.length > 0 ? (
                    a.certifications.map((cert, idx) => (
                      <tr key={idx}>
                        <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white">{cert.name}</td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{cert.issuer}</td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {cert.year}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-4 px-5 text-slate-500 dark:text-slate-400">
                        No certifications listed.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 5: Missing Information & Poorly Explained Sections */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Missing Information & Gap Diagnostics
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Section</th>
                    <th className="py-2.5 px-4">Missing / Weak Area</th>
                    <th className="py-2.5 px-4">Severity</th>
                    <th className="py-2.5 px-5">Recommendation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {a.missingInformation.length > 0 ? (
                    a.missingInformation.map((gap, idx) => (
                      <tr key={idx}>
                        <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white align-top">
                          {gap.section}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 align-top">
                          {gap.issue}
                        </td>
                        <td className="py-3 px-4 font-semibold align-top whitespace-nowrap">
                          <span
                            className={
                              gap.severity === 'High'
                                ? 'text-red-600 dark:text-red-400'
                                : gap.severity === 'Medium'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {gap.severity} Priority
                          </span>
                        </td>
                        <td className="py-3 px-5 text-slate-700 dark:text-slate-300 align-top">
                          {gap.recommendation}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-4 px-5 text-emerald-600 dark:text-emerald-400">
                        No critical missing sections detected.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 6: Poorly Explained Sections & Rewrites */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Poorly Explained Sections & Suggested Rewrites
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1528] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5">Section</th>
                    <th className="py-2.5 px-4">Current Wording & Issue</th>
                    <th className="py-2.5 px-5">Stronger Rewrite</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {a.poorlyExplainedSections.length > 0 ? (
                    a.poorlyExplainedSections.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-3 px-5 font-semibold text-slate-900 dark:text-white align-top">
                          {item.section}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 align-top space-y-1">
                          <p className="italic text-slate-500 dark:text-slate-400">
                            "{item.currentDetail}"
                          </p>
                          <p>{item.problem}</p>
                        </td>
                        <td className="py-3 px-5 text-slate-900 dark:text-slate-100 align-top font-medium">
                          {item.improvedExample}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-4 px-5 text-slate-500 dark:text-slate-400">
                        All sections are clearly articulated.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Prioritized Improvement Suggestions */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Actionable Improvement Checklist
            </h3>
            <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-decimal list-inside">
              {a.improvementSuggestions.map((tip, idx) => (
                <li key={idx} className="leading-relaxed">
                  {tip}
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : null}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Check, LogOut, Moon, Plus, Sun, X } from 'lucide-react';
import { profileApi } from '../lib/api.ts';
import type { ThemeMode, UserProfile } from '../types/career.ts';

const EDUCATION_STREAMS = [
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

interface ProfileViewProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
}

export function ProfileView({ user, onUserUpdated }: ProfileViewProps) {
  const [name, setName] = useState(user.name);
  const [educationStream, setEducationStream] = useState(user.educationStream);
  const [degree, setDegree] = useState(user.degree);
  const [graduationYear, setGraduationYear] = useState(user.graduationYear);
  const [currentRole, setCurrentRole] = useState(user.currentRole);
  const [experienceYears, setExperienceYears] = useState(user.experienceYears);
  const [targetRole, setTargetRole] = useState(user.targetRole);
  const [managementAbilities, setManagementAbilities] = useState(user.managementAbilities);
  const [careerGoals, setCareerGoals] = useState(user.careerGoals);
  const [skills, setSkills] = useState<string[]>(user.skills);
  const [interests, setInterests] = useState<string[]>(user.interests);
  const [newSkill, setNewSkill] = useState('');
  const [newInterest, setNewInterest] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name);
    setEducationStream(user.educationStream);
    setDegree(user.degree);
    setGraduationYear(user.graduationYear);
    setCurrentRole(user.currentRole);
    setExperienceYears(user.experienceYears);
    setTargetRole(user.targetRole);
    setManagementAbilities(user.managementAbilities);
    setCareerGoals(user.careerGoals);
    setSkills(user.skills);
    setInterests(user.interests);
  }, [user]);

  function addSkill() {
    const trimmed = newSkill.trim();
    if (!trimmed || skills.includes(trimmed)) return;
    setSkills([...skills, trimmed]);
    setNewSkill('');
  }

  function addInterest() {
    const trimmed = newInterest.trim();
    if (!trimmed || interests.includes(trimmed)) return;
    setInterests([...interests, trimmed]);
    setNewInterest('');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await profileApi.update({
        name,
        educationStream,
        degree,
        graduationYear,
        currentRole,
        experienceYears,
        targetRole,
        managementAbilities,
        careerGoals,
        skills,
        interests,
      });
      onUserUpdated(res.user);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6 animate-panel-enter">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          My Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Your profile powers personalized Career Recommendations, Job Compatibility checks, Mock
          Interviews, and the AI Career Assistant.
        </p>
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
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Educational Stream
            </label>
            <select
              value={educationStream}
              onChange={(e) => setEducationStream(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            >
              <option value="">Select educational stream</option>
              {EDUCATION_STREAMS.map((stream) => (
                <option key={stream} value={stream}>
                  {stream}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Degree / Qualification
            </label>
            <input
              type="text"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              placeholder="e.g., B.Tech Computer Science, B.Com Honours, MBBS, BA Economics"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Graduation Year
            </label>
            <input
              type="text"
              value={graduationYear}
              onChange={(e) => setGraduationYear(e.target.value)}
              placeholder="e.g., 2026"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Current Role / Status
            </label>
            <input
              type="text"
              value={currentRole}
              onChange={(e) => setCurrentRole(e.target.value)}
              placeholder="e.g., Final Year Student, Junior Analyst, Software Engineer"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Experience (Years)
            </label>
            <input
              type="number"
              min={0}
              max={60}
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white tabular-nums focus:border-violet-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Target Role
          </label>
          <input
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g., Backend Engineer, Financial Analyst, Product Manager, Clinical Researcher"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
          />
        </div>

        {/* Skills Editor */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Technical & Domain Skills
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder="Add a skill (press Enter)"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={addSkill}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
          {skills.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132240] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200"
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

        {/* Interests Editor */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Career Interests
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newInterest}
              onChange={(e) => setNewInterest(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addInterest();
                }
              }}
              placeholder="Add an interest (e.g., FinTech, Healthcare Systems, Public Policy)"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={addInterest}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
          {interests.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {interests.map((interest) => (
                <span
                  key={interest}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132240] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  <span>{interest}</span>
                  <button
                    type="button"
                    onClick={() => setInterests(interests.filter((i) => i !== interest))}
                    aria-label={`Remove ${interest}`}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Management & Leadership Abilities
          </label>
          <textarea
            rows={2}
            value={managementAbilities}
            onChange={(e) => setManagementAbilities(e.target.value)}
            placeholder="Describe team coordination, project ownership, mentoring, or stakeholder communication experience..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Career Goals
          </label>
          <textarea
            rows={3}
            value={careerGoals}
            onChange={(e) => setCareerGoals(e.target.value)}
            placeholder="Share your 1–3 year ambitions, preferred work style, or industries..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
            {savedNotice ? (
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4" />
                Profile saved to your account
              </span>
            ) : null}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-violet-600 hover:bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface SettingsViewProps {
  user: UserProfile;
  theme: ThemeMode;
  onSetTheme: (mode: ThemeMode) => void;
  onPasswordTokenUpdated: (newToken: string) => void;
  onLogout: () => void;
}

export function SettingsView({
  user,
  theme,
  onSetTheme,
  onPasswordTokenUpdated,
  onLogout,
}: SettingsViewProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function handleThemeChange(mode: ThemeMode) {
    onSetTheme(mode);
    try {
      await profileApi.update({ themePreference: mode });
    } catch {
      // local theme still applied
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingPassword(true);
    setPwMessage(null);
    try {
      const res = await profileApi.changePassword({ currentPassword, newPassword });
      onPasswordTokenUpdated(res.token);
      setCurrentPassword('');
      setNewPassword('');
      setPwMessage({ type: 'ok', text: 'Password updated and active sessions refreshed.' });
    } catch (err) {
      setPwMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update password.',
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6 animate-panel-enter">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage appearance, account security, and active session preferences.
        </p>
      </div>

      {/* Appearance */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Appearance Theme
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Choose between Light and Deep Navy Dark workspace modes.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 max-w-md">
          <button
            type="button"
            onClick={() => handleThemeChange('light')}
            className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-xs font-semibold transition-colors cursor-pointer ${
              theme === 'light'
                ? 'border-violet-600 bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Sun className="h-4 w-4" />
            <span>Light Theme</span>
          </button>

          <button
            type="button"
            onClick={() => handleThemeChange('dark')}
            className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-xs font-semibold transition-colors cursor-pointer ${
              theme === 'dark'
                ? 'border-violet-500 bg-violet-950/50 text-violet-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Moon className="h-4 w-4" />
            <span>Dark Theme</span>
          </button>
        </div>
      </div>

      {/* Security */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Account Security
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Signed in as <span className="font-medium text-slate-700 dark:text-slate-200">{user.email}</span>
        </p>

        {pwMessage ? (
          <div
            className={`mt-4 rounded-lg border px-4 py-3 text-xs font-medium ${
              pwMessage.type === 'ok'
                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
            }`}
          >
            {pwMessage.text}
          </div>
        ) : null}

        <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4 max-w-md">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              New Password (minimum 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingPassword}
            className="rounded-lg bg-[#0B1528] dark:bg-violet-600 hover:bg-[#162746] dark:hover:bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Sign Out */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E38] p-6 flex items-center justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Session Control
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            End your current session on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

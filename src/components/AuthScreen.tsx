import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Moon, ShieldCheck, Sun } from 'lucide-react';
import { authApi, setAuthToken } from '../lib/api.ts';
import type { ThemeMode, UserProfile } from '../types/career.ts';

interface AuthScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthScreen({ theme, onToggleTheme, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result =
        mode === 'register'
          ? await authApi.register({ name, email, password })
          : await authApi.login({ email, password });
      setAuthToken(result.token);
      onAuthenticated(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#091121] text-slate-900 dark:text-slate-100 flex flex-col">
      <div className="flex-1 grid lg:grid-cols-12 items-stretch">
        {/* Left Editorial Visual Panel */}
        <div className="relative hidden lg:flex lg:col-span-6 overflow-hidden bg-[#0B1528]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/career_studio_editorial_1797394827596.jpg"
              alt="Minimalist architectural executive workspace"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0B1528] via-[#132242] to-[#2E1065]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#091121]/95 via-[#091121]/55 to-[#091121]/30" />

          <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-white">
                Career Intelligence
              </span>
              <p className="mt-1 text-xs font-medium tracking-wide text-violet-300">
                Your Skills. Your Potential. Your Career. Powered by AI.
              </p>
            </div>

            <div className="max-w-lg space-y-5">
              <h1
                className="font-display text-4xl font-bold tracking-tight leading-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Strategic career intelligence built around your real trajectory.
              </h1>
              <p className="text-base leading-relaxed text-slate-200">
                Evaluate PDF resumes line by line, uncover cross-stream career paths, map skill
                gaps with realistic learning roadmaps, test job description compatibility, and
                rehearse interviews one question at a time.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/15 text-xs text-slate-300">
                <div>
                  <p className="font-semibold text-white">Six Integrated Modules</p>
                  <p className="mt-0.5 text-slate-300">
                    Resume · Career · Skill Gap · Jobs · Mock Interview · Assistant
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-white">Every Educational Stream</p>
                  <p className="mt-0.5 text-slate-300">
                    Engineering · Commerce · Arts · Medical · Law · Design
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Authentication Form */}
        <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14 bg-white dark:bg-[#0D172B]">
          <div className="flex items-center justify-between">
            <div className="lg:hidden">
              <span className="block font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Career Intelligence
              </span>
              <p className="text-[11px] font-medium text-violet-600 dark:text-violet-400">
                Your Skills. Your Potential. Your Career. Powered by AI.
              </p>
            </div>
            <div className="ml-auto">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </button>
            </div>
          </div>

          <div className="mx-auto w-full max-w-md py-8">
            <div className="mb-7">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {mode === 'register' ? 'Create your workspace' : 'Sign in to your workspace'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                {mode === 'register'
                  ? 'Save your resume reports, roadmaps, mock interviews, and coaching history.'
                  : 'Access your saved career profiles, roadmaps, and interview evaluations.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-[#13213C] p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#1C2F54] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#1C2F54] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
            </div>

            {error ? (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
              >
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' ? (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20"
                  />
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1528] px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B1528] dark:bg-violet-600 hover:bg-[#162746] dark:hover:bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span>
                  {submitting
                    ? mode === 'register'
                      ? 'Creating account...'
                      : 'Signing in...'
                    : mode === 'register'
                      ? 'Create Account'
                      : 'Sign In'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 text-violet-600 dark:text-violet-400 shrink-0" />
              <span>Your career data is stored per account and isolated to your session.</span>
            </div>
          </div>

          <div className="text-xs text-slate-400 dark:text-slate-500">
            Career Intelligence · Your Skills. Your Potential. Your Career. Powered by AI.
          </div>
        </div>
      </div>
    </div>
  );
}

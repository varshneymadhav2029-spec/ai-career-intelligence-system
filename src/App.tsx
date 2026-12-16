import { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  FileText,
  Layers,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Search,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen.tsx';
import { CareerAssistantView } from './components/CareerAssistantView.tsx';
import { CareerRecommendationView } from './components/CareerRecommendationView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { JobExplorerView } from './components/JobExplorerView.tsx';
import { MockInterviewView } from './components/MockInterviewView.tsx';
import { ProfileView, SettingsView } from './components/ProfileSettingsViews.tsx';
import { ResumeAnalyserView } from './components/ResumeAnalyserView.tsx';
import { SkillGapView } from './components/SkillGapView.tsx';
import { authApi, dashboardApi, profileApi, setAuthToken } from './lib/api.ts';
import type { DashboardSummary, NavSection, ThemeMode, UserProfile } from './types/career.ts';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'resume', label: 'Resume Analyser', icon: FileText },
  { id: 'careers', label: 'Career Recommendations', icon: Compass },
  { id: 'skills', label: 'Skill Gap Analyser', icon: Layers },
  { id: 'jobs', label: 'Job Explorer', icon: Search },
  { id: 'interview', label: 'Mock Interview', icon: Mic },
  { id: 'assistant', label: 'AI Career Assistant', icon: MessageSquare },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const restored = authApi.restoreSession();
    return restored ? restored.user : null;
  });
  const [section, setSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummary | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [skillGapTargetRole, setSkillGapTargetRole] = useState<string | undefined>(undefined);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('ci_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('ci_theme', theme);
  }, [theme]);

  const refreshDashboard = useCallback(async () => {
    setLoadingDashboard(true);
    try {
      const res = await dashboardApi.getSummary();
      setDashboardSummary(res.summary);
    } catch {
      // ignore if signed out
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      refreshDashboard();
    }
  }, [user, refreshDashboard]);

  function handleAuthenticated(authedUser: UserProfile) {
    setUser(authedUser);
    if (authedUser.themePreference === 'dark' || authedUser.themePreference === 'light') {
      setTheme(authedUser.themePreference);
    }
    setSection('dashboard');
  }

  async function handleToggleTheme() {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (user) {
      try {
        const res = await profileApi.update({ themePreference: next });
        setUser(res.user);
      } catch {
        // local theme updated
      }
    }
  }

  async function handleLogout() {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setDashboardSummary(null);
    setSection('dashboard');
  }

  if (!user) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((item) => item.id === section) ?? NAV_ITEMS[0];

  function selectSection(next: NavSection) {
    setSection(next);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#091121] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B1528] text-slate-200 border-r border-slate-800">
        <div className="flex flex-col justify-center px-6 py-4 border-b border-white/10">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            Career Intelligence
          </span>
          <p className="mt-0.5 text-[11px] leading-snug text-violet-300">
            Your Skills. Your Potential. Your Career. Powered by AI.
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={() => selectSection('profile')}
            className="w-full text-left rounded-lg px-2.5 py-2 hover:bg-white/5 transition-colors cursor-pointer"
          >
            <p className="text-xs font-semibold text-white truncate">{user.name}</p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#0B1528] text-slate-200">
            <div className="flex items-start justify-between px-5 py-4 border-b border-white/10">
              <div>
                <span className="block font-display text-base font-bold text-white">
                  Career Intelligence
                </span>
                <p className="mt-0.5 text-[11px] leading-snug text-violet-300">
                  Your Skills. Your Potential. Your Career. Powered by AI.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSection(item.id)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      ) : null}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0B1528]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-700 dark:text-slate-200"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0">
              <span className="hidden sm:inline whitespace-nowrap">Career Intelligence</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {theme === 'dark' ? 'Light' : 'Dark'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => selectSection('assistant')}
              className="rounded-lg bg-violet-600 hover:bg-violet-500 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ask Assistant
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1240px] w-full mx-auto">
          {section === 'dashboard' ? (
            <DashboardView
              user={user}
              summary={dashboardSummary}
              loading={loadingDashboard}
              onNavigate={selectSection}
            />
          ) : null}

          {section === 'resume' ? (
            <ResumeAnalyserView
              user={user}
              onUserUpdated={setUser}
              onAnalysisComplete={refreshDashboard}
            />
          ) : null}

          {section === 'careers' ? (
            <CareerRecommendationView
              user={user}
              onRecommendationGenerated={refreshDashboard}
              onNavigate={selectSection}
              onLaunchSkillGap={(roleTitle) => {
                setSkillGapTargetRole(roleTitle);
                selectSection('skills');
              }}
            />
          ) : null}

          {section === 'skills' ? (
            <SkillGapView
              user={user}
              initialTargetRole={skillGapTargetRole}
              onAnalysisComplete={refreshDashboard}
            />
          ) : null}

          {section === 'jobs' ? (
            <JobExplorerView user={user} onExplorationComplete={refreshDashboard} />
          ) : null}

          {section === 'interview' ? (
            <MockInterviewView user={user} onInterviewComplete={refreshDashboard} />
          ) : null}

          {section === 'assistant' ? <CareerAssistantView user={user} /> : null}

          {section === 'profile' ? (
            <ProfileView
              user={user}
              onUserUpdated={(updated) => {
                setUser(updated);
                refreshDashboard();
              }}
            />
          ) : null}

          {section === 'settings' ? (
            <SettingsView
              user={user}
              theme={theme}
              onSetTheme={setTheme}
              onPasswordTokenUpdated={(token) => setAuthToken(token)}
              onLogout={handleLogout}
            />
          ) : null}
        </main>
      </div>
    </div>
  );
}

import type {
  CareerRecommendationData,
  CareerRecommendationRecord,
  ChatMessageRecord,
  DashboardSummary,
  InterviewFinalReport,
  InterviewQuestionPlan,
  InterviewTurnRecord,
  JobExplorationRecord,
  JobMatchData,
  JobRoleGuideData,
  MockInterviewRecord,
  ResumeAnalysisData,
  ResumeAnalysisRecord,
  SkillGapData,
  SkillGapRecord,
  UserProfile,
} from '../types/career.ts';

const ACCOUNTS_KEY = 'ci_accounts_v1';
const SESSION_KEY = 'ci_session_v1';
const WORKSPACE_PREFIX = 'ci_workspace_v1_';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface StoredAccount {
  user: UserProfile;
  salt: string;
  passwordHash: string;
}

interface StoredSession {
  token: string;
  userId: string;
  expiresAt: string;
}

interface UserWorkspace {
  resumes: ResumeAnalysisRecord[];
  careers: CareerRecommendationRecord[];
  skillGaps: SkillGapRecord[];
  jobs: JobExplorationRecord[];
  interviews: MockInterviewRecord[];
  chatMessages: ChatMessageRecord[];
}

function emptyWorkspace(): UserWorkspace {
  return {
    resumes: [],
    careers: [],
    skillGaps: [],
    jobs: [],
    interviews: [],
    chatMessages: [],
  };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('Browser storage quota exceeded. Please clear older history and try again.');
  }
}

function randomHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function loadAccounts(): StoredAccount[] {
  const list = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function saveAccounts(accounts: StoredAccount[]): void {
  writeJson(ACCOUNTS_KEY, accounts);
}

function loadWorkspace(userId: string): UserWorkspace {
  const ws = readJson<Partial<UserWorkspace>>(`${WORKSPACE_PREFIX}${userId}`, {});
  return {
    resumes: Array.isArray(ws.resumes) ? ws.resumes : [],
    careers: Array.isArray(ws.careers) ? ws.careers : [],
    skillGaps: Array.isArray(ws.skillGaps) ? ws.skillGaps : [],
    jobs: Array.isArray(ws.jobs) ? ws.jobs : [],
    interviews: Array.isArray(ws.interviews) ? ws.interviews : [],
    chatMessages: Array.isArray(ws.chatMessages) ? ws.chatMessages : [],
  };
}

function saveWorkspace(userId: string, ws: UserWorkspace): void {
  writeJson(`${WORKSPACE_PREFIX}${userId}`, ws);
}

function createSessionForUser(userId: string): StoredSession {
  const session: StoredSession = {
    token: randomHex(24),
    userId,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  };
  writeJson(SESSION_KEY, session);
  return session;
}

export function getStoredSession(): StoredSession | null {
  const session = readJson<StoredSession | null>(SESSION_KEY, null);
  if (!session || !session.token || !session.userId || !session.expiresAt) {
    return null;
  }
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
  return session;
}

export function clearStoredSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function requireActiveAccount(expectedToken?: string | null): StoredAccount {
  const session = getStoredSession();
  if (!session || (expectedToken && session.token !== expectedToken)) {
    throw new Error('Your session has expired. Please sign in again.');
  }
  const accounts = loadAccounts();
  const account = accounts.find((acc) => acc.user.id === session.userId);
  if (!account) {
    clearStoredSession();
    throw new Error('Account not found. Please sign in again.');
  }
  return account;
}

export async function registerAccount(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: UserProfile }> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!name || name.length < 2) {
    throw new Error('Please enter your full name.');
  }
  if (!email || !email.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const accounts = loadAccounts();
  if (accounts.some((acc) => acc.user.email.toLowerCase() === email)) {
    throw new Error('An account with this email already exists.');
  }

  const now = new Date().toISOString();
  const user: UserProfile = {
    id: crypto.randomUUID(),
    email,
    name,
    educationStream: '',
    degree: '',
    graduationYear: '',
    currentRole: '',
    experienceYears: 0,
    skills: [],
    interests: [],
    managementAbilities: '',
    careerGoals: '',
    targetRole: '',
    themePreference: localStorage.getItem('ci_theme') === 'dark' ? 'dark' : 'light',
    createdAt: now,
    updatedAt: now,
  };

  const salt = randomHex(16);
  const passwordHash = await hashPasswordWithSalt(password, salt);

  accounts.push({ user, salt, passwordHash });
  saveAccounts(accounts);
  saveWorkspace(user.id, emptyWorkspace());

  const session = createSessionForUser(user.id);
  return { token: session.token, user };
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<{ token: string; user: UserProfile }> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email || !password) {
    throw new Error('Email and password are required.');
  }

  const accounts = loadAccounts();
  const account = accounts.find((acc) => acc.user.email.toLowerCase() === email);
  if (!account) {
    throw new Error('Invalid email or password.');
  }

  const candidateHash = await hashPasswordWithSalt(password, account.salt);
  if (!constantTimeEqual(candidateHash, account.passwordHash)) {
    throw new Error('Invalid email or password.');
  }

  const session = createSessionForUser(account.user.id);
  return { token: session.token, user: account.user };
}

export function restoreActiveSession(): { token: string; user: UserProfile } | null {
  const session = getStoredSession();
  if (!session) return null;
  const accounts = loadAccounts();
  const account = accounts.find((acc) => acc.user.id === session.userId);
  if (!account) {
    clearStoredSession();
    return null;
  }
  return { token: session.token, user: account.user };
}

export function updateAccountProfile(
  userId: string,
  patch: Partial<UserProfile>,
): UserProfile {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((acc) => acc.user.id === userId);
  if (idx === -1) {
    throw new Error('User account not found.');
  }

  const current = accounts[idx].user;
  const updated: UserProfile = {
    ...current,
    name: typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim() : current.name,
    educationStream:
      typeof patch.educationStream === 'string' ? patch.educationStream : current.educationStream,
    degree: typeof patch.degree === 'string' ? patch.degree : current.degree,
    graduationYear:
      typeof patch.graduationYear === 'string' ? patch.graduationYear : current.graduationYear,
    currentRole: typeof patch.currentRole === 'string' ? patch.currentRole : current.currentRole,
    experienceYears:
      typeof patch.experienceYears === 'number' && Number.isFinite(patch.experienceYears)
        ? Math.max(0, Math.min(60, Math.round(patch.experienceYears)))
        : current.experienceYears,
    skills: Array.isArray(patch.skills) ? patch.skills : current.skills,
    interests: Array.isArray(patch.interests) ? patch.interests : current.interests,
    managementAbilities:
      typeof patch.managementAbilities === 'string'
        ? patch.managementAbilities
        : current.managementAbilities,
    careerGoals: typeof patch.careerGoals === 'string' ? patch.careerGoals : current.careerGoals,
    targetRole: typeof patch.targetRole === 'string' ? patch.targetRole : current.targetRole,
    themePreference:
      patch.themePreference === 'dark' || patch.themePreference === 'light'
        ? patch.themePreference
        : current.themePreference,
    updatedAt: new Date().toISOString(),
  };

  accounts[idx] = { ...accounts[idx], user: updated };
  saveAccounts(accounts);
  return updated;
}

export async function changeAccountPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ token: string }> {
  if (!newPassword || newPassword.length < 8 || newPassword.length > 128) {
    throw new Error('New password must be at least 8 characters long.');
  }
  const accounts = loadAccounts();
  const idx = accounts.findIndex((acc) => acc.user.id === userId);
  if (idx === -1) {
    throw new Error('Account not found.');
  }

  const existingHash = await hashPasswordWithSalt(currentPassword, accounts[idx].salt);
  if (!constantTimeEqual(existingHash, accounts[idx].passwordHash)) {
    throw new Error('Current password is incorrect.');
  }

  const newSalt = randomHex(16);
  const newHash = await hashPasswordWithSalt(newPassword, newSalt);
  accounts[idx] = { ...accounts[idx], salt: newSalt, passwordHash: newHash };
  saveAccounts(accounts);

  const session = createSessionForUser(userId);
  return { token: session.token };
}

// Resumes
export function listStoredResumes(userId: string): ResumeAnalysisRecord[] {
  return loadWorkspace(userId).resumes;
}

export function saveStoredResume(
  userId: string,
  fileName: string,
  analysis: ResumeAnalysisData,
): ResumeAnalysisRecord {
  const ws = loadWorkspace(userId);
  const record: ResumeAnalysisRecord = {
    id: crypto.randomUUID(),
    fileName,
    score: Math.max(0, Math.min(100, Math.round(analysis.overallScore || 0))),
    analysis,
    createdAt: new Date().toISOString(),
  };
  ws.resumes = [record, ...ws.resumes].slice(0, 20);
  saveWorkspace(userId, ws);
  return record;
}

// Career Recommendations
export function listStoredCareers(userId: string): CareerRecommendationRecord[] {
  return loadWorkspace(userId).careers;
}

export function saveStoredCareer(
  userId: string,
  educationStream: string,
  data: CareerRecommendationData,
): CareerRecommendationRecord {
  const ws = loadWorkspace(userId);
  const record: CareerRecommendationRecord = {
    id: crypto.randomUUID(),
    educationStream,
    data,
    createdAt: new Date().toISOString(),
  };
  ws.careers = [record, ...ws.careers].slice(0, 15);
  saveWorkspace(userId, ws);
  return record;
}

// Skill Gaps
export function listStoredSkillGaps(userId: string): SkillGapRecord[] {
  return loadWorkspace(userId).skillGaps;
}

export function saveStoredSkillGap(
  userId: string,
  targetRole: string,
  analysis: SkillGapData,
): SkillGapRecord {
  const ws = loadWorkspace(userId);
  const record: SkillGapRecord = {
    id: crypto.randomUUID(),
    targetRole,
    readinessScore: Math.max(0, Math.min(100, Math.round(analysis.readinessScore || 0))),
    analysis,
    createdAt: new Date().toISOString(),
  };
  ws.skillGaps = [record, ...ws.skillGaps].slice(0, 15);
  saveWorkspace(userId, ws);
  return record;
}

// Job Explorer
export function listStoredJobs(userId: string): JobExplorationRecord[] {
  return loadWorkspace(userId).jobs;
}

export function saveStoredJob(
  userId: string,
  mode: 'role_guide' | 'jd_match',
  roleTitle: string,
  jobDescription: string,
  compatibilityScore: number | null,
  result: JobRoleGuideData | JobMatchData,
): JobExplorationRecord {
  const ws = loadWorkspace(userId);
  const record: JobExplorationRecord = {
    id: crypto.randomUUID(),
    mode,
    roleTitle,
    jobDescription,
    compatibilityScore,
    result,
    createdAt: new Date().toISOString(),
  };
  ws.jobs = [record, ...ws.jobs].slice(0, 20);
  saveWorkspace(userId, ws);
  return record;
}

// Mock Interviews
export function listStoredInterviews(userId: string): MockInterviewRecord[] {
  return loadWorkspace(userId).interviews;
}

export function getStoredInterview(
  userId: string,
  interviewId: string,
): MockInterviewRecord | undefined {
  return loadWorkspace(userId).interviews.find((item) => item.id === interviewId);
}

export function createStoredInterview(params: {
  userId: string;
  jobRole: string;
  experienceLevel: string;
  focusArea: string;
  questions: InterviewQuestionPlan[];
}): MockInterviewRecord {
  const ws = loadWorkspace(params.userId);
  const record: MockInterviewRecord = {
    id: crypto.randomUUID(),
    jobRole: params.jobRole,
    experienceLevel: params.experienceLevel,
    focusArea: params.focusArea,
    status: 'in_progress',
    questions: params.questions,
    turns: [],
    finalReport: null,
    overallScore: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  ws.interviews = [record, ...ws.interviews].slice(0, 20);
  saveWorkspace(params.userId, ws);
  return record;
}

export function updateStoredInterview(
  userId: string,
  interviewId: string,
  turns: InterviewTurnRecord[],
  finalReport: InterviewFinalReport | null,
): MockInterviewRecord {
  const ws = loadWorkspace(userId);
  const idx = ws.interviews.findIndex((item) => item.id === interviewId);
  if (idx === -1) {
    throw new Error('Mock interview session not found.');
  }

  const completed = finalReport !== null;
  const updated: MockInterviewRecord = {
    ...ws.interviews[idx],
    turns,
    finalReport,
    status: completed ? 'completed' : 'in_progress',
    overallScore: finalReport ? finalReport.overallScore : null,
    completedAt: completed ? new Date().toISOString() : null,
  };
  ws.interviews[idx] = updated;
  saveWorkspace(userId, ws);
  return updated;
}

// Chat Messages
export function listStoredChatMessages(userId: string): ChatMessageRecord[] {
  return loadWorkspace(userId).chatMessages;
}

export function appendStoredChatMessage(
  userId: string,
  role: 'user' | 'assistant',
  content: string,
): ChatMessageRecord {
  const ws = loadWorkspace(userId);
  const msg: ChatMessageRecord = {
    id: crypto.randomUUID(),
    role,
    content,
    createdAt: new Date().toISOString(),
  };
  ws.chatMessages = [...ws.chatMessages, msg].slice(-100);
  saveWorkspace(userId, ws);
  return msg;
}

export function clearStoredChatMessages(userId: string): void {
  const ws = loadWorkspace(userId);
  ws.chatMessages = [];
  saveWorkspace(userId, ws);
}

// Dashboard Summary
export function computeDashboardSummary(profile: UserProfile): DashboardSummary {
  const ws = loadWorkspace(profile.id);
  const resumes = ws.resumes;
  const careers = ws.careers;
  const skills = ws.skillGaps;
  const jobs = ws.jobs;
  const interviews = ws.interviews;

  const completedInterviews = interviews.filter(
    (i) => i.status === 'completed' && i.overallScore !== null,
  );
  const avgInterview =
    completedInterviews.length > 0
      ? Math.round(
          completedInterviews.reduce((sum, item) => sum + (item.overallScore ?? 0), 0) /
            completedInterviews.length,
        )
      : null;

  const profileFields = [
    profile.name.trim().length > 0,
    profile.educationStream.trim().length > 0,
    profile.degree.trim().length > 0,
    profile.currentRole.trim().length > 0,
    profile.skills.length > 0,
    profile.interests.length > 0,
    profile.managementAbilities.trim().length > 0,
    profile.careerGoals.trim().length > 0,
    profile.targetRole.trim().length > 0,
  ];
  const profileCompleteness = Math.round(
    (profileFields.filter(Boolean).length / profileFields.length) * 100,
  );

  const scoreHistory: DashboardSummary['scoreHistory'] = [
    ...resumes.map((r) => ({
      label: r.fileName.replace(/\.pdf$/i, ''),
      date: r.createdAt,
      score: r.score,
      kind: 'Resume' as const,
    })),
    ...skills.map((s) => ({
      label: s.targetRole,
      date: s.createdAt,
      score: s.readinessScore,
      kind: 'Skill Readiness' as const,
    })),
    ...completedInterviews.map((i) => ({
      label: i.jobRole,
      date: i.completedAt ?? i.createdAt,
      score: i.overallScore ?? 0,
      kind: 'Mock Interview' as const,
    })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-12);

  const recentActivity: DashboardSummary['recentActivity'] = [
    ...resumes.map((r) => ({
      id: `res-${r.id}`,
      module: 'Resume Analyser',
      title: r.fileName,
      metric: `Score ${r.score}/100`,
      createdAt: r.createdAt,
    })),
    ...careers.map((c) => ({
      id: `car-${c.id}`,
      module: 'Career Recommendations',
      title: `${c.educationStream} (${c.data.recommendations.length} paths)`,
      metric: `Top match ${c.data.recommendations[0]?.matchPercentage ?? 0}%`,
      createdAt: c.createdAt,
    })),
    ...skills.map((s) => ({
      id: `skl-${s.id}`,
      module: 'Skill Gap Analyser',
      title: s.targetRole,
      metric: `Readiness ${s.readinessScore}%`,
      createdAt: s.createdAt,
    })),
    ...jobs.map((j) => ({
      id: `job-${j.id}`,
      module: 'Job Explorer',
      title: j.roleTitle,
      metric:
        j.compatibilityScore !== null ? `${j.compatibilityScore}% compatible` : 'Role Blueprint',
      createdAt: j.createdAt,
    })),
    ...interviews.map((i) => ({
      id: `int-${i.id}`,
      module: 'Mock Interview',
      title: i.jobRole,
      metric:
        i.overallScore !== null
          ? `Report ${i.overallScore}/100`
          : `${i.turns.length}/${i.questions.length} answered`,
      createdAt: i.createdAt,
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10);

  return {
    profileCompleteness,
    latestResumeScore: resumes[0]?.score ?? null,
    latestResume: resumes[0] ?? null,
    latestReadinessScore: skills[0]?.readinessScore ?? null,
    averageInterviewScore: avgInterview,
    totalResumesAnalyzed: resumes.length,
    totalRecommendationsGenerated: careers.length,
    totalSkillGapsAnalyzed: skills.length,
    totalJobsExplored: jobs.length,
    totalInterviewsCompleted: completedInterviews.length,
    totalChatMessages: ws.chatMessages.length,
    scoreHistory,
    recentActivity,
  };
}

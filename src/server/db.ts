import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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
  ThemeMode,
  UserProfile,
} from '../types/career.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'career_intelligence.db');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    education_stream TEXT NOT NULL DEFAULT '',
    degree TEXT NOT NULL DEFAULT '',
    graduation_year TEXT NOT NULL DEFAULT '',
    current_role TEXT NOT NULL DEFAULT '',
    experience_years INTEGER NOT NULL DEFAULT 0,
    skills_json TEXT NOT NULL DEFAULT '[]',
    interests_json TEXT NOT NULL DEFAULT '[]',
    management_abilities TEXT NOT NULL DEFAULT '',
    career_goals TEXT NOT NULL DEFAULT '',
    target_role TEXT NOT NULL DEFAULT '',
    theme_preference TEXT NOT NULL DEFAULT 'light',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

  CREATE TABLE IF NOT EXISTS resume_analyses (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    score INTEGER NOT NULL,
    analysis_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_resume_user_created ON resume_analyses(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS career_recommendations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    education_stream TEXT NOT NULL,
    input_json TEXT NOT NULL,
    recommendations_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_careers_user_created ON career_recommendations(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS skill_gap_analyses (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_role TEXT NOT NULL,
    readiness_score INTEGER NOT NULL,
    analysis_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_skills_user_created ON skill_gap_analyses(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS job_explorations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,
    role_title TEXT NOT NULL,
    job_description TEXT NOT NULL DEFAULT '',
    compatibility_score INTEGER,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_jobs_user_created ON job_explorations(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS mock_interviews (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_role TEXT NOT NULL,
    experience_level TEXT NOT NULL,
    focus_area TEXT NOT NULL,
    status TEXT NOT NULL,
    questions_json TEXT NOT NULL,
    turns_json TEXT NOT NULL,
    final_report_json TEXT,
    overall_score INTEGER,
    created_at TEXT NOT NULL,
    completed_at TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_interviews_user_created ON mock_interviews(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_chat_user_created ON chat_messages(user_id, created_at ASC);
`);

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface DbUserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  education_stream: string;
  degree: string;
  graduation_year: string;
  current_role: string;
  experience_years: number;
  skills_json: string;
  interests_json: string;
  management_abilities: string;
  career_goals: string;
  target_role: string;
  theme_preference: string;
  created_at: string;
  updated_at: string;
}

export function mapUserRowToProfile(row: DbUserRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    educationStream: row.education_stream,
    degree: row.degree,
    graduationYear: row.graduation_year,
    currentRole: row.current_role,
    experienceYears: Number(row.experience_years) || 0,
    skills: safeJsonParse<string[]>(row.skills_json, []),
    interests: safeJsonParse<string[]>(row.interests_json, []),
    managementAbilities: row.management_abilities,
    careerGoals: row.career_goals,
    targetRole: row.target_role,
    themePreference: row.theme_preference === 'dark' ? 'dark' : 'light',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function findUserByEmail(email: string): DbUserRow | undefined {
  return db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email.toLowerCase().trim()) as DbUserRow | undefined;
}

export function findUserById(id: string): DbUserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUserRow | undefined;
}

export function createUser(params: {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
}): UserProfile {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (
      id, email, name, password_hash, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(params.id, params.email.toLowerCase().trim(), params.name.trim(), params.passwordHash, now, now);

  const created = findUserById(params.id);
  if (!created) throw new Error('Failed to load created user');
  return mapUserRowToProfile(created);
}

export function updateUserProfile(
  userId: string,
  updates: Partial<{
    name: string;
    educationStream: string;
    degree: string;
    graduationYear: string;
    currentRole: string;
    experienceYears: number;
    skills: string[];
    interests: string[];
    managementAbilities: string;
    careerGoals: string;
    targetRole: string;
    themePreference: ThemeMode;
  }>,
): UserProfile {
  const existing = findUserById(userId);
  if (!existing) throw new Error('User not found');

  const now = new Date().toISOString();
  const nextName = updates.name !== undefined ? updates.name.trim() : existing.name;
  const nextStream =
    updates.educationStream !== undefined ? updates.educationStream.trim() : existing.education_stream;
  const nextDegree = updates.degree !== undefined ? updates.degree.trim() : existing.degree;
  const nextGradYear =
    updates.graduationYear !== undefined ? updates.graduationYear.trim() : existing.graduation_year;
  const nextCurrentRole =
    updates.currentRole !== undefined ? updates.currentRole.trim() : existing.current_role;
  const nextExpYears =
    updates.experienceYears !== undefined
      ? Math.max(0, Math.min(60, Math.round(updates.experienceYears)))
      : existing.experience_years;
  const nextSkills =
    updates.skills !== undefined
      ? JSON.stringify(updates.skills.map((s) => s.trim()).filter(Boolean).slice(0, 60))
      : existing.skills_json;
  const nextInterests =
    updates.interests !== undefined
      ? JSON.stringify(updates.interests.map((s) => s.trim()).filter(Boolean).slice(0, 40))
      : existing.interests_json;
  const nextMgmt =
    updates.managementAbilities !== undefined
      ? updates.managementAbilities.trim()
      : existing.management_abilities;
  const nextGoals =
    updates.careerGoals !== undefined ? updates.careerGoals.trim() : existing.career_goals;
  const nextTarget =
    updates.targetRole !== undefined ? updates.targetRole.trim() : existing.target_role;
  const nextTheme =
    updates.themePreference !== undefined
      ? updates.themePreference === 'dark'
        ? 'dark'
        : 'light'
      : existing.theme_preference;

  db.prepare(
    `UPDATE users SET
      name = ?,
      education_stream = ?,
      degree = ?,
      graduation_year = ?,
      current_role = ?,
      experience_years = ?,
      skills_json = ?,
      interests_json = ?,
      management_abilities = ?,
      career_goals = ?,
      target_role = ?,
      theme_preference = ?,
      updated_at = ?
     WHERE id = ?`,
  ).run(
    nextName,
    nextStream,
    nextDegree,
    nextGradYear,
    nextCurrentRole,
    nextExpYears,
    nextSkills,
    nextInterests,
    nextMgmt,
    nextGoals,
    nextTarget,
    nextTheme,
    now,
    userId,
  );

  const updated = findUserById(userId);
  if (!updated) throw new Error('User not found after update');
  return mapUserRowToProfile(updated);
}

export function saveSession(tokenHash: string, userId: string, expiresAt: string): void {
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
  ).run(tokenHash, userId, expiresAt, now);
}

export function findUserBySessionTokenHash(tokenHash: string): DbUserRow | undefined {
  const now = new Date().toISOString();
  return db
    .prepare(
      `SELECT u.* FROM sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(tokenHash, now) as DbUserRow | undefined;
}

export function deleteSession(tokenHash: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function deleteAllUserSessions(userId: string): void {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function updateUserPasswordHash(userId: string, passwordHash: string): void {
  const now = new Date().toISOString();
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    passwordHash,
    now,
    userId,
  );
}

// Resume Analyses
export function insertResumeAnalysis(
  id: string,
  userId: string,
  fileName: string,
  analysis: ResumeAnalysisData,
): ResumeAnalysisRecord {
  const now = new Date().toISOString();
  const score = Math.max(0, Math.min(100, Math.round(analysis.overallScore || 0)));
  db.prepare(
    `INSERT INTO resume_analyses (id, user_id, file_name, score, analysis_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, fileName, score, JSON.stringify(analysis), now);
  return { id, fileName, score, analysis, createdAt: now };
}

export function listResumeAnalyses(userId: string): ResumeAnalysisRecord[] {
  const rows = db
    .prepare(
      'SELECT id, file_name, score, analysis_json, created_at FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
    )
    .all(userId) as Array<{
    id: string;
    file_name: string;
    score: number;
    analysis_json: string;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    fileName: row.file_name,
    score: row.score,
    analysis: JSON.parse(row.analysis_json) as ResumeAnalysisData,
    createdAt: row.created_at,
  }));
}

// Career Recommendations
export function insertCareerRecommendation(
  id: string,
  userId: string,
  educationStream: string,
  inputSnapshot: Record<string, unknown>,
  data: CareerRecommendationData,
): CareerRecommendationRecord {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO career_recommendations (id, user_id, education_stream, input_json, recommendations_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, educationStream, JSON.stringify(inputSnapshot), JSON.stringify(data), now);
  return { id, educationStream, data, createdAt: now };
}

export function listCareerRecommendations(userId: string): CareerRecommendationRecord[] {
  const rows = db
    .prepare(
      'SELECT id, education_stream, recommendations_json, created_at FROM career_recommendations WHERE user_id = ? ORDER BY created_at DESC LIMIT 15',
    )
    .all(userId) as Array<{
    id: string;
    education_stream: string;
    recommendations_json: string;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    educationStream: row.education_stream,
    data: JSON.parse(row.recommendations_json) as CareerRecommendationData,
    createdAt: row.created_at,
  }));
}

// Skill Gap Analyses
export function insertSkillGapAnalysis(
  id: string,
  userId: string,
  targetRole: string,
  analysis: SkillGapData,
): SkillGapRecord {
  const now = new Date().toISOString();
  const readinessScore = Math.max(0, Math.min(100, Math.round(analysis.readinessScore || 0)));
  db.prepare(
    `INSERT INTO skill_gap_analyses (id, user_id, target_role, readiness_score, analysis_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, targetRole, readinessScore, JSON.stringify(analysis), now);
  return { id, targetRole, readinessScore, analysis, createdAt: now };
}

export function listSkillGapAnalyses(userId: string): SkillGapRecord[] {
  const rows = db
    .prepare(
      'SELECT id, target_role, readiness_score, analysis_json, created_at FROM skill_gap_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
    )
    .all(userId) as Array<{
    id: string;
    target_role: string;
    readiness_score: number;
    analysis_json: string;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    targetRole: row.target_role,
    readinessScore: row.readiness_score,
    analysis: JSON.parse(row.analysis_json) as SkillGapData,
    createdAt: row.created_at,
  }));
}

// Job Explorations
export function insertJobExploration(params: {
  id: string;
  userId: string;
  mode: 'role_guide' | 'jd_match';
  roleTitle: string;
  jobDescription?: string;
  compatibilityScore?: number | null;
  result: JobRoleGuideData | JobMatchData;
}): JobExplorationRecord {
  const now = new Date().toISOString();
  const score =
    params.compatibilityScore !== undefined && params.compatibilityScore !== null
      ? Math.max(0, Math.min(100, Math.round(params.compatibilityScore)))
      : null;
  db.prepare(
    `INSERT INTO job_explorations (id, user_id, mode, role_title, job_description, compatibility_score, result_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    params.id,
    params.userId,
    params.mode,
    params.roleTitle,
    params.jobDescription ?? '',
    score,
    JSON.stringify(params.result),
    now,
  );

  return {
    id: params.id,
    mode: params.mode,
    roleTitle: params.roleTitle,
    jobDescription: params.jobDescription ?? '',
    compatibilityScore: score,
    result: params.result,
    createdAt: now,
  };
}

export function listJobExplorations(userId: string): JobExplorationRecord[] {
  const rows = db
    .prepare(
      'SELECT id, mode, role_title, job_description, compatibility_score, result_json, created_at FROM job_explorations WHERE user_id = ? ORDER BY created_at DESC LIMIT 25',
    )
    .all(userId) as Array<{
    id: string;
    mode: 'role_guide' | 'jd_match';
    role_title: string;
    job_description: string;
    compatibility_score: number | null;
    result_json: string;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    mode: row.mode,
    roleTitle: row.role_title,
    jobDescription: row.job_description,
    compatibilityScore: row.compatibility_score,
    result: JSON.parse(row.result_json) as JobRoleGuideData | JobMatchData,
    createdAt: row.created_at,
  }));
}

// Mock Interviews
export function insertMockInterview(params: {
  id: string;
  userId: string;
  jobRole: string;
  experienceLevel: string;
  focusArea: string;
  questions: InterviewQuestionPlan[];
}): MockInterviewRecord {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO mock_interviews (
      id, user_id, job_role, experience_level, focus_area, status, questions_json, turns_json, created_at
    ) VALUES (?, ?, ?, ?, ?, 'in_progress', ?, '[]', ?)`,
  ).run(
    params.id,
    params.userId,
    params.jobRole,
    params.experienceLevel,
    params.focusArea,
    JSON.stringify(params.questions),
    now,
  );

  return {
    id: params.id,
    jobRole: params.jobRole,
    experienceLevel: params.experienceLevel,
    focusArea: params.focusArea,
    status: 'in_progress',
    questions: params.questions,
    turns: [],
    finalReport: null,
    overallScore: null,
    createdAt: now,
    completedAt: null,
  };
}

export function getMockInterviewById(id: string, userId: string): MockInterviewRecord | undefined {
  const row = db
    .prepare('SELECT * FROM mock_interviews WHERE id = ? AND user_id = ?')
    .get(id, userId) as
    | {
        id: string;
        job_role: string;
        experience_level: string;
        focus_area: string;
        status: 'in_progress' | 'completed';
        questions_json: string;
        turns_json: string;
        final_report_json: string | null;
        overall_score: number | null;
        created_at: string;
        completed_at: string | null;
      }
    | undefined;

  if (!row) return undefined;
  return {
    id: row.id,
    jobRole: row.job_role,
    experienceLevel: row.experience_level,
    focusArea: row.focus_area,
    status: row.status,
    questions: JSON.parse(row.questions_json) as InterviewQuestionPlan[],
    turns: JSON.parse(row.turns_json) as InterviewTurnRecord[],
    finalReport: row.final_report_json
      ? (JSON.parse(row.final_report_json) as InterviewFinalReport)
      : null,
    overallScore: row.overall_score,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

export function updateMockInterviewProgress(params: {
  id: string;
  userId: string;
  turns: InterviewTurnRecord[];
  finalReport?: InterviewFinalReport | null;
}): MockInterviewRecord {
  const completed = Boolean(params.finalReport);
  const completedAt = completed ? new Date().toISOString() : null;
  const overallScore = params.finalReport
    ? Math.max(0, Math.min(100, Math.round(params.finalReport.overallScore)))
    : null;

  db.prepare(
    `UPDATE mock_interviews SET
      turns_json = ?,
      status = ?,
      final_report_json = ?,
      overall_score = ?,
      completed_at = ?
     WHERE id = ? AND user_id = ?`,
  ).run(
    JSON.stringify(params.turns),
    completed ? 'completed' : 'in_progress',
    params.finalReport ? JSON.stringify(params.finalReport) : null,
    overallScore,
    completedAt,
    params.id,
    params.userId,
  );

  const updated = getMockInterviewById(params.id, params.userId);
  if (!updated) throw new Error('Mock interview not found after update');
  return updated;
}

export function listMockInterviews(userId: string): MockInterviewRecord[] {
  const rows = db
    .prepare('SELECT * FROM mock_interviews WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(userId) as Array<{
    id: string;
    job_role: string;
    experience_level: string;
    focus_area: string;
    status: 'in_progress' | 'completed';
    questions_json: string;
    turns_json: string;
    final_report_json: string | null;
    overall_score: number | null;
    created_at: string;
    completed_at: string | null;
  }>;

  return rows.map((row) => ({
    id: row.id,
    jobRole: row.job_role,
    experienceLevel: row.experience_level,
    focusArea: row.focus_area,
    status: row.status,
    questions: JSON.parse(row.questions_json) as InterviewQuestionPlan[],
    turns: JSON.parse(row.turns_json) as InterviewTurnRecord[],
    finalReport: row.final_report_json
      ? (JSON.parse(row.final_report_json) as InterviewFinalReport)
      : null,
    overallScore: row.overall_score,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  }));
}

// Chat Messages
export function insertChatMessage(
  id: string,
  userId: string,
  role: 'user' | 'assistant',
  content: string,
): ChatMessageRecord {
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO chat_messages (id, user_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(id, userId, role, content, now);
  return { id, role, content, createdAt: now };
}

export function listChatMessages(userId: string, limit = 60): ChatMessageRecord[] {
  const rows = db
    .prepare(
      `SELECT id, role, content, created_at FROM chat_messages
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(userId, limit) as Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    created_at: string;
  }>;

  return rows.reverse().map((row) => ({
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.created_at,
  }));
}

export function clearChatMessages(userId: string): void {
  db.prepare('DELETE FROM chat_messages WHERE user_id = ?').run(userId);
}

// Dashboard aggregation
export function getDashboardSummary(profile: UserProfile): DashboardSummary {
  const resumes = listResumeAnalyses(profile.id);
  const careers = listCareerRecommendations(profile.id);
  const skills = listSkillGapAnalyses(profile.id);
  const jobs = listJobExplorations(profile.id);
  const interviews = listMockInterviews(profile.id);
  const chatCountRow = db
    .prepare('SELECT COUNT(*) as cnt FROM chat_messages WHERE user_id = ?')
    .get(profile.id) as { cnt: number };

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
    totalChatMessages: chatCountRow?.cnt ?? 0,
    scoreHistory,
    recentActivity,
  };
}

import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import type { InterviewTurnRecord } from './src/types/career.ts';
import {
  hashPassword,
  isValidEmail,
  issueSessionToken,
  requireAuth,
  revokeSessionToken,
  verifyPassword,
  type AuthRequest,
} from './src/server/auth.ts';
import {
  clearChatMessages,
  createUser,
  deleteAllUserSessions,
  findUserByEmail,
  findUserById,
  getDashboardSummary,
  getMockInterviewById,
  insertCareerRecommendation,
  insertChatMessage,
  insertJobExploration,
  insertMockInterview,
  insertResumeAnalysis,
  insertSkillGapAnalysis,
  listCareerRecommendations,
  listChatMessages,
  listJobExplorations,
  listMockInterviews,
  listResumeAnalyses,
  listSkillGapAnalyses,
  mapUserRowToProfile,
  updateMockInterviewProgress,
  updateUserPasswordHash,
  updateUserProfile,
} from './src/server/db.ts';
import {
  analyzeJobDescriptionMatch,
  analyzeResumePdf,
  analyzeSkillGaps,
  evaluateInterviewAnswer,
  exploreJobRole,
  generateCareerRecommendations,
  generateInterviewFinalReport,
  generateInterviewQuestions,
  normalizeGeminiError,
  streamCareerChatResponse,
} from './src/server/gemini.ts';
import { extractAndCleanPdfText, PdfExtractionError } from './src/server/pdf.ts';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Authentication routes
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    res.status(400).json({ error: 'Please enter your full name (2–80 characters).' });
    return;
  }
  if (typeof email !== 'string' || !isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existing = findUserByEmail(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const user = createUser({
    id: crypto.randomUUID(),
    email,
    name,
    passwordHash: hashPassword(password),
  });
  const token = issueSessionToken(user.id);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const userRow = findUserByEmail(email);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = issueSessionToken(userRow.id);
  res.json({ token, user: mapUserRowToProfile(userRow) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthRequest, res) => {
  if (req.tokenHash) {
    revokeSessionToken(req.tokenHash);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

// Profile & Settings
app.put('/api/profile', requireAuth, (req: AuthRequest, res) => {
  const body = req.body ?? {};
  const user = updateUserProfile(req.user!.id, {
    name: typeof body.name === 'string' ? body.name : undefined,
    educationStream: typeof body.educationStream === 'string' ? body.educationStream : undefined,
    degree: typeof body.degree === 'string' ? body.degree : undefined,
    graduationYear: typeof body.graduationYear === 'string' ? body.graduationYear : undefined,
    currentRole: typeof body.currentRole === 'string' ? body.currentRole : undefined,
    experienceYears:
      typeof body.experienceYears === 'number' && Number.isFinite(body.experienceYears)
        ? body.experienceYears
        : undefined,
    skills: Array.isArray(body.skills)
      ? body.skills.filter((s: unknown): s is string => typeof s === 'string')
      : undefined,
    interests: Array.isArray(body.interests)
      ? body.interests.filter((s: unknown): s is string => typeof s === 'string')
      : undefined,
    managementAbilities:
      typeof body.managementAbilities === 'string' ? body.managementAbilities : undefined,
    careerGoals: typeof body.careerGoals === 'string' ? body.careerGoals : undefined,
    targetRole: typeof body.targetRole === 'string' ? body.targetRole : undefined,
    themePreference:
      body.themePreference === 'dark' || body.themePreference === 'light'
        ? body.themePreference
        : undefined,
  });
  res.json({ user });
});

app.post('/api/settings/password', requireAuth, (req: AuthRequest, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    res.status(400).json({ error: 'Current and new password are required.' });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }

  const userRow = findUserById(req.user!.id);
  if (!userRow || !verifyPassword(currentPassword, userRow.password_hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  updateUserPasswordHash(req.user!.id, hashPassword(newPassword));
  deleteAllUserSessions(req.user!.id);
  const token = issueSessionToken(req.user!.id);
  res.json({ ok: true, token });
});

// Dashboard Summary
app.get('/api/dashboard', requireAuth, (req: AuthRequest, res) => {
  const summary = getDashboardSummary(req.user!);
  res.json({ summary });
});

// Module 1: AI Resume Analyser
app.get('/api/resume/history', requireAuth, (req: AuthRequest, res) => {
  const history = listResumeAnalyses(req.user!.id);
  res.json({ history });
});

app.post('/api/resume/analyze', requireAuth, upload.single('resume'), async (req: AuthRequest, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a PDF resume file to analyze.' });
      return;
    }

    const safeFileName = path.basename(file.originalname || 'resume.pdf').slice(0, 120);
    const extracted = await extractAndCleanPdfText(file.buffer);
    const analysis = await analyzeResumePdf({
      pdfBuffer: file.buffer,
      fileName: safeFileName,
      extractedText: extracted.text,
      totalPages: extracted.totalPages,
      hasExtractableText: extracted.hasExtractableText,
    });
    const record = insertResumeAnalysis(crypto.randomUUID(), req.user!.id, safeFileName, analysis);

    const extractedName = analysis.personalInfo?.name?.trim();
    const isUsableName =
      Boolean(extractedName) &&
      extractedName.toLowerCase() !== 'not found' &&
      extractedName.toLowerCase() !== 'unknown';

    const extractedEdu = analysis.education?.[0];
    const mergedSkills = Array.from(
      new Set(
        [
          ...(analysis.skills ?? []),
          ...(analysis.programmingLanguages ?? []),
          ...(analysis.softSkills ?? []),
          ...req.user!.skills,
        ]
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ).slice(0, 60);

    const mergedInterests = Array.from(
      new Set(
        [...(analysis.inferredInterests ?? []), ...req.user!.interests]
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ).slice(0, 40);

    const updatedUser = updateUserProfile(req.user!.id, {
      name: isUsableName ? extractedName : req.user!.name,
      educationStream: analysis.inferredStream?.trim() || req.user!.educationStream,
      degree: extractedEdu?.degree?.trim() || req.user!.degree,
      graduationYear: extractedEdu?.year?.trim() || req.user!.graduationYear,
      currentRole: analysis.inferredCurrentRole?.trim() || req.user!.currentRole,
      experienceYears:
        typeof analysis.inferredExperienceYears === 'number' &&
        Number.isFinite(analysis.inferredExperienceYears)
          ? analysis.inferredExperienceYears
          : req.user!.experienceYears,
      skills: mergedSkills,
      interests: mergedInterests,
      managementAbilities:
        analysis.inferredManagementAbilities?.trim() || req.user!.managementAbilities,
      targetRole: req.user!.targetRole || analysis.inferredTargetRole?.trim() || '',
    });

    res.json({ record, user: updatedUser });
  } catch (error) {
    console.error('Resume analysis failed:', error);
    if (error instanceof PdfExtractionError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    const err = normalizeGeminiError(error);
    res.status(err.status).json({ error: err.message });
  }
});

// Module 2: AI Career Recommendation
app.get('/api/careers/history', requireAuth, (req: AuthRequest, res) => {
  const history = listCareerRecommendations(req.user!.id);
  res.json({ history });
});

app.post('/api/careers/recommend', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const educationStream =
      typeof body.educationStream === 'string' && body.educationStream.trim()
        ? body.educationStream.trim()
        : req.user!.educationStream || 'General / Multidisciplinary';
    const degree = typeof body.degree === 'string' ? body.degree.trim() : req.user!.degree;
    const skills = Array.isArray(body.skills)
      ? body.skills.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
      : req.user!.skills;
    const interests = Array.isArray(body.interests)
      ? body.interests.filter(
          (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0,
        )
      : req.user!.interests;
    const experience =
      typeof body.experience === 'string'
        ? body.experience.trim()
        : `${req.user!.experienceYears} years (${req.user!.currentRole || 'Entry level'})`;
    const managementAbilities =
      typeof body.managementAbilities === 'string'
        ? body.managementAbilities.trim()
        : req.user!.managementAbilities;
    const careerGoals =
      typeof body.careerGoals === 'string' ? body.careerGoals.trim() : req.user!.careerGoals;

    if (skills.length === 0 && interests.length === 0 && !degree) {
      res.status(400).json({
        error: 'Please enter at least your educational background, skills, or interests.',
      });
      return;
    }

    const inputSnapshot = {
      educationStream,
      degree,
      skills,
      experience,
      interests,
      managementAbilities,
      careerGoals,
    };

    const data = await generateCareerRecommendations(inputSnapshot);
    const record = insertCareerRecommendation(
      crypto.randomUUID(),
      req.user!.id,
      educationStream,
      inputSnapshot,
      data,
    );
    res.json({ record });
  } catch (error) {
    console.error('Career recommendation failed:', error);
    const err = normalizeGeminiError(error);
    res.status(err.status).json({ error: err.message });
  }
});

// Module 3: Skill Gap Analyser
app.get('/api/skills/history', requireAuth, (req: AuthRequest, res) => {
  const history = listSkillGapAnalyses(req.user!.id);
  res.json({ history });
});

app.post('/api/skills/analyze', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const targetRole =
      typeof body.targetRole === 'string' ? body.targetRole.trim().slice(0, 120) : '';
    const currentSkills = Array.isArray(body.currentSkills)
      ? body.currentSkills.filter(
          (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0,
        )
      : req.user!.skills;

    if (!targetRole) {
      res.status(400).json({ error: 'Please specify a target role to analyze skill gaps.' });
      return;
    }

    const analysis = await analyzeSkillGaps({
      targetRole,
      currentSkills,
      educationStream:
        typeof body.educationStream === 'string'
          ? body.educationStream.trim()
          : req.user!.educationStream,
      experienceYears: req.user!.experienceYears,
      careerGoals: req.user!.careerGoals,
    });

    const record = insertSkillGapAnalysis(crypto.randomUUID(), req.user!.id, targetRole, analysis);
    res.json({ record });
  } catch (error) {
    console.error('Skill gap analysis failed:', error);
    const err = normalizeGeminiError(error);
    res.status(err.status).json({ error: err.message });
  }
});

// Module 4: AI Job Explorer
app.get('/api/jobs/history', requireAuth, (req: AuthRequest, res) => {
  const history = listJobExplorations(req.user!.id);
  res.json({ history });
});

app.post('/api/jobs/explore', requireAuth, async (req: AuthRequest, res) => {
  try {
    const roleTitle =
      typeof req.body?.roleTitle === 'string' ? req.body.roleTitle.trim().slice(0, 120) : '';
    if (!roleTitle) {
      res.status(400).json({ error: 'Please enter a job role title to explore.' });
      return;
    }

    const result = await exploreJobRole(roleTitle, req.user!);
    const record = insertJobExploration({
      id: crypto.randomUUID(),
      userId: req.user!.id,
      mode: 'role_guide',
      roleTitle: result.roleTitle || roleTitle,
      result,
    });
    res.json({ record });
  } catch (error) {
    console.error('Job role exploration failed:', error);
    const err = normalizeGeminiError(error);
    res.status(err.status).json({ error: err.message });
  }
});

app.post('/api/jobs/match', requireAuth, async (req: AuthRequest, res) => {
  try {
    const roleTitle =
      typeof req.body?.roleTitle === 'string' ? req.body.roleTitle.trim().slice(0, 120) : '';
    const jobDescription =
      typeof req.body?.jobDescription === 'string'
        ? req.body.jobDescription.trim().slice(0, 12000)
        : '';

    if (jobDescription.length < 30) {
      res.status(400).json({ error: 'Please paste a job description (at least 30 characters).' });
      return;
    }

    const result = await analyzeJobDescriptionMatch(roleTitle, jobDescription, req.user!);
    const record = insertJobExploration({
      id: crypto.randomUUID(),
      userId: req.user!.id,
      mode: 'jd_match',
      roleTitle: result.roleTitle || roleTitle || 'Custom Job Description',
      jobDescription,
      compatibilityScore: result.compatibilityScore,
      result,
    });
    res.json({ record });
  } catch (error) {
    console.error('Job description match failed:', error);
    const err = normalizeGeminiError(error);
    res.status(err.status).json({ error: err.message });
  }
});

// Module 5: AI Mock Interview
app.get('/api/interview/history', requireAuth, (req: AuthRequest, res) => {
  const history = listMockInterviews(req.user!.id);
  res.json({ history });
});

app.post('/api/interview/start', requireAuth, async (req: AuthRequest, res) => {
  try {
    const jobRole =
      typeof req.body?.jobRole === 'string' ? req.body.jobRole.trim().slice(0, 120) : '';
    const experienceLevel =
      typeof req.body?.experienceLevel === 'string'
        ? req.body.experienceLevel.trim().slice(0, 60)
        : 'Entry / Early Career';
    const focusArea =
      typeof req.body?.focusArea === 'string'
        ? req.body.focusArea.trim().slice(0, 60)
        : 'Balanced (Technical + Behavioral)';
    const rawCount = Number(req.body?.questionCount);
    const questionCount = Number.isFinite(rawCount)
      ? Math.max(3, Math.min(8, Math.round(rawCount)))
      : 5;

    if (!jobRole) {
      res.status(400).json({ error: 'Please choose or enter a job role for the mock interview.' });
      return;
    }

    const questions = await generateInterviewQuestions({
      jobRole,
      experienceLevel,
      focusArea,
      questionCount,
      profile: req.user!,
    });

    const interview = insertMockInterview({
      id: crypto.randomUUID(),
      userId: req.user!.id,
      jobRole,
      experienceLevel,
      focusArea,
      questions,
    });

    res.status(201).json({ interview });
  } catch (error) {
    console.error('Mock interview start failed:', error);
    const err = normalizeGeminiError(error);
    res.status(err.status).json({ error: err.message });
  }
});

app.post('/api/interview/:id/answer', requireAuth, async (req: AuthRequest, res) => {
  try {
    const interviewId = String(req.params.id ?? '');
    const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';

    if (answer.length < 5) {
      res.status(400).json({ error: 'Please write a response before submitting.' });
      return;
    }

    const interview = getMockInterviewById(interviewId, req.user!.id);
    if (!interview) {
      res.status(404).json({ error: 'Mock interview session not found.' });
      return;
    }
    if (interview.status === 'completed') {
      res.status(400).json({ error: 'This mock interview has already been completed.' });
      return;
    }

    const nextIndex = interview.turns.length;
    const currentQuestion = interview.questions[nextIndex];
    if (!currentQuestion) {
      res.status(400).json({ error: 'No remaining questions in this interview.' });
      return;
    }

    const evaluation = await evaluateInterviewAnswer({
      jobRole: interview.jobRole,
      experienceLevel: interview.experienceLevel,
      question: currentQuestion,
      answer,
    });

    const newTurn: InterviewTurnRecord = {
      questionIndex: currentQuestion.index,
      category: currentQuestion.category,
      question: currentQuestion.question,
      answer,
      score: Math.max(0, Math.min(100, Math.round(evaluation.score))),
      strengths: evaluation.strengths,
      constructiveFeedback: evaluation.constructiveFeedback,
      sampleStrongAnswer: evaluation.sampleStrongAnswer,
    };

    const updatedTurns = [...interview.turns, newTurn];
    let finalReport = null;
    if (updatedTurns.length >= interview.questions.length) {
      finalReport = await generateInterviewFinalReport({
        jobRole: interview.jobRole,
        experienceLevel: interview.experienceLevel,
        focusArea: interview.focusArea,
        turns: updatedTurns,
      });
    }

    const updated = updateMockInterviewProgress({
      id: interview.id,
      userId: req.user!.id,
      turns: updatedTurns,
      finalReport,
    });

    res.json({ interview: updated, latestTurn: newTurn });
  } catch (error) {
    console.error('Mock interview answer evaluation failed:', error);
    const err = normalizeGeminiError(error);
    res.status(err.status).json({ error: err.message });
  }
});

// Module 6: AI Career Assistant (Chatbot)
app.get('/api/chat/history', requireAuth, (req: AuthRequest, res) => {
  const messages = listChatMessages(req.user!.id, 80);
  res.json({ messages });
});

app.delete('/api/chat/history', requireAuth, (req: AuthRequest, res) => {
  clearChatMessages(req.user!.id);
  res.json({ ok: true });
});

app.post('/api/chat/message', requireAuth, async (req: AuthRequest, res) => {
  const message =
    typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 4000) : '';
  if (!message) {
    res.status(400).json({ error: 'Please enter a message.' });
    return;
  }

  const history = listChatMessages(req.user!.id, 20);
  const latestResume = listResumeAnalyses(req.user!.id)[0];

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  const userMsg = insertChatMessage(crypto.randomUUID(), req.user!.id, 'user', message);

  try {
    const fullReply = await streamCareerChatResponse({
      profile: req.user!,
      latestResumeSummary: latestResume?.analysis.executiveSummary,
      history,
      userMessage: message,
      onDelta: (delta) => {
        res.write(`data: ${JSON.stringify({ type: 'delta', delta })}\n\n`);
      },
    });

    const assistantMsg = insertChatMessage(
      crypto.randomUUID(),
      req.user!.id,
      'assistant',
      fullReply || 'I could not generate a response. Please try asking again.',
    );

    res.write(
      `data: ${JSON.stringify({ type: 'done', userMessage: userMsg, assistantMessage: assistantMsg })}\n\n`,
    );
    res.end();
  } catch (error) {
    console.error('Career chat failed:', error);
    const err = normalizeGeminiError(error);
    res.write(`data: ${JSON.stringify({ type: 'error', error: err.message })}\n\n`);
    res.end();
  }
});

// Ensure all API errors (including body-parser / multer / unexpected exceptions) return JSON
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'PDF file exceeds the 10 MB size limit.' });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }
  if (req.path.startsWith('/api')) {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    res.status(500).json({ error: message });
    return;
  }
  next(err);
});

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Career Intelligence server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

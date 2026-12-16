import type {
  CareerRecommendationRecord,
  ChatMessageRecord,
  DashboardSummary,
  InterviewTurnRecord,
  JobExplorationRecord,
  MockInterviewRecord,
  ResumeAnalysisRecord,
  SkillGapRecord,
  UserProfile,
} from '../types/career.ts';
import {
  analyzeJobDescriptionMatchClient,
  analyzeResumePdfClient,
  analyzeSkillGapsClient,
  evaluateInterviewAnswerClient,
  exploreJobRoleClient,
  generateCareerRecommendationsClient,
  generateInterviewFinalReportClient,
  generateInterviewQuestionsClient,
  streamCareerChatResponseClient,
} from './geminiClient.ts';
import { extractAndCleanPdfFile } from './pdfClient.ts';
import {
  appendStoredChatMessage,
  changeAccountPassword,
  clearStoredChatMessages,
  clearStoredSession,
  computeDashboardSummary,
  createStoredInterview,
  getStoredInterview,
  listStoredCareers,
  listStoredChatMessages,
  listStoredInterviews,
  listStoredJobs,
  listStoredResumes,
  listStoredSkillGaps,
  loginAccount,
  registerAccount,
  requireActiveAccount,
  restoreActiveSession,
  saveStoredCareer,
  saveStoredJob,
  saveStoredResume,
  saveStoredSkillGap,
  updateAccountProfile,
  updateStoredInterview,
} from './storage.ts';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

function getCurrentAccount() {
  return requireActiveAccount(memoryToken);
}

export const authApi = {
  register: async (payload: { name: string; email: string; password: string }) => {
    const res = await registerAccount(payload);
    memoryToken = res.token;
    return res;
  },
  login: async (payload: { email: string; password: string }) => {
    const res = await loginAccount(payload);
    memoryToken = res.token;
    return res;
  },
  restoreSession: () => {
    const session = restoreActiveSession();
    if (!session) {
      memoryToken = null;
      return null;
    }
    memoryToken = session.token;
    return session;
  },
  logout: async () => {
    memoryToken = null;
    clearStoredSession();
    return { ok: true };
  },
  me: async () => {
    const account = getCurrentAccount();
    return { user: account.user };
  },
};

export const profileApi = {
  update: async (payload: Partial<UserProfile>) => {
    const account = getCurrentAccount();
    const user = updateAccountProfile(account.user.id, payload);
    return { user };
  },
  changePassword: async (payload: { currentPassword: string; newPassword: string }) => {
    const account = getCurrentAccount();
    const res = await changeAccountPassword(
      account.user.id,
      payload.currentPassword,
      payload.newPassword,
    );
    memoryToken = res.token;
    return { ok: true, token: res.token };
  },
};

export const dashboardApi = {
  getSummary: async (): Promise<{ summary: DashboardSummary }> => {
    const account = getCurrentAccount();
    return { summary: computeDashboardSummary(account.user) };
  },
};

export const resumeApi = {
  getHistory: async (): Promise<{ history: ResumeAnalysisRecord[] }> => {
    const account = getCurrentAccount();
    return { history: listStoredResumes(account.user.id) };
  },
  analyzePdf: async (file: File) => {
    const account = getCurrentAccount();
    const user = account.user;
    const safeFileName = (file.name || 'resume.pdf').split(/[\\/]/).pop()?.slice(0, 120) || 'resume.pdf';

    const extracted = await extractAndCleanPdfFile(file);
    const analysis = await analyzeResumePdfClient({
      fileName: safeFileName,
      extractedText: extracted.text,
      totalPages: extracted.totalPages,
      hasExtractableText: extracted.hasExtractableText,
      base64Data: extracted.base64Data,
    });

    const record = saveStoredResume(user.id, safeFileName, analysis);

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
          ...user.skills,
        ]
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ).slice(0, 60);

    const mergedInterests = Array.from(
      new Set(
        [...(analysis.inferredInterests ?? []), ...user.interests]
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ).slice(0, 40);

    const updatedUser = updateAccountProfile(user.id, {
      name: isUsableName ? extractedName : user.name,
      educationStream: analysis.inferredStream?.trim() || user.educationStream,
      degree: extractedEdu?.degree?.trim() || user.degree,
      graduationYear: extractedEdu?.year?.trim() || user.graduationYear,
      currentRole: analysis.inferredCurrentRole?.trim() || user.currentRole,
      experienceYears:
        typeof analysis.inferredExperienceYears === 'number' &&
        Number.isFinite(analysis.inferredExperienceYears)
          ? analysis.inferredExperienceYears
          : user.experienceYears,
      skills: mergedSkills,
      interests: mergedInterests,
      managementAbilities:
        analysis.inferredManagementAbilities?.trim() || user.managementAbilities,
      targetRole: user.targetRole || analysis.inferredTargetRole?.trim() || '',
    });

    return { record, user: updatedUser };
  },
};

export const careerApi = {
  getHistory: async (): Promise<{ history: CareerRecommendationRecord[] }> => {
    const account = getCurrentAccount();
    return { history: listStoredCareers(account.user.id) };
  },
  recommend: async (payload: {
    educationStream: string;
    degree: string;
    skills: string[];
    experience: string;
    interests: string[];
    managementAbilities: string;
    careerGoals: string;
  }): Promise<{ record: CareerRecommendationRecord }> => {
    const account = getCurrentAccount();
    const user = account.user;

    const input = {
      educationStream: (payload.educationStream || user.educationStream || 'General / Multidisciplinary').trim(),
      degree: (payload.degree || user.degree || 'Not specified').trim(),
      skills: payload.skills.length > 0 ? payload.skills : user.skills,
      experience: (payload.experience || `${user.experienceYears} years (${user.currentRole || 'Candidate'})`).trim(),
      interests: payload.interests.length > 0 ? payload.interests : user.interests,
      managementAbilities: (payload.managementAbilities || user.managementAbilities || 'Emerging').trim(),
      careerGoals: (payload.careerGoals || user.careerGoals || 'Build a sustainable, high-growth career').trim(),
    };

    const data = await generateCareerRecommendationsClient(input);
    const record = saveStoredCareer(user.id, input.educationStream, data);
    return { record };
  },
};

export const skillGapApi = {
  getHistory: async (): Promise<{ history: SkillGapRecord[] }> => {
    const account = getCurrentAccount();
    return { history: listStoredSkillGaps(account.user.id) };
  },
  analyze: async (payload: {
    targetRole: string;
    currentSkills: string[];
    educationStream: string;
  }): Promise<{ record: SkillGapRecord }> => {
    const account = getCurrentAccount();
    const user = account.user;
    const targetRole = payload.targetRole.trim();
    if (!targetRole) {
      throw new Error('Please specify a target role for skill gap comparison.');
    }

    const currentSkills = payload.currentSkills.length > 0 ? payload.currentSkills : user.skills;
    const educationStream = (payload.educationStream || user.educationStream || 'General').trim();

    const data = await analyzeSkillGapsClient({
      targetRole,
      currentSkills,
      educationStream,
      experienceYears: user.experienceYears,
      careerGoals: user.careerGoals,
    });

    const record = saveStoredSkillGap(user.id, targetRole, data);
    return { record };
  },
};

export const jobApi = {
  getHistory: async (): Promise<{ history: JobExplorationRecord[] }> => {
    const account = getCurrentAccount();
    return { history: listStoredJobs(account.user.id) };
  },
  exploreRole: async (roleTitle: string): Promise<{ record: JobExplorationRecord }> => {
    const account = getCurrentAccount();
    const trimmed = roleTitle.trim();
    if (!trimmed) {
      throw new Error('Please enter a job role title to explore.');
    }

    const guide = await exploreJobRoleClient(trimmed, account.user);
    const record = saveStoredJob(
      account.user.id,
      'role_guide',
      guide.roleTitle || trimmed,
      '',
      null,
      guide,
    );
    return { record };
  },
  matchDescription: async (payload: {
    roleTitle: string;
    jobDescription: string;
  }): Promise<{ record: JobExplorationRecord }> => {
    const account = getCurrentAccount();
    const trimmedJd = payload.jobDescription.trim();
    if (trimmedJd.length < 30) {
      throw new Error('Please paste a full job description (at least 30 characters).');
    }

    const match = await analyzeJobDescriptionMatchClient(
      payload.roleTitle.trim(),
      trimmedJd,
      account.user,
    );
    const record = saveStoredJob(
      account.user.id,
      'jd_match',
      match.roleTitle || payload.roleTitle.trim() || 'Analyzed Role',
      trimmedJd,
      match.compatibilityScore,
      match,
    );
    return { record };
  },
};

export const interviewApi = {
  getHistory: async (): Promise<{ history: MockInterviewRecord[] }> => {
    const account = getCurrentAccount();
    return { history: listStoredInterviews(account.user.id) };
  },
  start: async (payload: {
    jobRole: string;
    experienceLevel: string;
    focusArea: string;
    questionCount: number;
  }): Promise<{ interview: MockInterviewRecord }> => {
    const account = getCurrentAccount();
    const jobRole = payload.jobRole.trim();
    if (!jobRole) {
      throw new Error('Please enter a target job role to begin the mock interview.');
    }

    const experienceLevel = (payload.experienceLevel || 'Entry-Level / Graduate').trim();
    const focusArea = (payload.focusArea || 'Balanced (Technical + Behavioral)').trim();
    const questionCount = Math.max(3, Math.min(8, Math.round(payload.questionCount || 5)));

    const questions = await generateInterviewQuestionsClient({
      jobRole,
      experienceLevel,
      focusArea,
      questionCount,
      profile: account.user,
    });

    const interview = createStoredInterview({
      userId: account.user.id,
      jobRole,
      experienceLevel,
      focusArea,
      questions,
    });
    return { interview };
  },
  submitAnswer: async (
    interviewId: string,
    answer: string,
  ): Promise<{ interview: MockInterviewRecord }> => {
    const account = getCurrentAccount();
    const trimmedAnswer = answer.trim();
    if (trimmedAnswer.length < 5) {
      throw new Error('Please write a response before submitting.');
    }

    const interview = getStoredInterview(account.user.id, interviewId);
    if (!interview) {
      throw new Error('Mock interview session not found.');
    }
    if (interview.status === 'completed') {
      throw new Error('This mock interview has already been completed.');
    }

    const nextIndex = interview.turns.length;
    const question = interview.questions[nextIndex];
    if (!question) {
      throw new Error('No pending questions remain in this interview.');
    }

    const evaluation = await evaluateInterviewAnswerClient({
      jobRole: interview.jobRole,
      experienceLevel: interview.experienceLevel,
      question,
      answer: trimmedAnswer,
    });

    const newTurn: InterviewTurnRecord = {
      questionIndex: question.index,
      question: question.question,
      category: question.category,
      answer: trimmedAnswer,
      score: evaluation.score,
      strengths: evaluation.strengths,
      constructiveFeedback: evaluation.constructiveFeedback,
      sampleStrongAnswer: evaluation.sampleStrongAnswer,
    };

    const updatedTurns = [...interview.turns, newTurn];
    let finalReport = null;
    if (updatedTurns.length >= interview.questions.length) {
      finalReport = await generateInterviewFinalReportClient({
        jobRole: interview.jobRole,
        experienceLevel: interview.experienceLevel,
        focusArea: interview.focusArea,
        turns: updatedTurns,
      });
    }

    const updated = updateStoredInterview(
      account.user.id,
      interview.id,
      updatedTurns,
      finalReport,
    );
    return { interview: updated };
  },
};

export const chatApi = {
  getHistory: async (): Promise<{ messages: ChatMessageRecord[] }> => {
    const account = getCurrentAccount();
    return { messages: listStoredChatMessages(account.user.id) };
  },
  clearHistory: async (): Promise<{ ok: boolean }> => {
    const account = getCurrentAccount();
    clearStoredChatMessages(account.user.id);
    return { ok: true };
  },
  streamMessage: async (
    message: string,
    handlers: {
      onDelta: (delta: string) => void;
      onDone: (payload: { userMessage: ChatMessageRecord; assistantMessage: ChatMessageRecord }) => void;
      onError: (errMsg: string) => void;
    },
  ) => {
    const account = getCurrentAccount();
    const userMessageText = message.trim();
    if (!userMessageText) {
      throw new Error('Please enter a message.');
    }

    const priorHistory = listStoredChatMessages(account.user.id);
    const latestResume = listStoredResumes(account.user.id)[0];

    try {
      const reply = await streamCareerChatResponseClient({
        profile: account.user,
        latestResumeSummary: latestResume?.analysis?.executiveSummary,
        history: priorHistory,
        userMessage: userMessageText,
        onDelta: handlers.onDelta,
      });

      const finalReply =
        reply || 'I could not generate a response just now. Please ask your question again.';
      const userMessage = appendStoredChatMessage(account.user.id, 'user', userMessageText);
      const assistantMessage = appendStoredChatMessage(account.user.id, 'assistant', finalReply);
      handlers.onDone({ userMessage, assistantMessage });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI Career Assistant.';
      handlers.onError(msg);
      throw err;
    }
  },
};

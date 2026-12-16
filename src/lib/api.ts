import type {
  CareerRecommendationRecord,
  ChatMessageRecord,
  DashboardSummary,
  JobExplorationRecord,
  MockInterviewRecord,
  ResumeAnalysisRecord,
  SkillGapRecord,
  UserProfile,
} from '../types/career.ts';

// Keep auth token strictly in memory (never localStorage or sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function parseJsonSafe(res: Response): Promise<{ data: Record<string, unknown> | null; rawText: string }> {
  const rawText = await res.text();
  if (!rawText.trim()) {
    return { data: null, rawText };
  }
  const contentType = res.headers.get('content-type') || '';
  const looksJson =
    contentType.includes('application/json') ||
    rawText.trim().startsWith('{') ||
    rawText.trim().startsWith('[');

  if (!looksJson) {
    return { data: null, rawText };
  }

  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    return { data: parsed, rawText };
  } catch {
    return { data: null, rawText };
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, { ...init, headers });
  const { data } = await parseJsonSafe(res);

  if (!res.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${res.status}). Please try again.`;
    throw new Error(message);
  }

  if (data === null) {
    throw new Error('Server returned an empty or invalid JSON response. Please try again.');
  }

  return data as T;
}

export const authApi = {
  register: (payload: { name: string; email: string; password: string }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  me: () => apiRequest<{ user: UserProfile }>('/api/auth/me'),
};

export const profileApi = {
  update: (payload: Partial<UserProfile>) =>
    apiRequest<{ user: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ ok: boolean; token: string }>('/api/settings/password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const dashboardApi = {
  getSummary: () => apiRequest<{ summary: DashboardSummary }>('/api/dashboard'),
};

export const resumeApi = {
  getHistory: () => apiRequest<{ history: ResumeAnalysisRecord[] }>('/api/resume/history'),
  analyzePdf: async (file: File) => {
    const form = new FormData();
    form.append('resume', file);
    const headers = new Headers();
    if (memoryToken) {
      headers.set('Authorization', `Bearer ${memoryToken}`);
    }
    const res = await fetch('/api/resume/analyze', {
      method: 'POST',
      headers,
      body: form,
    });
    const { data } = await parseJsonSafe(res);
    if (!res.ok) {
      const message =
        (data && typeof data.error === 'string' && data.error) ||
        `Resume analysis failed (HTTP ${res.status}). Please try again.`;
      throw new Error(message);
    }
    if (!data || typeof data !== 'object' || !('record' in data)) {
      throw new Error('Server returned an unexpected response while analyzing the resume.');
    }
    return data as unknown as { record: ResumeAnalysisRecord; user: UserProfile };
  },
};

export const careerApi = {
  getHistory: () => apiRequest<{ history: CareerRecommendationRecord[] }>('/api/careers/history'),
  recommend: (payload: {
    educationStream: string;
    degree: string;
    skills: string[];
    experience: string;
    interests: string[];
    managementAbilities: string;
    careerGoals: string;
  }) =>
    apiRequest<{ record: CareerRecommendationRecord }>('/api/careers/recommend', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const skillGapApi = {
  getHistory: () => apiRequest<{ history: SkillGapRecord[] }>('/api/skills/history'),
  analyze: (payload: { targetRole: string; currentSkills: string[]; educationStream: string }) =>
    apiRequest<{ record: SkillGapRecord }>('/api/skills/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const jobApi = {
  getHistory: () => apiRequest<{ history: JobExplorationRecord[] }>('/api/jobs/history'),
  exploreRole: (roleTitle: string) =>
    apiRequest<{ record: JobExplorationRecord }>('/api/jobs/explore', {
      method: 'POST',
      body: JSON.stringify({ roleTitle }),
    }),
  matchDescription: (payload: { roleTitle: string; jobDescription: string }) =>
    apiRequest<{ record: JobExplorationRecord }>('/api/jobs/match', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const interviewApi = {
  getHistory: () => apiRequest<{ history: MockInterviewRecord[] }>('/api/interview/history'),
  start: (payload: {
    jobRole: string;
    experienceLevel: string;
    focusArea: string;
    questionCount: number;
  }) =>
    apiRequest<{ interview: MockInterviewRecord }>('/api/interview/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitAnswer: (interviewId: string, answer: string) =>
    apiRequest<{ interview: MockInterviewRecord }>(`/api/interview/${interviewId}/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    }),
};

export const chatApi = {
  getHistory: () => apiRequest<{ messages: ChatMessageRecord[] }>('/api/chat/history'),
  clearHistory: () => apiRequest<{ ok: boolean }>('/api/chat/history', { method: 'DELETE' }),
  streamMessage: async (
    message: string,
    handlers: {
      onDelta: (delta: string) => void;
      onDone: (payload: { userMessage: ChatMessageRecord; assistantMessage: ChatMessageRecord }) => void;
      onError: (errMsg: string) => void;
    },
  ) => {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (memoryToken) {
      headers.set('Authorization', `Bearer ${memoryToken}`);
    }

    const res = await fetch('/api/chat/message', {
      method: 'POST',
      headers,
      body: JSON.stringify({ message }),
    });

    if (!res.ok || !res.body) {
      const errData = await res.json().catch(() => null);
      throw new Error(errData?.error || 'Failed to send message.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';

      for (const chunk of parts) {
        const line = chunk.trim();
        if (!line.startsWith('data:')) continue;
        const jsonText = line.slice(5).trim();
        if (!jsonText) continue;

        try {
          const event = JSON.parse(jsonText) as
            | { type: 'delta'; delta: string }
            | {
                type: 'done';
                userMessage: ChatMessageRecord;
                assistantMessage: ChatMessageRecord;
              }
            | { type: 'error'; error: string };

          if (event.type === 'delta') {
            handlers.onDelta(event.delta);
          } else if (event.type === 'done') {
            handlers.onDone({
              userMessage: event.userMessage,
              assistantMessage: event.assistantMessage,
            });
          } else if (event.type === 'error') {
            handlers.onError(event.error);
          }
        } catch {
          // ignore partial parse
        }
      }
    }
  },
};

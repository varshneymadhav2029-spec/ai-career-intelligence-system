import { GoogleGenAI } from '@google/genai';
import type {
  CareerRecommendationData,
  ChatMessageRecord,
  InterviewFinalReport,
  InterviewQuestionPlan,
  InterviewTurnRecord,
  JobMatchData,
  JobRoleGuideData,
  ResumeAnalysisData,
  SkillGapData,
  UserProfile,
} from '../types/career.ts';

declare const process: { env?: { GEMINI_API_KEY?: string } } | undefined;

const MODEL = 'gemini-4-hydrogen';
const MODEL_FALLBACK = 'gemini-3.5-flash-lite';

const STRICT_JSON_DIRECTIVE =
  'CRITICAL OUTPUT FORMAT: Return ONLY strictly valid RFC 8259 JSON matching the requested schema. Do NOT wrap the output in Markdown code fences (no ```json or ```), do NOT add any prose or explanation before or after the JSON object, and properly escape all quotation marks (\\"), backslashes (\\\\), and newlines (\\n) inside JSON string values.';

export class GeminiConfigError extends Error {}
export class GeminiResponseError extends Error {}

function resolveGeminiApiKey(): string {
  const fromProcess =
    typeof process !== 'undefined' && process?.env?.GEMINI_API_KEY
      ? process.env.GEMINI_API_KEY
      : '';
  const fromVite = import.meta.env.VITE_GEMINI_API_KEY || '';
  const apiKey = (fromProcess || fromVite).trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiConfigError(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
    );
  }
  return apiKey;
}

function getClient(): GoogleGenAI {
  const apiKey = resolveGeminiApiKey();
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

type InteractionResult = {
  output_text?: string;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
};

function extractInteractionText(interaction: InteractionResult): string {
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim().length > 0) {
    return interaction.output_text;
  }

  if (Array.isArray(interaction.steps)) {
    const chunks: string[] = [];
    for (const step of interaction.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === 'text' && typeof block.text === 'string') {
            chunks.push(block.text);
          }
        }
      }
    }
    const joined = chunks.join('').trim();
    if (joined.length > 0) return joined;
  }

  return '';
}

function stripMarkdownFences(raw: string): string {
  let s = raw.replace(/^\uFEFF/, '').trim();
  const fencedMatch = s.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fencedMatch && fencedMatch[1]) {
    s = fencedMatch[1].trim();
  }
  s = s
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return s;
}

function extractOutermostJsonValue(text: string): string {
  const startObj = text.indexOf('{');
  const startArr = text.indexOf('[');
  let start = -1;
  if (startObj !== -1 && startArr !== -1) {
    start = Math.min(startObj, startArr);
  } else {
    start = Math.max(startObj, startArr);
  }
  if (start === -1) return '';

  const openChar = text[start];
  const closeChar = openChar === '{' ? '}' : ']';

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  return text.slice(start);
}

function repairJsonString(jsonCandidate: string): string {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < jsonCandidate.length; i++) {
    const ch = jsonCandidate[i];
    const code = jsonCandidate.charCodeAt(i);

    if (inString) {
      if (escaped) {
        if ('"\\/bfnrt'.includes(ch)) {
          out += ch;
        } else if (ch === 'u') {
          const hex = jsonCandidate.slice(i + 1, i + 5);
          if (/^[0-9a-fA-F]{4}$/.test(hex)) {
            out += 'u';
          } else {
            out += '\\u';
          }
        } else {
          out += '\\' + ch;
        }
        escaped = false;
        continue;
      }

      if (ch === '\\') {
        out += '\\';
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = false;
        out += ch;
        continue;
      }
      if (ch === '\n') {
        out += '\\n';
        continue;
      }
      if (ch === '\r') {
        out += '\\r';
        continue;
      }
      if (ch === '\t') {
        out += '\\t';
        continue;
      }
      if (code < 0x20) {
        out += `\\u${code.toString(16).padStart(4, '0')}`;
        continue;
      }
      out += ch;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    if (ch === ',') {
      let j = i + 1;
      while (j < jsonCandidate.length && /\s/.test(jsonCandidate[j])) {
        j++;
      }
      if (jsonCandidate[j] === '}' || jsonCandidate[j] === ']') {
        continue;
      }
    }

    out += ch;
  }

  return out;
}

export function validateAndParseJson(rawText: string, label: string): unknown {
  if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
    throw new GeminiResponseError(
      `The AI returned an empty response for ${label}. Please try again.`,
    );
  }

  const unfenced = stripMarkdownFences(rawText);
  const extracted = extractOutermostJsonValue(unfenced);

  if (!extracted || (!extracted.startsWith('{') && !extracted.startsWith('['))) {
    throw new GeminiResponseError(
      `The AI response for ${label} did not contain valid JSON. Please try again.`,
    );
  }

  const repaired = repairJsonString(extracted);

  try {
    const parsed: unknown = JSON.parse(repaired);
    if (parsed === null || typeof parsed !== 'object') {
      throw new GeminiResponseError(
        `The AI response for ${label} had an unexpected structure. Please try again.`,
      );
    }
    return parsed;
  } catch {
    throw new GeminiResponseError(
      `The AI returned malformed JSON while generating ${label}. Please try again.`,
    );
  }
}

async function createInteractionWithFallback(
  ai: GoogleGenAI,
  params: {
    store: boolean;
    system_instruction: string;
    input: unknown;
    response_format: {
      type: 'text';
      mime_type: 'application/json';
      schema: Record<string, unknown>;
    };
  },
): Promise<InteractionResult> {
  const tryModel = async (model: string, useLowThinking: boolean): Promise<InteractionResult> => {
    const req: Record<string, unknown> = {
      model,
      store: params.store,
      stream: false,
      system_instruction: params.system_instruction,
      input: params.input,
      response_format: params.response_format,
    };
    if (useLowThinking) {
      req.generation_config = { thinking_level: 'low' };
    }
    return (await ai.interactions.create(
      req as Parameters<typeof ai.interactions.create>[0],
    )) as unknown as InteractionResult;
  };

  try {
    return await tryModel(MODEL, true);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isQuotaOrUnavailable =
      msg.includes('429') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('503') ||
      msg.includes('UNAVAILABLE');
    if (!isQuotaOrUnavailable) {
      throw err;
    }
    return await tryModel(MODEL_FALLBACK, false);
  }
}

async function parseOrRepairInteractionJson<T>(
  ai: GoogleGenAI,
  interaction: InteractionResult,
  schema: Record<string, unknown>,
  normalizer: (raw: Record<string, unknown>) => T,
  label: string,
): Promise<T> {
  const rawText = extractInteractionText(interaction);
  if (!rawText.trim()) {
    throw new GeminiResponseError(
      `Gemini returned an empty response while processing ${label}. Please try again.`,
    );
  }

  try {
    const parsed = validateAndParseJson(rawText, label);
    return normalizer(parsed as Record<string, unknown>);
  } catch (firstErr) {
    try {
      const repair = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction: `You are a strict JSON syntax repair utility. ${STRICT_JSON_DIRECTIVE}`,
        input: `Convert and repair the following malformed output into strictly valid RFC 8259 JSON matching the schema. Preserve all extracted content and fix any unescaped quotes, backslashes, or newlines.\n\nMalformed payload:\n${rawText.slice(0, 28000)}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });
      const repairedText = extractInteractionText(repair);
      const parsed = validateAndParseJson(repairedText, label);
      return normalizer(parsed as Record<string, unknown>);
    } catch {
      throw firstErr instanceof GeminiResponseError
        ? firstErr
        : new GeminiResponseError(
            `Unable to parse structured AI results for ${label}. Please try again.`,
          );
    }
  }
}

export function normalizeGeminiError(error: unknown): Error {
  if (error instanceof GeminiConfigError || error instanceof GeminiResponseError) {
    return error;
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return new Error(
      'Gemini API key was rejected (403/400). Please check GEMINI_API_KEY in Settings > Secrets.',
    );
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return new Error('Gemini API rate limit reached. Please wait a moment and try again.');
  }
  return new Error(msg || 'AI service encountered an unexpected error. Please try again.');
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val.trim() : fallback;
}

function asNumber(val: unknown, min = 0, max = 100, fallback = 0): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function asStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeResumeAnalysis(raw: Record<string, unknown>): ResumeAnalysisData {
  const pInfo =
    raw.personalInfo && typeof raw.personalInfo === 'object'
      ? (raw.personalInfo as Record<string, unknown>)
      : {};
  const scores =
    raw.sectionScores && typeof raw.sectionScores === 'object'
      ? (raw.sectionScores as Record<string, unknown>)
      : {};

  const education = Array.isArray(raw.education)
    ? raw.education
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .map((e) => ({
          degree: asString(e.degree, 'Unspecified Degree'),
          institution: asString(e.institution, 'Unspecified Institution'),
          year: asString(e.year),
          details: asString(e.details),
        }))
    : [];

  const projects = Array.isArray(raw.projects)
    ? raw.projects
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .map((p) => ({
          title: asString(p.title, 'Project'),
          summary: asString(p.summary),
          techStack: asString(p.techStack),
          impact: asString(p.impact),
        }))
    : [];

  const internships = Array.isArray(raw.internships)
    ? raw.internships
        .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
        .map((i) => ({
          role: asString(i.role, 'Role'),
          company: asString(i.company, 'Organization'),
          duration: asString(i.duration),
          highlights: asString(i.highlights),
        }))
    : [];

  const certifications = Array.isArray(raw.certifications)
    ? raw.certifications
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c) => ({
          name: asString(c.name, 'Certification'),
          issuer: asString(c.issuer),
          year: asString(c.year),
        }))
    : [];

  const missingInformation = Array.isArray(raw.missingInformation)
    ? raw.missingInformation
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .map((m) => {
          const sev = asString(m.severity, 'Medium');
          const severity: 'High' | 'Medium' | 'Low' =
            sev === 'High' || sev === 'Low' ? sev : 'Medium';
          return {
            section: asString(m.section, 'General'),
            issue: asString(m.issue),
            severity,
            recommendation: asString(m.recommendation),
          };
        })
    : [];

  const poorlyExplainedSections = Array.isArray(raw.poorlyExplainedSections)
    ? raw.poorlyExplainedSections
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s) => ({
          section: asString(s.section, 'Experience'),
          currentDetail: asString(s.currentDetail),
          problem: asString(s.problem),
          improvedExample: asString(s.improvedExample),
        }))
    : [];

  return {
    personalInfo: {
      name: asString(pInfo.name),
      email: asString(pInfo.email),
      phone: asString(pInfo.phone),
      location: asString(pInfo.location),
      links: asStringArray(pInfo.links),
    },
    education,
    skills: asStringArray(raw.skills),
    programmingLanguages: asStringArray(raw.programmingLanguages),
    projects,
    internships,
    certifications,
    softSkills: asStringArray(raw.softSkills),
    missingInformation,
    poorlyExplainedSections,
    overallScore: asNumber(raw.overallScore, 0, 100, 65),
    sectionScores: {
      formatting: asNumber(scores.formatting, 0, 100, 65),
      clarity: asNumber(scores.clarity, 0, 100, 65),
      impact: asNumber(scores.impact, 0, 100, 60),
      technicalDepth: asNumber(scores.technicalDepth, 0, 100, 65),
      completeness: asNumber(scores.completeness, 0, 100, 65),
    },
    improvementSuggestions: asStringArray(raw.improvementSuggestions),
    executiveSummary: asString(
      raw.executiveSummary,
      'Resume analyzed successfully. Review extracted sections and recommendations below.',
    ),
    inferredStream: asString(raw.inferredStream, 'Other / Multidisciplinary'),
    inferredCurrentRole: asString(raw.inferredCurrentRole),
    inferredExperienceYears: asNumber(raw.inferredExperienceYears, 0, 60, 0),
    inferredInterests: asStringArray(raw.inferredInterests),
    inferredManagementAbilities: asString(raw.inferredManagementAbilities),
    inferredTargetRole: asString(raw.inferredTargetRole),
  };
}

function formatProfileContext(profile: UserProfile): string {
  return JSON.stringify(
    {
      name: profile.name,
      educationStream: profile.educationStream || 'Not specified',
      degree: profile.degree || 'Not specified',
      graduationYear: profile.graduationYear || 'Not specified',
      currentRole: profile.currentRole || 'Student / Job Seeker',
      experienceYears: profile.experienceYears,
      skills: profile.skills,
      interests: profile.interests,
      managementAbilities: profile.managementAbilities || 'Not specified',
      careerGoals: profile.careerGoals || 'Not specified',
      targetRole: profile.targetRole || 'Not specified',
    },
    null,
    2,
  );
}

const RESUME_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    personalInfo: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        email: { type: 'string' },
        phone: { type: 'string' },
        location: { type: 'string' },
        links: { type: 'array', items: { type: 'string' } },
      },
      required: ['name', 'email', 'phone', 'location', 'links'],
    },
    education: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          degree: { type: 'string' },
          institution: { type: 'string' },
          year: { type: 'string' },
          details: { type: 'string' },
        },
        required: ['degree', 'institution', 'year', 'details'],
      },
    },
    skills: { type: 'array', items: { type: 'string' } },
    programmingLanguages: { type: 'array', items: { type: 'string' } },
    projects: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          techStack: { type: 'string' },
          impact: { type: 'string' },
        },
        required: ['title', 'summary', 'techStack', 'impact'],
      },
    },
    internships: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          role: { type: 'string' },
          company: { type: 'string' },
          duration: { type: 'string' },
          highlights: { type: 'string' },
        },
        required: ['role', 'company', 'duration', 'highlights'],
      },
    },
    certifications: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          issuer: { type: 'string' },
          year: { type: 'string' },
        },
        required: ['name', 'issuer', 'year'],
      },
    },
    softSkills: { type: 'array', items: { type: 'string' } },
    missingInformation: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          section: { type: 'string' },
          issue: { type: 'string' },
          severity: { type: 'string', enum: ['High', 'Medium', 'Low'] },
          recommendation: { type: 'string' },
        },
        required: ['section', 'issue', 'severity', 'recommendation'],
      },
    },
    poorlyExplainedSections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          section: { type: 'string' },
          currentDetail: { type: 'string' },
          problem: { type: 'string' },
          improvedExample: { type: 'string' },
        },
        required: ['section', 'currentDetail', 'problem', 'improvedExample'],
      },
    },
    overallScore: { type: 'integer' },
    sectionScores: {
      type: 'object',
      properties: {
        formatting: { type: 'integer' },
        clarity: { type: 'integer' },
        impact: { type: 'integer' },
        technicalDepth: { type: 'integer' },
        completeness: { type: 'integer' },
      },
      required: ['formatting', 'clarity', 'impact', 'technicalDepth', 'completeness'],
    },
    improvementSuggestions: { type: 'array', items: { type: 'string' } },
    executiveSummary: { type: 'string' },
    inferredStream: { type: 'string' },
    inferredCurrentRole: { type: 'string' },
    inferredExperienceYears: { type: 'integer' },
    inferredInterests: { type: 'array', items: { type: 'string' } },
    inferredManagementAbilities: { type: 'string' },
    inferredTargetRole: { type: 'string' },
  },
  required: [
    'personalInfo',
    'education',
    'skills',
    'programmingLanguages',
    'projects',
    'internships',
    'certifications',
    'softSkills',
    'missingInformation',
    'poorlyExplainedSections',
    'overallScore',
    'sectionScores',
    'improvementSuggestions',
    'executiveSummary',
    'inferredStream',
    'inferredCurrentRole',
    'inferredExperienceYears',
    'inferredInterests',
    'inferredManagementAbilities',
    'inferredTargetRole',
  ],
};

// 1. AI Resume Analyser
export async function analyzeResumePdfClient(params: {
  fileName: string;
  extractedText: string;
  totalPages: number;
  hasExtractableText: boolean;
  base64Data: string;
}): Promise<ResumeAnalysisData> {
  try {
    const ai = getClient();

    const promptText = `Analyze this PDF resume (${params.fileName}, ${params.totalPages} page(s)).
${
  params.hasExtractableText
    ? `Below is the pre-extracted, sanitized text from the PDF:\n--- BEGIN EXTRACTED RESUME TEXT ---\n${params.extractedText}\n--- END EXTRACTED RESUME TEXT ---\n`
    : 'Note: Text extraction yielded minimal selectable text (possibly a scanned PDF); inspect the attached PDF document directly.\n'
}
Extract personal info, education, technical/domain skills, programming languages, projects, internships/work experience, certifications, and soft skills. Also infer the candidate's educational stream (pick the closest match from: "Computer Science & IT", "Engineering & Technology", "Commerce, Finance & Accounting", "Management & Business (BBA/MBA)", "Arts, Humanities & Social Sciences", "Medical, Healthcare & Life Sciences", "Law, Policy & Governance", "Design, Media & Communication", "Pure Sciences & Mathematics", "Vocational & Applied Trades", "Other / Multidisciplinary"), current role/status, total years of experience (integer), career interests evidenced by their projects/experience, management/leadership abilities, and best-fit target role. Identify missing information and poorly explained sections, score the resume out of 100 across formatting, clarity, impact, technicalDepth, and completeness, and give prioritized improvement suggestions.`;

    const inputPayload = params.hasExtractableText
      ? promptText
      : [
          {
            type: 'document' as const,
            mime_type: 'application/pdf',
            data: params.base64Data,
          },
          {
            type: 'text' as const,
            text: promptText,
          },
        ];

    const interaction = await createInteractionWithFallback(ai, {
      store: false,
      system_instruction: `You are an executive talent recruiter, ATS specialist, and career coach. Analyze the resume thoroughly and accurately without inventing false credentials. ${STRICT_JSON_DIRECTIVE}`,
      input: inputPayload,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RESUME_SCHEMA,
      },
    });

    return await parseOrRepairInteractionJson(
      ai,
      interaction,
      RESUME_SCHEMA,
      normalizeResumeAnalysis,
      'resume analysis',
    );
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

// 2. AI Career Recommendation
const CAREER_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    streamInsights: { type: 'string' },
    recommendations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          roleTitle: { type: 'string' },
          matchPercentage: { type: 'integer' },
          industry: { type: 'string' },
          whyItFits: { type: 'string' },
          requiredQualifications: { type: 'array', items: { type: 'string' } },
          keySkills: { type: 'array', items: { type: 'string' } },
          salaryOutlook: { type: 'string' },
          dayToDaySummary: { type: 'string' },
          careerRoadmap: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                phase: { type: 'string' },
                timeframe: { type: 'string' },
                objectives: { type: 'array', items: { type: 'string' } },
                resources: { type: 'array', items: { type: 'string' } },
              },
              required: ['phase', 'timeframe', 'objectives', 'resources'],
            },
          },
        },
        required: [
          'roleTitle',
          'matchPercentage',
          'industry',
          'whyItFits',
          'requiredQualifications',
          'keySkills',
          'salaryOutlook',
          'dayToDaySummary',
          'careerRoadmap',
        ],
      },
    },
  },
  required: ['streamInsights', 'recommendations'],
};

export async function generateCareerRecommendationsClient(input: {
  educationStream: string;
  degree: string;
  skills: string[];
  experience: string;
  interests: string[];
  managementAbilities: string;
  careerGoals: string;
}): Promise<CareerRecommendationData> {
  try {
    const ai = getClient();
    const interaction = await createInteractionWithFallback(ai, {
      store: false,
      system_instruction: `You are a multidisciplinary career strategist supporting ALL educational streams (Engineering, Computer Science, Commerce/Finance, Arts & Humanities, Medical & Life Sciences, Law, Design & Media, Management, Pure Sciences, Vocational). Recommend realistic, high-growth career paths tailored specifically to the candidate profile. ${STRICT_JSON_DIRECTIVE}`,
      input: `Recommend 4 to 5 well-matched career paths for this candidate:\n${JSON.stringify(input, null, 2)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CAREER_SCHEMA,
      },
    });

    return await parseOrRepairInteractionJson<CareerRecommendationData>(
      ai,
      interaction,
      CAREER_SCHEMA,
      (raw) => ({
        streamInsights: asString(raw.streamInsights),
        recommendations: Array.isArray(raw.recommendations)
          ? (raw.recommendations as CareerRecommendationData['recommendations'])
          : [],
      }),
      'career recommendations',
    );
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

// 3. Skill Gap Analyser
const SKILL_GAP_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    readinessScore: { type: 'integer' },
    encouragingSummary: { type: 'string' },
    strengths: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          skill: { type: 'string' },
          proficiencyNote: { type: 'string' },
          howItHelps: { type: 'string' },
        },
        required: ['skill', 'proficiencyNote', 'howItHelps'],
      },
    },
    missingSkills: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          skill: { type: 'string' },
          priority: { type: 'string', enum: ['Core', 'Important', 'Bonus'] },
          industryReason: { type: 'string' },
          estimatedTime: { type: 'string' },
        },
        required: ['skill', 'priority', 'industryReason', 'estimatedTime'],
      },
    },
    developmentAreas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          area: { type: 'string' },
          currentLevel: { type: 'string' },
          targetLevel: { type: 'string' },
          actionTip: { type: 'string' },
        },
        required: ['area', 'currentLevel', 'targetLevel', 'actionTip'],
      },
    },
    learningRoadmap: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          step: { type: 'integer' },
          title: { type: 'string' },
          duration: { type: 'string' },
          skillsCovered: { type: 'array', items: { type: 'string' } },
          milestoneProject: { type: 'string' },
          freeResources: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'step',
          'title',
          'duration',
          'skillsCovered',
          'milestoneProject',
          'freeResources',
        ],
      },
    },
  },
  required: [
    'readinessScore',
    'encouragingSummary',
    'strengths',
    'missingSkills',
    'developmentAreas',
    'learningRoadmap',
  ],
};

export async function analyzeSkillGapsClient(input: {
  targetRole: string;
  currentSkills: string[];
  educationStream: string;
  experienceYears: number;
  careerGoals: string;
}): Promise<SkillGapData> {
  try {
    const ai = getClient();
    const interaction = await createInteractionWithFallback(ai, {
      store: false,
      system_instruction: `You are an encouraging, optimistic career mentor and skills architect. Compare the user existing skills against real industry expectations for their target role. Celebrate their strengths genuinely, frame gaps constructively as growth opportunities, and build a realistic step-by-step learning roadmap. ${STRICT_JSON_DIRECTIVE}`,
      input: `Evaluate skill readiness and gaps for:\n${JSON.stringify(input, null, 2)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SKILL_GAP_SCHEMA,
      },
    });

    return await parseOrRepairInteractionJson<SkillGapData>(
      ai,
      interaction,
      SKILL_GAP_SCHEMA,
      (raw) => ({
        readinessScore: asNumber(raw.readinessScore, 0, 100, 60),
        encouragingSummary: asString(raw.encouragingSummary),
        strengths: Array.isArray(raw.strengths) ? (raw.strengths as SkillGapData['strengths']) : [],
        missingSkills: Array.isArray(raw.missingSkills)
          ? (raw.missingSkills as SkillGapData['missingSkills'])
          : [],
        developmentAreas: Array.isArray(raw.developmentAreas)
          ? (raw.developmentAreas as SkillGapData['developmentAreas'])
          : [],
        learningRoadmap: Array.isArray(raw.learningRoadmap)
          ? (raw.learningRoadmap as SkillGapData['learningRoadmap'])
          : [],
      }),
      'skill gap analysis',
    );
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

// 4A. AI Job Explorer - Role Guide
const JOB_ROLE_GUIDE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    roleTitle: { type: 'string' },
    industryOverview: { type: 'string' },
    coreResponsibilities: { type: 'array', items: { type: 'string' } },
    qualifications: { type: 'array', items: { type: 'string' } },
    mustHaveSkills: { type: 'array', items: { type: 'string' } },
    niceToHaveSkills: { type: 'array', items: { type: 'string' } },
    careerProgression: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          stage: { type: 'string' },
          title: { type: 'string' },
          typicalExperience: { type: 'string' },
          focus: { type: 'string' },
        },
        required: ['stage', 'title', 'typicalExperience', 'focus'],
      },
    },
    workEnvironment: { type: 'string' },
  },
  required: [
    'roleTitle',
    'industryOverview',
    'coreResponsibilities',
    'qualifications',
    'mustHaveSkills',
    'niceToHaveSkills',
    'careerProgression',
    'workEnvironment',
  ],
};

export async function exploreJobRoleClient(
  roleTitle: string,
  profile: UserProfile,
): Promise<JobRoleGuideData> {
  try {
    const ai = getClient();
    const interaction = await createInteractionWithFallback(ai, {
      store: false,
      system_instruction: `You are an industry market analyst. Explain job roles clearly with accurate responsibilities, qualifications, skills, work environment, and multi-stage career progression. ${STRICT_JSON_DIRECTIVE}`,
      input: `Provide a comprehensive breakdown of the role "${roleTitle}". Also consider the user's background when framing helpful context:\n${formatProfileContext(profile)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: JOB_ROLE_GUIDE_SCHEMA,
      },
    });

    return await parseOrRepairInteractionJson<JobRoleGuideData>(
      ai,
      interaction,
      JOB_ROLE_GUIDE_SCHEMA,
      (raw) => ({
        roleTitle: asString(raw.roleTitle, roleTitle),
        industryOverview: asString(raw.industryOverview),
        coreResponsibilities: asStringArray(raw.coreResponsibilities),
        qualifications: asStringArray(raw.qualifications),
        mustHaveSkills: asStringArray(raw.mustHaveSkills),
        niceToHaveSkills: asStringArray(raw.niceToHaveSkills),
        careerProgression: Array.isArray(raw.careerProgression)
          ? (raw.careerProgression as JobRoleGuideData['careerProgression'])
          : [],
        workEnvironment: asString(raw.workEnvironment),
      }),
      'job role guide',
    );
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

// 4B. AI Job Explorer - JD Compatibility Analysis
const JOB_MATCH_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    roleTitle: { type: 'string' },
    compatibilityScore: { type: 'integer' },
    applicationVerdict: { type: 'string' },
    interestAlignment: { type: 'string' },
    matchingStrengths: { type: 'array', items: { type: 'string' } },
    gapsToAddress: { type: 'array', items: { type: 'string' } },
    tailoredPitch: { type: 'string' },
    interviewPrepFocus: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'roleTitle',
    'compatibilityScore',
    'applicationVerdict',
    'interestAlignment',
    'matchingStrengths',
    'gapsToAddress',
    'tailoredPitch',
    'interviewPrepFocus',
  ],
};

export async function analyzeJobDescriptionMatchClient(
  roleTitle: string,
  jobDescription: string,
  profile: UserProfile,
): Promise<JobMatchData> {
  try {
    const ai = getClient();
    const interaction = await createInteractionWithFallback(ai, {
      store: false,
      system_instruction: `You are a candid, supportive career alignment advisor. Evaluate how well a job description matches a candidate profile, interests, skills, and management abilities. ${STRICT_JSON_DIRECTIVE}`,
      input: `Candidate Profile:\n${formatProfileContext(profile)}\n\nTarget Role Title: ${roleTitle || 'Infer from JD'}\n\nJob Description:\n${jobDescription}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: JOB_MATCH_SCHEMA,
      },
    });

    return await parseOrRepairInteractionJson<JobMatchData>(
      ai,
      interaction,
      JOB_MATCH_SCHEMA,
      (raw) => ({
        roleTitle: asString(raw.roleTitle, roleTitle || 'Target Role'),
        compatibilityScore: asNumber(raw.compatibilityScore, 0, 100, 65),
        applicationVerdict: asString(raw.applicationVerdict),
        interestAlignment: asString(raw.interestAlignment),
        matchingStrengths: asStringArray(raw.matchingStrengths),
        gapsToAddress: asStringArray(raw.gapsToAddress),
        tailoredPitch: asString(raw.tailoredPitch),
        interviewPrepFocus: asStringArray(raw.interviewPrepFocus),
      }),
      'job compatibility analysis',
    );
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

// 5A. AI Mock Interview - Generate Question Plan
const INTERVIEW_QUESTIONS_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          index: { type: 'integer' },
          category: { type: 'string' },
          question: { type: 'string' },
          whatGoodLooksLike: { type: 'string' },
        },
        required: ['index', 'category', 'question', 'whatGoodLooksLike'],
      },
    },
  },
  required: ['questions'],
};

export async function generateInterviewQuestionsClient(params: {
  jobRole: string;
  experienceLevel: string;
  focusArea: string;
  questionCount: number;
  profile: UserProfile;
}): Promise<InterviewQuestionPlan[]> {
  try {
    const ai = getClient();
    const interaction = await createInteractionWithFallback(ai, {
      store: false,
      system_instruction: `You are a structured hiring panelist. Create realistic, progressive interview questions tailored to the job role, candidate experience level, and focus area. ${STRICT_JSON_DIRECTIVE}`,
      input: `Generate exactly ${params.questionCount} interview questions for:\nRole: ${params.jobRole}\nExperience Level: ${params.experienceLevel}\nFocus Area: ${params.focusArea}\nCandidate Profile:\n${formatProfileContext(params.profile)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: INTERVIEW_QUESTIONS_SCHEMA,
      },
    });

    const parsed = await parseOrRepairInteractionJson<{ questions: InterviewQuestionPlan[] }>(
      ai,
      interaction,
      INTERVIEW_QUESTIONS_SCHEMA,
      (raw) => ({
        questions: Array.isArray(raw.questions)
          ? (raw.questions as InterviewQuestionPlan[]).map((q, idx) => ({
              ...q,
              index: idx + 1,
            }))
          : [],
      }),
      'mock interview questions',
    );

    return parsed.questions;
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

// 5B. AI Mock Interview - Evaluate Single Answer
const INTERVIEW_EVAL_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    score: { type: 'integer' },
    strengths: { type: 'string' },
    constructiveFeedback: { type: 'string' },
    sampleStrongAnswer: { type: 'string' },
  },
  required: ['score', 'strengths', 'constructiveFeedback', 'sampleStrongAnswer'],
};

export async function evaluateInterviewAnswerClient(params: {
  jobRole: string;
  experienceLevel: string;
  question: InterviewQuestionPlan;
  answer: string;
}): Promise<{
  score: number;
  strengths: string;
  constructiveFeedback: string;
  sampleStrongAnswer: string;
}> {
  try {
    const ai = getClient();
    const interaction = await createInteractionWithFallback(ai, {
      store: false,
      system_instruction: `You are a fair, constructive interviewer evaluating a candidate response to a single interview question. Grade accurately out of 100, note what worked well, give actionable feedback, and provide a concise model answer. ${STRICT_JSON_DIRECTIVE}`,
      input: `Role: ${params.jobRole} (${params.experienceLevel})\nCategory: ${params.question.category}\nQuestion: ${params.question.question}\nRubric: ${params.question.whatGoodLooksLike}\n\nCandidate Answer:\n${params.answer}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: INTERVIEW_EVAL_SCHEMA,
      },
    });

    return await parseOrRepairInteractionJson(
      ai,
      interaction,
      INTERVIEW_EVAL_SCHEMA,
      (raw) => ({
        score: asNumber(raw.score, 0, 100, 70),
        strengths: asString(raw.strengths),
        constructiveFeedback: asString(raw.constructiveFeedback),
        sampleStrongAnswer: asString(raw.sampleStrongAnswer),
      }),
      'interview answer evaluation',
    );
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

// 5C. AI Mock Interview - Final Performance Report
const INTERVIEW_REPORT_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    overallScore: { type: 'integer' },
    communicationScore: { type: 'integer' },
    technicalAccuracyScore: { type: 'integer' },
    problemSolvingScore: { type: 'integer' },
    verdict: { type: 'string' },
    summary: { type: 'string' },
    keyStrengths: { type: 'array', items: { type: 'string' } },
    priorityImprovements: { type: 'array', items: { type: 'string' } },
    nextSteps: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'overallScore',
    'communicationScore',
    'technicalAccuracyScore',
    'problemSolvingScore',
    'verdict',
    'summary',
    'keyStrengths',
    'priorityImprovements',
    'nextSteps',
  ],
};

export async function generateInterviewFinalReportClient(params: {
  jobRole: string;
  experienceLevel: string;
  focusArea: string;
  turns: InterviewTurnRecord[];
}): Promise<InterviewFinalReport> {
  try {
    const ai = getClient();
    const interaction = await createInteractionWithFallback(ai, {
      store: false,
      system_instruction: `You are a hiring committee lead synthesizing a complete mock interview transcript into a balanced, motivating performance report. ${STRICT_JSON_DIRECTIVE}`,
      input: `Synthesize the final mock interview performance report for:\nRole: ${params.jobRole}\nLevel: ${params.experienceLevel}\nFocus: ${params.focusArea}\n\nTurns & Per-Question Evaluations:\n${JSON.stringify(params.turns, null, 2)}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: INTERVIEW_REPORT_SCHEMA,
      },
    });

    return await parseOrRepairInteractionJson<InterviewFinalReport>(
      ai,
      interaction,
      INTERVIEW_REPORT_SCHEMA,
      (raw) => ({
        overallScore: asNumber(raw.overallScore, 0, 100, 70),
        communicationScore: asNumber(raw.communicationScore, 0, 100, 70),
        technicalAccuracyScore: asNumber(raw.technicalAccuracyScore, 0, 100, 70),
        problemSolvingScore: asNumber(raw.problemSolvingScore, 0, 100, 70),
        verdict: asString(raw.verdict),
        summary: asString(raw.summary),
        keyStrengths: asStringArray(raw.keyStrengths),
        priorityImprovements: asStringArray(raw.priorityImprovements),
        nextSteps: asStringArray(raw.nextSteps),
      }),
      'mock interview final report',
    );
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

// 6. AI Career Chatbot (Direct Browser Streaming)
export async function streamCareerChatResponseClient(params: {
  profile: UserProfile;
  latestResumeSummary?: string;
  history: ChatMessageRecord[];
  userMessage: string;
  onDelta: (chunk: string) => void;
}): Promise<string> {
  try {
    const ai = getClient();

    const systemInstruction = `You are Career Intelligence Assistant, a deeply informed, supportive personal career strategist.
Always tailor your guidance to the user's real profile below:
${formatProfileContext(params.profile)}
${params.latestResumeSummary ? `\nLatest Resume Analysis Summary:\n${params.latestResumeSummary}` : ''}

Keep answers practical, structured, encouraging, and directly relevant to their background and goals.`;

    const inputTurns = [
      ...params.history.slice(-16).map((msg) => ({
        type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
        content: [{ type: 'text' as const, text: msg.content }],
      })),
      {
        type: 'user_input' as const,
        content: [{ type: 'text' as const, text: params.userMessage }],
      },
    ];

    let stream;
    try {
      stream = await ai.interactions.create({
        model: MODEL,
        input: inputTurns,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isQuotaOrUnavailable =
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE');
      if (!isQuotaOrUnavailable) {
        throw err;
      }
      stream = await ai.interactions.create({
        model: MODEL_FALLBACK,
        input: inputTurns,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      });
    }

    let fullReply = '';
    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        fullReply += event.delta.text;
        params.onDelta(event.delta.text);
      }
    }

    return fullReply.trim();
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

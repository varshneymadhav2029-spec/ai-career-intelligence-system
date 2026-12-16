export type NavSection =
  | 'dashboard'
  | 'resume'
  | 'careers'
  | 'skills'
  | 'jobs'
  | 'interview'
  | 'assistant'
  | 'profile'
  | 'settings';

export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  id: string;
  email: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface ResumeEducation {
  degree: string;
  institution: string;
  year: string;
  details: string;
}

export interface ResumeProject {
  title: string;
  summary: string;
  techStack: string;
  impact: string;
}

export interface ResumeInternship {
  role: string;
  company: string;
  duration: string;
  highlights: string;
}

export interface ResumeCertification {
  name: string;
  issuer: string;
  year: string;
}

export interface ResumeGapFinding {
  section: string;
  issue: string;
  severity: 'High' | 'Medium' | 'Low';
  recommendation: string;
}

export interface ResumePoorExplanation {
  section: string;
  currentDetail: string;
  problem: string;
  improvedExample: string;
}

export interface ResumeAnalysisData {
  personalInfo: {
    name: string;
    email: string;
    phone: string;
    location: string;
    links: string[];
  };
  education: ResumeEducation[];
  skills: string[];
  programmingLanguages: string[];
  projects: ResumeProject[];
  internships: ResumeInternship[];
  certifications: ResumeCertification[];
  softSkills: string[];
  missingInformation: ResumeGapFinding[];
  poorlyExplainedSections: ResumePoorExplanation[];
  overallScore: number;
  sectionScores: {
    formatting: number;
    clarity: number;
    impact: number;
    technicalDepth: number;
    completeness: number;
  };
  improvementSuggestions: string[];
  executiveSummary: string;
  inferredStream: string;
  inferredCurrentRole: string;
  inferredExperienceYears: number;
  inferredInterests: string[];
  inferredManagementAbilities: string;
  inferredTargetRole: string;
}

export interface ResumeAnalysisRecord {
  id: string;
  fileName: string;
  score: number;
  analysis: ResumeAnalysisData;
  createdAt: string;
}

export interface CareerRoadmapPhase {
  phase: string;
  timeframe: string;
  objectives: string[];
  resources: string[];
}

export interface CareerRecommendationItem {
  roleTitle: string;
  matchPercentage: number;
  industry: string;
  whyItFits: string;
  requiredQualifications: string[];
  keySkills: string[];
  salaryOutlook: string;
  dayToDaySummary: string;
  careerRoadmap: CareerRoadmapPhase[];
}

export interface CareerRecommendationData {
  streamInsights: string;
  recommendations: CareerRecommendationItem[];
}

export interface CareerRecommendationRecord {
  id: string;
  educationStream: string;
  data: CareerRecommendationData;
  createdAt: string;
}

export interface SkillStrengthItem {
  skill: string;
  proficiencyNote: string;
  howItHelps: string;
}

export interface MissingSkillItem {
  skill: string;
  priority: 'Core' | 'Important' | 'Bonus';
  industryReason: string;
  estimatedTime: string;
}

export interface DevelopmentAreaItem {
  area: string;
  currentLevel: string;
  targetLevel: string;
  actionTip: string;
}

export interface LearningRoadmapStep {
  step: number;
  title: string;
  duration: string;
  skillsCovered: string[];
  milestoneProject: string;
  freeResources: string[];
}

export interface SkillGapData {
  readinessScore: number;
  encouragingSummary: string;
  strengths: SkillStrengthItem[];
  missingSkills: MissingSkillItem[];
  developmentAreas: DevelopmentAreaItem[];
  learningRoadmap: LearningRoadmapStep[];
}

export interface SkillGapRecord {
  id: string;
  targetRole: string;
  readinessScore: number;
  analysis: SkillGapData;
  createdAt: string;
}

export interface JobRoleGuideData {
  roleTitle: string;
  industryOverview: string;
  coreResponsibilities: string[];
  qualifications: string[];
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  careerProgression: {
    stage: string;
    title: string;
    typicalExperience: string;
    focus: string;
  }[];
  workEnvironment: string;
}

export interface JobMatchData {
  roleTitle: string;
  compatibilityScore: number;
  applicationVerdict: string;
  interestAlignment: string;
  matchingStrengths: string[];
  gapsToAddress: string[];
  tailoredPitch: string;
  interviewPrepFocus: string[];
}

export interface JobExplorationRecord {
  id: string;
  mode: 'role_guide' | 'jd_match';
  roleTitle: string;
  jobDescription: string;
  compatibilityScore: number | null;
  result: JobRoleGuideData | JobMatchData;
  createdAt: string;
}

export interface InterviewQuestionPlan {
  index: number;
  category: string;
  question: string;
  whatGoodLooksLike: string;
}

export interface InterviewTurnRecord {
  questionIndex: number;
  category: string;
  question: string;
  answer: string;
  score: number;
  strengths: string;
  constructiveFeedback: string;
  sampleStrongAnswer: string;
}

export interface InterviewFinalReport {
  overallScore: number;
  communicationScore: number;
  technicalAccuracyScore: number;
  problemSolvingScore: number;
  verdict: string;
  summary: string;
  keyStrengths: string[];
  priorityImprovements: string[];
  nextSteps: string[];
}

export interface MockInterviewRecord {
  id: string;
  jobRole: string;
  experienceLevel: string;
  focusArea: string;
  status: 'in_progress' | 'completed';
  questions: InterviewQuestionPlan[];
  turns: InterviewTurnRecord[];
  finalReport: InterviewFinalReport | null;
  overallScore: number | null;
  createdAt: string;
  completedAt: string | null;
}

export interface ChatMessageRecord {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface DashboardSummary {
  profileCompleteness: number;
  latestResumeScore: number | null;
  latestResume: ResumeAnalysisRecord | null;
  latestReadinessScore: number | null;
  averageInterviewScore: number | null;
  totalResumesAnalyzed: number;
  totalRecommendationsGenerated: number;
  totalSkillGapsAnalyzed: number;
  totalJobsExplored: number;
  totalInterviewsCompleted: number;
  totalChatMessages: number;
  scoreHistory: {
    label: string;
    date: string;
    score: number;
    kind: 'Resume' | 'Skill Readiness' | 'Mock Interview';
  }[];
  recentActivity: {
    id: string;
    module: string;
    title: string;
    metric: string;
    createdAt: string;
  }[];
}

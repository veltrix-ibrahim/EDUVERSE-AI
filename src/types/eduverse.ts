export type ThemeMode = 'dark' | 'light';
export type UserPlan = 'free' | 'pro' | 'institution';
export type UserRole = 'student' | 'admin';
export type ExplanationLevel = 'beginner' | 'intermediate' | 'advanced' | 'university';

// Synchronized verbatim with firebase-blueprint.json maxLength boundaries
export const BLUEPRINT_LIMITS = {
  DISPLAY_NAME_MAX: 100,
  COUNTRY_MAX: 80,
  LANGUAGE_MAX: 50,
  EDUCATION_LEVEL_MAX: 60,
  FIELD_OF_STUDY_MAX: 100,
  INSTITUTION_MAX: 120,
  DOC_TITLE_MAX: 200,
  SUMMARY_MAX: 15000,
  EXTRACTED_TEXT_MAX: 120000,
  NOTE_CONTENT_MAX: 40000,
  MESSAGE_MAX: 25000,
  GROUP_NAME_MAX: 120,
  POST_TITLE_MAX: 160,
  POST_CONTENT_MAX: 4000,
  REASON_MAX: 500,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export interface AccessibilitySettings {
  fontSize: 'sm' | 'md' | 'lg' | 'xl';
  highContrast: boolean;
  simpleLanguage: boolean;
  ttsEnabled: boolean;
}

export interface NotificationPreferences {
  deadlines: boolean;
  exams: boolean;
  revisions: boolean;
  scholarships: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  country: string;
  preferredLanguage: string;
  educationLevel: string;
  fieldOfStudy: string;
  institution: string;
  learningPreferences: string[];
  academicInterests: string[];
  plan: UserPlan;
  role: UserRole;
  onboardingCompleted: boolean;
  theme: ThemeMode;
  accessibility: AccessibilitySettings;
  notifications: NotificationPreferences;
  studyStreakDays: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyDocument {
  id: string;
  ownerId: string;
  title: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  folder: string;
  favorite: boolean;
  subject: string;
  topics: string[];
  subtopics: string[];
  definitions: string[];
  formulas: string[];
  keyPoints: string[];
  summary: string;
  extractedText: string;
  extractionStatus: 'complete' | 'partial' | 'failed';
  extractionNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyNote {
  id: string;
  ownerId: string;
  documentId?: string;
  title: string;
  noteType: 'detailed' | 'revision' | 'summary' | 'formula_sheet' | 'comparison';
  subject: string;
  folder: string;
  favorite: boolean;
  content: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  mode: 'tutor' | 'stem';
  level: ExplanationLevel;
  language: string;
  documentId?: string;
  subject?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConversationMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: string[];
  createdAt?: unknown;
}

export interface QuizQuestion {
  id: string;
  type: string;
  topic: string;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface QuizSession {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  topic: string;
  mode: 'practice' | 'assessment';
  difficulty: ExplanationLevel;
  questionType: string;
  timeLimitMinutes: number;
  questions: QuizQuestion[];
  userAnswers: string[];
  score: number;
  totalQuestions: number;
  status: 'in_progress' | 'completed';
  weakTopics: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FlashcardDeck {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  documentId?: string;
  cardCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FlashcardItem {
  id: string;
  ownerId: string;
  deckId: string;
  question: string;
  answer: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  sourceRef: string;
  status: 'new' | 'learning' | 'learned' | 'revision';
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubtaskItem {
  id: string;
  title: string;
  completed: boolean;
  estimatedMinutes?: number;
}

export interface AssignmentItem {
  id: string;
  ownerId: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  type: 'assignment' | 'exam' | 'project';
  instructions: string;
  subtasks: SubtaskItem[];
  attachmentName: string;
  status: 'todo' | 'in_progress' | 'completed';
  reminderEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResearchSource {
  title: string;
  url: string;
}

export interface ResearchProject {
  id: string;
  ownerId: string;
  title: string;
  researchQuestion: string;
  summary: string;
  gaps: string[];
  methodology: string;
  outline: string;
  citations: string[];
  sources: ResearchSource[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScholarshipOpportunity {
  id: string;
  ownerId?: string;
  name: string;
  provider: string;
  country: string;
  educationLevel: string;
  fieldOfStudy: string;
  fundingType: string;
  fundingDetails: string;
  eligibility: string;
  deadline: string;
  requiredDocuments: string[];
  officialUrl: string;
  verifiedStatus: 'verified_source' | 'unverified';
  lastVerifiedDate: string;
  applicationStatus: 'saved' | 'preparing' | 'applied' | 'awarded';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareerMilestone {
  id: string;
  title: string;
  stage: string;
  description: string;
  projectIdea: string;
}

export interface CareerResource {
  title: string;
  provider: string;
  url: string;
}

export interface CareerPlan {
  id: string;
  ownerId: string;
  type: 'career_roadmap' | 'skill_path';
  title: string;
  category: string;
  level: string;
  summary: string;
  milestones: CareerMilestone[];
  completedMilestones: string[];
  resources: CareerResource[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudySession {
  id: string;
  ownerId: string;
  module: string;
  subject: string;
  durationMinutes: number;
  summary: string;
  createdAt?: unknown;
}

export interface CommunityGroup {
  id: string;
  creatorId: string;
  creatorName: string;
  name: string;
  subject: string;
  description: string;
  goal: string;
  memberCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityPost {
  id: string;
  groupId: string;
  authorId: string;
  authorName: string;
  title: string;
  content: string;
  postType: 'discussion' | 'shared_note' | 'session';
  reportedCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommunityReport {
  id: string;
  reporterId: string;
  targetType: 'post' | 'group' | 'user';
  targetId: string;
  groupId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'dismissed' | 'removed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlockedUser {
  id: string;
  ownerId: string;
  blockedUserId: string;
  blockedUserName: string;
  createdAt?: unknown;
}

export type WorkspaceSection =
  | 'dashboard'
  | 'tutor'
  | 'documents'
  | 'notes'
  | 'quizzes'
  | 'flashcards'
  | 'planner'
  | 'research'
  | 'scholarships'
  | 'career'
  | 'skills'
  | 'stem'
  | 'community'
  | 'analytics'
  | 'library'
  | 'settings'
  | 'admin';

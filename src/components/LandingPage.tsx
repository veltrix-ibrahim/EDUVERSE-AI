import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Compass,
  FileText,
  Globe,
  GraduationCap,
  Layers,
  Moon,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';

interface LandingPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

const DEMO_TABS = [
  { id: 'tutor', label: 'AI Tutor & Documents' },
  { id: 'flashcards', label: 'Flashcards & Exams' },
  { id: 'opportunities', label: 'Research & Scholarships' },
] as const;

const FAQ_ITEMS = [
  {
    q: 'How does EDUVERSE AI handle my uploaded lecture notes and PDFs?',
    a: 'Uploaded PDF, DOCX, PPTX, TXT, and image files are extracted server-side, categorized by subject and formulas, and stored privately under your authenticated account. When you ask the AI Tutor a question, it prioritizes your uploaded material and shows source references.',
  },
  {
    q: 'Which languages and academic levels are supported?',
    a: 'EDUVERSE AI supports English, Urdu, Roman Urdu, Hindi, Arabic, French, Spanish, and other major languages. You can switch explanation complexity between Beginner, Intermediate, Advanced, and University levels at any time.',
  },
  {
    q: 'Are scholarships and research citations verified?',
    a: 'Yes. Research discovery and global scholarship search use live web grounding to retrieve official portals and academic links. Any detail that cannot be independently verified is explicitly marked as unverified rather than fabricated.',
  },
  {
    q: 'Can students with limited financial resources use EDUVERSE AI?',
    a: 'Yes. The core ecosystem — including AI tutoring, document analysis, notes, quizzes, spaced-repetition flashcards, and the assignment planner — is available on the Free tier, alongside sponsored access support for underserved learners.',
  },
  {
    q: 'How is my academic data protected?',
    a: 'Every personal document, note, quiz score, and assignment is isolated to your verified account ID via strict Firestore security rules. Community groups exclude personal contact details like email addresses by default.',
  },
];

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  const { theme, toggleTheme } = useAuth();
  const [activeDemo, setActiveDemo] = useState<(typeof DEMO_TABS)[number]['id']>('tutor');
  const [demoLevel, setDemoLevel] = useState<'Beginner' | 'University'>('Beginner');
  const [demoLang, setDemoLang] = useState<'English' | 'Roman Urdu'>('English');
  const [cardFlipped, setCardFlipped] = useState(false);
  const [demoQuizChoice, setDemoQuizChoice] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const tutorPreviewCopy =
    demoLang === 'Roman Urdu'
      ? demoLevel === 'Beginner'
        ? 'Thermodynamics ka Second Law yeh batata hai ke har natural process mein total entropy (bekaar energy ya disorder) waqt ke sath barhti hai. Misal ke taur par garam chai ka cup kamre mein khud thanda ho jata hai, khud garam nahi hota.'
        : 'Second Law of Thermodynamics (Clausius statement): Isolated system ki entropy ΔS ≥ 0 rehti hai. Reversible Carnot cycle ki maximum efficiency η = 1 - T_c / T_h hoti hai, jo heat reservoirs ke Kelvin temperature par depend karti hai.'
      : demoLevel === 'Beginner'
        ? 'The Second Law of Thermodynamics explains why heat naturally flows from warmer objects to cooler ones—never the reverse on its own. Think of a hot mug cooling down on your study desk as thermal energy spreads into the room.'
        : 'Under the Second Law of Thermodynamics, total entropy in an isolated system never decreases (ΔS_total ≥ 0). Consequently, any reversible Carnot heat engine operating between reservoirs T_h and T_c is bounded by maximum efficiency η_max = 1 − T_c / T_h.';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#070B16] dark:text-slate-100 transition-colors">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/90 dark:bg-[#070B16]/90 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            EDUVERSE AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#demo" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Platform
            </a>
            <a href="#capabilities" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#plans" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Plans
            </a>
            <a href="#faq" className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started Free
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-[1280px] mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-xs font-medium tracking-wide text-indigo-600 dark:text-indigo-400">
                    Global Student Ecosystem · By VELTRIX-AETHER
                  </p>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label="Toggle light or dark mode"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-500/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-600" />}
                    {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                  </button>
                </div>

                <h1
                  className="font-display font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', textWrap: 'balance' }}
                >
                  Everything You Need to Learn, Grow and Succeed.
                </h1>

                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  Your personal AI-powered educational ecosystem. Learn smarter, organize your studies, explore
                  opportunities and prepare for your future — all in one place.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Get Started Free
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#demo"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] text-slate-800 dark:text-slate-200 hover:border-indigo-500/60 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    Explore EDUVERSE
                  </a>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200 dark:border-slate-800/90 grid grid-cols-3 gap-6">
                <div>
                  <p className="font-display text-xl font-semibold text-slate-950 dark:text-white tabular-nums">7 Formats</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">PDF, DOCX, PPTX, TXT & OCR</p>
                </div>
                <div>
                  <p className="font-display text-xl font-semibold text-slate-950 dark:text-white tabular-nums">4 Levels</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Beginner to University depth</p>
                </div>
                <div>
                  <p className="font-display text-xl font-semibold text-slate-950 dark:text-white tabular-nums">Multilingual</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">English, Urdu, Roman Urdu, Hindi</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[320px] lg:min-h-[460px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 relative">
                <img
                  src="/src/assets/images/hero_eduverse_campus_1797175647415.jpg"
                  alt="Students collaborating and studying in a contemporary sunlit university research atrium"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070B16]/85 via-[#070B16]/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4 text-white">
                  <div>
                    <p className="text-xs text-amber-300 font-medium">EDUVERSE AI Workspace</p>
                    <p className="font-display text-lg font-semibold mt-0.5">
                      Your Entire Educational World, In One Place.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Platform Demonstration */}
        <section id="demo" className="border-y border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-[#0B1020]/70 py-16 lg:py-20">
          <div className="max-w-[1280px] mx-auto px-6 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Interactive Demonstration</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Experience how EDUVERSE adapts to how you study
                </h2>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800 self-start">
                {DEMO_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveDemo(tab.id)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeDemo === tab.id
                        ? 'bg-white dark:bg-indigo-600 text-slate-950 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 lg:p-8">
              {activeDemo === 'tutor' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <div className="lg:col-span-5 space-y-5">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Uploaded Source · Thermodynamics_Ch4.pdf · Page 14
                      </p>
                      <h3 className="font-display text-xl font-semibold text-slate-950 dark:text-white">
                        Document-Grounded Multilingual Tutor
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        Switch depth or language below to preview how EDUVERSE explains concepts from your own lecture
                        slides without losing rigor.
                      </p>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 w-20">Depth:</span>
                        {(['Beginner', 'University'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setDemoLevel(lvl)}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                              demoLevel === lvl
                                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 w-20">Language:</span>
                        {(['English', 'Roman Urdu'] as const).map((lng) => (
                          <button
                            key={lng}
                            type="button"
                            onClick={() => setDemoLang(lng)}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                              demoLang === lng
                                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {lng}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-4 rounded-xl bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800 p-5">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Student Query · Why can&apos;t a heat engine reach 100% efficiency?
                    </div>
                    <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 leading-relaxed">
                      {tutorPreviewCopy}
                    </p>
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>Source cited: Thermodynamics_Ch4.pdf (Section 4.2)</span>
                      <span>Check question: What happens as T_c approaches 0 K?</span>
                    </div>
                  </div>
                </div>
              )}

              {activeDemo === 'flashcards' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-6 space-y-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Spaced Repetition · Click card to flip
                    </p>
                    <button
                      type="button"
                      onClick={() => setCardFlipped((v) => !v)}
                      className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] p-6 min-h-[190px] flex flex-col justify-between transition-transform hover:border-indigo-500/60 cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>{cardFlipped ? 'Answer · Organic Chemistry' : 'Prompt · Organic Chemistry'}</span>
                        <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                          <RotateCw className="w-3.5 h-3.5" /> Flip
                        </span>
                      </div>
                      <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-white my-4 leading-relaxed">
                        {cardFlipped
                          ? 'SN2 reactions proceed in a single concerted step with backside nucleophilic attack, causing inversion of stereochemistry and second-order rate = k[Substrate][Nucleophile].'
                          : 'How does the stereochemistry and rate law of an SN2 reaction differ from SN1?'}
                      </p>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Source: Organic_Chem_Lecture_6.docx
                      </span>
                    </button>
                  </div>

                  <div className="lg:col-span-6 space-y-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Interactive Practice Check · Immediate Feedback
                    </p>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      Which solvent favors an SN2 nucleophilic substitution?
                    </p>
                    <div className="space-y-2">
                      {[
                        'Polar aprotic solvent (e.g., DMSO or Acetone)',
                        'Polar protic solvent (e.g., Water or Ethanol)',
                        'Strong Brønsted acid at high temperature',
                      ].map((opt) => {
                        const chosen = demoQuizChoice === opt;
                        const isCorrect = opt.startsWith('Polar aprotic');
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setDemoQuizChoice(opt)}
                            className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                              chosen
                                ? isCorrect
                                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  : 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                : 'border-slate-200 dark:border-slate-700 hover:border-indigo-500/50 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {demoQuizChoice && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {demoQuizChoice.startsWith('Polar aprotic')
                          ? 'Correct — polar aprotic solvents leave the nucleophile unsolvated and reactive for backside attack.'
                          : 'Not quite — polar protic solvents cage the nucleophile via hydrogen bonding, favoring SN1.'}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeDemo === 'opportunities' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                      Grounded Research Synthesis
                    </p>
                    <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                      From Uploaded PDFs to Literature Outlines
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Upload research papers to identify core methodology, research gaps, and structured outlines. When
                      searching external literature, EDUVERSE returns clickable retrieved links and explicitly separates
                      sourced facts from AI-suggested directions.
                    </p>
                  </div>
                  <div className="space-y-3">
                    <p className="text-xs text-amber-600 dark:text-amber-300 font-medium">
                      Verified Global Scholarship Discovery
                    </p>
                    <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                      Country, Funding & Eligibility Tracking
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Search scholarships across regions and degree levels with live search verification. Track
                      required documents, official application portals, and preparation milestones directly in your
                      workspace.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Core Capabilities Bento Showcase */}
        <section id="capabilities" className="max-w-[1280px] mx-auto px-6 py-16 lg:py-24 space-y-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Complete Academic Architecture</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
              Twelve unified modules built for every stage of your academic life
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.25 }}
              className="md:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] overflow-hidden flex flex-col"
            >
              <div className="h-56 overflow-hidden bg-slate-900">
                <img
                  src="/src/assets/images/feature_document_intelligence_1797175646876.jpg"
                  alt="Academic textbooks and handwritten mathematics notes beside a laptop"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-2 flex-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  01. Smart Document Intelligence · PDF, DOCX, PPTX, TXT & OCR
                </p>
                <h3 className="font-display text-xl font-semibold text-slate-950 dark:text-white">
                  Turn Any Lecture Deck or Scan Into Structured Mastery
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Automatically extract topics, definitions, formulas, and key points. Generate detailed study notes,
                  formula sheets, exportable PDF/DOCX packs, and spaced-repetition flashcards in one click.
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.25, delay: 0.05 }}
              className="md:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] overflow-hidden flex flex-col"
            >
              <div className="h-56 overflow-hidden bg-slate-900">
                <img
                  src="/src/assets/images/feature_stem_lab_1797175647370.jpg"
                  alt="Crystalline molecular structure and calculus coordinate surface rendering"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-2 flex-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  02. STEM & Exam Lab · Practice & Assessment Modes
                </p>
                <h3 className="font-display text-xl font-semibold text-slate-950 dark:text-white">
                  Mathematics, Science & Exam Readiness
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Step-by-step algebra, calculus, physics, and chemistry guidance paired with timed assessments, MCQs,
                  conceptual drills, and weak-topic diagnostics.
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.25, delay: 0.08 }}
              className="md:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] overflow-hidden flex flex-col"
            >
              <div className="h-52 overflow-hidden bg-slate-900">
                <img
                  src="/src/assets/images/feature_global_scholarships_1797175647235.jpg"
                  alt="University quadrangle and sunlit glass research library at dusk"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-2 flex-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  03. Global Opportunities · Scholarships, Research & Careers
                </p>
                <h3 className="font-display text-xl font-semibold text-slate-950 dark:text-white">
                  Bridge Today&apos;s Courses to Your Future
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Discover verified international scholarships, analyze research papers with gap detection, and build
                  milestone-driven skill and career roadmaps.
                </p>
              </div>
            </motion.div>

            <div className="md:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 content-center">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <Layers className="w-4 h-4" />
                  <h4 className="font-display font-semibold text-slate-950 dark:text-white">Assignment Planner</h4>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Calendar and weekly deadlines with AI project breakdown into manageable original milestones.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <Globe className="w-4 h-4" />
                  <h4 className="font-display font-semibold text-slate-950 dark:text-white">Moderated Study Groups</h4>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Subject-based study rooms, shared study notes, user blocking, and safety moderation without exposing PII.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <BookOpen className="w-4 h-4" />
                  <h4 className="font-display font-semibold text-slate-950 dark:text-white">Personal Library</h4>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Search, folder organization, favorites, and instant retrieval across documents, notes, and saved awards.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                  <Compass className="w-4 h-4" />
                  <h4 className="font-display font-semibold text-slate-950 dark:text-white">True Learning Analytics</h4>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Real metrics tracked from your actual sessions, quiz attempts, flashcards reviewed, and completed goals.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How EDUVERSE Works + Accessibility */}
        <section id="workflow" className="border-y border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-[#0B1020]/70 py-16 lg:py-20">
          <div className="max-w-[1280px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Learning Workflow</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                  How EDUVERSE works from day one
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {[
                  {
                    step: '01. Upload & Structure',
                    desc: 'Drag in PDFs, Word docs, slides, or textbook photos. EDUVERSE extracts definitions, formulas, and core concepts.',
                  },
                  {
                    step: '02. Understand Deeply',
                    desc: 'Ask your AI Tutor in English, Urdu, Roman Urdu, or Hindi at your chosen academic depth with source citations.',
                  },
                  {
                    step: '03. Practice & Retain',
                    desc: 'Test yourself in Practice or Assessment mode and lock long-term memory with SM-2 spaced repetition.',
                  },
                  {
                    step: '04. Plan & Advance',
                    desc: 'Organize deadlines, conduct grounded literature reviews, and track scholarships and career skills.',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 space-y-2"
                  >
                    <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">{item.step}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 lg:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-amber-600 dark:text-amber-300">
                  Accessibility & Global Equity
                </p>
                <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                  Quality education should be accessible to every student
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Built for diverse learning environments, bandwidths, and abilities without assuming uniform hardware.
                </p>
              </div>

              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                {[
                  'Built-in Text-to-Speech read-aloud and Speech-to-Text voice input',
                  'Adjustable typography scale (15px–19px) and High-Contrast toggle',
                  'Simple-Language explanation mode for clearer concept breakdowns',
                  'Multilingual tutoring across English, Urdu, Roman Urdu, Hindi & more',
                  'Full keyboard navigation and clean Dark / Light reading surfaces',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Transparent Access & Plans */}
        <section id="plans" className="max-w-[1280px] mx-auto px-6 py-16 lg:py-24 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Transparent Ecosystem Access</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
              Start free, scale for deep research or institutions
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sponsored Pro access is available for students facing financial barriers. No fake checkouts — paid tiers
              activate only when institutional or billing providers are configured.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: 'Free Student',
                audience: 'For individual learners worldwide',
                price: '$0 / month',
                items: [
                  'Personal AI Tutor & STEM Assistant',
                  'Document extraction & OCR library',
                  'Smart Notes with PDF, DOCX & TXT export',
                  'Interactive Quizzes & SM-2 Flashcards',
                  'Assignment Planner & Scholarship Search',
                ],
                cta: 'Get Started Free',
                highlight: true,
              },
              {
                name: 'Pro Scholar',
                audience: 'For heavy thesis & exam preparation',
                price: 'Provider Configuration Ready',
                items: [
                  'Extended batch document capacity',
                  'Multi-paper literature synthesis',
                  'Priority deep-dive analytics & exports',
                  'Sponsored access pathway for eligible students',
                ],
                cta: 'Create Free Account First',
                highlight: false,
              },
              {
                name: 'Institution',
                audience: 'For schools, faculties & study cohorts',
                price: 'Institutional Setup',
                items: [
                  'Shared curriculum & resource workspaces',
                  'Instructor moderation & cohort analytics',
                  'Role-based access control & governance',
                  'Custom onboarding & accessibility defaults',
                ],
                cta: 'Create Account & Configure',
                highlight: false,
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={`rounded-xl border p-6 flex flex-col justify-between space-y-6 ${
                  tier.highlight
                    ? 'border-indigo-500/70 bg-white dark:bg-[#0D1326]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326]'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{tier.audience}</p>
                    <h3 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-1">{tier.name}</h3>
                    <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400 mt-1 tabular-nums">
                      {tier.price}
                    </p>
                  </div>
                  <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
                    {tier.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    tier.highlight
                      ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                      : 'border border-slate-300 dark:border-slate-700 hover:border-indigo-500/60 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {tier.cta}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-[#0B1020]/70 py-16">
          <div className="max-w-3xl mx-auto px-6 space-y-8">
            <div className="space-y-2 text-center">
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Frequently Asked Questions</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
                Clarity on privacy, AI accuracy, and access
              </h2>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0D1326]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <span className="text-sm sm:text-base font-medium text-slate-900 dark:text-white">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-10">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-sm text-slate-500 dark:text-slate-400">
          <div>
            <p className="font-display font-semibold text-slate-900 dark:text-white">
              EDUVERSE AI — Learn Without Limits. Grow Without Boundaries.
            </p>
            <p className="text-xs mt-1">A flagship educational product by VELTRIX-AETHER.</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <a href="#demo" className="hover:text-slate-900 dark:hover:text-white">Platform</a>
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-white">Capabilities</a>
            <a href="#plans" className="hover:text-slate-900 dark:hover:text-white">Plans</a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Student Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { Type } from '@google/genai';
import { DEFAULT_TEXT_MODEL, formatGeminiHttpError, getGeminiClient, withGeminiRetry } from './server/aiClient.ts';
import { requireFirebaseAuth, type AuthenticatedRequest } from './server/authMiddleware.ts';
import { processUploadedDocument } from './server/documentProcessor.ts';
import { generateDocxExport, generatePdfExport } from './server/exportService.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 45,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a minute before sending more AI requests.' },
});
app.use('/api/', apiLimiter);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedExt = new Set(['pdf', 'docx', 'pptx', 'txt', 'md', 'png', 'jpg', 'jpeg']);
    const ext = file.originalname.split('.').pop()?.toLowerCase() || '';
    if (!allowedExt.has(ext)) {
      cb(new Error('Unsupported file type. Allowed: PDF, DOCX, PPTX, TXT, PNG, JPG, JPEG.'));
      return;
    }
    cb(null, true);
  },
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'eduverse-ai-server' });
});

// 1. Document Upload & Extraction
app.post('/api/documents/extract', requireFirebaseAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No document file uploaded.' });
      return;
    }
    const result = await processUploadedDocument(req.file.buffer, req.file.originalname, req.file.mimetype);
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 2. Personal AI Tutor & Math/Science STEM Assistant
app.post('/api/ai/tutor', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      message,
      history = [],
      mode = 'tutor',
      level = 'intermediate',
      language = 'English',
      documentContext = '',
      documentTitle = '',
      simpleLanguage = false,
    } = req.body || {};

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ error: 'A question or message is required.' });
      return;
    }

    const ai = getGeminiClient();
    const isStem = mode === 'stem';
    const docBlock =
      documentContext && typeof documentContext === 'string' && documentContext.trim().length > 0
        ? `\n\nSTUDENT'S UPLOADED STUDY MATERIAL ("${String(documentTitle || 'Document').slice(0, 120)}"):\n${documentContext.slice(0, 32000)}\n\nPrioritize answering from the student's uploaded material above when relevant, and explicitly cite sections/pages/slides from it.`
        : '';

    const systemInstruction = `You are EDUVERSE AI's ${isStem ? 'Mathematics & Science Specialist Tutor' : 'Personal Academic Tutor'}.
Target academic level: ${String(level).slice(0, 30)}.
Response language: ${String(language).slice(0, 40)} (if Roman Urdu, write natural Urdu in Latin script).
${simpleLanguage ? 'Accessibility instruction: Use clear, plain-language sentences, short paragraphs, and define technical terms immediately.' : ''}
Pedagogical rules:
- Encourage real understanding and independent problem-solving rather than just handing over unexplained final answers.
- Provide step-by-step explanations, concept comparisons, formulas with clear variable definitions, and concrete real-world examples.
- End with 1-2 thoughtful follow-up check questions to help the student verify mastery.
- Never fabricate citations, external URLs, or facts not supported by evidence.${docBlock}`;

    const historyText = Array.isArray(history)
      ? history
          .slice(-8)
          .map((h: { role?: string; content?: string }) => `${h.role === 'assistant' ? 'Tutor' : 'Student'}: ${String(h.content || '').slice(0, 2000)}`)
          .join('\n\n')
      : '';

    const prompt = historyText ? `${historyText}\n\nStudent: ${message.trim().slice(0, 4000)}` : message.trim().slice(0, 4000);

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: DEFAULT_TEXT_MODEL,
        contents: prompt,
        config: { systemInstruction },
      }),
    );

    const sources: string[] = [];
    if (documentTitle && documentContext) {
      sources.push(`Uploaded Document: ${String(documentTitle).slice(0, 120)}`);
    }

    res.json({
      reply: (response.text || 'I could not generate a response. Please try rephrasing your question.').trim(),
      sources,
    });
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. Smart Notes Generator
app.post('/api/ai/notes', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      topicOrTitle = '',
      subject = 'General Studies',
      noteType = 'detailed',
      sourceText = '',
      language = 'English',
    } = req.body || {};

    if (!topicOrTitle && !sourceText) {
      res.status(400).json({ error: 'Provide a topic or select a study document.' });
      return;
    }

    const ai = getGeminiClient();
    const typeInstructions: Record<string, string> = {
      detailed: 'Generate comprehensive, structured study notes with # headings, definitions, examples, and clear explanations.',
      revision: 'Generate concise high-yield revision notes with bullet points, key takeaways, and quick memory triggers.',
      summary: 'Generate a well-organized chapter summary preserving the core thesis, progression, and conclusions.',
      formula_sheet: 'Generate an organized formula and theorem sheet listing each formula, symbol definitions, units, and when to apply it.',
      comparison: 'Generate structured comparison notes highlighting similarities, differences, trade-offs, and side-by-side markdown tables.',
    };

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: DEFAULT_TEXT_MODEL,
        contents: `Topic/Title: ${String(topicOrTitle).slice(0, 200)}\nSubject: ${String(subject).slice(0, 100)}\nLanguage: ${String(language).slice(0, 40)}\n\n${sourceText ? `SOURCE MATERIAL:\n${String(sourceText).slice(0, 35000)}` : 'Create thorough original educational notes on this topic.'}`,
        config: {
          systemInstruction: `${typeInstructions[String(noteType)] || typeInstructions.detailed} Use clean Markdown headings (#, ##) and bullet lists. Preserve accuracy.`,
        },
      }),
    );

    res.json({
      content: (response.text || '').trim(),
    });
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. Export Study Notes (PDF, DOCX, TXT)
app.post('/api/notes/export', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { title = 'Study Notes', subject = 'General', content = '', format = 'pdf' } = req.body || {};
    const safeFileName = String(title)
      .replace(/[^a-zA-Z0-9_\- ]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'study_notes';

    if (format === 'txt') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}.txt"`);
      res.send(`${title}\nSubject: ${subject}\nGenerated by EDUVERSE AI\n${'='.repeat(40)}\n\n${content}`);
      return;
    }

    if (format === 'docx') {
      const buf = await generateDocxExport(String(title), String(subject), String(content));
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}.docx"`);
      res.send(buf);
      return;
    }

    const pdfBuf = await generatePdfExport(String(title), String(subject), String(content));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}.pdf"`);
    res.send(pdfBuf);
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 5. Quiz & Exam Generator
app.post('/api/ai/quiz', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      subject = 'General Studies',
      topic = '',
      numQuestions = 5,
      difficulty = 'intermediate',
      questionType = 'mixed',
      sourceText = '',
    } = req.body || {};

    const count = Math.max(1, Math.min(15, Number(numQuestions) || 5));
    const ai = getGeminiClient();

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: DEFAULT_TEXT_MODEL,
        contents: `Generate ${count} high-quality exam questions.
Subject: ${String(subject).slice(0, 100)}
Topic: ${String(topic || subject).slice(0, 120)}
Difficulty: ${String(difficulty).slice(0, 30)}
Question type preference: ${String(questionType).slice(0, 40)} (allowed types: mcq, true_false, short_answer, fill_blank, conceptual, scenario)
${sourceText ? `\nSOURCE MATERIAL:\n${String(sourceText).slice(0, 30000)}` : ''}`,
        config: {
          systemInstruction:
            'Create rigorous educational assessment questions. For mcq, provide exactly 4 options and set correctAnswer to the exact matching option string. For true_false, options are ["True", "False"]. For short_answer/fill_blank/conceptual/scenario, options may be empty array [] and correctAnswer is the concise model answer/key phrase.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    type: { type: Type.STRING },
                    topic: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctAnswer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['id', 'type', 'topic', 'prompt', 'options', 'correctAnswer', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
        },
      }),
    );

    const data = JSON.parse((response.text || '{"questions":[]}').trim());
    res.json({ questions: (data.questions || []).slice(0, count) });
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 6. Flashcards Generator
app.post('/api/ai/flashcards', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { subject = 'General Studies', topic = '', count = 8, sourceText = '', sourceRef = '' } = req.body || {};
    const numCards = Math.max(2, Math.min(20, Number(count) || 8));
    const ai = getGeminiClient();

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: DEFAULT_TEXT_MODEL,
        contents: `Generate ${numCards} spaced-repetition study flashcards for Subject "${String(subject).slice(0, 100)}"${topic ? `, Topic "${String(topic).slice(0, 120)}"` : ''}.
${sourceText ? `\nSOURCE MATERIAL:\n${String(sourceText).slice(0, 30000)}` : ''}`,
        config: {
          systemInstruction:
            'Each flashcard must test one clear concept with a concise question, an accurate answer, a topic tag, difficulty ("easy" | "medium" | "hard"), and sourceRef.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    topic: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    sourceRef: { type: Type.STRING },
                  },
                  required: ['question', 'answer', 'topic', 'difficulty', 'sourceRef'],
                },
              },
            },
            required: ['cards'],
          },
        },
      }),
    );

    const parsed = JSON.parse((response.text || '{"cards":[]}').trim()) as {
      cards?: Array<{ question: string; answer: string; topic: string; difficulty: string; sourceRef: string }>;
    };

    const cards = (parsed.cards || []).slice(0, numCards).map((c) => ({
      question: String(c.question || '').slice(0, 950),
      answer: String(c.answer || '').slice(0, 2400),
      topic: String(c.topic || topic || subject).slice(0, 110),
      difficulty: ['easy', 'medium', 'hard'].includes(c.difficulty) ? c.difficulty : 'medium',
      sourceRef: String(c.sourceRef || sourceRef || subject).slice(0, 190),
    }));

    res.json({ cards });
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 7. Assignment Breakdown & Study Planner Assistant
app.post('/api/ai/assignment-plan', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { title = '', subject = '', dueDate = '', instructions = '' } = req.body || {};
    if (!title) {
      res.status(400).json({ error: 'Assignment title is required.' });
      return;
    }

    const ai = getGeminiClient();
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: DEFAULT_TEXT_MODEL,
        contents: `Break down this academic assignment into clear, actionable original-work milestones and explain any requirements clearly.
Title: ${String(title).slice(0, 200)}
Subject: ${String(subject).slice(0, 100)}
Due Date: ${String(dueDate).slice(0, 40)}
Instructions: ${String(instructions).slice(0, 4000)}`,
        config: {
          systemInstruction:
            'Help the student organize their own original academic work ethically. Do not write the submission for them; provide milestone steps, estimated durations, and an explanation of the instructions.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              guidance: { type: Type.STRING },
              subtasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    estimatedMinutes: { type: Type.NUMBER },
                  },
                  required: ['title', 'estimatedMinutes'],
                },
              },
            },
            required: ['guidance', 'subtasks'],
          },
        },
      }),
    );

    const parsed = JSON.parse((response.text || '{}').trim());
    res.json({
      guidance: parsed.guidance || '',
      subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks.slice(0, 15) : [],
    });
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 8. Research Assistant (with optional Google Search Grounding for real academic sources)
app.post('/api/ai/research', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      topic = '',
      researchQuestion = '',
      paperText = '',
      discoverExternal = true,
    } = req.body || {};

    if (!topic && !researchQuestion && !paperText) {
      res.status(400).json({ error: 'Provide a research topic, question, or uploaded paper text.' });
      return;
    }

    const ai = getGeminiClient();
    const useSearch = Boolean(discoverExternal) && !paperText;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: DEFAULT_TEXT_MODEL,
        contents: `Conduct an academic research analysis.
Topic: ${String(topic).slice(0, 200)}
Research Question: ${String(researchQuestion).slice(0, 500)}
${paperText ? `\nUPLOADED PAPER TEXT:\n${String(paperText).slice(0, 35000)}` : ''}

Provide clearly labeled sections:
1. Summary & Core Thesis
2. Refined Research Questions (AI-Suggested)
3. Research Gaps & Open Questions
4. Recommended Methodology Approaches
5. Structured Research Paper Outline
${useSearch ? '6. Credible External Academic Sources (only cite sources actually returned by Google Search grounding; do not invent DOIs or papers)' : ''}`,
        config: {
          systemInstruction:
            'You are an academic research assistant. Clearly distinguish between facts directly from the uploaded paper or retrieved search sources versus AI-generated suggestions. NEVER fabricate papers, authors, DOI numbers, citations, or research findings.',
          tools: useSearch ? [{ googleSearch: {} }] : undefined,
        },
      }),
    );

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = groundingChunks
      .filter((c) => c.web?.uri)
      .map((c) => ({
        title: String(c.web?.title || c.web?.uri || 'Academic Source').slice(0, 160),
        url: String(c.web?.uri || '').slice(0, 400),
      }))
      .slice(0, 12);

    res.json({
      analysis: (response.text || '').trim(),
      sources,
    });
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 9. Global Scholarship Finder (Strictly grounded via Google Search)
app.post('/api/ai/scholarships', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      query = '',
      country = '',
      educationLevel = '',
      fieldOfStudy = '',
      fundingType = '',
    } = req.body || {};

    const ai = getGeminiClient();
    const searchPrompt = `Search for real, official international scholarships matching:
Keywords: ${String(query).slice(0, 150) || 'international student scholarships'}
Destination Country: ${String(country).slice(0, 80) || 'Any'}
Education Level: ${String(educationLevel).slice(0, 60) || 'Any'}
Field of Study: ${String(fieldOfStudy).slice(0, 80) || 'Any'}
Funding Type: ${String(fundingType).slice(0, 60) || 'Any'}

For each scholarship found in verified search results, provide:
- Official Name
- Funding Provider / University
- Country
- Eligibility Criteria
- Funding Details
- Application Deadline (write "Verify on official portal" if not explicitly confirmed in search results)
- Required Documents
- Official Application URL (only exact URLs from search results)
- Verification note: mark clearly if any detail could not be verified. Never invent deadlines or funding amounts.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: DEFAULT_TEXT_MODEL,
        contents: searchPrompt,
        config: {
          systemInstruction:
            'You are a global scholarship advisor. Use Google Search to locate real official scholarship portals. Never fabricate availability, deadlines, funding amounts, or URLs. If a detail is uncertain, explicitly state "Unverified — check official portal".',
          tools: [{ googleSearch: {} }],
        },
      }),
    );

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const verifiedLinks = groundingChunks
      .filter((c) => c.web?.uri)
      .map((c) => ({
        title: String(c.web?.title || 'Official Source').slice(0, 160),
        url: String(c.web?.uri || '').slice(0, 400),
      }))
      .slice(0, 10);

    // Second structured pass strictly parsing ONLY from the grounded response + verified links
    const structResp = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: DEFAULT_TEXT_MODEL,
        contents: `Convert this grounded scholarship search summary into a structured array. Use ONLY the verified URLs listed below when assigning officialUrl; if none matches closely, leave officialUrl empty and set verifiedStatus to "unverified".\n\nVERIFIED LINKS:\n${JSON.stringify(verifiedLinks)}\n\nSUMMARY:\n${(response.text || '').slice(0, 18000)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scholarships: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    provider: { type: Type.STRING },
                    country: { type: Type.STRING },
                    educationLevel: { type: Type.STRING },
                    fieldOfStudy: { type: Type.STRING },
                    fundingType: { type: Type.STRING },
                    fundingDetails: { type: Type.STRING },
                    eligibility: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    requiredDocuments: { type: Type.ARRAY, items: { type: Type.STRING } },
                    officialUrl: { type: Type.STRING },
                    verifiedStatus: { type: Type.STRING },
                  },
                  required: ['name', 'provider', 'country', 'fundingDetails', 'eligibility', 'deadline', 'verifiedStatus'],
                },
              },
            },
            required: ['scholarships'],
          },
        },
      }),
    );

    const parsed = JSON.parse((structResp.text || '{"scholarships":[]}').trim());
    const today = new Date().toISOString().slice(0, 10);
    const scholarships = (parsed.scholarships || []).slice(0, 8).map((s: Record<string, unknown>) => ({
      name: String(s.name || 'Scholarship Opportunity').slice(0, 190),
      provider: String(s.provider || 'Official Provider').slice(0, 150),
      country: String(s.country || country || 'Global').slice(0, 75),
      educationLevel: String(s.educationLevel || educationLevel || 'Undergraduate / Graduate').slice(0, 75),
      fieldOfStudy: String(s.fieldOfStudy || fieldOfStudy || 'All Fields').slice(0, 110),
      fundingType: String(s.fundingType || fundingType || 'Merit / Need-Based').slice(0, 75),
      fundingDetails: String(s.fundingDetails || 'See official portal for current award coverage.').slice(0, 580),
      eligibility: String(s.eligibility || 'Verify eligibility criteria on official portal.').slice(0, 950),
      deadline: String(s.deadline || 'Verify on official portal').slice(0, 75),
      requiredDocuments: Array.isArray(s.requiredDocuments)
        ? s.requiredDocuments.slice(0, 12).map((d) => String(d).slice(0, 100))
        : ['Academic Transcripts', 'Statement of Purpose', 'Letters of Recommendation'],
      officialUrl: typeof s.officialUrl === 'string' && s.officialUrl.startsWith('http') ? s.officialUrl.slice(0, 480) : '',
      verifiedStatus:
        s.verifiedStatus === 'verified_source' && typeof s.officialUrl === 'string' && s.officialUrl.startsWith('http')
          ? 'verified_source'
          : 'unverified',
      lastVerifiedDate: today,
    }));

    res.json({
      scholarships,
      verifiedLinks,
      rawBrief: (response.text || '').trim(),
    });
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 10. Career Guidance & Skill Path Generator
app.post('/api/ai/career-skill', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      mode = 'career_roadmap',
      target = '',
      category = '',
      currentLevel = 'beginner',
      interests = '',
    } = req.body || {};

    if (!target && !category) {
      res.status(400).json({ error: 'Specify a career role, skill category, or learning goal.' });
      return;
    }

    const ai = getGeminiClient();
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: DEFAULT_TEXT_MODEL,
        contents: `Generate a structured ${mode === 'skill_path' ? 'Skill Development Learning Path' : 'Career Exploration & Interview Roadmap'}.
Target Role / Skill: ${String(target || category).slice(0, 160)}
Category: ${String(category).slice(0, 80)}
Current Level: ${String(currentLevel).slice(0, 40)}
Student Interests & Background: ${String(interests).slice(0, 500)}

Include:
- Clear summary (explicitly note that career suggestions are educational guidance, not employment or salary guarantees)
- 5-7 progressive milestones (Beginner to Advanced, with concrete projects/exercises)
- Legitimate open educational resource providers (e.g., MIT OpenCourseWare, MDN Web Docs, Khan Academy, freeCodeCamp, Coursera, official documentation).`,
        config: {
          systemInstruction:
            'Provide structured, realistic career and skill development guidance. Do not guarantee jobs or salaries. Identify external educational providers clearly.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              milestones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    stage: { type: Type.STRING },
                    description: { type: Type.STRING },
                    projectIdea: { type: Type.STRING },
                  },
                  required: ['id', 'title', 'stage', 'description', 'projectIdea'],
                },
              },
              resources: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    provider: { type: Type.STRING },
                    url: { type: Type.STRING },
                  },
                  required: ['title', 'provider', 'url'],
                },
              },
            },
            required: ['title', 'summary', 'milestones', 'resources'],
          },
        },
      }),
    );

    const parsed = JSON.parse((response.text || '{}').trim());
    res.json({
      title: String(parsed.title || target || category).slice(0, 180),
      summary: String(parsed.summary || '').slice(0, 5500),
      milestones: Array.isArray(parsed.milestones) ? parsed.milestones.slice(0, 15) : [],
      resources: Array.isArray(parsed.resources) ? parsed.resources.slice(0, 12) : [],
    });
  } catch (err) {
    const formatted = formatGeminiHttpError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Vite / Static serving setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'File exceeds the 15 MB upload limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Unexpected server error.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EDUVERSE AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

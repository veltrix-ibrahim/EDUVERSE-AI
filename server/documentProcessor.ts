import mammoth from 'mammoth';
import JSZip from 'jszip';
import { Type } from '@google/genai';
import { DEFAULT_TEXT_MODEL, getGeminiClient, withGeminiRetry } from './aiClient.ts';

export interface ProcessedDocumentResult {
  extractedText: string;
  extractionStatus: 'complete' | 'partial' | 'failed';
  extractionNote: string;
  subject: string;
  topics: string[];
  subtopics: string[];
  definitions: string[];
  formulas: string[];
  keyPoints: string[];
  summary: string;
}

const MAX_EXTRACTED_CHARS = 110000;

async function extractPdfText(buffer: Buffer): Promise<{ text: string; pages: number; partial: boolean }> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });
  const doc = await loadingTask.promise;
  const pageCount = doc.numPages;
  const maxPagesToRead = Math.min(pageCount, 80);
  const chunks: string[] = [];

  for (let i = 1; i <= maxPagesToRead; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) {
      chunks.push(`[Page ${i}] ${pageText}`);
    }
  }

  return {
    text: chunks.join('\n\n'),
    pages: pageCount,
    partial: pageCount > maxPagesToRead,
  };
}

async function extractPptxText(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const numB = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return numA - numB;
    });

  const slideTexts: string[] = [];
  for (let i = 0; i < slideFiles.length; i++) {
    const xml = await zip.files[slideFiles[i]].async('text');
    const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) =>
      m[1]
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'"),
    );
    const line = matches.join(' ').replace(/\s+/g, ' ').trim();
    if (line) {
      slideTexts.push(`[Slide ${i + 1}] ${line}`);
    }
  }
  return slideTexts.join('\n\n');
}

async function ocrWithGemini(buffer: Buffer, mimeType: string, fileName: string): Promise<string> {
  const ai = getGeminiClient();
  const base64Data = buffer.toString('base64');
  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: DEFAULT_TEXT_MODEL,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          {
            text: `Extract all readable educational text, headings, tables, definitions, and mathematical formulas faithfully from "${fileName}". Preserve original meaning and structure. If parts are illegible, explicitly note "[Illegible section]". Return plain structured text only.`,
          },
        ],
      },
    }),
  );
  return (response.text || '').trim();
}

export async function processUploadedDocument(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
): Promise<ProcessedDocumentResult> {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  let extractedText = '';
  let extractionStatus: 'complete' | 'partial' | 'failed' = 'complete';
  let extractionNote = 'All readable content extracted successfully.';

  try {
    if (ext === 'txt' || ext === 'md' || mimeType === 'text/plain') {
      extractedText = buffer.toString('utf-8').trim();
    } else if (ext === 'docx' || mimeType.includes('wordprocessingml')) {
      const result = await mammoth.extractRawText({ buffer });
      extractedText = (result.value || '').trim();
      if (result.messages?.length > 0 && extractedText.length < 30) {
        extractionStatus = 'partial';
        extractionNote = 'Some embedded non-text objects in the DOCX could not be extracted.';
      }
    } else if (ext === 'pptx' || mimeType.includes('presentationml')) {
      extractedText = await extractPptxText(buffer);
      if (!extractedText) {
        extractionStatus = 'partial';
        extractionNote = 'Slides contained primarily images or speaker shapes with minimal selectable text.';
      }
    } else if (ext === 'pdf' || mimeType === 'application/pdf') {
      const pdfResult = await extractPdfText(buffer);
      extractedText = pdfResult.text;
      if (pdfResult.partial) {
        extractionStatus = 'partial';
        extractionNote = `Extracted first 80 of ${pdfResult.pages} pages for optimal processing.`;
      }
      if (extractedText.length < 60 && buffer.length <= 10 * 1024 * 1024) {
        // Fallback to Gemini OCR for scanned PDFs
        const ocrText = await ocrWithGemini(buffer, 'application/pdf', fileName);
        if (ocrText.length > extractedText.length) {
          extractedText = ocrText;
          extractionStatus = 'partial';
          extractionNote = 'Scanned PDF detected; extracted text via OCR. Please verify critical formulas.';
        }
      }
    } else if (['png', 'jpg', 'jpeg'].includes(ext) || mimeType.startsWith('image/')) {
      const normalizedMime = ext === 'png' ? 'image/png' : 'image/jpeg';
      extractedText = await ocrWithGemini(buffer, normalizedMime, fileName);
      extractionNote = 'Text and equations extracted from image via OCR.';
    } else {
      throw new Error(`Unsupported file format ".${ext}". Supported: PDF, DOCX, PPTX, TXT, PNG, JPG, JPEG.`);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Extraction failed.';
    return {
      extractedText: '',
      extractionStatus: 'failed',
      extractionNote: msg.slice(0, 480),
      subject: 'General Studies',
      topics: [],
      subtopics: [],
      definitions: [],
      formulas: [],
      keyPoints: [],
      summary: `Document extraction could not complete: ${msg}`,
    };
  }

  if (!extractedText || extractedText.trim().length < 10) {
    return {
      extractedText: extractedText.slice(0, MAX_EXTRACTED_CHARS),
      extractionStatus: 'failed',
      extractionNote: 'No readable text or OCR content was found in this file.',
      subject: 'General Studies',
      topics: [],
      subtopics: [],
      definitions: [],
      formulas: [],
      keyPoints: [],
      summary: 'Unable to extract readable text from the uploaded document. Try uploading a clearer scan or text-based file.',
    };
  }

  const trimmedForAi = extractedText.slice(0, 45000);
  const ai = getGeminiClient();

  const analysisResp = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: DEFAULT_TEXT_MODEL,
      contents: `Analyze the following educational material from "${fileName}" and extract accurate structured study intelligence. Preserve original meaning and never invent facts not present in the text.\n\nCONTENT:\n${trimmedForAi}`,
      config: {
        systemInstruction:
          'You are an academic document intelligence engine. Extract main subject, topics, subtopics, key definitions, formulas (if any), key study points, and a faithful executive summary strictly grounded in the provided document text.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            topics: { type: Type.ARRAY, items: { type: Type.STRING } },
            subtopics: { type: Type.ARRAY, items: { type: Type.STRING } },
            definitions: { type: Type.ARRAY, items: { type: Type.STRING } },
            formulas: { type: Type.ARRAY, items: { type: Type.STRING } },
            keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
            summary: { type: Type.STRING },
          },
          required: ['subject', 'topics', 'subtopics', 'definitions', 'formulas', 'keyPoints', 'summary'],
        },
      },
    }),
  );

  let parsed: {
    subject?: string;
    topics?: string[];
    subtopics?: string[];
    definitions?: string[];
    formulas?: string[];
    keyPoints?: string[];
    summary?: string;
  } = {};

  try {
    parsed = JSON.parse((analysisResp.text || '{}').trim());
  } catch {
    parsed = {
      subject: 'General Studies',
      summary: (analysisResp.text || '').slice(0, 3000),
    };
  }

  return {
    extractedText: extractedText.slice(0, MAX_EXTRACTED_CHARS),
    extractionStatus,
    extractionNote: extractionNote.slice(0, 480),
    subject: (parsed.subject || 'General Studies').slice(0, 100),
    topics: (parsed.topics || []).slice(0, 20).map((s) => String(s).slice(0, 140)),
    subtopics: (parsed.subtopics || []).slice(0, 30).map((s) => String(s).slice(0, 140)),
    definitions: (parsed.definitions || []).slice(0, 30).map((s) => String(s).slice(0, 350)),
    formulas: (parsed.formulas || []).slice(0, 30).map((s) => String(s).slice(0, 240)),
    keyPoints: (parsed.keyPoints || []).slice(0, 30).map((s) => String(s).slice(0, 350)),
    summary: (parsed.summary || '').slice(0, 14500),
  };
}

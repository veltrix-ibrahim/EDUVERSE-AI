# EDUVERSE AI — Complete Global Student Ecosystem

Built by **VELTRIX-AETHER**.  
Tagline: *"Your Entire Educational World, In One Place."*

## Architecture Overview
- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (dual Light & Dark themes), Framer Motion (`motion/react`), Lucide Icons.
- **Backend (`server.ts`)**: Express server on port `3000` with Firebase ID token verification (`firebase-admin/auth`), rate limiting, multipart file extraction (`pdfjs-dist`, `mammoth`, `jszip`, Gemini multimodal OCR), Google Gemini API (`@google/genai`, `gemini-4-hydrogen`), Google Search grounding for Research & Global Scholarships, and real `.pdf` / `.docx` / `.txt` export (`pdf-lib`, `docx`).
- **Database & Auth**: Firebase Authentication (Google Sign-In + Email/Password with Email Verification & Reset) and Cloud Firestore (`firebase-applet-config.json`) secured by `firestore.rules`.

## Environment Setup
1. Copy `.env.example` values into your environment / AI Studio **Settings > Secrets**:
   - `GEMINI_API_KEY`: Server-side Gemini API key (never exposed to browser code).
   - `APP_URL`: Deployed or preview application URL.
2. Firebase Authentication:
   - **Google Sign-In** is pre-provisioned in `firebase-applet-config.json`.
   - To enable **Email/Password Registration & Login**, open Firebase Console → Authentication → Sign-in method → enable **Email/Password**.
3. Install dependencies and run:
   - `npm install`
   - `npm run dev` (starts Express + Vite middleware on port 3000)

## Production Build & Deployment
1. Build the client bundle:
   ```bash
   npm run build
   ```
2. Start the production server (`NODE_ENV=production`):
   ```bash
   NODE_ENV=production npx tsx server.ts
   ```
3. Deploy updated Firestore security rules:
   - Validate with `npx eslint firestore.rules` and deploy via Firebase CLI (`firebase deploy --only firestore:rules`) or AI Studio `DeployRules`.

## Verification & Testing Checklist
- **Security Rules Linting**: `npx eslint firestore.rules` (0 errors/warnings) + Dirty Dozen matrix in `firestore.rules.test.ts` and `security_spec.md`.
- **Type Check & Build**: `npm run lint` (`tsc --noEmit`) and `npm run build` (`vite build`).
- **Functional Flows**:
  - Sign in via Google or verified Email/Password → complete or skip Onboarding → verify Dashboard reads real Firestore collections.
  - Upload PDF, DOCX, PPTX, TXT, or PNG/JPG in Document Intelligence → verify extraction status and summary → ask AI Tutor with attached document.
  - Generate Smart Notes → edit and export `.pdf`, `.docx`, and `.txt`.
  - Run Quiz in Practice and Assessment modes → verify answers remain hidden in Assessment mode until submit and weak topics are saved.
  - Study Flashcards → test flip, shuffle, and SM-2 rating updates.
  - Add assignments/exams in Planner → run AI milestone breakdown and check Calendar/Weekly views.
  - Run Research synthesis and Scholarship search → verify grounded external links and explicit verified/unverified labels.
  - Create Study Community room, post thread, test report & user block safety controls, and check Learning Analytics & Admin Console.

import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const EDUCATION_LEVELS = [
  'High School / O-Levels',
  'A-Levels / Intermediate',
  'Undergraduate',
  'Graduate / Master’s',
  'Doctoral / PhD',
  'Self-Directed Learner',
];

const LANGUAGES = ['English', 'Urdu', 'Roman Urdu', 'Hindi', 'Arabic', 'Spanish', 'French'];

const LEARNING_PREFS = [
  'Step-by-step explanations',
  'Visual & real-world analogies',
  'Practice quizzes & active recall',
  'Concise revision sheets',
  'Research & citation workflows',
];

const INTERESTS = [
  'Computer Science & AI',
  'Mathematics & Statistics',
  'Physics & Engineering',
  'Biology & Medicine',
  'Business & Economics',
  'Humanities & Law',
  'Global Scholarships',
];

export function OnboardingView() {
  const { profile, saveUserProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [country, setCountry] = useState(profile?.country || '');
  const [preferredLanguage, setPreferredLanguage] = useState(profile?.preferredLanguage || 'English');
  const [educationLevel, setEducationLevel] = useState(profile?.educationLevel || 'Undergraduate');
  const [fieldOfStudy, setFieldOfStudy] = useState(profile?.fieldOfStudy || '');
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [learningPreferences, setLearningPreferences] = useState<string[]>(profile?.learningPreferences || []);
  const [academicInterests, setAcademicInterests] = useState<string[]>(profile?.academicInterests || []);
  const [saving, setSaving] = useState(false);

  const toggleItem = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, val: string) => {
    setList(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

  const handleComplete = async (skipOptional = false) => {
    setSaving(true);
    try {
      await saveUserProfile({
        displayName: displayName.trim() || profile?.displayName || 'Student',
        country: skipOptional ? '' : country,
        preferredLanguage,
        educationLevel: skipOptional ? '' : educationLevel,
        fieldOfStudy: skipOptional ? '' : fieldOfStudy,
        institution: skipOptional ? '' : institution,
        learningPreferences: skipOptional ? [] : learningPreferences,
        academicInterests: skipOptional ? [] : academicInterests,
        onboardingCompleted: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B16] flex items-center justify-center p-6">
      <div className="max-w-2xl w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-7 lg:p-9 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Personalize EDUVERSE AI</p>
            <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white mt-1">
              Set up your learning profile
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Share only what helps tailor explanations, scholarship filters, and study tools. You can update or skip any optional field.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleComplete(true)}
            className="text-xs font-medium text-slate-500 hover:text-indigo-500 cursor-pointer whitespace-nowrap"
          >
            Skip optional questions
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Display Name</label>
            <input
              type="text"
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Country</label>
            <input
              type="text"
              maxLength={80}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g., Pakistan, United Kingdom, Canada"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Preferred Language</label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Education Level</label>
            <select
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            >
              {EDUCATION_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Field of Study</label>
            <input
              type="text"
              maxLength={100}
              value={fieldOfStudy}
              onChange={(e) => setFieldOfStudy(e.target.value)}
              placeholder="e.g., Computer Science, Medicine"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Institution (Optional)
            </label>
            <input
              type="text"
              maxLength={120}
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="School or University"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Learning Preferences</p>
          <div className="flex flex-wrap gap-2">
            {LEARNING_PREFS.map((pref) => {
              const active = learningPreferences.includes(pref);
              return (
                <button
                  key={pref}
                  type="button"
                  onClick={() => toggleItem(learningPreferences, setLearningPreferences, pref)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                  {pref}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Academic Interests</p>
          <div className="flex flex-wrap gap-2">
            {INTERESTS.map((interest) => {
              const active = academicInterests.includes(interest);
              return (
                <button
                  key={interest}
                  type="button"
                  onClick={() => toggleItem(academicInterests, setAcademicInterests, interest)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleComplete(false)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving profile...' : 'Enter EDUVERSE Workspace'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

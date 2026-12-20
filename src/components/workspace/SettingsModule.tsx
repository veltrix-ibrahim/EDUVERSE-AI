import React, { useState } from 'react';
import { Check, Moon, Save, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { AccessibilitySettings, NotificationPreferences } from '../../types/eduverse';

export function SettingsModule() {
  const { profile, theme, setTheme, saveUserProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [country, setCountry] = useState(profile?.country || '');
  const [preferredLanguage, setPreferredLanguage] = useState(profile?.preferredLanguage || 'English');
  const [educationLevel, setEducationLevel] = useState(profile?.educationLevel || '');
  const [fieldOfStudy, setFieldOfStudy] = useState(profile?.fieldOfStudy || '');
  const [institution, setInstitution] = useState(profile?.institution || '');

  const [acc, setAcc] = useState<AccessibilitySettings>(
    profile?.accessibility || { fontSize: 'md', highContrast: false, simpleLanguage: false, ttsEnabled: true },
  );
  const [notif, setNotif] = useState<NotificationPreferences>(
    profile?.notifications || { deadlines: true, exams: true, revisions: true, scholarships: true },
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await saveUserProfile({
        displayName,
        country,
        preferredLanguage,
        educationLevel,
        fieldOfStudy,
        institution,
        accessibility: acc,
        notifications: notif,
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
          Settings, Accessibility & Account
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Configure your profile, reading accessibility, reminders, theme, and subscription tier.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">Student Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Preferred Language</label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              >
                {['English', 'Urdu', 'Roman Urdu', 'Hindi', 'Arabic', 'Spanish', 'French'].map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Education Level</label>
              <input
                type="text"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Field of Study</label>
              <input
                type="text"
                value={fieldOfStudy}
                onChange={(e) => setFieldOfStudy(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Institution</label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
            Accessibility & Reading Preferences
          </h2>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Interface Theme</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Switch between Dark Navy and Light Daylight modes</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                  theme === 'dark' ? 'border-indigo-500 bg-indigo-500/15 text-indigo-400' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <Moon className="w-3.5 h-3.5" /> Dark
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                  theme === 'light' ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <Sun className="w-3.5 h-3.5" /> Light
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Text Size</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Adjust global reading scale</p>
            </div>
            <div className="flex items-center gap-1.5">
              {(['sm', 'md', 'lg', 'xl'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setAcc({ ...acc, fontSize: sz })}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium uppercase cursor-pointer ${
                    acc.fontSize === sz
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {[
              { key: 'highContrast', label: 'High-Contrast Mode' },
              { key: 'simpleLanguage', label: 'Simple-Language AI Mode' },
              { key: 'ttsEnabled', label: 'Text-to-Speech Controls' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(acc[item.key as keyof AccessibilitySettings])}
                  onChange={(e) => setAcc({ ...acc, [item.key]: e.target.checked })}
                />
                {item.label}
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
            Notifications & Reminders
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { key: 'deadlines', label: 'Assignment Deadlines' },
              { key: 'exams', label: 'Upcoming Exams' },
              { key: 'revisions', label: 'Flashcard Revisions' },
              { key: 'scholarships', label: 'Scholarship Deadlines' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={notif[item.key as keyof NotificationPreferences]}
                  onChange={(e) => setNotif({ ...notif, [item.key]: e.target.checked })}
                />
                {item.label}
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-2">
          <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
            Current Plan: <span className="uppercase text-indigo-600 dark:text-indigo-400">{profile?.plan || 'free'}</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            EDUVERSE AI keeps core learning accessible for all students. Pro and Institution tiers activate only when
            payment provider credentials are configured by your administrator, or via sponsored access grants.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <Check className="w-4 h-4" /> Preferences saved
            </span>
          )}
        </div>
      </form>
    </div>
  );
}

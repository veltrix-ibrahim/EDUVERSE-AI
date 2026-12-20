import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, makeSafeId, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  type AccessibilitySettings,
  type NotificationPreferences,
  type ThemeMode,
  type UserProfile,
} from '../types/eduverse';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  logout: () => Promise<void>;
  saveUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
  logStudySession: (module: string, subject: string, durationMinutes: number, summary: string) => Promise<void>;
  isAdminUser: boolean;
}

const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  fontSize: 'md',
  highContrast: false,
  simpleLanguage: false,
  ttsEnabled: true,
};

const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  deadlines: true,
  exams: true,
  revisions: true,
  scholarships: true,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('eduverse_theme') : null;
    return saved === 'light' ? 'light' : 'dark';
  });

  // Sync Tailwind v4 `.dark` and accessibility classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('eduverse_theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    const acc = profile?.accessibility || DEFAULT_ACCESSIBILITY;
    if (acc.highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }
    const fontSizeMap: Record<AccessibilitySettings['fontSize'], string> = {
      sm: '15px',
      md: '16px',
      lg: '17.5px',
      xl: '19px',
    };
    root.style.fontSize = fontSizeMap[acc.fontSize || 'md'];
  }, [profile?.accessibility]);

  const loadOrCreateProfile = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      setIsAdminUser(false);
      return;
    }

    setProfileLoading(true);
    const userPath = `users/${firebaseUser.uid}`;
    try {
      const ref = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(ref);

      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        if (data.theme === 'light' || data.theme === 'dark') {
          setThemeState(data.theme);
        }
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid)).catch(() => null);
        const isBootstrapped = firebaseUser.email === 'ibrahimiyun@gmail.com' && firebaseUser.emailVerified;
        setIsAdminUser(Boolean(isBootstrapped || adminSnap?.exists() || data.role === 'admin'));
      } else {
        const initialProfile: UserProfile = {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || 'student@eduverse.app').slice(0, 200),
          displayName: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Student').slice(
            0,
            BLUEPRINT_LIMITS.DISPLAY_NAME_MAX,
          ),
          country: '',
          preferredLanguage: 'English',
          educationLevel: '',
          fieldOfStudy: '',
          institution: '',
          learningPreferences: [],
          academicInterests: [],
          plan: 'free',
          role: 'student',
          onboardingCompleted: false,
          theme,
          accessibility: DEFAULT_ACCESSIBILITY,
          notifications: DEFAULT_NOTIFICATIONS,
          studyStreakDays: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(ref, initialProfile);
        setProfile(initialProfile);
        const isBootstrapped = firebaseUser.email === 'ibrahimiyun@gmail.com' && firebaseUser.emailVerified;
        setIsAdminUser(Boolean(isBootstrapped));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    } finally {
      setProfileLoading(false);
    }
  }, [theme]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        await loadOrCreateProfile(nextUser);
      } else {
        setProfile(null);
        setIsAdminUser(false);
      }
    });
    return unsub;
  }, [loadOrCreateProfile]);

  const setTheme = useCallback(
    (next: ThemeMode) => {
      setThemeState(next);
      if (user?.emailVerified && profile) {
        updateDoc(doc(db, 'users', user.uid), {
          theme: next,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        setProfile((prev) => (prev ? { ...prev, theme: next } : prev));
      }
    },
    [user, profile],
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (email: string, password: string, displayName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 100) });
    }
    await sendEmailVerification(cred.user);
  };

  const sendResetEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const refreshAuthUser = async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    setUser({ ...refreshed } as User);
    if (refreshed.emailVerified) {
      await loadOrCreateProfile(refreshed);
      return true;
    }
    return false;
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdminUser(false);
  };

  const saveUserProfile = async (patch: Partial<UserProfile>) => {
    if (!user) return;
    const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof patch.displayName === 'string') {
      sanitized.displayName = patch.displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Student';
    }
    if (typeof patch.country === 'string') sanitized.country = patch.country.trim().slice(0, BLUEPRINT_LIMITS.COUNTRY_MAX);
    if (typeof patch.preferredLanguage === 'string')
      sanitized.preferredLanguage = patch.preferredLanguage.trim().slice(0, BLUEPRINT_LIMITS.LANGUAGE_MAX);
    if (typeof patch.educationLevel === 'string')
      sanitized.educationLevel = patch.educationLevel.trim().slice(0, BLUEPRINT_LIMITS.EDUCATION_LEVEL_MAX);
    if (typeof patch.fieldOfStudy === 'string')
      sanitized.fieldOfStudy = patch.fieldOfStudy.trim().slice(0, BLUEPRINT_LIMITS.FIELD_OF_STUDY_MAX);
    if (typeof patch.institution === 'string')
      sanitized.institution = patch.institution.trim().slice(0, BLUEPRINT_LIMITS.INSTITUTION_MAX);
    if (Array.isArray(patch.learningPreferences))
      sanitized.learningPreferences = patch.learningPreferences.slice(0, 10).map((s) => String(s).slice(0, 60));
    if (Array.isArray(patch.academicInterests))
      sanitized.academicInterests = patch.academicInterests.slice(0, 12).map((s) => String(s).slice(0, 60));
    if (typeof patch.onboardingCompleted === 'boolean') sanitized.onboardingCompleted = patch.onboardingCompleted;
    if (patch.theme === 'dark' || patch.theme === 'light') sanitized.theme = patch.theme;
    if (patch.accessibility) sanitized.accessibility = patch.accessibility;
    if (patch.notifications) sanitized.notifications = patch.notifications;

    try {
      await updateDoc(doc(db, 'users', user.uid), sanitized);
      setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const logStudySession = useCallback(
    async (moduleName: string, subject: string, durationMinutes: number, summary: string) => {
      if (!user || !user.emailVerified) return;
      const sessionId = makeSafeId('ses');
      try {
        await setDoc(doc(db, 'studySessions', sessionId), {
          id: sessionId,
          ownerId: user.uid,
          module: moduleName.slice(0, 60),
          subject: (subject || 'General').slice(0, 100),
          durationMinutes: Math.max(1, Math.min(600, Math.round(durationMinutes))),
          summary: summary.slice(0, 290),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking telemetry log
      }
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        profileLoading,
        theme,
        setTheme,
        toggleTheme,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendResetEmail,
        resendVerificationEmail,
        refreshAuthUser,
        logout,
        saveUserProfile,
        logStudySession,
        isAdminUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

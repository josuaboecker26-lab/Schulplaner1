
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getToken, setToken, type Profile } from './api';

type AuthContextType = {
  session: { user: Profile } | null;
  user: Profile | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string, role: 'teacher' | 'student') => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { setLoading(false); return; }
    api.me()
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  async function signUp(email: string, password: string, fullName: string, role: 'teacher' | 'student') {
    try { setUser(await api.register(email, password, fullName, role)); return { error: null }; }
    catch (e) { return { error: e instanceof Error ? e.message : 'Registrierung fehlgeschlagen.' }; }
  }

  async function signIn(email: string, password: string) {
    try { setUser(await api.login(email, password)); return { error: null }; }
    catch (e) { return { error: e instanceof Error ? e.message : 'Anmeldung fehlgeschlagen.' }; }
  }

  async function signOut() {
    api.logout();
    setUser(null);
  }

  const session = user ? { user } : null;
  return (
    <AuthContext.Provider value={{ session, user, profile: user, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

import { useState } from 'react';
import { GraduationCap, User as UserIcon, Lock, Mail, ArrowLeft, BookOpen } from 'lucide-react';
import { useAuth } from '@/lib/auth';

export default function AuthPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'select' | 'login' | 'signup'>('select');
  const [role, setRole] = useState<'teacher' | 'student'>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function pickRole(r: 'teacher' | 'student') {
    setRole(r);
    setMode('login');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    if (mode === 'signup') {
      if (password.length < 6) {
        setError('Passwort muss mindestens 6 Zeichen lang sein.');
        setBusy(false);
        return;
      }
      const { error } = await signUp(email, password, fullName, role);
      if (error) setError(error);
    } else {
      const { error } = await signIn(email, password);
      if (error) setError(error);
    }
    setBusy(false);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-emerald-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white rounded-2xl shadow-sm mb-4">
            <BookOpen className="w-8 h-8 text-sky-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">SchulPlaner</h1>
          <p className="text-gray-500 mt-2">Termine und Noten einfach verwalten</p>
        </div>

        {mode === 'select' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-800 text-center">Wer bist du?</h2>
            <button
              onClick={() => pickRole('teacher')}
              className="w-full flex items-center gap-4 p-5 rounded-xl border-2 border-gray-100 hover:border-sky-400 hover:bg-sky-50 transition-all group"
            >
              <div className="w-12 h-12 bg-sky-100 rounded-xl flex items-center justify-center group-hover:bg-sky-200 transition-colors">
                <GraduationCap className="w-6 h-6 text-sky-600" />
              </div>
              <div className="text-left">
                <p className="font-semibold text-gray-900">Lehrer / Lehrerin</p>
              </div>
            </button>
            <button
              onClick={() => pickRole('student')}
              className="w-full flex items-center gap-4 p-5 rounded-xl border-2 border-gray-100 hover:border-emerald-400 hover:bg-emerald-50 transition-all group"
            >
              <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
                <UserIcon className="w-6 h-6 text-emerald-600" />
              </div>
              <div className="text-left">
                <p className="font-semibold text-gray-900">Schüler / Schülerin</p>
              </div>
            </button>
          </div>
        )}

        {mode !== 'select' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <button
              onClick={() => {
                setMode('select');
                setError(null);
                setEmail('');
                setPassword('');
                setFullName('');
              }}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-4"
            >
              <ArrowLeft className="w-4 h-4" /> Zurück
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                  role === 'teacher' ? 'bg-sky-100' : 'bg-emerald-100'
                }`}
              >
                {role === 'teacher' ? (
                  <GraduationCap className="w-5 h-5 text-sky-600" />
                ) : (
                  <UserIcon className="w-5 h-5 text-emerald-600" />
                )}
              </div>
              <div>
                <p className="font-semibold text-gray-900">
                  {role === 'teacher' ? 'Lehrer-Konto' : 'Schüler-Konto'}
                </p>
                <p className="text-sm text-gray-500">
                  {mode === 'login' ? 'Anmelden' : 'Neues Konto erstellen'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      placeholder="Dein vollständiger Name"
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none transition-all text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">E-Mail</label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="name@schule.de"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none transition-all text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Passwort</label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none transition-all text-sm"
                  />
                </div>
              </div>

              {error && (
                <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg p-3">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className={`w-full py-2.5 rounded-lg font-medium text-white transition-all disabled:opacity-50 ${
                  role === 'teacher'
                    ? 'bg-sky-600 hover:bg-sky-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {busy ? 'Wird verarbeitet...' : mode === 'login' ? 'Anmelden' : 'Konto erstellen'}
              </button>
            </form>

            <p className="text-center text-sm text-gray-500 mt-4">
              {mode === 'login' ? 'Noch kein Konto? ' : 'Schon ein Konto? '}
              <button
                onClick={() => {
                  setMode(mode === 'login' ? 'signup' : 'login');
                  setError(null);
                }}
                className={`font-medium hover:underline ${
                  role === 'teacher' ? 'text-sky-600' : 'text-emerald-600'
                }`}
              >
                {mode === 'login' ? 'Jetzt registrieren' : 'Stattdessen anmelden'}
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

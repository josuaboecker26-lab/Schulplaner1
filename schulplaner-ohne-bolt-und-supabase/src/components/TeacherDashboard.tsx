import { useState, useEffect, useCallback } from 'react';
import { BookOpen, Plus, Trash2, X, GraduationCap, Calendar, TrendingUp } from 'lucide-react';
import { api, type Subject, type Grade } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Card, EmptyState } from './ui';
import AppointmentsPanel from './AppointmentsPanel';

export default function TeacherDashboard() {
  const { profile, signOut } = useAuth();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [activeSubject, setActiveSubject] = useState<Subject | null>(null);
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [showGradeForm, setShowGradeForm] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [gradeStudent, setGradeStudent] = useState('');
  const [gradeValue, setGradeValue] = useState('');
  const [gradeDate, setGradeDate] = useState('');
  const [gradeCategory, setGradeCategory] = useState('');
  const [gradeWeight, setGradeWeight] = useState('1');
  const [loading, setLoading] = useState(true);

  const loadSubjects = useCallback(async () => {
    if (!profile) return;
    const data = await api.subjects.list();
    setSubjects(data);
    setLoading(false);
  }, [profile]);

  const loadGrades = useCallback(async () => {
    if (!profile) return;
    const data = await api.grades.list();
    setGrades(data);
  }, [profile]);

  useEffect(() => {
    loadSubjects();
    loadGrades();
  }, [loadSubjects, loadGrades]);

  async function addSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    await api.subjects.create({ name: newSubjectName.trim(), course_type: null, is_abitur_exam: false });
    setNewSubjectName('');
    setShowSubjectForm(false);
    loadSubjects();
  }

  async function deleteSubject(id: string) {
    await api.subjects.remove(id);
    if (activeSubject?.id === id) setActiveSubject(null);
    loadSubjects();
    loadGrades();
  }

  async function addGrade(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSubject || !gradeStudent.trim() || !gradeValue || !gradeDate) return;
    await api.grades.create({
      subject_id: activeSubject.id,
      student_name: gradeStudent.trim(),
      value: parseFloat(gradeValue),
      date: gradeDate,
      category: gradeCategory || null,
      weight: parseFloat(gradeWeight) || 1,
    });
    setGradeStudent('');
    setGradeValue('');
    setGradeDate('');
    setGradeCategory('');
    setGradeWeight('1');
    setShowGradeForm(false);
    loadGrades();
  }

  async function deleteGrade(id: string) {
    await api.grades.remove(id);
    loadGrades();
  }

  // Noten für das aktive Fach
  const subjectGrades = activeSubject
    ? grades.filter((g) => g.subject_id === activeSubject.id)
    : [];

  // Gewichteter Durchschnitt pro Schüler über alle Fächer
  const studentAverages: { name: string; avg: string; count: number }[] = [];
  const studentMap = new Map<string, { sum: number; weight: number; count: number }>();
  grades.forEach((g) => {
    const w = Number(g.weight);
    const entry = studentMap.get(g.student_name) ?? { sum: 0, weight: 0, count: 0 };
    entry.sum += Number(g.value) * w;
    entry.weight += w;
    entry.count += 1;
    studentMap.set(g.student_name, entry);
  });
  studentMap.forEach((entry, name) => {
    const avg = entry.weight > 0 ? entry.sum / entry.weight : 0;
    studentAverages.push({ name, avg: avg.toFixed(2), count: entry.count });
  });
  studentAverages.sort((a, b) => a.name.localeCompare(b.name));

  // Gewichteter Durchschnitt pro Fach
  function subjectAvg(subId: string): string | null {
    const subGrades = grades.filter((g) => g.subject_id === subId);
    if (subGrades.length === 0) return null;
    const wSum = subGrades.reduce((acc, g) => acc + Number(g.value) * Number(g.weight), 0);
    const wTotal = subGrades.reduce((acc, g) => acc + Number(g.weight), 0);
    if (wTotal === 0) return null;
    return (wSum / wTotal).toFixed(2);
  }

  function gradeColor(value: number): string {
    if (value <= 1.5) return 'bg-emerald-100 text-emerald-700';
    if (value <= 2.5) return 'bg-green-100 text-green-700';
    if (value <= 3.5) return 'bg-yellow-100 text-yellow-700';
    if (value <= 4.0) return 'bg-orange-100 text-orange-700';
    return 'bg-red-100 text-red-700';
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-400">Wird geladen...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-sky-600" />
            </div>
            <div>
              <p className="font-semibold text-gray-900">{profile?.full_name}</p>
              <p className="text-xs text-gray-400">Lehrer-Konto</p>
            </div>
          </div>
          <button
            onClick={signOut}
            className="text-sm text-gray-500 hover:text-gray-900 transition-colors font-medium"
          >
            Abmelden
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Notenübersicht pro Schüler */}
        {studentAverages.length > 0 && (
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-5 h-5 text-sky-500" />
              <h2 className="text-xl font-bold text-gray-900">Durchschnitt pro Schüler</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {studentAverages.map((s) => (
                <div key={s.name} className="p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <p className="font-medium text-gray-900 text-sm truncate">{s.name}</p>
                  <p className="text-2xl font-bold text-sky-600 mt-1">{s.avg}</p>
                  <p className="text-xs text-gray-400">{s.count} Note{ s.count !== 1 ? 'n' : ''}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Fächer */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-gray-400" />
              <h2 className="text-xl font-bold text-gray-900">Fächer</h2>
            </div>
            <button
              onClick={() => setShowSubjectForm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              <Plus className="w-4 h-4" /> Fach
            </button>
          </div>

          {showSubjectForm && (
            <form onSubmit={addSubject} className="mb-4 p-4 bg-sky-50 rounded-xl flex gap-2">
              <input
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                required
                placeholder="Fachname (z. B. Mathematik)"
                className="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none text-sm bg-white"
              />
              <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-lg text-sm font-medium hover:bg-sky-700 transition-colors">
                Hinzufügen
              </button>
              <button type="button" onClick={() => setShowSubjectForm(false)} className="px-2 text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </form>
          )}

          {subjects.length === 0 ? (
            <EmptyState icon={<BookOpen className="w-6 h-6" />} title="Keine Fächer" subtitle="Erstelle dein erstes Fach, um Noten zu verwalten." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {subjects.map((s) => {
                const avg = subjectAvg(s.id);
                const count = grades.filter((g) => g.subject_id === s.id).length;
                return (
                  <div
                    key={s.id}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      activeSubject?.id === s.id
                        ? 'border-sky-400 bg-sky-50'
                        : 'border-gray-100 hover:border-gray-200 bg-white'
                    }`}
                    onClick={() => setActiveSubject(s)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-900 truncate">{s.name}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{count} Note{ count !== 1 ? 'n' : ''}</p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteSubject(s.id); }}
                        className="text-gray-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {avg && (
                      <div className="mt-3 flex items-center gap-2">
                        <span className="text-xs text-gray-400">Durchschnitt</span>
                        <span className="text-lg font-bold text-sky-600">{avg}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Noten für aktives Fach */}
        {activeSubject && (
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Noten: {activeSubject.name}</h2>
                <p className="text-sm text-gray-400">Noten der Schüler in diesem Fach</p>
              </div>
              <button
                onClick={() => {
                  setGradeDate(new Date().toISOString().slice(0, 10));
                  setShowGradeForm(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium transition-colors"
              >
                <Plus className="w-4 h-4" /> Note
              </button>
            </div>

            {showGradeForm && (
              <form onSubmit={addGrade} className="mb-4 p-4 bg-sky-50 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-gray-700 text-sm">Neue Note eintragen</p>
                  <button type="button" onClick={() => setShowGradeForm(false)}>
                    <X className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                  </button>
                </div>
                <input
                  type="text"
                  value={gradeStudent}
                  onChange={(e) => setGradeStudent(e.target.value)}
                  required
                  placeholder="Name des Schülers"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none text-sm bg-white"
                />
                <div className="flex gap-3 flex-wrap">
                  <input
                    type="number"
                    value={gradeValue}
                    onChange={(e) => setGradeValue(e.target.value)}
                    required
                    min="1"
                    max="6"
                    step="0.25"
                    placeholder="Note (1-6)"
                    className="w-24 px-3 py-2 rounded-lg border border-gray-200 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none text-sm bg-white"
                  />
                  <input
                    type="date"
                    value={gradeDate}
                    onChange={(e) => setGradeDate(e.target.value)}
                    required
                    className="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none text-sm bg-white"
                  />
                </div>
                <div className="flex gap-3 flex-wrap">
                  <select
                    value={gradeCategory}
                    onChange={(e) => setGradeCategory(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none text-sm bg-white"
                  >
                    <option value="">Kategorie (optional)</option>
                    <option value="Klausur">Klausur</option>
                    <option value="Muendlich">Muendlich</option>
                    <option value="Test">Test</option>
                    <option value="Hausaufgabe">Hausaufgabe</option>
                    <option value="Referat">Referat</option>
                    <option value="Sonstiges">Sonstiges</option>
                  </select>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 whitespace-nowrap">Gewichtung</span>
                    <input
                      type="number"
                      value={gradeWeight}
                      onChange={(e) => setGradeWeight(e.target.value)}
                      min="0.5" max="10" step="0.5"
                      className="w-16 px-3 py-2 rounded-lg border border-gray-200 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 outline-none text-sm bg-white"
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-400">
                  Tipp: Eine Klausur hat oft Gewichtung 2, ein Test Gewichtung 1.
                </p>
                <button type="submit" className="w-full py-2 bg-sky-600 text-white rounded-lg text-sm font-medium hover:bg-sky-700 transition-colors">
                  Speichern
                </button>
              </form>
            )}

            {subjectGrades.length === 0 ? (
              <EmptyState icon={<GraduationCap className="w-6 h-6" />} title="Keine Noten" subtitle="Trage die erste Note für dieses Fach ein." />
            ) : (
              <div className="space-y-2">
                {subjectGrades.map((g) => (
                  <div key={g.id} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold ${gradeColor(Number(g.value))}`}>
                      {Number(g.value).toFixed(2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-900 text-sm">{g.student_name}</p>
                        {g.category && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">{g.category}</span>
                        )}
                        {Number(g.weight) !== 1 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-100 text-sky-600">×{Number(g.weight)}</span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400">{new Date(g.date + 'T00:00').toLocaleDateString('de-DE')}</p>
                    </div>
                    <button
                      onClick={() => deleteGrade(g.id)}
                      className="text-gray-300 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* Termine */}
        <AppointmentsPanel userId={profile?.id ?? ''} />

        <div className="flex items-center gap-2 text-xs text-gray-400 justify-center pt-2 pb-4">
          <Calendar className="w-3 h-3" />
          <span>SchulPlaner · Noten und Termine verwalten</span>
        </div>
      </main>
    </div>
  );
}

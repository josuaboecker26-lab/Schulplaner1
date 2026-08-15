import { useState, useEffect, useCallback } from 'react';
import { Calendar, Plus, Trash2, X } from 'lucide-react';
import { api, type Appointment, type Subject } from '@/lib/api';
import { Card, EmptyState, SectionHeader } from './ui';

export default function AppointmentsPanel({ userId }: { userId: string }) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAppointments = useCallback(async () => {
    const data = await api.appointments.list();
    setAppointments(data);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    api.subjects.list().then(setSubjects).catch(() => setSubjects([]));
    loadAppointments();
  }, [loadAppointments]);

  async function addAppointment(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !date) return;
    await api.appointments.create({
      title: title.trim(),
      date,
      subject_id: subjectId || null,
    });
    setTitle('');
    setDate('');
    setSubjectId('');
    setShowForm(false);
    loadAppointments();
  }

  async function deleteAppointment(id: string) {
    await api.appointments.remove(id);
    loadAppointments();
  }

  function formatDate(iso: string) {
    const d = new Date(iso + 'T00:00');
    return d.toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  const subjectName = (id: string | null) =>
    id ? subjects.find((s) => s.id === id)?.name ?? '' : '';

  const sorted = [...appointments].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-gray-400" />
          <h2 className="text-xl font-bold text-gray-900">Termine</h2>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" /> Termin
        </button>
      </div>

      {showForm && (
        <form onSubmit={addAppointment} className="mb-4 p-4 bg-gray-50 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-medium text-gray-700 text-sm">Neuer Termin</p>
            <button type="button" onClick={() => setShowForm(false)}>
              <X className="w-4 h-4 text-gray-400 hover:text-gray-600" />
            </button>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="Titel (z. B. Klausur, Hausaufgabe abgeben)"
            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-gray-400 focus:ring-2 focus:ring-gray-100 outline-none text-sm"
          />
          <div className="flex gap-3">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-gray-400 focus:ring-2 focus:ring-gray-100 outline-none text-sm"
            />
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-gray-200 focus:border-gray-400 focus:ring-2 focus:ring-gray-100 outline-none text-sm bg-white"
            >
              <option value="">Kein Fach</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="w-full py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors">
            Speichern
          </button>
        </form>
      )}

      {loading ? (
        <div className="py-8 text-center text-sm text-gray-400">Wird geladen...</div>
      ) : sorted.length === 0 ? (
        <EmptyState icon={<Calendar className="w-6 h-6" />} title="Keine Termine" subtitle="Füge einen Termin hinzu, um ihn hier zu sehen." />
      ) : (
        <div className="space-y-2">
          {sorted.map((apt) => {
            const isPast = new Date(apt.date + 'T00:00') < new Date(new Date().toDateString());
            return (
              <div
                key={apt.id}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                  isPast ? 'border-gray-50 bg-gray-50/50' : 'border-gray-100 hover:bg-gray-50'
                }`}
              >
                <div className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center text-xs font-semibold flex-shrink-0 ${
                  isPast ? 'bg-gray-100 text-gray-400' : 'bg-sky-50 text-sky-600'
                }`}>
                  <span className="text-sm font-bold">{new Date(apt.date + 'T00:00').getDate()}</span>
                  <span className="uppercase text-[9px]">{new Date(apt.date + 'T00:00').toLocaleDateString('de-DE', { month: 'short' })}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-medium text-sm ${isPast ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
                    {apt.title}
                  </p>
                  <p className="text-xs text-gray-400">
                    {formatDate(apt.date)}
                    {subjectName(apt.subject_id) && ` · ${subjectName(apt.subject_id)}`}
                  </p>
                </div>
                <button
                  onClick={() => deleteAppointment(apt.id)}
                  className="text-gray-300 hover:text-red-500 transition-colors flex-shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

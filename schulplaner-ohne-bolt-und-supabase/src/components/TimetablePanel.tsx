import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, X, Clock } from 'lucide-react';
import { api, type Subject, type TimetableEntry } from '@/lib/api';
import { Card, EmptyState } from './ui';

const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Frestag'];
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

export default function TimetablePanel({ userId }: { userId: string }) {
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [weekday, setWeekday] = useState(0);
  const [period, setPeriod] = useState(1);
  const [subjectId, setSubjectId] = useState('');
  const [room, setRoom] = useState('');

  const load = useCallback(async () => {
    const [subRes, ttRes] = await Promise.all([api.subjects.list(), api.timetable.list()]);
    setSubjects(subRes);
    setEntries(ttRes);
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  async function addEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!subjectId) return;
    await api.timetable.create({
      weekday,
      period,
      subject_id: subjectId,
      room: room.trim() || null,
    });
    setSubjectId('');
    setRoom('');
    setShowForm(false);
    load();
  }

  async function deleteEntry(id: string) {
    await api.timetable.remove(id);
    load();
  }

  const subjectName = (id: string | null) =>
    id ? subjects.find((s) => s.id === id)?.name ?? '' : '';

  const subjectType = (id: string | null) =>
    id ? subjects.find((s) => s.id === id)?.course_type ?? null : null;

  function cell(day: number, period: number): TimetableEntry | undefined {
    return entries.find((e) => e.weekday === day && e.period === period);
  }

  const hasEntries = entries.length > 0;

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-gray-400" />
          <h2 className="text-xl font-bold text-gray-900">Stundenplan</h2>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" /> Stunde
        </button>
      </div>

      {showForm && (
        <form onSubmit={addEntry} className="mb-4 p-4 bg-gray-50 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-medium text-gray-700 text-sm">Neue Stunde</p>
            <button type="button" onClick={() => setShowForm(false)}>
              <X className="w-4 h-4 text-gray-400 hover:text-gray-600" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={weekday}
              onChange={(e) => setWeekday(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-gray-200 focus:border-gray-400 focus:ring-2 focus:ring-gray-100 outline-none text-sm bg-white"
            >
              {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
            </select>
            <select
              value={period}
              onChange={(e) => setPeriod(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-gray-200 focus:border-gray-400 focus:ring-2 focus:ring-gray-100 outline-none text-sm bg-white"
            >
              {PERIODS.map((p) => <option key={p} value={p}>Stunde {p}</option>)}
            </select>
          </div>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            required
            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-gray-400 focus:ring-2 focus:ring-gray-100 outline-none text-sm bg-white"
          >
            <option value="">Fach wählen...</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <input
            type="text"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Raum (optional)"
            className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-gray-400 focus:ring-2 focus:ring-gray-100 outline-none text-sm"
          />
          <button type="submit" className="w-full py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors">
            Speichern
          </button>
        </form>
      )}

      {subjects.length === 0 ? (
        <EmptyState icon={<Clock className="w-6 h-6" />} title="Kein Stundenplan" subtitle="Erstelle zuerst Fächer, dann kannst du deinen Stundenplan zusammenstellen." />
      ) : !hasEntries ? (
        <EmptyState icon={<Clock className="w-6 h-6" />} title="Kein Stundenplan" subtitle="Füge deine erste Stunde hinzu." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-16 p-2 text-left text-gray-400 font-medium text-xs"></th>
                {DAYS.map((d) => (
                  <th key={d} className="p-2 text-left text-gray-500 font-medium text-xs whitespace-nowrap">{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIODS.filter((p) => entries.some((e) => e.period === p)).map((p) => (
                <tr key={p}>
                  <td className="p-2 text-gray-400 font-medium text-xs text-center">{p}.</td>
                  {DAYS.map((_, day) => {
                    const entry = cell(day, p);
                    return (
                      <td key={day} className="p-1">
                        {entry ? (
                          <div className="group relative p-2 rounded-lg bg-emerald-50 border border-emerald-100 hover:border-emerald-300 transition-colors">
                            <p className="font-medium text-gray-900 text-xs truncate">{subjectName(entry.subject_id)}</p>
                            <div className="flex items-center gap-1 mt-0.5">
                              {subjectType(entry.subject_id) && (
                                <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-emerald-200 text-emerald-700">
                                  {subjectType(entry.subject_id)}
                                </span>
                              )}
                              {entry.room && (
                                <span className="text-[10px] text-gray-400">{entry.room}</span>
                              )}
                            </div>
                            <button
                              onClick={() => deleteEntry(entry.id)}
                              className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 transition-all"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="h-full min-h-[2.5rem]"></div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

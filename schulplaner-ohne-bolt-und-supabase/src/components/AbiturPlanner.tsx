import { useMemo } from 'react';
import { Award, Target, TrendingUp } from 'lucide-react';
import type { Subject, Grade } from '@/lib/api';
import { Card } from './ui';

export default function AbiturPlanner({ subjects, grades }: { subjects: Subject[]; grades: Grade[] }) {
  const hasAbitur = subjects.some((s) => s.is_abitur_exam);

  const data = useMemo(() => {
    return subjects.map((sub) => {
      const subGrades = grades.filter((g) => g.subject_id === sub.id);
      const weightedSum = subGrades.reduce((acc, g) => acc + Number(g.value) * Number(g.weight), 0);
      const totalWeight = subGrades.reduce((acc, g) => acc + Number(g.weight), 0);
      const avg = totalWeight > 0 ? weightedSum / totalWeight : null;
      // Convert grade (1-6) to Abitur points (15-0): points = (17 - grade*2) rounded
      const points = avg !== null ? Math.max(0, Math.round(17 - avg * 2)) : null;
      return { subject: sub, avg, points, count: subGrades.length };
    });
  }, [subjects, grades]);

  const abiturSubjects = data.filter((d) => d.subject.is_abitur_exam);
  const lkSubjects = abiturSubjects.filter((d) => d.subject.course_type === 'LK');
  const gkSubjects = abiturSubjects.filter((d) => d.subject.course_type !== 'LK');

  // Abitur total points (simple model: 4 exam subjects, each contributes points × multiplier)
  // LK: points × 2 (two LKs), GK: points × 1 (two GK exam subjects)
  // Total exam block = sum, max = 2×15×2 + 2×15 = 90
  const examPoints = abiturSubjects.reduce((acc, d) => {
    if (d.points === null) return acc;
    const mult = d.subject.course_type === 'LK' ? 2 : 1;
    return acc + d.points * mult;
  }, 0);
  const maxExamPoints = 2 * 15 * 2 + 2 * 15;

  // All subjects average as points (for the general qualification block)
  const allPoints = data
    .filter((d) => d.points !== null)
    .map((d) => d.points as number);
  const avgPoints = allPoints.length > 0
    ? allPoints.reduce((a, b) => a + b, 0) / allPoints.length
    : null;

  // Prognosis: average of exam block and general block
  // Simple estimate: total / 600 scale → grade equivalent
  // Abitur grade = (examBlock + generalBlock) / 100 → then convert to 1-6 scale
  // Using simplified formula: grade = 6 - (totalPoints / 180) ... or standard conversion
  // Standard: total points 300-900, grade = (17/3 - points/180)
  const totalAbiturPoints = examPoints * 4 + (avgPoints !== null ? avgPoints * 36 : 0);
  // Simplified prognosis grade from average points (0-15)
  const prognosisGrade = avgPoints !== null ? (17 - avgPoints * 2) / 2 : null;

  function pointsColor(p: number | null): string {
    if (p === null) return 'text-gray-400';
    if (p >= 11) return 'text-emerald-600';
    if (p >= 8) return 'text-green-600';
    if (p >= 5) return 'text-yellow-600';
    if (p >= 3) return 'text-orange-600';
    return 'text-red-600';
  }

  function gradeToPoints(grade: number): number {
    return Math.max(0, Math.round(17 - grade * 2));
  }

  function pointsToGrade(p: number): number {
    return Math.max(1, Math.min(6, (17 - p) / 2));
  }

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-5">
        <Award className="w-5 h-5 text-emerald-500" />
        <h2 className="text-xl font-bold text-gray-900">Abitur- & Abschlussplanung</h2>
      </div>

      {!hasAbitur ? (
        <div className="text-center py-8">
          <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-3 mx-auto text-gray-400">
            <Award className="w-6 h-6" />
          </div>
          <p className="text-gray-600 font-medium text-sm">Keine Abiturfächer markiert</p>
          <p className="text-xs text-gray-400 mt-1 max-w-xs mx-auto">
            Markiere Fächer als Abitur-Prüfungsfächer (Bearbeiten-Symbol beim Fach) und wähle GK oder LK, um die Planung zu sehen.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Prognose */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100">
              <div className="flex items-center gap-1.5 mb-1">
                <Target className="w-4 h-4 text-emerald-500" />
                <p className="text-xs text-gray-500 font-medium">Prognose Durchschnitt</p>
              </div>
              {prognosisGrade !== null ? (
                <p className="text-2xl font-bold text-emerald-600">{prognosisGrade.toFixed(2)}</p>
              ) : (
                <p className="text-2xl font-bold text-gray-300">–</p>
              )}
            </div>
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
              <div className="flex items-center gap-1.5 mb-1">
                <TrendingUp className="w-4 h-4 text-gray-400" />
                <p className="text-xs text-gray-500 font-medium">Ø Punkte</p>
              </div>
              {avgPoints !== null ? (
                <p className="text-2xl font-bold text-gray-800">{avgPoints.toFixed(1)}</p>
              ) : (
                <p className="text-2xl font-bold text-gray-300">–</p>
              )}
              <p className="text-[10px] text-gray-400">von max. 15</p>
            </div>
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-xs text-gray-500 font-medium mb-1">Prüfungsfächer-Punkte</p>
              <p className="text-2xl font-bold text-gray-800">{examPoints}</p>
              <p className="text-[10px] text-gray-400">von max. {maxExamPoints}</p>
            </div>
          </div>

          {/* Abiturfächer Liste */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">Abitur-Prüfungsfächer</p>
            <div className="space-y-2">
              {lkSubjects.length > 0 && (
                <>
                  <p className="text-xs text-gray-400 font-medium mt-2">Leistungskurse (LK) – doppelte Wertung</p>
                  {lkSubjects.map((d) => (
                    <div key={d.subject.id} className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                      <span className="text-xs font-bold px-2 py-1 rounded bg-emerald-200 text-emerald-700">LK</span>
                      <div className="flex-1">
                        <p className="font-medium text-gray-900 text-sm">{d.subject.name}</p>
                        <p className="text-xs text-gray-400">
                          {d.count} Note{d.count !== 1 ? 'n' : ''}
                          {d.avg !== null && ` · Schnitt ${d.avg.toFixed(2)}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-xl font-bold ${pointsColor(d.points)}`}>
                          {d.points !== null ? `${d.points} Pkt` : '–'}
                        </p>
                        <p className="text-[10px] text-gray-400">× 2 = {d.points !== null ? d.points * 2 : '–'} Pkt</p>
                      </div>
                    </div>
                  ))}
                </>
              )}
              {gkSubjects.length > 0 && (
                <>
                  <p className="text-xs text-gray-400 font-medium mt-2">Grundkurse (GK) – einfache Wertung</p>
                  {gkSubjects.map((d) => (
                    <div key={d.subject.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100">
                      <span className="text-xs font-bold px-2 py-1 rounded bg-gray-200 text-gray-600">GK</span>
                      <div className="flex-1">
                        <p className="font-medium text-gray-900 text-sm">{d.subject.name}</p>
                        <p className="text-xs text-gray-400">
                          {d.count} Note{d.count !== 1 ? 'n' : ''}
                          {d.avg !== null && ` · Schnitt ${d.avg.toFixed(2)}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-xl font-bold ${pointsColor(d.points)}`}>
                          {d.points !== null ? `${d.points} Pkt` : '–'}
                        </p>
                        <p className="text-[10px] text-gray-400">× 1 = {d.points !== null ? d.points : '–'} Pkt</p>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Punkte-Übersicht aller Fächer */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">Punkteübersicht – alle Fächer</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {data.map((d) => (
                <div key={d.subject.id} className="p-3 rounded-lg border border-gray-100 bg-white">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-medium text-gray-900 truncate flex-1 mr-1">{d.subject.name}</p>
                    {d.subject.course_type && (
                      <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-gray-100 text-gray-500 flex-shrink-0">
                        {d.subject.course_type}
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <p className={`text-lg font-bold ${pointsColor(d.points)}`}>
                      {d.points !== null ? d.points : '–'}
                    </p>
                    <p className="text-[10px] text-gray-400">Punkte</p>
                  </div>
                  {d.avg !== null && (
                    <p className="text-[10px] text-gray-400">Ø {d.avg.toFixed(2)} → {gradeToPoints(d.avg)} Pkt</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Einbringungshinweis */}
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
            <p className="text-xs text-blue-800">
              <strong>Einbringung:</strong> Die Prognose basiert auf dem gewichteten Durchschnitt aller Fächer.
              In der Abiturprüfung werden 4 Prüfungsfächer (2 LK × 2-fach + 2 GK × 1-fach) sowie die Halbjahresnoten
              aller Kurse eingerechnet. Für eine echte Berechnung der 600-Punkte-Grenze müssen die Halbjahresnoten
              pro Halbjahr erfasst werden – dies ist eine vereinfachte Prognose.
            </p>
          </div>

          {/* Benötigte Punkte */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <p className="text-xs font-semibold text-gray-700 mb-2">Benötigte Punkte für Abschluss</p>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between"><span className="text-gray-500">Bestehen (mindestens 100 Pkt im Prüfungsbereich)</span> <span className="font-medium text-gray-700">≥ 100</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Durchschnitt (ca. 2,5)</span> <span className="font-medium text-gray-700">≈ 220 Pkt</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Gut (ca. 2,0)</span> <span className="font-medium text-gray-700">≈ 300 Pkt</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Sehr gut (ca. 1,5)</span> <span className="font-medium text-gray-700">≈ 360 Pkt</span></div>
            </div>
            {prognosisGrade !== null && (
              <p className="text-xs mt-3 pt-2 border-t border-gray-200 text-gray-600">
                Aktuelle Prognose liegt bei <strong className="text-emerald-600">{prognosisGrade.toFixed(2)}</strong>.
                Das entspricht etwa <strong>{Math.round(avgPoints! * 40)} Pkt</strong> im 600-Punkte-System.
              </p>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

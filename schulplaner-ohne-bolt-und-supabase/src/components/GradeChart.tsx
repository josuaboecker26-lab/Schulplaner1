import { TrendingUp } from 'lucide-react';
import type { Grade } from '@/lib/api';
import { Card } from './ui';

export default function GradeChart({ grades }: { grades: Grade[] }) {
  if (grades.length < 2) {
    return null;
  }

  const sorted = [...grades].sort((a, b) => a.date.localeCompare(b.date));

  const points: { date: string; avg: number; cumulative: number[] }[] = [];
  let running: number[] = [];

  sorted.forEach((g) => {
    running = [...running, Number(g.value)];
    const avg = running.reduce((a, b) => a + b, 0) / running.length;
    points.push({ date: g.date, avg, cumulative: [...running] });
  });

  const W = 720;
  const H = 200;
  const PAD_L = 36;
  const PAD_R = 16;
  const PAD_T = 16;
  const PAD_B = 28;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const xMin = 0;
  const xMax = Math.max(1, points.length - 1);
  const yMin = 1;
  const yMax = 6;

  function x(i: number): number {
    return PAD_L + (xMax === 0 ? 0 : (i / xMax) * plotW);
  }
  function y(val: number): number {
    return PAD_T + ((yMax - val) / (yMax - yMin)) * plotH;
  }

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(p.avg).toFixed(1)}`).join(' ');

  const avgValue = points[points.length - 1].avg;
  const firstAvg = points[0].avg;
  const trend = avgValue <= firstAvg ? 'down' : 'up';

  const yTicks = [1, 2, 3, 4, 5, 6];

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-5 h-5 text-emerald-500" />
        <h2 className="text-xl font-bold text-gray-900">Notenentwicklung</h2>
      </div>

      <div className="flex items-baseline gap-4 mb-4">
        <div>
          <p className="text-xs text-gray-400">Aktueller Durchschnitt</p>
          <p className="text-3xl font-bold text-emerald-600">{avgValue.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-400">Erste Note</p>
          <p className="text-lg font-semibold text-gray-600">{firstAvg.toFixed(2)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-400">Tendenz</p>
          <p className={`text-lg font-semibold ${trend === 'down' ? 'text-emerald-600' : 'text-orange-500'}`}>
            {trend === 'down' ? 'verbessert' : 'verschlechtert'}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ minWidth: 400 }}>
          {/* Grid lines */}
          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD_L} y1={y(tick)} x2={W - PAD_R} y2={y(tick)}
                stroke="#f3f4f6" strokeWidth="1"
              />
              <text
                x={PAD_L - 8} y={y(tick) + 4}
                textAnchor="end" fontSize="10" fill="#9ca3af"
              >
                {tick}
              </text>
            </g>
          ))}

          {/* X labels (first, middle, last) */}
          {[0, Math.floor(points.length / 2), points.length - 1].filter((v, i, a) => a.indexOf(v) === i).map((idx) => (
            <text
              key={idx}
              x={x(idx)} y={H - PAD_B + 14}
              textAnchor="middle" fontSize="9" fill="#9ca3af"
            >
              {new Date(points[idx].date + 'T00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}
            </text>
          ))}

          {/* Area under curve */}
          <path
            d={`${pathD} L ${x(xMax).toFixed(1)} ${y(yMax).toFixed(1)} L ${x(0).toFixed(1)} ${y(yMax).toFixed(1)} Z`}
            fill="rgba(5, 150, 105, 0.06)"
          />

          {/* Line */}
          <path d={pathD} fill="none" stroke="#059669" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

          {/* Dots */}
          {points.map((p, i) => (
            <circle key={i} cx={x(i)} cy={y(p.avg)} r="3" fill="#059669" stroke="white" strokeWidth="1.5" />
          ))}
        </svg>
      </div>

      <p className="text-xs text-gray-400 mt-3">
        Verlauf des Durchschnitts über alle eingetragenen Noten, chronologisch nach Datum.
      </p>
    </Card>
  );
}

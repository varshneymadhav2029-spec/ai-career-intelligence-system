import type { DashboardSummary } from '../types/career.ts';

interface RadialGaugeProps {
  value: number;
  label: string;
  sublabel?: string;
  size?: number;
}

export function RadialGauge({ value, label, sublabel, size = 128 }: RadialGaugeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center text-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-slate-200 dark:text-slate-800"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="text-violet-600 dark:text-violet-400 transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {clamped}
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">/ 100</span>
        </div>
      </div>
      <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</p>
      {sublabel ? (
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sublabel}</p>
      ) : null}
    </div>
  );
}

interface HorizontalBarMeterProps {
  label: string;
  value: number;
}

export function HorizontalBarMeter({ label, value }: HorizontalBarMeterProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700 dark:text-slate-300">{label}</span>
        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
          {clamped}%
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-violet-600 dark:bg-violet-500 transition-all duration-500 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

interface TrajectoryProps {
  points: DashboardSummary['scoreHistory'];
}

export function ProgressTrajectoryChart({ points }: TrajectoryProps) {
  if (points.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 px-6 text-center">
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No performance data points yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Run a Resume Analysis, Skill Gap Check, or Mock Interview to track your score progression over time.
          </p>
        </div>
      </div>
    );
  }

  const width = 640;
  const height = 210;
  const padLeft = 36;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = points.map((pt, index) => {
    const x =
      points.length === 1
        ? padLeft + plotW / 2
        : padLeft + (index / (points.length - 1)) * plotW;
    const y = padTop + plotH - (Math.max(0, Math.min(100, pt.score)) / 100) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full min-w-[440px]"
        role="img"
        aria-label="Career readiness and assessment score progression chart"
      >
        <defs>
          <linearGradient id="ciScoreArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padTop + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="3 3"
                className="text-slate-200 dark:text-slate-800"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {areaPath ? <path d={areaPath} fill="url(#ciScoreArea)" /> : null}

        {coords.length > 1 ? (
          <path
            d={linePath}
            fill="none"
            stroke="#7C3AED"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {coords.map((pt, idx) => (
          <g key={`${pt.date}-${idx}`}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r="5"
              className="fill-white dark:fill-[#0F1E38] stroke-violet-600 dark:stroke-violet-400"
              strokeWidth="2.5"
            />
            <text
              x={pt.x}
              y={pt.y - 10}
              textAnchor="middle"
              className="fill-slate-700 dark:fill-slate-200 font-mono text-[10px] font-semibold"
            >
              {pt.score}
            </text>
            <text
              x={pt.x}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[10px]"
            >
              {pt.kind === 'Resume' ? 'Resume' : pt.kind === 'Skill Readiness' ? 'Skills' : 'Interview'}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

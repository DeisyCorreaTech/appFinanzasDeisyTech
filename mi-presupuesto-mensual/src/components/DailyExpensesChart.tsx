import { BarChart3, Calendar } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DailyChartPoint,
  formatCOP,
  formatCompactCOP,
  formatNumberCOP,
} from '../data/budgetData';

interface DailyExpensesChartProps {
  dailySeries: DailyChartPoint[];
  monthlyBudget: number;
  shortMonth: string;
  monthLabel: string;
  selectedDay: number | null;
  onSelectDay: (day: number | null) => void;
}

type ChartMode = 'daily' | 'cumulative';

export function DailyExpensesChart({
  dailySeries,
  monthlyBudget,
  shortMonth,
  monthLabel,
  selectedDay,
  onSelectDay,
}: DailyExpensesChartProps) {
  const [mode, setMode] = useState<ChartMode>('daily');
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const stats = useMemo(() => {
    const total = dailySeries.reduce((sum, item) => sum + item.amount, 0);
    const avg = dailySeries.length > 0 ? total / dailySeries.length : 0;
    const nonZeroDays = dailySeries.filter((item) => item.amount > 0);
    const sourceForMin = nonZeroDays.length > 0 ? nonZeroDays : dailySeries;

    const maxRecord = dailySeries.reduce(
      (max, item) => (item.amount > max.amount ? item : max),
      dailySeries[0]
    );
    const minRecord = sourceForMin.reduce(
      (min, item) => (item.amount < min.amount ? item : min),
      sourceForMin[0]
    );

    let running = 0;
    const cumulativeData = dailySeries.map((item) => {
      running += item.amount;
      return {
        ...item,
        cumulativeAmount: running,
      };
    });

    return {
      total,
      avg,
      maxRecord,
      minRecord,
      cumulativeData,
    };
  }, [dailySeries]);

  const activeDay = hoveredDay ?? selectedDay ?? stats.maxRecord.day;
  const activeRecord =
    stats.cumulativeData.find((item) => item.day === activeDay) ??
    stats.cumulativeData[stats.cumulativeData.length - 1];

  const hoveredRecord =
    hoveredDay !== null
      ? stats.cumulativeData.find((item) => item.day === hoveredDay) ?? null
      : null;

  // SVG chart dimensions (generous bottom padding for visible X-axis ticks + axis label)
  const width = 680;
  const height = 292;
  const padLeft = 64;
  const padRight = 18;
  const padTop = 26;
  const padBottom = 52;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const peakDaily = Math.max(200_000, ...dailySeries.map((d) => d.amount));
  const dailyMaxY = Math.ceil(peakDaily / 50_000) * 50_000;
  const dailyTicks = [
    0,
    Math.round(dailyMaxY * 0.25),
    Math.round(dailyMaxY * 0.5),
    Math.round(dailyMaxY * 0.75),
    dailyMaxY,
  ];

  const cumulativeMaxY = Math.max(monthlyBudget, stats.total, 100_000);
  const cumulativeTicks = [
    0,
    Math.round(cumulativeMaxY * 0.25),
    Math.round(cumulativeMaxY * 0.5),
    Math.round(cumulativeMaxY * 0.75),
    cumulativeMaxY,
  ];

  const xStep = plotWidth / dailySeries.length;
  const barWidth = Math.max(xStep * 0.56, 7);

  const avgY = padTop + plotHeight - (stats.avg / dailyMaxY) * plotHeight;
  const budgetLineY = padTop + plotHeight - (monthlyBudget / cumulativeMaxY) * plotHeight;

  const cumulativePoints = stats.cumulativeData.map((item, idx) => {
    const x = padLeft + idx * xStep + xStep / 2;
    const y = padTop + plotHeight - (item.cumulativeAmount / cumulativeMaxY) * plotHeight;
    return { x, y, ...item };
  });

  const linePath = cumulativePoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    cumulativePoints.length > 0
      ? `${linePath} L ${cumulativePoints[cumulativePoints.length - 1].x.toFixed(1)} ${(
          padTop + plotHeight
        ).toFixed(1)} L ${cumulativePoints[0].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} Z`
      : '';

  const xLabels = [1, 5, 10, 15, 20, 25, 30];
  const monthNameOnly = monthLabel.split(' ')[0].toLowerCase();

  // Compute hovered tooltip coordinates inside SVG
  const hoveredTooltip = useMemo(() => {
    if (!hoveredRecord) return null;
    const idx = hoveredRecord.day - 1;
    const rawX = padLeft + idx * xStep + xStep / 2;
    const boxWidth = 152;
    const boxHeight = mode === 'daily' ? 46 : 58;
    const clampedX = Math.min(
      Math.max(rawX - boxWidth / 2, padLeft),
      width - padRight - boxWidth
    );
    const targetY =
      mode === 'daily'
        ? padTop +
          plotHeight -
          (hoveredRecord.amount > 0
            ? Math.max((hoveredRecord.amount / dailyMaxY) * plotHeight, 4)
            : 2)
        : padTop +
          plotHeight -
          (hoveredRecord.cumulativeAmount / cumulativeMaxY) * plotHeight;

    const clampedY = Math.max(targetY - boxHeight - 10, 4);

    return {
      x: clampedX,
      y: clampedY,
      boxWidth,
      boxHeight,
      anchorX: rawX,
      record: hoveredRecord,
    };
  }, [
    hoveredRecord,
    mode,
    xStep,
    plotHeight,
    dailyMaxY,
    cumulativeMaxY,
  ]);

  return (
    <section
      aria-labelledby="grafico-gastos-heading"
      className="rounded-2xl border border-white/[0.09] bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.10),rgba(11,17,15,0.96)_60%)] p-6 flex flex-col justify-between h-full"
    >
      <div>
        {/* Header & Segmented Pill Toggle */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#22E584] shrink-0" aria-hidden="true" />
              <h2
                id="grafico-gastos-heading"
                className="text-lg font-semibold tracking-tight text-white"
              >
                Gráfico de gastos diarios
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Evolución durante {monthNameOnly} · Promedio{' '}
              <span className="font-mono tabular-nums text-slate-200 font-medium">
                {formatCOP(stats.avg)}
              </span>
              /día
            </p>
          </div>

          <div
            role="group"
            aria-label="Tipo de visualización"
            className="inline-flex items-center p-1 bg-[#161D1A] border border-white/10 rounded-full self-start shrink-0"
          >
            <button
              type="button"
              onClick={() => setMode('daily')}
              aria-pressed={mode === 'daily'}
              className={`px-4 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584] ${
                mode === 'daily'
                  ? 'bg-white text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Gasto diario
            </button>
            <button
              type="button"
              onClick={() => setMode('cumulative')}
              aria-pressed={mode === 'cumulative'}
              className={`px-4 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22E584] ${
                mode === 'cumulative'
                  ? 'bg-white text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Acumulado
            </button>
          </div>
        </div>

        {/* Active Day Inspector Strip */}
        <div className="mt-5 px-4 py-2.5 rounded-xl bg-[#111815] border border-white/[0.08] flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-300 min-w-0">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="font-semibold text-white whitespace-nowrap">
              {activeRecord.weekday} {activeRecord.fullDateLabel}
            </span>
            <span aria-hidden="true" className="text-white/15">
              |
            </span>
            <span className="truncate text-slate-400">
              {activeRecord.primaryDescription}
            </span>
          </div>

          <div className="flex items-baseline gap-2.5 shrink-0">
            <span className="font-mono tabular-nums text-sm font-semibold text-[#22E584]">
              {mode === 'daily'
                ? formatCOP(activeRecord.amount)
                : formatCOP(activeRecord.cumulativeAmount)}
            </span>
            {mode === 'cumulative' && (
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                (día: {formatCOP(activeRecord.amount)})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* SVG Visualization */}
      <div className="mt-5 w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={
            mode === 'daily'
              ? `Gráfico de barras con los gastos diarios de ${monthLabel}`
              : `Gráfico de línea acumulada de gastos respecto al presupuesto de ${monthLabel}`
          }
          onMouseLeave={() => setHoveredDay(null)}
          className="w-full h-auto overflow-visible select-none"
        >
          <defs>
            <linearGradient id="emeraldBarGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34F599" />
              <stop offset="55%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
            <linearGradient id="emeraldBarActiveGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6EE7B7" />
              <stop offset="50%" stopColor="#22E584" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <linearGradient id="cumulativeAreaGradientDark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22E584" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#22E584" stopOpacity="0.01" />
            </linearGradient>
            <filter id="emeraldGlow" x="-30%" y="-20%" width="160%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#22E584" floodOpacity="0.35" />
            </filter>
          </defs>

          {/* Y-Axis Gridlines & Labels */}
          {(mode === 'daily' ? dailyTicks : cumulativeTicks).map((tick) => {
            const maxVal = mode === 'daily' ? dailyMaxY : cumulativeMaxY;
            const y = padTop + plotHeight - (tick / maxVal) * plotHeight;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={tick === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {formatCompactCOP(tick)}
                </text>
              </g>
            );
          })}

          {mode === 'daily' ? (
            <>
              {/* Daily Bars */}
              {dailySeries.map((item, idx) => {
                const barH = item.amount > 0 ? Math.max((item.amount / dailyMaxY) * plotHeight, 4) : 2;
                const x = padLeft + idx * xStep + (xStep - barWidth) / 2;
                const y = padTop + plotHeight - barH;
                const isSelected = item.day === activeDay;

                return (
                  <g
                    key={item.day}
                    tabIndex={0}
                    role="button"
                    aria-label={`${item.fullDateLabel}: ${formatCOP(item.amount)}`}
                    onMouseEnter={() => {
                      setHoveredDay(item.day);
                      onSelectDay(item.day);
                    }}
                    onFocus={() => {
                      setHoveredDay(item.day);
                      onSelectDay(item.day);
                    }}
                    onBlur={() => setHoveredDay(null)}
                    onClick={() => onSelectDay(item.day)}
                    className="cursor-pointer outline-none"
                  >
                    <rect
                      x={padLeft + idx * xStep}
                      y={padTop}
                      width={xStep}
                      height={plotHeight}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barH}
                      rx={3.5}
                      fill={isSelected ? 'url(#emeraldBarActiveGradient)' : 'url(#emeraldBarGradient)'}
                      filter={isSelected || item.amount >= stats.avg ? 'url(#emeraldGlow)' : undefined}
                      opacity={item.amount === 0 ? 0.2 : isSelected ? 1 : 0.88}
                    />
                  </g>
                );
              })}

              {/* Daily Average Dashed Line + Label */}
              <line
                x1={padLeft}
                y1={avgY}
                x2={width - padRight}
                y2={avgY}
                stroke="rgba(255,255,255,0.72)"
                strokeWidth={1.25}
                strokeDasharray="4 4"
                className="pointer-events-none"
              />
              {!hoveredTooltip && (
                <g className="pointer-events-none">
                  <rect
                    x={width - padRight - 102}
                    y={avgY - 26}
                    width={102}
                    height={20}
                    rx={6}
                    fill="#171E1B"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth={1}
                  />
                  <text
                    x={width - padRight - 51}
                    y={avgY - 12.5}
                    textAnchor="middle"
                    className="fill-slate-100 text-[10px] font-mono tabular-nums font-medium"
                  >
                    Prom. {formatNumberCOP(stats.avg)}
                  </text>
                </g>
              )}
            </>
          ) : (
            <>
              {/* Budget Ceiling Line */}
              <line
                x1={padLeft}
                y1={budgetLineY}
                x2={width - padRight}
                y2={budgetLineY}
                stroke="#22E584"
                strokeWidth={1.25}
                strokeDasharray="5 4"
                strokeOpacity={0.75}
              />
              <text
                x={padLeft + 6}
                y={Math.max(budgetLineY - 7, 14)}
                className="fill-[#22E584] text-[10px] font-medium"
              >
                Presupuesto mensual ({formatCOP(monthlyBudget)})
              </text>

              {/* Cumulative Area + Line */}
              <path d={areaPath} fill="url(#cumulativeAreaGradientDark)" />
              <path
                d={linePath}
                fill="none"
                stroke="#22E584"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#emeraldGlow)"
              />

              {/* Interactive Day Points */}
              {cumulativePoints.map((pt, idx) => {
                const isSelected = pt.day === activeDay;
                return (
                  <g
                    key={pt.day}
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.fullDateLabel}: acumulado ${formatCOP(pt.cumulativeAmount)}`}
                    onMouseEnter={() => {
                      setHoveredDay(pt.day);
                      onSelectDay(pt.day);
                    }}
                    onFocus={() => {
                      setHoveredDay(pt.day);
                      onSelectDay(pt.day);
                    }}
                    onBlur={() => setHoveredDay(null)}
                    onClick={() => onSelectDay(pt.day)}
                    className="cursor-pointer outline-none"
                  >
                    <rect
                      x={padLeft + idx * xStep}
                      y={padTop}
                      width={xStep}
                      height={plotHeight}
                      fill="transparent"
                    />
                    {isSelected && (
                      <line
                        x1={pt.x}
                        y1={padTop}
                        x2={pt.x}
                        y2={padTop + plotHeight}
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth={1}
                        strokeDasharray="3 3"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 5 : 2.5}
                      className={
                        isSelected
                          ? 'fill-[#22E584] stroke-[#0B120F] stroke-2'
                          : 'fill-[#22E584]/80'
                      }
                    />
                  </g>
                );
              })}
            </>
          )}

          {/* X-Axis Tick Marks & Day Labels */}
          {xLabels.map((dayNum) => {
            const idx = dayNum - 1;
            const x = padLeft + idx * xStep + xStep / 2;
            const axisY = padTop + plotHeight;
            return (
              <g key={dayNum}>
                <line
                  x1={x}
                  y1={axisY}
                  x2={x}
                  y2={axisY + 4}
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={axisY + 17}
                  textAnchor="middle"
                  className="fill-slate-300 text-[10.5px] font-mono tabular-nums"
                >
                  {dayNum} {shortMonth}
                </text>
              </g>
            );
          })}

          {/* Visible X-Axis Title Label */}
          <text
            x={padLeft + plotWidth / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-slate-400 text-[11px] font-medium tracking-wide"
          >
            Días del mes ({monthLabel.toLowerCase()})
          </text>

          {/* Interactive Floating Hover Tooltip (Date & Amount) */}
          {hoveredTooltip && (
            <g className="pointer-events-none">
              <rect
                x={hoveredTooltip.x}
                y={hoveredTooltip.y}
                width={hoveredTooltip.boxWidth}
                height={hoveredTooltip.boxHeight}
                rx={8}
                fill="#0D1512"
                stroke="rgba(34,229,132,0.5)"
                strokeWidth={1}
              />
              <text
                x={hoveredTooltip.x + 10}
                y={hoveredTooltip.y + 17}
                className="fill-slate-200 text-[10.5px] font-medium"
              >
                {hoveredTooltip.record.weekday} {hoveredTooltip.record.fullDateLabel}
              </text>
              <text
                x={hoveredTooltip.x + 10}
                y={hoveredTooltip.y + 34}
                className="fill-[#22E584] text-[11.5px] font-mono tabular-nums font-semibold"
              >
                {mode === 'daily'
                  ? formatCOP(hoveredTooltip.record.amount)
                  : `Acum: ${formatCOP(hoveredTooltip.record.cumulativeAmount)}`}
              </text>
              {mode === 'cumulative' && (
                <text
                  x={hoveredTooltip.x + 10}
                  y={hoveredTooltip.y + 49}
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  Día: {formatCOP(hoveredTooltip.record.amount)}
                </text>
              )}
            </g>
          )}
        </svg>
      </div>

      {/* Footer Highlights */}
      <div className="mt-3 pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
        <span>
          Mayor gasto:{' '}
          <strong className="font-medium text-white">
            {stats.maxRecord.dateLabel}
          </strong>{' '}
          <span className="font-mono tabular-nums text-slate-300">
            ({formatCOP(stats.maxRecord.amount)})
          </span>
        </span>
        <span aria-hidden="true" className="text-white/15">
          |
        </span>
        <span>
          Menor gasto:{' '}
          <strong className="font-medium text-white">
            {stats.minRecord.dateLabel}
          </strong>{' '}
          <span className="font-mono tabular-nums text-slate-300">
            ({formatCOP(stats.minRecord.amount)})
          </span>
        </span>
      </div>
    </section>
  );
}

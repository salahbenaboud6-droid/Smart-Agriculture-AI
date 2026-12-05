import { useState } from 'react';
import { Translations } from '../i18n/translations';
import { CropProfile, DiurnalPoint, IrrigationDecision } from '../types/agri';

interface DiurnalChartProps {
  data: DiurnalPoint[];
  crop: CropProfile;
  currentHour: number;
  t: Translations;
}

export function DiurnalChart({ data, crop, currentHour, t }: DiurnalChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const height = 230;
  const padL = 44;
  const padR = 44;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xForIndex = (i: number) => padL + (i / Math.max(1, data.length - 1)) * plotW;
  const yForMoisture = (m: number) => padT + (1 - Math.max(0, Math.min(100, m)) / 100) * plotH;
  const yForTemp = (temp: number) => padT + (1 - Math.max(0, Math.min(50, temp)) / 50) * plotH;

  const moisturePath = data
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForMoisture(pt.soilMoisture).toFixed(1)}`)
    .join(' ');

  const moistureAreaPath =
    moisturePath +
    ` L ${xForIndex(data.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xForIndex(0).toFixed(1)} ${(
      padT + plotH
    ).toFixed(1)} Z`;

  const tempPath = data
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForTemp(pt.airTemp).toFixed(1)}`)
    .join(' ');

  const targetTopY = yForMoisture(crop.targetMoistureMax);
  const targetBotY = yForMoisture(crop.targetMoistureMin);
  const currentX = padL + (Math.max(0, Math.min(23.5, currentHour)) / 23) * plotW;

  const activePoint = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{t.charts.diurnalTitle}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{t.charts.diurnalSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-sky-600 inline-block" />
            {t.charts.moistureSeries}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-600 inline-block" />
            {t.charts.tempSeries}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-emerald-500/20 border border-emerald-500/40 inline-block" />
            {t.charts.targetBand}
          </span>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block cursor-crosshair"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Optimal moisture target band */}
          <rect
            x={padL}
            y={targetTopY}
            width={plotW}
            height={Math.max(2, targetBotY - targetTopY)}
            fill="#10b981"
            fillOpacity="0.1"
          />

          {/* Horizontal moisture gridlines */}
          {[20, 40, 60, 80].map((tick) => {
            const y = yForMoisture(tick);
            return (
              <g key={tick}>
                <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#e2e8f0" strokeWidth="1" />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748b"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {/* Right Y-axis Temperature labels */}
          {[10, 20, 30, 40].map((tempTick) => {
            const y = yForTemp(tempTick);
            return (
              <text
                key={tempTick}
                x={padL + plotW + 8}
                y={y + 3.5}
                textAnchor="start"
                fontSize="10"
                fill="#b45309"
                fontFamily="JetBrains Mono, monospace"
              >
                {tempTick}°
              </text>
            );
          })}

          {/* Irrigation pulse vertical markers */}
          {data.map((pt, i) => {
            if (!pt.irrigated) return null;
            const x = xForIndex(i);
            return (
              <g key={pt.hour}>
                <rect x={x - 4} y={padT} width="8" height={plotH} fill="#0284c7" fillOpacity="0.12" />
                <circle cx={x} cy={yForMoisture(pt.soilMoisture)} r="4" fill="#0284c7" stroke="#ffffff" strokeWidth="1.5" />
              </g>
            );
          })}

          {/* Moisture area & curve */}
          <path d={moistureAreaPath} fill="#0284c7" fillOpacity="0.08" />
          <path d={moisturePath} fill="none" stroke="#0284c7" strokeWidth="2.2" />

          {/* Temperature dashed curve */}
          <path d={tempPath} fill="none" stroke="#d97706" strokeWidth="1.8" strokeDasharray="4 3" />

          {/* Current cycle hour marker */}
          <line x1={currentX} y1={padT} x2={currentX} y2={padT + plotH} stroke="#0f172a" strokeWidth="1.2" strokeDasharray="2 2" />

          {/* X-axis hour ticks */}
          {data
            .filter((_, i) => i % 3 === 0)
            .map((pt) => {
              const x = xForIndex(pt.hour);
              return (
                <text
                  key={pt.hour}
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#64748b"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {pt.label}
                </text>
              );
            })}

          {/* Hover crosshair & invisible hit zones */}
          {hoverIdx !== null && (
            <line
              x1={xForIndex(hoverIdx)}
              y1={padT}
              x2={xForIndex(hoverIdx)}
              y2={padT + plotH}
              stroke="#64748b"
              strokeWidth="1"
            />
          )}

          {data.map((pt, i) => {
            const sliceW = plotW / data.length;
            return (
              <rect
                key={pt.hour}
                x={xForIndex(i) - sliceW / 2}
                y={padT}
                width={sliceW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>

        {activePoint && (
          <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums text-slate-700">
            <span>
              {activePoint.label} · {t.charts.moistureSeries}: <strong>{activePoint.soilMoisture.toFixed(1)}%</strong> ·{' '}
              {t.charts.tempSeries}: <strong>{activePoint.airTemp.toFixed(1)}°C</strong> · RH:{' '}
              <strong>{activePoint.airHumidity.toFixed(0)}%</strong>
            </span>
            <span
              className={
                activePoint.decision === IrrigationDecision.IRRIGATE
                  ? 'text-sky-700 font-semibold'
                  : activePoint.decision === IrrigationDecision.DEFER
                  ? 'text-amber-700 font-semibold'
                  : 'text-emerald-700 font-semibold'
              }
            >
              {t.decisions[activePoint.decision]}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

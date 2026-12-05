import { useMemo, useState } from 'react';
import { Translations } from '../i18n/translations';
import { predictWithForest } from '../ml/randomForest';
import {
  CropProfile,
  DecisionTreeNode,
  FeatureKey,
  ForestPrediction,
  IrrigationDecision,
  Language,
  SensorReading,
  TrainedForest,
} from '../types/agri';

interface RandomForestViewProps {
  forest: TrainedForest;
  prediction: ForestPrediction;
  reading: SensorReading;
  crop: CropProfile;
  onApplyCoordinates: (soilMoisture: number, airTemp: number) => void;
  t: Translations;
  lang: Language;
}

interface PositionedNode {
  node: DecisionTreeNode;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
  branchLabel?: string;
}

function layoutTree(node: DecisionTreeNode, width: number, topY = 34, levelH = 66): PositionedNode[] {
  const result: PositionedNode[] = [];

  function walk(
    n: DecisionTreeNode,
    xMin: number,
    xMax: number,
    y: number,
    parentX?: number,
    parentY?: number,
    branchLabel?: string
  ) {
    const x = (xMin + xMax) / 2;
    result.push({ node: n, x, y, parentX, parentY, branchLabel });
    if (!n.isLeaf && n.left && n.right) {
      walk(n.left, xMin, x, y + levelH, x, y, '≤');
      walk(n.right, x, xMax, y + levelH, x, y, '>');
    }
  }

  walk(node, 16, width - 16, topY);
  return result;
}

function shortFeatureName(feature: FeatureKey, lang: Language): string {
  switch (feature) {
    case 'soilMoisture':
      return lang === 'fr' ? 'Sol%' : 'Moist%';
    case 'airTemp':
      return 'Temp°C';
    case 'airHumidity':
      return 'Air%';
    case 'hourOfDay':
      return lang === 'fr' ? 'Heure' : 'Hour';
  }
}

function decisionColors(decision: IrrigationDecision) {
  if (decision === IrrigationDecision.IRRIGATE) {
    return {
      text: 'text-sky-700',
      bg: 'bg-sky-50',
      border: 'border-sky-300',
      fill: '#0284c7',
      softFill: '#e0f2fe',
    };
  }
  if (decision === IrrigationDecision.DEFER) {
    return {
      text: 'text-amber-700',
      bg: 'bg-amber-50',
      border: 'border-amber-300',
      fill: '#d97706',
      softFill: '#fef3c7',
    };
  }
  return {
    text: 'text-emerald-700',
    bg: 'bg-emerald-50',
    border: 'border-emerald-300',
    fill: '#059669',
    softFill: '#d1fae5',
  };
}

export function RandomForestView({
  forest,
  prediction,
  reading,
  crop,
  onApplyCoordinates,
  t,
  lang,
}: RandomForestViewProps) {
  const [selectedTreeIdx, setSelectedTreeIdx] = useState(0);

  const selectedTree = forest.trees[selectedTreeIdx] ?? forest.trees[0];
  const selectedEval = prediction.treeEvaluations[selectedTreeIdx];
  const visitedSet = new Set(selectedEval?.visitedNodeIds ?? []);

  const treeWidth = 760;
  const positionedNodes = useMemo(() => layoutTree(selectedTree, treeWidth), [selectedTree]);

  // 2D Decision boundary grid (Soil Moisture 10..85 vs Air Temp 10..42)
  const boundaryCells = useMemo(() => {
    const cols = 16;
    const rows = 10;
    const cells: Array<{
      col: number;
      row: number;
      moisture: number;
      temp: number;
      decision: IrrigationDecision;
    }> = [];

    for (let r = 0; r < rows; r++) {
      // Top row = highest temp (42C), bottom row = lowest temp (10C)
      const temp = Number((42 - (r / (rows - 1)) * 32).toFixed(1));
      for (let c = 0; c < cols; c++) {
        const moisture = Number((10 + (c / (cols - 1)) * 75).toFixed(1));
        const pred = predictWithForest(
          forest,
          {
            soilMoisture: moisture,
            airTemp: temp,
            airHumidity: reading.airHumidity,
            hourOfDay: reading.hourOfDay,
          },
          crop
        );
        cells.push({ col: c, row: r, moisture, temp, decision: pred.decision });
      }
    }
    return { cols, rows, cells };
  }, [forest, crop, reading.airHumidity, reading.hourOfDay]);

  const featureRows: Array<{ key: FeatureKey; label: string; value: number }> = (
    [
      { key: 'soilMoisture', label: t.forestView.featureLabels.soilMoisture, value: forest.featureImportance.soilMoisture },
      { key: 'airTemp', label: t.forestView.featureLabels.airTemp, value: forest.featureImportance.airTemp },
      { key: 'airHumidity', label: t.forestView.featureLabels.airHumidity, value: forest.featureImportance.airHumidity },
      { key: 'hourOfDay', label: t.forestView.featureLabels.hourOfDay, value: forest.featureImportance.hourOfDay },
    ] satisfies Array<{ key: FeatureKey; label: string; value: number }>
  ).sort((a, b) => b.value - a.value);

  const markerX = Math.max(0, Math.min(100, ((reading.soilMoisture - 10) / 75) * 100));
  const markerY = Math.max(0, Math.min(100, ((42 - reading.airTemp) / 32) * 100));

  return (
    <div className="space-y-6">
      {/* Section Header + Model Summary */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.forestView.title}</h1>
          <p className="text-sm text-slate-500 mt-1">{t.forestView.subtitle}</p>
        </div>

        <div className="grid grid-cols-3 gap-6 border-t lg:border-t-0 pt-4 lg:pt-0 border-slate-100">
          <div>
            <div className="text-xs text-slate-500">{t.forestView.oobAccuracy}</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-emerald-700 mt-0.5">
              {forest.oobAccuracy.toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{t.forestView.ensembleSize}</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
              {t.forestView.treesCountLabel}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{t.forestView.trainingSet}</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
              {forest.trainingSamples} <span className="text-xs font-normal text-slate-500">{t.forestView.samplesUnit}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 15-Tree Live Vote Grid */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{t.forestView.votesTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.forestView.treeInspectorHint}</p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600">
            IRRIGATE: {prediction.votes.IRRIGATE} · STANDBY: {prediction.votes.STANDBY} · DEFER: {prediction.votes.DEFER}
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-15 gap-2">
          {prediction.treeEvaluations.map((ev) => {
            const isSelected = ev.treeIndex === selectedTreeIdx;
            const colors = decisionColors(ev.prediction);
            return (
              <button
                key={ev.treeIndex}
                type="button"
                onClick={() => setSelectedTreeIdx(ev.treeIndex)}
                className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : `${colors.border} ${colors.bg} ${colors.text} hover:border-slate-400`
                }`}
              >
                <div className="text-[11px] font-mono tabular-nums opacity-80">
                  #{String(ev.treeIndex + 1).padStart(2, '0')}
                </div>
                <div className="text-xs font-mono font-semibold mt-1 truncate">
                  {ev.prediction === IrrigationDecision.IRRIGATE
                    ? 'IRR'
                    : ev.prediction === IrrigationDecision.DEFER
                    ? 'DEF'
                    : 'STB'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tree Visualizer + Feature Importance & Decision Boundary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Binary Decision Tree Path SVG */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              {t.forestView.treeInspectorTitle} · #{String(selectedTreeIdx + 1).padStart(2, '0')}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              n = {selectedTree.samples} · Gini {selectedTree.gini.toFixed(2)}
            </span>
          </div>

          <div className="overflow-x-auto flex-1">
            <svg viewBox={`0 0 ${treeWidth} 330`} className="w-full min-w-[600px] h-auto block">
              {/* Edges */}
              {positionedNodes.map((item) => {
                if (item.parentX === undefined || item.parentY === undefined) return null;
                const onActivePath = visitedSet.has(item.node.id);
                return (
                  <g key={`edge-${item.node.id}`}>
                    <line
                      x1={item.parentX}
                      y1={item.parentY + 14}
                      x2={item.x}
                      y2={item.y - 14}
                      stroke={onActivePath ? '#0f172a' : '#cbd5e1'}
                      strokeWidth={onActivePath ? 2.2 : 1.1}
                    />
                    <text
                      x={(item.parentX + item.x) / 2}
                      y={(item.parentY + item.y) / 2}
                      textAnchor="middle"
                      fontSize="9"
                      fill={onActivePath ? '#0f172a' : '#94a3b8'}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {item.branchLabel}
                    </text>
                  </g>
                );
              })}

              {/* Nodes */}
              {positionedNodes.map((item) => {
                const { node, x, y } = item;
                const onActivePath = visitedSet.has(node.id);
                const colors = decisionColors(node.prediction);

                if (node.isLeaf) {
                  return (
                    <g key={node.id} transform={`translate(${x}, ${y})`}>
                      <rect
                        x="-26"
                        y="-12"
                        width="52"
                        height="24"
                        rx="4"
                        fill={onActivePath ? colors.fill : colors.softFill}
                        stroke={onActivePath ? '#0f172a' : colors.fill}
                        strokeWidth={onActivePath ? 2 : 1}
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="600"
                        fill={onActivePath ? '#ffffff' : '#0f172a'}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {node.prediction === IrrigationDecision.IRRIGATE
                          ? 'IRR'
                          : node.prediction === IrrigationDecision.DEFER
                          ? 'DEF'
                          : 'STB'}
                      </text>
                    </g>
                  );
                }

                return (
                  <g key={node.id} transform={`translate(${x}, ${y})`}>
                    <rect
                      x="-44"
                      y="-14"
                      width="88"
                      height="28"
                      rx="4"
                      fill={onActivePath ? '#0f172a' : '#f8fafc'}
                      stroke={onActivePath ? '#0f172a' : '#cbd5e1'}
                      strokeWidth={onActivePath ? 1.8 : 1}
                    />
                    <text
                      x="0"
                      y="3"
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight={onActivePath ? '600' : '500'}
                      fill={onActivePath ? '#ffffff' : '#334155'}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {node.feature ? `${shortFeatureName(node.feature, lang)}≤${node.threshold?.toFixed(1)}` : 'Leaf'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right Stack: Feature Importance + 2D Boundary Map */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">{t.forestView.featureImportanceTitle}</h2>
            <div className="space-y-3">
              {featureRows.map((row) => (
                <div key={row.key}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-700 font-medium">{row.label}</span>
                    <span className="font-mono tabular-nums text-slate-900 font-semibold">{row.value.toFixed(1)}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all duration-200"
                      style={{ width: `${Math.max(4, row.value)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="mb-3">
              <h2 className="text-sm font-semibold text-slate-900">{t.forestView.boundaryTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{t.forestView.boundarySubtitle}</p>
            </div>

            <div className="relative">
              <div
                className="grid gap-0.5 border border-slate-200 rounded overflow-hidden"
                style={{ gridTemplateColumns: `repeat(${boundaryCells.cols}, minmax(0, 1fr))` }}
              >
                {boundaryCells.cells.map((cell) => {
                  const bgClass =
                    cell.decision === IrrigationDecision.IRRIGATE
                      ? 'bg-sky-500/80 hover:bg-sky-600'
                      : cell.decision === IrrigationDecision.DEFER
                      ? 'bg-amber-400/85 hover:bg-amber-500'
                      : 'bg-emerald-500/75 hover:bg-emerald-600';
                  return (
                    <button
                      key={`${cell.row}-${cell.col}`}
                      type="button"
                      onClick={() => onApplyCoordinates(cell.moisture, cell.temp)}
                      title={`${cell.moisture}% · ${cell.temp}°C → ${t.decisions[cell.decision]}`}
                      className={`h-4 sm:h-4.5 transition-colors cursor-crosshair ${bgClass}`}
                      aria-label={`${cell.moisture}% ${cell.temp}°C`}
                    />
                  );
                })}
              </div>

              {/* Current sensor crosshair */}
              <div
                className="pointer-events-none absolute w-3.5 h-3.5 -ml-1.5 -mt-1.5 rounded-full border-2 border-white bg-slate-900 shadow"
                style={{ left: `${markerX}%`, top: `${markerY}%` }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
              <span>10%</span>
              <span>{t.forestView.featureLabels.soilMoisture}</span>
              <span>85%</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-sky-500 inline-block rounded-xs" />
                IRRIGATE
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-emerald-500 inline-block rounded-xs" />
                STANDBY
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-amber-400 inline-block rounded-xs" />
                DEFER
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

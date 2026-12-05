import { Camera, Pause, Play } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DiurnalChart } from './components/DiurnalChart';
import { HardwareView } from './components/HardwareView';
import { HistoryView } from './components/HistoryView';
import { RandomForestView } from './components/RandomForestView';
import { SoilFieldDiagram } from './components/SoilFieldDiagram';
import { TopBar } from './components/TopBar';
import {
  buildInitialTelemetryLogs,
  CROP_PROFILES,
  DEFAULT_CALIBRATION,
  generateDiurnalCurve,
  SCENARIO_PRESETS,
} from './data/presets';
import { TRANSLATIONS } from './i18n/translations';
import {
  moistureToRawAdc,
  predictWithForest,
  trainRandomForest,
} from './ml/randomForest';
import {
  AdcCalibration,
  IrrigationDecision,
  Language,
  RelayMode,
  SensorReading,
  TelemetryLogEntry,
  WorkspaceTab,
} from './types/agri';

function formatHour(hour: number): string {
  const whole = Math.floor(hour);
  const mins = Math.round((hour - whole) * 60);
  return `${String(whole).padStart(2, '0')}:${String(mins === 60 ? 0 : mins).padStart(2, '0')}`;
}

export default function App() {
  const [lang, setLang] = useState<Language>('fr');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('console');
  const [cropId, setCropId] = useState<string>(CROP_PROFILES[0].id);
  const [calibration, setCalibration] = useState<AdcCalibration>(DEFAULT_CALIBRATION);
  const [relayMode, setRelayMode] = useState<RelayMode>(RelayMode.AUTO);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  const [reading, setReading] = useState<SensorReading>({
    soilMoisture: 34.5,
    airTemp: 23.8,
    airHumidity: 54,
    hourOfDay: 7.5,
  });

  const crop = useMemo(
    () => CROP_PROFILES.find((c) => c.id === cropId) ?? CROP_PROFILES[0],
    [cropId]
  );

  const forest = useMemo(() => trainRandomForest(crop, 15), [crop]);
  const prediction = useMemo(
    () => predictWithForest(forest, reading, crop),
    [forest, reading, crop]
  );

  const diurnalData = useMemo(() => generateDiurnalCurve(crop), [crop]);

  const [logs, setLogs] = useState<TelemetryLogEntry[]>(() =>
    buildInitialTelemetryLogs(CROP_PROFILES[0], DEFAULT_CALIBRATION)
  );

  const t = TRANSLATIONS[lang];

  const valveOpen =
    relayMode === RelayMode.FORCE_ON
      ? true
      : relayMode === RelayMode.FORCE_OFF
      ? false
      : prediction.decision === IrrigationDecision.IRRIGATE;

  const rawAdc = moistureToRawAdc(reading.soilMoisture, calibration);

  // 24h continuous evapotranspiration & irrigation cycle simulation
  useEffect(() => {
    if (!isSimulating) return;
    const timer = window.setInterval(() => {
      setReading((prev) => {
        const nextHour = Number(((prev.hourOfDay + 0.5) % 24).toFixed(1));
        const nextTemp = Number(
          (18.5 + 9.5 * Math.sin(((nextHour - 8) / 24) * Math.PI * 2)).toFixed(1)
        );
        const nextHum = Number(
          Math.max(
            24,
            Math.min(92, 68 - 22 * Math.sin(((nextHour - 8) / 24) * Math.PI * 2))
          ).toFixed(0)
        );

        const currentPred = predictWithForest(forest, prev, crop);
        const currentlyIrrigating =
          relayMode === RelayMode.FORCE_ON ||
          (relayMode === RelayMode.AUTO &&
            currentPred.decision === IrrigationDecision.IRRIGATE);

        const evapDelta = nextTemp > 26 ? 1.4 : 0.6;
        const nextMoisture = currentlyIrrigating
          ? Math.min(crop.targetMoistureMax, Number((prev.soilMoisture + 4.8).toFixed(1)))
          : Math.max(12, Number((prev.soilMoisture - evapDelta).toFixed(1)));

        return {
          soilMoisture: nextMoisture,
          airTemp: nextTemp,
          airHumidity: nextHum,
          hourOfDay: nextHour,
        };
      });
    }, 650);

    return () => window.clearInterval(timer);
  }, [isSimulating, forest, crop, relayMode]);

  const handleCropChange = (nextCropId: string) => {
    setCropId(nextCropId);
    const nextCrop = CROP_PROFILES.find((c) => c.id === nextCropId) ?? CROP_PROFILES[0];
    setLogs(buildInitialTelemetryLogs(nextCrop, calibration));
  };

  const handleLogCurrent = () => {
    const nowTime = formatHour(reading.hourOfDay);
    const noteFr =
      relayMode !== RelayMode.AUTO
        ? `Forçage manuel (${relayMode === RelayMode.FORCE_ON ? 'ON' : 'OFF'})`
        : prediction.decision === IrrigationDecision.IRRIGATE
        ? `Capture console — impulsion ${prediction.recommendedMinutes} min`
        : prediction.decision === IrrigationDecision.DEFER
        ? 'Capture console — évaporation midi élevée'
        : 'Capture console — plage hydrique nominale';

    const noteEn =
      relayMode !== RelayMode.AUTO
        ? `Manual override (${relayMode === RelayMode.FORCE_ON ? 'ON' : 'OFF'})`
        : prediction.decision === IrrigationDecision.IRRIGATE
        ? `Console snapshot — ${prediction.recommendedMinutes} min pulse`
        : prediction.decision === IrrigationDecision.DEFER
        ? 'Console snapshot — high midday evaporation'
        : 'Console snapshot — nominal root moisture';

    const entry: TelemetryLogEntry = {
      id: `snap-${Date.now()}`,
      timestamp: `2026-12-05 ${nowTime}`,
      cropId: crop.id,
      soilMoisture: reading.soilMoisture,
      rawAdc,
      airTemp: reading.airTemp,
      airHumidity: reading.airHumidity,
      hourOfDay: reading.hourOfDay,
      decision: prediction.decision,
      confidence: prediction.confidence,
      valveOpen,
      mode: relayMode,
      noteFr,
      noteEn,
    };

    setLogs((prev) => [entry, ...prev]);
  };

  const decisionColor =
    prediction.decision === IrrigationDecision.IRRIGATE
      ? {
          badgeText: 'text-sky-700',
          border: 'border-sky-200',
          bg: 'bg-sky-50/70',
          glyph: '●',
        }
      : prediction.decision === IrrigationDecision.DEFER
      ? {
          badgeText: 'text-amber-700',
          border: 'border-amber-200',
          bg: 'bg-amber-50/70',
          glyph: '▲',
        }
      : {
          badgeText: 'text-emerald-700',
          border: 'border-emerald-200',
          bg: 'bg-emerald-50/70',
          glyph: '○',
        };

  const reasonText =
    prediction.decision === IrrigationDecision.IRRIGATE
      ? t.decisions.irrigateReason
      : prediction.decision === IrrigationDecision.DEFER
      ? t.decisions.deferReason
      : t.decisions.standbyReason;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onExportCpp={() => setActiveTab('hardware')}
        t={t}
      />

      {/* Workspace Control Strip */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="crop-select" className="text-xs font-medium text-slate-500">
              {t.toolbar.cropLabel}
            </label>
            <select
              id="crop-select"
              value={cropId}
              onChange={(e) => handleCropChange(e.target.value)}
              className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              {CROP_PROFILES.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'fr' ? `${c.nameFr} · ${c.soilTypeFr}` : `${c.nameEn} · ${c.soilTypeEn}`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsSimulating((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSimulating
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isSimulating ? t.toolbar.pauseSim : t.toolbar.playSim}
            </button>

            <button
              type="button"
              onClick={handleLogCurrent}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              {t.toolbar.logSnapshot}
            </button>

            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setLang('fr')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  lang === 'fr' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Workspace Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'console' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sensor Control Column */}
            <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-lg p-5 space-y-6">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{t.sidebar.sensorsTitle}</h2>
                <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                  {t.sidebar.rawAdcLabel}: <span className="text-slate-800 font-medium">{rawAdc}</span> / 4095
                </p>
              </div>

              <div className="space-y-4">
                {/* Soil Moisture Slider */}
                <div>
                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <label htmlFor="soil-slider" className="font-medium text-slate-700">
                      {t.sidebar.soilMoisture}
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {reading.soilMoisture.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    id="soil-slider"
                    type="range"
                    min={8}
                    max={92}
                    step={0.5}
                    value={reading.soilMoisture}
                    onChange={(e) => {
                      setIsSimulating(false);
                      setReading((r) => ({ ...r, soilMoisture: Number(e.target.value) }));
                    }}
                    className="w-full agri-slider"
                  />
                </div>

                {/* Air Temperature Slider */}
                <div>
                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <label htmlFor="temp-slider" className="font-medium text-slate-700">
                      {t.sidebar.airTemp}
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {reading.airTemp.toFixed(1)} °C
                    </span>
                  </div>
                  <input
                    id="temp-slider"
                    type="range"
                    min={6}
                    max={44}
                    step={0.2}
                    value={reading.airTemp}
                    onChange={(e) => {
                      setIsSimulating(false);
                      setReading((r) => ({ ...r, airTemp: Number(e.target.value) }));
                    }}
                    className="w-full agri-slider"
                  />
                </div>

                {/* Air Humidity Slider */}
                <div>
                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <label htmlFor="humidity-slider" className="font-medium text-slate-700">
                      {t.sidebar.airHumidity}
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {reading.airHumidity.toFixed(0)}%
                    </span>
                  </div>
                  <input
                    id="humidity-slider"
                    type="range"
                    min={15}
                    max={96}
                    step={1}
                    value={reading.airHumidity}
                    onChange={(e) => {
                      setIsSimulating(false);
                      setReading((r) => ({ ...r, airHumidity: Number(e.target.value) }));
                    }}
                    className="w-full agri-slider"
                  />
                </div>

                {/* Hour of Day Slider */}
                <div>
                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <label htmlFor="hour-slider" className="font-medium text-slate-700">
                      {t.sidebar.hourOfDay}
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatHour(reading.hourOfDay)}
                    </span>
                  </div>
                  <input
                    id="hour-slider"
                    type="range"
                    min={0}
                    max={23.5}
                    step={0.5}
                    value={reading.hourOfDay}
                    onChange={(e) => {
                      setIsSimulating(false);
                      setReading((r) => ({ ...r, hourOfDay: Number(e.target.value) }));
                    }}
                    className="w-full agri-slider"
                  />
                </div>
              </div>

              {/* Scenario Presets */}
              <div className="border-t border-slate-100 pt-4">
                <h3 className="text-xs font-medium text-slate-500 mb-2.5">{t.sidebar.scenariosTitle}</h3>
                <div className="grid grid-cols-2 gap-2">
                  {SCENARIO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setIsSimulating(false);
                        setReading(preset.reading);
                      }}
                      className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors text-left truncate cursor-pointer"
                    >
                      {lang === 'fr' ? preset.labelFr : preset.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual Solenoid Relay Override */}
              <div className="border-t border-slate-100 pt-4 space-y-2.5">
                <h3 className="text-xs font-medium text-slate-500">{t.sidebar.relayTitle}</h3>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: RelayMode.AUTO, label: 'Auto' },
                      { id: RelayMode.FORCE_ON, label: 'ON' },
                      { id: RelayMode.FORCE_OFF, label: 'OFF' },
                    ] as const
                  ).map((modeItem) => (
                    <button
                      key={modeItem.id}
                      type="button"
                      onClick={() => setRelayMode(modeItem.id)}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        relayMode === modeItem.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {modeItem.label}
                    </button>
                  ))}
                </div>
                {relayMode !== RelayMode.AUTO && (
                  <p className="text-xs text-amber-700 font-medium">{t.sidebar.relayOverrideNote}</p>
                )}
              </div>
            </aside>

            {/* Right Main Viewport */}
            <div className="lg:col-span-8 xl:col-span-9 space-y-6">
              {/* Primary Decision Banner */}
              <section
                className={`border rounded-lg p-5 ${decisionColor.border} ${decisionColor.bg} transition-colors`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-600">
                      <span>
                        {t.decisions.consensus}: {prediction.votes[prediction.decision]} / {forest.trees.length}{' '}
                        {t.decisions.treesUnit}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{prediction.confidence.toFixed(1)}%</span>
                      <span aria-hidden="true">·</span>
                      <span>{valveOpen ? t.decisions.gpioHigh : t.decisions.gpioLow}</span>
                    </div>
                    <h1 className={`text-xl sm:text-2xl font-semibold tracking-tight ${decisionColor.badgeText}`}>
                      {decisionColor.glyph} {t.decisions[prediction.decision]}
                    </h1>
                    <p className="text-sm text-slate-700 max-w-2xl">{reasonText}</p>
                  </div>

                  <div className="flex items-center gap-6 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-200/70">
                    <div>
                      <div className="text-xs text-slate-500">{t.decisions.pulseDuration}</div>
                      <div className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                        {valveOpen ? `${prediction.recommendedMinutes || crop.recommendedPulseMin} min` : '0 min'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">{t.decisions.waterDose}</div>
                      <div className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                        {valveOpen ? `${prediction.waterVolumeLitersPerSqm || 2.8} L/m²` : '0.0 L/m²'}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Cross-Section Physical Field & Sensor Schematic */}
              <SoilFieldDiagram
                reading={reading}
                rawAdc={rawAdc}
                valveOpen={valveOpen}
                decision={prediction.decision}
                crop={crop}
                lang={lang}
              />

              {/* 4-Column Precision Telemetry Strip */}
              <section className="grid grid-cols-2 md:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y md:divide-y-0 md:divide-x divide-slate-200">
                <div className="p-4">
                  <div className="text-xs text-slate-500">{t.kpis.soilMoisture}</div>
                  <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {reading.soilMoisture.toFixed(1)}
                    <span className="text-xs font-normal text-slate-400 ml-1">%</span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                    {t.kpis.targetRange}: {crop.targetMoistureMin}–{crop.targetMoistureMax}%
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-xs text-slate-500">{t.kpis.airTemp}</div>
                  <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {reading.airTemp.toFixed(1)}
                    <span className="text-xs font-normal text-slate-400 ml-1">°C</span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                    {t.kpis.dewPoint}: {prediction.dewPointC.toFixed(1)} °C
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-xs text-slate-500">{t.kpis.airHumidity}</div>
                  <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {reading.airHumidity.toFixed(0)}
                    <span className="text-xs font-normal text-slate-400 ml-1">%RH</span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                    {t.kpis.vpd}: {prediction.vpdKpa.toFixed(2)} kPa
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-xs text-slate-500">{t.kpis.flowOutput}</div>
                  <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {valveOpen ? crop.flowRateLpm.toFixed(1) : '0.0'}
                    <span className="text-xs font-normal text-slate-400 ml-1">L/min</span>
                  </div>
                  <div className="text-xs font-mono text-slate-500 mt-1">
                    {valveOpen ? t.decisions.valveOpen : t.decisions.valveClosed}
                  </div>
                </div>
              </section>

              {/* 24-Hour Soil Moisture & Thermal Curve */}
              <DiurnalChart
                data={diurnalData}
                crop={crop}
                currentHour={reading.hourOfDay}
                t={t}
              />
            </div>
          </div>
        )}

        {activeTab === 'forest' && (
          <RandomForestView
            forest={forest}
            prediction={prediction}
            reading={reading}
            crop={crop}
            onApplyCoordinates={(soilMoisture, airTemp) => {
              setIsSimulating(false);
              setReading((r) => ({ ...r, soilMoisture, airTemp }));
            }}
            t={t}
            lang={lang}
          />
        )}

        {activeTab === 'hardware' && (
          <HardwareView
            forest={forest}
            crop={crop}
            reading={reading}
            calibration={calibration}
            onUpdateCalibration={setCalibration}
            t={t}
            lang={lang}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            logs={logs}
            onLogCurrent={handleLogCurrent}
            t={t}
            lang={lang}
          />
        )}
      </main>
    </div>
  );
}

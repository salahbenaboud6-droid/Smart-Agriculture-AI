import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DEFAULT_CALIBRATION, ESP32_PINS } from '../data/presets';
import { Translations } from '../i18n/translations';
import { exportForestToCpp, moistureToRawAdc } from '../ml/randomForest';
import { AdcCalibration, CropProfile, Language, SensorReading, TrainedForest } from '../types/agri';

interface HardwareViewProps {
  forest: TrainedForest;
  crop: CropProfile;
  reading: SensorReading;
  calibration: AdcCalibration;
  onUpdateCalibration: (next: AdcCalibration) => void;
  t: Translations;
  lang: Language;
}

export function HardwareView({
  forest,
  crop,
  reading,
  calibration,
  onUpdateCalibration,
  t,
  lang,
}: HardwareViewProps) {
  const [selectedPinId, setSelectedPinId] = useState<string>(ESP32_PINS[0].id);
  const [copied, setCopied] = useState(false);

  const selectedPin = ESP32_PINS.find((p) => p.id === selectedPinId) ?? ESP32_PINS[0];
  const currentAdc = moistureToRawAdc(reading.soilMoisture, calibration);

  const cppCode = useMemo(
    () => exportForestToCpp(forest, crop, calibration),
    [forest, crop, calibration]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cppCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored safely
    }
  };

  const handleDownloadIno = () => {
    const blob = new Blob([cppCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `terranode_${crop.id}_esp32.ino`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h1 className="text-xl font-semibold text-slate-900">{t.hardwareView.title}</h1>
        <p className="text-sm text-slate-500 mt-1">{t.hardwareView.subtitle}</p>
      </div>

      {/* Pinout Schematic + Calibration */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Interactive ESP32 Pinout */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
            <h2 className="text-sm font-semibold text-slate-900">{t.hardwareView.pinoutTitle}</h2>
            <span className="text-xs text-slate-500">{t.hardwareView.selectPinHint}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center flex-1">
            <div className="md:col-span-7">
              <svg viewBox="0 0 380 280" className="w-full h-auto block select-none">
                {/* Board PCB */}
                <rect x="112" y="24" width="156" height="232" rx="8" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
                {/* Wi-Fi RF Shield */}
                <rect x="136" y="38" width="108" height="58" rx="3" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
                <text x="190" y="64" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1e293b" fontFamily="JetBrains Mono, monospace">
                  ESP-WROOM-32
                </text>
                <text x="190" y="79" textAnchor="middle" fontSize="8.5" fill="#475569" fontFamily="JetBrains Mono, monospace">
                  Wi-Fi / BLE MCU
                </text>

                {/* USB-C / MicroUSB Port */}
                <rect x="166" y="236" width="48" height="22" rx="2" fill="#94a3b8" />
                <text x="190" y="228" textAnchor="middle" fontSize="8" fill="#94a3b8" fontFamily="JetBrains Mono, monospace">
                  USB 5V
                </text>

                {/* Interactive Pin Traces */}
                {ESP32_PINS.map((pin) => {
                  const active = pin.id === selectedPin.id;
                  const labelX = pin.side === 'left' ? 12 : 304;
                  const traceEndX = pin.side === 'left' ? 112 : 268;
                  const pinCircleX = pin.side === 'left' ? 122 : 258;
                  return (
                    <g
                      key={pin.id}
                      onClick={() => setSelectedPinId(pin.id)}
                      className="cursor-pointer"
                    >
                      <line
                        x1={pin.x}
                        y1={pin.y}
                        x2={traceEndX}
                        y2={pin.y}
                        stroke={active ? '#059669' : '#94a3b8'}
                        strokeWidth={active ? 2.4 : 1.3}
                      />
                      <circle
                        cx={pinCircleX}
                        cy={pin.y}
                        r={active ? 5 : 4}
                        fill={active ? '#10b981' : '#e2e8f0'}
                        stroke="#0f172a"
                        strokeWidth="1"
                      />
                      <rect
                        x={labelX}
                        y={pin.y - 12}
                        width={pin.side === 'left' ? 78 : 72}
                        height="24"
                        rx="4"
                        fill={active ? '#059669' : '#f8fafc'}
                        stroke={active ? '#059669' : '#cbd5e1'}
                        strokeWidth="1"
                      />
                      <text
                        x={labelX + (pin.side === 'left' ? 39 : 36)}
                        y={pin.y + 3.5}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="600"
                        fill={active ? '#ffffff' : '#0f172a'}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pin.gpio.split(' ')[0]} {pin.gpio.split(' ')[1]}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Peripheral Details */}
            <div className="md:col-span-5 border border-slate-200 rounded-lg p-4 bg-slate-50/70 space-y-3">
              <div>
                <div className="text-xs font-mono text-emerald-700 font-semibold">{selectedPin.gpio}</div>
                <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                  {lang === 'fr' ? selectedPin.componentFr : selectedPin.componentEn}
                </h3>
              </div>

              <dl className="space-y-2 text-xs border-t border-slate-200 pt-3">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Protocol</dt>
                  <dd className="font-mono text-slate-900 font-medium">{selectedPin.protocol}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Voltage</dt>
                  <dd className="font-mono text-slate-900 font-medium">{selectedPin.voltage}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Signal</dt>
                  <dd className="font-mono text-slate-900 font-medium">{selectedPin.signalRange}</dd>
                </div>
              </dl>

              <p className="text-xs text-slate-600 leading-relaxed border-t border-slate-200 pt-3">
                {lang === 'fr' ? selectedPin.roleFr : selectedPin.roleEn}
              </p>
            </div>
          </div>
        </div>

        {/* Capacitive Sensor 12-Bit ADC Calibration */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-sm font-semibold text-slate-900">{t.hardwareView.calibrationTitle}</h2>
              <button
                type="button"
                onClick={() => onUpdateCalibration(DEFAULT_CALIBRATION)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.hardwareView.resetCalibration}
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="adc-dry-slider" className="font-medium text-slate-700">
                    {t.hardwareView.adcDryLabel}
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">{calibration.adcDry}</span>
                </div>
                <input
                  id="adc-dry-slider"
                  type="range"
                  min={2600}
                  max={4095}
                  step={10}
                  value={calibration.adcDry}
                  onChange={(e) =>
                    onUpdateCalibration({
                      ...calibration,
                      adcDry: Math.max(calibration.adcWet + 300, Number(e.target.value)),
                    })
                  }
                  className="w-full agri-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <label htmlFor="adc-wet-slider" className="font-medium text-slate-700">
                    {t.hardwareView.adcWetLabel}
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">{calibration.adcWet}</span>
                </div>
                <input
                  id="adc-wet-slider"
                  type="range"
                  min={800}
                  max={2300}
                  step={10}
                  value={calibration.adcWet}
                  onChange={(e) =>
                    onUpdateCalibration({
                      ...calibration,
                      adcWet: Math.min(calibration.adcDry - 300, Number(e.target.value)),
                    })
                  }
                  className="w-full agri-slider"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-slate-500">{t.hardwareView.currentAdcLabel}</span>
              <span className="text-2xl font-mono font-semibold tabular-nums text-sky-700">
                {currentAdc} <span className="text-xs font-normal text-slate-400">/ 4095</span>
              </span>
            </div>
            <div className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded px-3 py-2">
              % = (({calibration.adcDry} - {currentAdc}) / ({calibration.adcDry} - {calibration.adcWet})) × 100 ={' '}
              <strong>{reading.soilMoisture.toFixed(1)}%</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Embedded C++ Sketch with Exported Random Forest */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{t.hardwareView.firmwareTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.hardwareView.firmwareSubtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t.hardwareView.copied : t.hardwareView.copyCode}
            </button>
            <button
              type="button"
              onClick={handleDownloadIno}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-emerald-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.hardwareView.downloadIno}
            </button>
          </div>
        </div>

        <pre className="p-5 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto max-h-[440px]">
          <code>{cppCode}</code>
        </pre>
      </div>
    </div>
  );
}

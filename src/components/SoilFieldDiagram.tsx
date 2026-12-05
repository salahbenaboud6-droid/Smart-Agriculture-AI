import { CropProfile, IrrigationDecision, Language, SensorReading } from '../types/agri';

interface SoilFieldDiagramProps {
  reading: SensorReading;
  rawAdc: number;
  valveOpen: boolean;
  decision: IrrigationDecision;
  crop: CropProfile;
  lang: Language;
}

export function SoilFieldDiagram({
  reading,
  rawAdc,
  valveOpen,
  decision,
  crop,
  lang,
}: SoilFieldDiagramProps) {
  // Visual soil saturation opacity & depth color based on soilMoisture (0-100)
  const moistureRatio = Math.max(0.08, Math.min(1, reading.soilMoisture / 100));
  const skyBg =
    reading.hourOfDay >= 20 || reading.hourOfDay < 6
      ? '#0f172a'
      : reading.airTemp >= crop.heatDeferTemp
      ? '#fef3c7'
      : '#f0f9ff';
  const skyText =
    reading.hourOfDay >= 20 || reading.hourOfDay < 6 ? '#cbd5e1' : '#334155';

  // Soil color transitions from arid sand (#d6c3a5) to hydrated loam (#4a3525)
  const r = Math.round(214 - moistureRatio * 135);
  const g = Math.round(195 - moistureRatio * 138);
  const b = Math.round(165 - moistureRatio * 124);
  const soilFill = `rgb(${r}, ${g}, ${b})`;

  const isDryWarning = reading.soilMoisture < crop.targetMoistureMin;
  const probeColor = valveOpen ? '#0284c7' : isDryWarning ? '#d97706' : '#059669';

  return (
    <div className="w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
      <svg
        viewBox="0 0 760 280"
        className="w-full h-auto block select-none"
        role="img"
        aria-label={
          lang === 'fr'
            ? 'Schéma en coupe du capteur ESP32, sonde d’humidité et électrovanne'
            : 'Cross-section schematic of ESP32 node, soil probe, and solenoid valve'
        }
      >
        <defs>
          <linearGradient id="soilDepth" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={soilFill} stopOpacity="0.88" />
            <stop offset="100%" stopColor="#291d14" stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id="waterFlow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>

        {/* Atmospheric band */}
        <rect x="0" y="0" width="760" height="148" fill={skyBg} />

        {/* Subtle altitude / temperature grid */}
        <line x1="0" y1="48" x2="760" y2="48" stroke={skyText} strokeOpacity="0.08" strokeDasharray="3 4" />
        <line x1="0" y1="98" x2="760" y2="98" stroke={skyText} strokeOpacity="0.08" strokeDasharray="3 4" />

        {/* Sun / Moon disc */}
        {reading.hourOfDay >= 6 && reading.hourOfDay < 20 ? (
          <g transform={`translate(${80 + ((reading.hourOfDay - 6) / 14) * 580}, 36)`}>
            <circle cx="0" cy="0" r="14" fill={reading.airTemp >= crop.heatDeferTemp ? '#f59e0b' : '#fbbf24'} fillOpacity="0.9" />
            <circle cx="0" cy="0" r="22" fill="#fbbf24" fillOpacity="0.18" />
          </g>
        ) : (
          <g transform="translate(650, 36)">
            <circle cx="0" cy="0" r="11" fill="#e2e8f0" fillOpacity="0.85" />
          </g>
        )}

        {/* Soil horizon */}
        <rect x="0" y="148" width="760" height="132" fill="url(#soilDepth)" />
        <line x1="0" y1="148" x2="760" y2="148" stroke="#1e293b" strokeOpacity="0.25" strokeWidth="1.5" />

        {/* Moisture saturation depth wave inside soil */}
        <rect
          x="140"
          y={280 - moistureRatio * 116}
          width="460"
          height={moistureRatio * 116}
          fill="#0284c7"
          fillOpacity={0.14 + moistureRatio * 0.14}
        />

        {/* Irrigation Supply Pipe & Solenoid Valve (Left) */}
        <g>
          {/* Main pipe */}
          <rect x="28" y="114" width="134" height="10" rx="2" fill="#475569" />
          {/* Drip lateral extending across crop root zone */}
          <rect x="162" y="122" width="380" height="6" rx="2" fill={valveOpen ? 'url(#waterFlow)' : '#64748b'} />

          {/* Solenoid valve body */}
          <rect x="104" y="102" width="44" height="32" rx="4" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="114" y="88" width="24" height="14" rx="2" fill={valveOpen ? '#0284c7' : '#64748b'} />
          <text x="126" y="121" textAnchor="middle" fill="#f8fafc" fontSize="9" fontFamily="JetBrains Mono, monospace">
            {valveOpen ? 'OPEN' : 'SHUT'}
          </text>
          <text x="126" y="81" textAnchor="middle" fill={skyText} fontSize="10" fontFamily="JetBrains Mono, monospace">
            GPIO 26
          </text>

          {/* Drip emitters & animated water drops when valveOpen */}
          {[220, 310, 400, 490].map((ex, i) => (
            <g key={ex}>
              <rect x={ex - 4} y="128" width="8" height="5" rx="1" fill="#334155" />
              {valveOpen && (
                <g>
                  <circle cx={ex} cy="140" r="2.6" fill="#0284c7">
                    <animate
                      attributeName="cy"
                      values="134;168"
                      dur={`${0.85 + i * 0.12}s`}
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.95;0.1"
                      dur={`${0.85 + i * 0.12}s`}
                      repeatCount="indefinite"
                    />
                  </circle>
                  <ellipse
                    cx={ex}
                    cy="154"
                    rx="14"
                    ry="4"
                    fill="#0ea5e9"
                    fillOpacity="0.32"
                  />
                </g>
              )}
            </g>
          ))}
        </g>

        {/* Stylized Crop Root & Foliage Canopy */}
        {[265, 355, 445].map((px) => (
          <g key={px} transform={`translate(${px}, 148)`}>
            {/* Root tendrils */}
            <path
              d="M0,0 C-4,18 -14,34 -18,52 M0,0 C2,24 12,38 16,58 M0,0 C0,28 -3,45 1,68"
              stroke="#d6b88e"
              strokeWidth="1.5"
              fill="none"
              strokeOpacity="0.65"
            />
            {/* Stem & leaves */}
            <line x1="0" y1="0" x2="0" y2="-46" stroke="#15803d" strokeWidth="2.4" />
            <path d="M0,-22 C-16,-28 -18,-38 -4,-36 Z" fill="#16a34a" />
            <path d="M0,-32 C16,-38 18,-48 4,-46 Z" fill="#22c55e" />
            <path d="M0,-44 C-11,-54 -8,-62 0,-54 C8,-62 11,-54 0,-44 Z" fill="#15803d" />
          </g>
        ))}

        {/* Capacitive Soil Moisture Probe inserted into root zone */}
        <g transform="translate(560, 108)">
          {/* PCB Head */}
          <rect x="-12" y="0" width="24" height="36" rx="2" fill="#0f172a" stroke="#334155" strokeWidth="1" />
          <circle cx="0" cy="10" r="2.5" fill={probeColor} />
          {/* Probe Blade in soil */}
          <rect x="-6" y="36" width="12" height="72" rx="1.5" fill="#1e293b" stroke={probeColor} strokeWidth="1.2" />
          <line x1="0" y1="44" x2="0" y2="100" stroke="#94a3b8" strokeWidth="1" strokeDasharray="2 2" />
          <text x="0" y="124" textAnchor="middle" fill="#f8fafc" fontSize="10" fontFamily="JetBrains Mono, monospace">
            ADC {rawAdc}
          </text>
        </g>

        {/* ESP32 Controller Enclosure & DHT22 Sensor (Right) */}
        <g transform="translate(632, 54)">
          {/* Wiring traces */}
          <path d="M0,48 L-60,64" stroke="#0284c7" strokeWidth="1.5" fill="none" />
          <path d="M0,38 L-494,38 L-494,48" stroke="#64748b" strokeWidth="1.2" strokeDasharray="4 3" fill="none" />

          {/* ESP32 Node Box */}
          <rect x="0" y="0" width="104" height="72" rx="5" fill="#0f172a" stroke="#334155" strokeWidth="1.5" />
          <rect x="8" y="8" width="42" height="22" rx="2" fill="#1e293b" stroke="#475569" strokeWidth="1" />
          <text x="29" y="22" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="JetBrains Mono, monospace">
            ESP32
          </text>
          <text x="52" y="46" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono, monospace">
            RF-15 MODEL
          </text>
          <text
            x="52"
            y="60"
            textAnchor="middle"
            fill={
              decision === IrrigationDecision.IRRIGATE
                ? '#38bdf8'
                : decision === IrrigationDecision.DEFER
                ? '#fbbf24'
                : '#34d399'
            }
            fontSize="9.5"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            {decision}
          </text>

          {/* DHT22 Air Sensor attached underneath */}
          <rect x="64" y="8" width="30" height="24" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
          <line x1="70" y1="14" x2="88" y2="14" stroke="#cbd5e1" strokeWidth="1" />
          <line x1="70" y1="19" x2="88" y2="19" stroke="#cbd5e1" strokeWidth="1" />
          <line x1="70" y1="24" x2="88" y2="24" stroke="#cbd5e1" strokeWidth="1" />
          <text x="79" y="39" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="JetBrains Mono, monospace">
            DHT22
          </text>
        </g>

        {/* Soil depth telemetry annotations */}
        <text x="16" y="170" fill="#f8fafc" fillOpacity="0.85" fontSize="10" fontFamily="JetBrains Mono, monospace">
          {lang === 'fr' ? 'Zone racinaire (15 cm)' : 'Root zone (15 cm)'} · {reading.soilMoisture.toFixed(1)}%
        </text>
        <text x="16" y="264" fill="#f8fafc" fillOpacity="0.7" fontSize="10" fontFamily="JetBrains Mono, monospace">
          {lang === 'fr' ? 'Cible' : 'Target'}: {crop.targetMoistureMin}–{crop.targetMoistureMax}% · {lang === 'fr' ? crop.soilTypeFr : crop.soilTypeEn}
        </text>
      </svg>
    </div>
  );
}

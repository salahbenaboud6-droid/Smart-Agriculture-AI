import {
  moistureToRawAdc,
  predictWithForest,
  trainRandomForest,
} from '../ml/randomForest';
import {
  AdcCalibration,
  CropProfile,
  DiurnalPoint,
  EspPinSpec,
  IrrigationDecision,
  RelayMode,
  SensorReading,
  TelemetryLogEntry,
} from '../types/agri';

export const CROP_PROFILES: CropProfile[] = [
  {
    id: 'tomato-loam',
    nameFr: 'Tomates sous serre',
    nameEn: 'Greenhouse Tomatoes',
    soilTypeFr: 'Sol limoneux',
    soilTypeEn: 'Loam Soil',
    targetMoistureMin: 44,
    targetMoistureMax: 68,
    criticalDryThreshold: 28,
    heatDeferTemp: 31,
    flowRateLpm: 2.4,
    recommendedPulseMin: 14,
  },
  {
    id: 'corn-clay',
    nameFr: 'Maïs plein champ',
    nameEn: 'Field Maize',
    soilTypeFr: 'Sol argileux',
    soilTypeEn: 'Clay Soil',
    targetMoistureMin: 38,
    targetMoistureMax: 64,
    criticalDryThreshold: 24,
    heatDeferTemp: 33,
    flowRateLpm: 3.2,
    recommendedPulseMin: 18,
  },
  {
    id: 'strawberry-coco',
    nameFr: 'Fraisiers hors-sol',
    nameEn: 'Hydroponic Strawberries',
    soilTypeFr: 'Substrat fibre de coco',
    soilTypeEn: 'Coco Coir Substrate',
    targetMoistureMin: 52,
    targetMoistureMax: 76,
    criticalDryThreshold: 36,
    heatDeferTemp: 29,
    flowRateLpm: 1.8,
    recommendedPulseMin: 10,
  },
  {
    id: 'olive-sandy',
    nameFr: 'Olivier méditerranéen',
    nameEn: 'Mediterranean Olive',
    soilTypeFr: 'Sol sableux drainant',
    soilTypeEn: 'Sandy Loam',
    targetMoistureMin: 26,
    targetMoistureMax: 48,
    criticalDryThreshold: 16,
    heatDeferTemp: 35,
    flowRateLpm: 2.8,
    recommendedPulseMin: 20,
  },
];

export const DEFAULT_CALIBRATION: AdcCalibration = {
  adcDry: 3420,
  adcWet: 1380,
  adcPin: 34,
  dhtPin: 4,
  relayPin: 26,
};

export interface ScenarioPreset {
  id: string;
  labelFr: string;
  labelEn: string;
  reading: SensorReading;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'dry-morning',
    labelFr: 'Matin sec',
    labelEn: 'Dry Morning',
    reading: {
      soilMoisture: 29.5,
      airTemp: 21.4,
      airHumidity: 58,
      hourOfDay: 7.5,
    },
  },
  {
    id: 'midday-heat',
    labelFr: 'Canicule midi',
    labelEn: 'Midday Heat',
    reading: {
      soilMoisture: 36.0,
      airTemp: 35.8,
      airHumidity: 29,
      hourOfDay: 14.0,
    },
  },
  {
    id: 'optimal-standby',
    labelFr: 'Sol optimal',
    labelEn: 'Optimal Soil',
    reading: {
      soilMoisture: 58.2,
      airTemp: 23.0,
      airHumidity: 62,
      hourOfDay: 10.5,
    },
  },
  {
    id: 'post-rain',
    labelFr: 'Sol saturé',
    labelEn: 'Saturated Soil',
    reading: {
      soilMoisture: 81.4,
      airTemp: 17.6,
      airHumidity: 86,
      hourOfDay: 18.5,
    },
  },
];

export const ESP32_PINS: EspPinSpec[] = [
  {
    id: 'soil-adc',
    gpio: 'GPIO 34 (ADC1_CH6)',
    componentFr: 'Capteur d’humidité capacitif v1.2',
    componentEn: 'Capacitive Soil Moisture v1.2',
    protocol: 'Analog ADC (12-bit)',
    voltage: '3.3 V',
    signalRange: '1380 (wet) – 3420 (dry)',
    roleFr: 'Mesure la permittivité diélectrique du sol sans corrosion électrolytique.',
    roleEn: 'Measures soil dielectric permittivity without electrolytic probe corrosion.',
    x: 92,
    y: 122,
    side: 'left',
  },
  {
    id: 'dht22',
    gpio: 'GPIO 4 (Digital)',
    componentFr: 'Capteur DHT22 (AM2302)',
    componentEn: 'DHT22 Temp & Humidity',
    protocol: 'Single-Bus 1-Wire',
    voltage: '3.3 V',
    signalRange: '-40..80 °C / 0..100 %RH',
    roleFr: 'Mesure la température et l’humidité relative de l’air pour calculer le déficit VPD.',
    roleEn: 'Samples ambient temperature and relative humidity to compute atmospheric VPD.',
    x: 288,
    y: 196,
    side: 'right',
  },
  {
    id: 'relay-valve',
    gpio: 'GPIO 26 (Output)',
    componentFr: 'Relais 5V + Électrovanne 12V',
    componentEn: '5V Relay + 12V Solenoid Valve',
    protocol: 'Digital High/Low',
    voltage: '3.3 V ctrl / 12 V load',
    signalRange: 'HIGH = Valve Open',
    roleFr: 'Pilote l’ouverture de l’électrovanne d’arrosage par optocoupleur isolé.',
    roleEn: 'Drives the drip irrigation solenoid valve through an opto-isolated 5V relay.',
    x: 288,
    y: 138,
    side: 'right',
  },
  {
    id: 'flow-meter',
    gpio: 'GPIO 27 (Interrupt)',
    componentFr: 'Débitmètre à effet Hall YF-S201',
    componentEn: 'YF-S201 Hall Flow Sensor',
    protocol: 'Pulse IRQ (450 pulses/L)',
    voltage: '5 V (diviseur 3.3 V)',
    signalRange: '1 – 30 L/min',
    roleFr: 'Comptabilise le débit réel distribué en litres et détecte toute fuite ou vanne bloquée.',
    roleEn: 'Counts real water delivery in liters and verifies solenoid opening.',
    x: 288,
    y: 166,
    side: 'right',
  },
  {
    id: 'oled-i2c',
    gpio: 'GPIO 21 / 22 (I2C)',
    componentFr: 'Afficheur OLED SSD1306',
    componentEn: 'SSD1306 OLED Local Display',
    protocol: 'I2C (0x3C)',
    voltage: '3.3 V',
    signalRange: 'SDA 21 / SCL 22',
    roleFr: 'Affiche localement l’humidité, la prédiction Random Forest et l’état de la vanne.',
    roleEn: 'Displays field moisture, Random Forest vote, and valve status directly at the node.',
    x: 288,
    y: 108,
    side: 'right',
  },
];

export function generateDiurnalCurve(crop: CropProfile): DiurnalPoint[] {
  const forest = trainRandomForest(crop);
  const points: DiurnalPoint[] = [];
  let moisture = crop.targetMoistureMin + 6;

  for (let h = 0; h < 24; h++) {
    // Realistic diurnal air temperature and humidity cycle
    const airTemp = Number((18.5 + 9.5 * Math.sin(((h - 8) / 24) * Math.PI * 2)).toFixed(1));
    const airHumidity = Number(
      Math.max(24, Math.min(92, 68 - 22 * Math.sin(((h - 8) / 24) * Math.PI * 2))).toFixed(1)
    );

    // Daytime evapotranspiration drains soil moisture faster
    const evap = airTemp > 25 ? 2.6 : 1.1;
    moisture = Number(Math.max(12, moisture - evap).toFixed(1));

    const prediction = predictWithForest(
      forest,
      { soilMoisture: moisture, airTemp, airHumidity, hourOfDay: h },
      crop
    );

    const irrigated = prediction.decision === IrrigationDecision.IRRIGATE;

    points.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      soilMoisture: moisture,
      airTemp,
      airHumidity,
      decision: prediction.decision,
      irrigated,
    });

    if (irrigated) {
      moisture = Number(Math.min(crop.targetMoistureMax - 2, moisture + 16).toFixed(1));
    }
  }

  return points;
}

export function buildInitialTelemetryLogs(
  crop: CropProfile,
  calibration: AdcCalibration
): TelemetryLogEntry[] {
  const curve = generateDiurnalCurve(crop);
  const forest = trainRandomForest(crop);
  const sampleHours = [5, 7, 10, 13, 15, 18, 20, 22];

  return sampleHours
    .map((hr, idx) => {
      const pt = curve[hr];
      const pred = predictWithForest(
        forest,
        {
          soilMoisture: pt.soilMoisture,
          airTemp: pt.airTemp,
          airHumidity: pt.airHumidity,
          hourOfDay: pt.hour,
        },
        crop
      );

      let noteFr = 'Humidité dans la plage cible';
      let noteEn = 'Soil moisture within target band';
      if (pred.decision === IrrigationDecision.IRRIGATE) {
        noteFr = `Déficit détecté — impulsion ${pred.recommendedMinutes} min`;
        noteEn = `Deficit detected — ${pred.recommendedMinutes} min pulse triggered`;
      } else if (pred.decision === IrrigationDecision.DEFER) {
        noteFr = 'Évapotranspiration élevée — reporté au crépuscule';
        noteEn = 'High midday evaporation — deferred to dusk';
      }

      return {
        id: `log-${crop.id}-${idx}`,
        timestamp: `2026-12-05 ${pt.label}`,
        cropId: crop.id,
        soilMoisture: pt.soilMoisture,
        rawAdc: moistureToRawAdc(pt.soilMoisture, calibration),
        airTemp: pt.airTemp,
        airHumidity: pt.airHumidity,
        hourOfDay: pt.hour,
        decision: pred.decision,
        confidence: pred.confidence,
        valveOpen: pred.decision === IrrigationDecision.IRRIGATE,
        mode: RelayMode.AUTO,
        noteFr,
        noteEn,
      };
    })
    .reverse();
}

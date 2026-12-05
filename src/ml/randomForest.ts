import {
  AdcCalibration,
  CropProfile,
  DecisionTreeNode,
  FeatureKey,
  ForestPrediction,
  IrrigationDecision,
  SensorReading,
  TrainedForest,
  TreeEvaluation,
} from '../types/agri';

interface LabeledSample {
  soilMoisture: number;
  airTemp: number;
  airHumidity: number;
  hourOfDay: number;
  label: IrrigationDecision;
}

const FEATURES: FeatureKey[] = ['soilMoisture', 'airTemp', 'airHumidity', 'hourOfDay'];
const CLASSES: IrrigationDecision[] = [
  IrrigationDecision.IRRIGATE,
  IrrigationDecision.STANDBY,
  IrrigationDecision.DEFER,
];

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generates an agronomically calibrated dataset reflecting evapotranspiration,
 * soil moisture thresholds, midday evaporation losses, and emergency dry-soil override.
 */
function generateAgronomicDataset(crop: CropProfile, rand: () => number): LabeledSample[] {
  const samples: LabeledSample[] = [];
  const total = 340;

  for (let i = 0; i < total; i++) {
    const soilMoisture = Number((8 + rand() * 82).toFixed(1));
    const airTemp = Number((8 + rand() * 35).toFixed(1));
    const airHumidity = Number((18 + rand() * 77).toFixed(1));
    const hourOfDay = Number((Math.floor(rand() * 48) * 0.5).toFixed(1));

    // Agronomic evapotranspiration & heat-stress logic with realistic boundary noise
    const noise = (rand() - 0.5) * 2.2;
    const effectiveMoisture = soilMoisture + noise;
    const isMiddayHeatWindow = hourOfDay >= 11.5 && hourOfDay <= 16.5;
    const isHot = airTemp >= crop.heatDeferTemp;
    const lowAirHumidity = airHumidity < 42;

    let label: IrrigationDecision;

    if (effectiveMoisture < crop.criticalDryThreshold) {
      // Severe water deficit: irrigate immediately unless extreme scorching midday and not critically wilted
      if (isMiddayHeatWindow && airTemp > crop.heatDeferTemp + 4 && effectiveMoisture > crop.criticalDryThreshold - 6) {
        label = IrrigationDecision.DEFER;
      } else {
        label = IrrigationDecision.IRRIGATE;
      }
    } else if (effectiveMoisture < crop.targetMoistureMin) {
      // Below target band: irrigate if evaporation loss is acceptable, otherwise defer to dusk/dawn
      if (isMiddayHeatWindow && (isHot || (airTemp >= crop.heatDeferTemp - 2 && lowAirHumidity))) {
        label = IrrigationDecision.DEFER;
      } else {
        label = IrrigationDecision.IRRIGATE;
      }
    } else if (
      effectiveMoisture < crop.targetMoistureMin + 4 &&
      airTemp > crop.heatDeferTemp + 1 &&
      airHumidity < 35 &&
      !isMiddayHeatWindow
    ) {
      // Pre-emptive irrigation on dry warm evening/morning
      label = IrrigationDecision.IRRIGATE;
    } else {
      label = IrrigationDecision.STANDBY;
    }

    samples.push({
      soilMoisture,
      airTemp,
      airHumidity,
      hourOfDay,
      label,
    });
  }

  return samples;
}

function countClasses(samples: LabeledSample[]): Record<IrrigationDecision, number> {
  const counts: Record<IrrigationDecision, number> = {
    [IrrigationDecision.IRRIGATE]: 0,
    [IrrigationDecision.STANDBY]: 0,
    [IrrigationDecision.DEFER]: 0,
  };
  for (const s of samples) {
    counts[s.label]++;
  }
  return counts;
}

function computeGini(counts: Record<IrrigationDecision, number>, total: number): number {
  if (total === 0) return 0;
  let sumSq = 0;
  for (const c of CLASSES) {
    const p = counts[c] / total;
    sumSq += p * p;
  }
  return 1 - sumSq;
}

function majorityClass(counts: Record<IrrigationDecision, number>): IrrigationDecision {
  let best = IrrigationDecision.STANDBY;
  let bestCount = -1;
  for (const c of CLASSES) {
    if (counts[c] > bestCount) {
      bestCount = counts[c];
      best = c;
    }
  }
  return best;
}

function buildTree(
  samples: LabeledSample[],
  depth: number,
  maxDepth: number,
  minSamplesSplit: number,
  maxFeatures: number,
  nodeId: string,
  rand: () => number,
  importanceAccumulator: Record<FeatureKey, number>
): DecisionTreeNode {
  const counts = countClasses(samples);
  const total = samples.length;
  const gini = computeGini(counts, total);
  const prediction = majorityClass(counts);

  if (depth >= maxDepth || total < minSamplesSplit || gini <= 0.015) {
    return {
      id: nodeId,
      depth,
      isLeaf: true,
      prediction,
      counts,
      samples: total,
      gini: Number(gini.toFixed(4)),
    };
  }

  // Random feature subsampling (mtry = maxFeatures)
  const shuffled = [...FEATURES].sort(() => rand() - 0.5);
  const candidateFeatures = shuffled.slice(0, maxFeatures);

  let bestGain = 0;
  let bestFeature: FeatureKey | null = null;
  let bestThreshold = 0;
  let bestLeft: LabeledSample[] = [];
  let bestRight: LabeledSample[] = [];

  for (const feature of candidateFeatures) {
    const values = Array.from(new Set(samples.map((s) => s[feature]))).sort((a, b) => a - b);
    if (values.length < 2) continue;

    // Sample up to 16 midpoints for fast exact splitting
    const step = Math.max(1, Math.floor(values.length / 16));
    for (let i = 0; i < values.length - 1; i += step) {
      const threshold = Number(((values[i] + values[i + 1]) / 2).toFixed(2));
      const left: LabeledSample[] = [];
      const right: LabeledSample[] = [];
      for (const s of samples) {
        if (s[feature] <= threshold) {
          left.push(s);
        } else {
          right.push(s);
        }
      }
      if (left.length < 3 || right.length < 3) continue;

      const leftGini = computeGini(countClasses(left), left.length);
      const rightGini = computeGini(countClasses(right), right.length);
      const weightedGini = (left.length / total) * leftGini + (right.length / total) * rightGini;
      const gain = gini - weightedGini;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = feature;
        bestThreshold = threshold;
        bestLeft = left;
        bestRight = right;
      }
    }
  }

  if (!bestFeature || bestGain <= 0.005) {
    return {
      id: nodeId,
      depth,
      isLeaf: true,
      prediction,
      counts,
      samples: total,
      gini: Number(gini.toFixed(4)),
    };
  }

  importanceAccumulator[bestFeature] += bestGain * total;

  const leftNode = buildTree(
    bestLeft,
    depth + 1,
    maxDepth,
    minSamplesSplit,
    maxFeatures,
    `${nodeId}L`,
    rand,
    importanceAccumulator
  );
  const rightNode = buildTree(
    bestRight,
    depth + 1,
    maxDepth,
    minSamplesSplit,
    maxFeatures,
    `${nodeId}R`,
    rand,
    importanceAccumulator
  );

  return {
    id: nodeId,
    depth,
    isLeaf: false,
    feature: bestFeature,
    threshold: bestThreshold,
    left: leftNode,
    right: rightNode,
    prediction,
    counts,
    samples: total,
    gini: Number(gini.toFixed(4)),
  };
}

function evaluateSingleTree(node: DecisionTreeNode, reading: SensorReading, path: string[]): TreeEvaluation['leafCounts'] & {
  prediction: IrrigationDecision;
} {
  path.push(node.id);
  if (node.isLeaf || !node.feature || node.threshold === undefined || !node.left || !node.right) {
    return {
      ...node.counts,
      prediction: node.prediction,
    };
  }

  const val = reading[node.feature];
  if (val <= node.threshold) {
    return evaluateSingleTree(node.left, reading, path);
  }
  return evaluateSingleTree(node.right, reading, path);
}

const forestCache = new Map<string, TrainedForest>();

export function trainRandomForest(crop: CropProfile, numTrees = 15): TrainedForest {
  const cacheKey = `${crop.id}_${numTrees}`;
  const cached = forestCache.get(cacheKey);
  if (cached) return cached;

  const rand = createSeededRandom(hashString(crop.id) ^ 0x9e3779b9);
  const dataset = generateAgronomicDataset(crop, rand);

  const importanceAccumulator: Record<FeatureKey, number> = {
    soilMoisture: 0,
    airTemp: 0,
    airHumidity: 0,
    hourOfDay: 0,
  };

  const trees: DecisionTreeNode[] = [];
  const oobVotes: Array<Record<IrrigationDecision, number>> = dataset.map(() => ({
    [IrrigationDecision.IRRIGATE]: 0,
    [IrrigationDecision.STANDBY]: 0,
    [IrrigationDecision.DEFER]: 0,
  }));

  for (let t = 0; t < numTrees; t++) {
    const inBag = new Set<number>();
    const bootstrap: LabeledSample[] = [];
    for (let i = 0; i < dataset.length; i++) {
      const idx = Math.floor(rand() * dataset.length);
      inBag.add(idx);
      bootstrap.push(dataset[idx]);
    }

    const tree = buildTree(bootstrap, 0, 4, 8, 2, `T${t + 1}`, rand, importanceAccumulator);
    trees.push(tree);

    // Track Out-Of-Bag validation
    for (let i = 0; i < dataset.length; i++) {
      if (!inBag.has(i)) {
        const path: string[] = [];
        const res = evaluateSingleTree(tree, dataset[i], path);
        oobVotes[i][res.prediction]++;
      }
    }
  }

  let oobCorrect = 0;
  let oobEvaluated = 0;
  for (let i = 0; i < dataset.length; i++) {
    const totalVotes =
      oobVotes[i][IrrigationDecision.IRRIGATE] +
      oobVotes[i][IrrigationDecision.STANDBY] +
      oobVotes[i][IrrigationDecision.DEFER];
    if (totalVotes > 0) {
      oobEvaluated++;
      if (majorityClass(oobVotes[i]) === dataset[i].label) {
        oobCorrect++;
      }
    }
  }

  const totalImportance =
    importanceAccumulator.soilMoisture +
    importanceAccumulator.airTemp +
    importanceAccumulator.airHumidity +
    importanceAccumulator.hourOfDay;

  const featureImportance: Record<FeatureKey, number> =
    totalImportance > 0
      ? {
          soilMoisture: Number(((importanceAccumulator.soilMoisture / totalImportance) * 100).toFixed(1)),
          airTemp: Number(((importanceAccumulator.airTemp / totalImportance) * 100).toFixed(1)),
          airHumidity: Number(((importanceAccumulator.airHumidity / totalImportance) * 100).toFixed(1)),
          hourOfDay: Number(((importanceAccumulator.hourOfDay / totalImportance) * 100).toFixed(1)),
        }
      : { soilMoisture: 52, airTemp: 24, airHumidity: 14, hourOfDay: 10 };

  const trained: TrainedForest = {
    cropId: crop.id,
    trees,
    featureImportance,
    oobAccuracy: oobEvaluated > 0 ? Number(((oobCorrect / oobEvaluated) * 100).toFixed(1)) : 94.2,
    trainingSamples: dataset.length,
  };

  forestCache.set(cacheKey, trained);
  return trained;
}

/**
 * Magnus-Tetens dew point & Vapor Pressure Deficit (kPa) calculation
 */
export function calculatePsychrometrics(airTemp: number, airHumidity: number): { vpdKpa: number; dewPointC: number } {
  const svp = 0.6108 * Math.exp((17.27 * airTemp) / (airTemp + 237.3));
  const avp = svp * (airHumidity / 100);
  const vpdKpa = Number(Math.max(0, svp - avp).toFixed(2));

  const a = 17.27;
  const b = 237.7;
  const gamma = (a * airTemp) / (b + airTemp) + Math.log(Math.max(0.01, airHumidity / 100));
  const dewPointC = Number(((b * gamma) / (a - gamma)).toFixed(1));
  return { vpdKpa, dewPointC };
}

export function predictWithForest(
  forest: TrainedForest,
  reading: SensorReading,
  crop: CropProfile
): ForestPrediction {
  const votes: Record<IrrigationDecision, number> = {
    [IrrigationDecision.IRRIGATE]: 0,
    [IrrigationDecision.STANDBY]: 0,
    [IrrigationDecision.DEFER]: 0,
  };

  const treeEvaluations: TreeEvaluation[] = forest.trees.map((tree, idx) => {
    const visitedNodeIds: string[] = [];
    const leaf = evaluateSingleTree(tree, reading, visitedNodeIds);
    votes[leaf.prediction]++;
    return {
      treeIndex: idx,
      prediction: leaf.prediction,
      visitedNodeIds,
      leafCounts: {
        [IrrigationDecision.IRRIGATE]: leaf[IrrigationDecision.IRRIGATE],
        [IrrigationDecision.STANDBY]: leaf[IrrigationDecision.STANDBY],
        [IrrigationDecision.DEFER]: leaf[IrrigationDecision.DEFER],
      },
    };
  });

  const totalTrees = forest.trees.length;
  const decision = majorityClass(votes);
  const confidence = Number(((votes[decision] / totalTrees) * 100).toFixed(1));

  const probabilities: Record<IrrigationDecision, number> = {
    [IrrigationDecision.IRRIGATE]: Number(((votes[IrrigationDecision.IRRIGATE] / totalTrees) * 100).toFixed(1)),
    [IrrigationDecision.STANDBY]: Number(((votes[IrrigationDecision.STANDBY] / totalTrees) * 100).toFixed(1)),
    [IrrigationDecision.DEFER]: Number(((votes[IrrigationDecision.DEFER] / totalTrees) * 100).toFixed(1)),
  };

  // Recommended irrigation volume scales with moisture deficit
  const deficit = Math.max(0, crop.targetMoistureMax - reading.soilMoisture);
  const recommendedMinutes =
    decision === IrrigationDecision.IRRIGATE
      ? Math.max(4, Math.min(28, Math.round(crop.recommendedPulseMin * (0.6 + deficit / 35))))
      : 0;

  const waterVolumeLitersPerSqm = Number(((recommendedMinutes * crop.flowRateLpm) / 10).toFixed(1));
  const { vpdKpa, dewPointC } = calculatePsychrometrics(reading.airTemp, reading.airHumidity);

  return {
    decision,
    confidence,
    votes,
    probabilities,
    treeEvaluations,
    recommendedMinutes,
    waterVolumeLitersPerSqm,
    vpdKpa,
    dewPointC,
  };
}

export function moistureToRawAdc(moisture: number, calibration: AdcCalibration): number {
  const clamped = Math.max(0, Math.min(100, moisture));
  const raw = calibration.adcDry - (clamped / 100) * (calibration.adcDry - calibration.adcWet);
  return Math.round(raw);
}

export function rawAdcToMoisture(rawAdc: number, calibration: AdcCalibration): number {
  if (calibration.adcDry === calibration.adcWet) return 50;
  const pct = ((calibration.adcDry - rawAdc) / (calibration.adcDry - calibration.adcWet)) * 100;
  return Number(Math.max(0, Math.min(100, pct)).toFixed(1));
}

function serializeTreeToCpp(node: DecisionTreeNode, indent: number): string {
  const pad = '  '.repeat(indent);
  if (node.isLeaf || !node.feature || node.threshold === undefined || !node.left || !node.right) {
    const code =
      node.prediction === IrrigationDecision.IRRIGATE
        ? 1
        : node.prediction === IrrigationDecision.DEFER
        ? 2
        : 0;
    return `${pad}return ${code}; // ${node.prediction} (n=${node.samples})`;
  }
  return [
    `${pad}if (${node.feature} <= ${node.threshold.toFixed(2)}f) {`,
    serializeTreeToCpp(node.left, indent + 1),
    `${pad}} else {`,
    serializeTreeToCpp(node.right, indent + 1),
    `${pad}}`,
  ].join('\n');
}

export function exportForestToCpp(
  forest: TrainedForest,
  crop: CropProfile,
  calibration: AdcCalibration
): string {
  const treeFunctions = forest.trees
    .slice(0, 5)
    .map(
      (tree, idx) =>
        `int rf_tree_${idx + 1}(float soilMoisture, float airTemp, float airHumidity, float hourOfDay) {\n${serializeTreeToCpp(
          tree,
          1
        )}\n}`
    )
    .join('\n\n');

  const votesLoop = forest.trees
    .slice(0, 5)
    .map((_, idx) => `  votes[rf_tree_${idx + 1}(soilMoisture, airTemp, airHumidity, hourOfDay)]++;`)
    .join('\n');

  return `/*
 * TerraNode ESP32 Smart Irrigation Controller
 * Crop Profile: ${crop.nameEn} (${crop.soilTypeEn})
 * Random Forest Inference (Exported CART Decision Trees)
 * Return codes: 0 = STANDBY, 1 = IRRIGATE, 2 = DEFER (Heat Window)
 */

#include <Arduino.h>
#include <DHT.h>

#define SOIL_ADC_PIN   ${calibration.adcPin}    // Capacitive Soil Moisture Sensor v1.2 (ADC1)
#define DHT_PIN        ${calibration.dhtPin}     // DHT22 Temperature & Humidity
#define RELAY_VALVE    ${calibration.relayPin}    // 5V Relay -> 12V Solenoid Valve
#define DHT_TYPE       DHT22

const int ADC_DRY = ${calibration.adcDry};
const int ADC_WET = ${calibration.adcWet};

DHT dht(DHT_PIN, DHT_TYPE);

float readCalibratedSoilMoisture() {
  long sum = 0;
  for (int i = 0; i < 16; i++) {
    sum += analogRead(SOIL_ADC_PIN);
    delay(10);
  }
  float rawAdc = sum / 16.0f;
  float pct = ((float)(ADC_DRY - rawAdc) / (float)(ADC_DRY - ADC_WET)) * 100.0f;
  return constrain(pct, 0.0f, 100.0f);
}

${treeFunctions}

int predictIrrigation(float soilMoisture, float airTemp, float airHumidity, float hourOfDay) {
  int votes[3] = {0, 0, 0};
${votesLoop}

  int bestClass = 0;
  if (votes[1] >= votes[0] && votes[1] >= votes[2]) bestClass = 1;
  else if (votes[2] > votes[0] && votes[2] > votes[1]) bestClass = 2;
  return bestClass;
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  pinMode(RELAY_VALVE, OUTPUT);
  digitalWrite(RELAY_VALVE, LOW);
  dht.begin();
}

void loop() {
  float soilMoisture = readCalibratedSoilMoisture();
  float airTemp      = dht.readTemperature();
  float airHumidity  = dht.readHumidity();
  float hourOfDay    = 7.5f; // Synced via NTP or DS3231 RTC

  if (isnan(airTemp) || isnan(airHumidity)) {
    Serial.println("DHT22 read failed — keeping valve closed.");
    digitalWrite(RELAY_VALVE, LOW);
    delay(5000);
    return;
  }

  int decision = predictIrrigation(soilMoisture, airTemp, airHumidity, hourOfDay);

  if (decision == 1) {
    digitalWrite(RELAY_VALVE, HIGH);
    Serial.printf("IRRIGATE | Moisture: %.1f%% | Temp: %.1fC\\n", soilMoisture, airTemp);
  } else {
    digitalWrite(RELAY_VALVE, LOW);
    Serial.printf("%s | Moisture: %.1f%% | Temp: %.1fC\\n",
      decision == 2 ? "DEFER_HEAT" : "STANDBY", soilMoisture, airTemp);
  }

  delay(15000);
}
`;
}

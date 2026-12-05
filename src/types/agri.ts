export type Language = 'fr' | 'en';

export type WorkspaceTab = 'console' | 'forest' | 'hardware' | 'history';

export enum IrrigationDecision {
  IRRIGATE = 'IRRIGATE',
  STANDBY = 'STANDBY',
  DEFER = 'DEFER',
}

export enum RelayMode {
  AUTO = 'AUTO',
  FORCE_ON = 'FORCE_ON',
  FORCE_OFF = 'FORCE_OFF',
}

export type FeatureKey = 'soilMoisture' | 'airTemp' | 'airHumidity' | 'hourOfDay';

export interface SensorReading {
  soilMoisture: number; // % volumetric (0-100)
  airTemp: number; // Celsius (5-45)
  airHumidity: number; // % RH (15-98)
  hourOfDay: number; // 0-23.5
}

export interface CropProfile {
  id: string;
  nameFr: string;
  nameEn: string;
  soilTypeFr: string;
  soilTypeEn: string;
  targetMoistureMin: number;
  targetMoistureMax: number;
  criticalDryThreshold: number;
  heatDeferTemp: number;
  flowRateLpm: number;
  recommendedPulseMin: number;
}

export interface AdcCalibration {
  adcDry: number; // Raw 12-bit ADC in dry air (e.g., 3420)
  adcWet: number; // Raw 12-bit ADC submerged in water (e.g., 1380)
  adcPin: number; // ESP32 ADC1 GPIO (e.g., 34)
  dhtPin: number; // DHT22 GPIO (e.g., 4)
  relayPin: number; // Solenoid Relay GPIO (e.g., 26)
}

export interface DecisionTreeNode {
  id: string;
  depth: number;
  isLeaf: boolean;
  feature?: FeatureKey;
  threshold?: number;
  left?: DecisionTreeNode;
  right?: DecisionTreeNode;
  prediction: IrrigationDecision;
  counts: Record<IrrigationDecision, number>;
  samples: number;
  gini: number;
}

export interface TrainedForest {
  cropId: string;
  trees: DecisionTreeNode[];
  featureImportance: Record<FeatureKey, number>;
  oobAccuracy: number;
  trainingSamples: number;
}

export interface TreeEvaluation {
  treeIndex: number;
  prediction: IrrigationDecision;
  visitedNodeIds: string[];
  leafCounts: Record<IrrigationDecision, number>;
}

export interface ForestPrediction {
  decision: IrrigationDecision;
  confidence: number;
  votes: Record<IrrigationDecision, number>;
  probabilities: Record<IrrigationDecision, number>;
  treeEvaluations: TreeEvaluation[];
  recommendedMinutes: number;
  waterVolumeLitersPerSqm: number;
  vpdKpa: number;
  dewPointC: number;
}

export interface TelemetryLogEntry {
  id: string;
  timestamp: string;
  cropId: string;
  soilMoisture: number;
  rawAdc: number;
  airTemp: number;
  airHumidity: number;
  hourOfDay: number;
  decision: IrrigationDecision;
  confidence: number;
  valveOpen: boolean;
  mode: RelayMode;
  noteFr: string;
  noteEn: string;
}

export interface DiurnalPoint {
  hour: number;
  label: string;
  soilMoisture: number;
  airTemp: number;
  airHumidity: number;
  decision: IrrigationDecision;
  irrigated: boolean;
}

export interface EspPinSpec {
  id: string;
  gpio: string;
  componentFr: string;
  componentEn: string;
  protocol: string;
  voltage: string;
  signalRange: string;
  roleFr: string;
  roleEn: string;
  x: number;
  y: number;
  side: 'left' | 'right';
}

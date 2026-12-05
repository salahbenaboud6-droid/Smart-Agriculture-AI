import { Language } from '../types/agri';

export interface Translations {
  nav: {
    console: string;
    forest: string;
    hardware: string;
    history: string;
    exportCpp: string;
  };
  toolbar: {
    cropLabel: string;
    playSim: string;
    pauseSim: string;
    logSnapshot: string;
  };
  sidebar: {
    sensorsTitle: string;
    soilMoisture: string;
    airTemp: string;
    airHumidity: string;
    hourOfDay: string;
    rawAdcLabel: string;
    scenariosTitle: string;
    relayTitle: string;
    relayAuto: string;
    relayForceOn: string;
    relayForceOff: string;
    relayOverrideNote: string;
  };
  decisions: {
    IRRIGATE: string;
    STANDBY: string;
    DEFER: string;
    valveOpen: string;
    valveClosed: string;
    consensus: string;
    treesUnit: string;
    pulseDuration: string;
    waterDose: string;
    gpioHigh: string;
    gpioLow: string;
    deferReason: string;
    standbyReason: string;
    irrigateReason: string;
  };
  kpis: {
    soilMoisture: string;
    airTemp: string;
    airHumidity: string;
    vpd: string;
    dewPoint: string;
    flowOutput: string;
    targetRange: string;
  };
  charts: {
    diurnalTitle: string;
    diurnalSubtitle: string;
    moistureSeries: string;
    tempSeries: string;
    irrigationPulse: string;
    targetBand: string;
  };
  forestView: {
    title: string;
    subtitle: string;
    oobAccuracy: string;
    ensembleSize: string;
    trainingSet: string;
    treesCountLabel: string;
    samplesUnit: string;
    votesTitle: string;
    treeInspectorTitle: string;
    treeInspectorHint: string;
    featureImportanceTitle: string;
    boundaryTitle: string;
    boundarySubtitle: string;
    featureLabels: {
      soilMoisture: string;
      airTemp: string;
      airHumidity: string;
      hourOfDay: string;
    };
  };
  hardwareView: {
    title: string;
    subtitle: string;
    pinoutTitle: string;
    selectPinHint: string;
    calibrationTitle: string;
    adcDryLabel: string;
    adcWetLabel: string;
    currentAdcLabel: string;
    resetCalibration: string;
    firmwareTitle: string;
    firmwareSubtitle: string;
    copyCode: string;
    copied: string;
    downloadIno: string;
  };
  historyView: {
    title: string;
    subtitle: string;
    filterAll: string;
    searchPlaceholder: string;
    exportCsv: string;
    logCurrent: string;
    emptyTitle: string;
    emptyBody: string;
    columns: {
      timestamp: string;
      moisture: string;
      adc: string;
      temp: string;
      humidity: string;
      decision: string;
      confidence: string;
      valve: string;
      note: string;
    };
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  fr: {
    nav: {
      console: 'Console',
      forest: 'Random Forest',
      hardware: 'ESP32 & Capteurs',
      history: 'Historique',
      exportCpp: 'Exporter C++',
    },
    toolbar: {
      cropLabel: 'Profil cultural',
      playSim: 'Simuler 24h',
      pauseSim: 'Pause simulation',
      logSnapshot: 'Capturer mesure',
    },
    sidebar: {
      sensorsTitle: 'Entrées Capteurs (ESP32)',
      soilMoisture: 'Humidité du sol',
      airTemp: 'Température ambiante',
      airHumidity: 'Humidité de l’air',
      hourOfDay: 'Heure du cycle',
      rawAdcLabel: 'ADC 12-bit brut',
      scenariosTitle: 'Scénarios agronomiques',
      relayTitle: 'Pilotage vanne (GPIO 26)',
      relayAuto: 'Auto (Random Forest)',
      relayForceOn: 'Forcer ON',
      relayForceOff: 'Couper OFF',
      relayOverrideNote: 'Forçage manuel actif — priorité sur la prédiction IA.',
    },
    decisions: {
      IRRIGATE: 'Arrosage actif — Vanne ouverte',
      STANDBY: 'Veille — Humidité optimale',
      DEFER: 'Arrosage différé — Chaleur midi',
      valveOpen: 'Électrovanne ouverte',
      valveClosed: 'Électrovanne fermée',
      consensus: 'Consensus forêt',
      treesUnit: 'arbres',
      pulseDuration: 'Durée conseillée',
      waterDose: 'Apport cible',
      gpioHigh: 'GPIO 26 HIGH · Relais 5V actif',
      gpioLow: 'GPIO 26 LOW · Relais au repos',
      deferReason: 'Évaporation diurne trop élevée : report automatique vers l’aube ou le crépuscule.',
      standbyReason: 'Réserve hydrique suffisante dans la zone racinaire. Aucune irrigation nécessaire.',
      irrigateReason: 'Déficit hydrique confirmé par le vote majoritaire des 15 arbres de décision.',
    },
    kpis: {
      soilMoisture: 'Humidité du sol',
      airTemp: 'Température air',
      airHumidity: 'Humidité relative',
      vpd: 'Déficit VPD',
      dewPoint: 'Point de rosée',
      flowOutput: 'Débit électrovanne',
      targetRange: 'Plage cible',
    },
    charts: {
      diurnalTitle: 'Profil hydrique et thermique sur 24 heures',
      diurnalSubtitle: 'Simulation continue de la décision Random Forest selon l’évapotranspiration',
      moistureSeries: 'Humidité sol (%)',
      tempSeries: 'Température (°C)',
      irrigationPulse: 'Impulsion d’arrosage',
      targetBand: 'Zone optimale',
    },
    forestView: {
      title: 'Inspecteur du modèle Random Forest',
      subtitle: 'Ensemble de 15 arbres CART entraînés sur données agronomiques (indice de Gini)',
      oobAccuracy: 'Précision Out-Of-Bag',
      ensembleSize: 'Taille de l’ensemble',
      trainingSet: 'Jeu d’entraînement',
      treesCountLabel: '15 arbres CART',
      samplesUnit: 'échantillons',
      votesTitle: 'Vote en direct des 15 arbres',
      treeInspectorTitle: 'Chemin de décision de l’arbre sélectionné',
      treeInspectorHint: 'Cliquez sur un arbre ci-dessus pour tracer son chemin exact selon les capteurs actuels.',
      featureImportanceTitle: 'Importance des variables (Gini)',
      boundaryTitle: 'Frontière de décision (Humidité × Température)',
      boundarySubtitle: 'Carte complète des prédictions pour l’humidité d’air et l’heure actuelles',
      featureLabels: {
        soilMoisture: 'Humidité sol (%)',
        airTemp: 'Température (°C)',
        airHumidity: 'Humidité air (%)',
        hourOfDay: 'Heure du jour',
      },
    },
    hardwareView: {
      title: 'Architecture matérielle Arduino / ESP32',
      subtitle: 'Câblage des capteurs, calibration ADC 12 bits et génération du firmware C++ embarqué',
      pinoutTitle: 'Schéma de brochage ESP32 DevKit V1',
      selectPinHint: 'Sélectionnez une broche ou un capteur pour inspecter les spécifications électriques.',
      calibrationTitle: 'Calibration du capteur capacitif (GPIO 34)',
      adcDryLabel: 'Valeur ADC à sec (air)',
      adcWetLabel: 'Valeur ADC immergé (eau)',
      currentAdcLabel: 'Lecture ADC simulée',
      resetCalibration: 'Réinitialiser calibration',
      firmwareTitle: 'Firmware C++ généré avec arbres Random Forest',
      firmwareSubtitle: 'Code prêt à compiler sous Arduino IDE / PlatformIO incluant les seuils appris',
      copyCode: 'Copier le code',
      copied: 'Copié',
      downloadIno: 'Télécharger .ino',
    },
    historyView: {
      title: 'Journal des décisions et mesures',
      subtitle: 'Historique horodaté des capteurs et activations de l’électrovanne',
      filterAll: 'Toutes',
      searchPlaceholder: 'Filtrer par note ou heure...',
      exportCsv: 'Exporter CSV',
      logCurrent: 'Capturer mesure actuelle',
      emptyTitle: 'Aucune mesure correspondante',
      emptyBody: 'Modifiez vos filtres ou capturez une nouvelle lecture depuis les capteurs.',
      columns: {
        timestamp: 'Horodatage',
        moisture: 'Sol (%)',
        adc: 'ADC brut',
        temp: 'Temp.',
        humidity: 'Air (%)',
        decision: 'Décision IA',
        confidence: 'Confiance',
        valve: 'Vanne',
        note: 'Observation',
      },
    },
  },
  en: {
    nav: {
      console: 'Console',
      forest: 'Random Forest',
      hardware: 'ESP32 & Sensors',
      history: 'History',
      exportCpp: 'Export C++',
    },
    toolbar: {
      cropLabel: 'Crop profile',
      playSim: 'Simulate 24h',
      pauseSim: 'Pause simulation',
      logSnapshot: 'Log Reading',
    },
    sidebar: {
      sensorsTitle: 'Sensor Inputs (ESP32)',
      soilMoisture: 'Soil moisture',
      airTemp: 'Ambient temperature',
      airHumidity: 'Air humidity',
      hourOfDay: 'Cycle hour',
      rawAdcLabel: 'Raw 12-bit ADC',
      scenariosTitle: 'Agronomic scenarios',
      relayTitle: 'Valve control (GPIO 26)',
      relayAuto: 'Auto (Random Forest)',
      relayForceOn: 'Force ON',
      relayForceOff: 'Force OFF',
      relayOverrideNote: 'Manual override active — bypassing AI model decision.',
    },
    decisions: {
      IRRIGATE: 'Irrigating — Valve Open',
      STANDBY: 'Standby — Optimal Moisture',
      DEFER: 'Deferred — Midday Heat',
      valveOpen: 'Solenoid open',
      valveClosed: 'Solenoid closed',
      consensus: 'Forest consensus',
      treesUnit: 'trees',
      pulseDuration: 'Target duration',
      waterDose: 'Target volume',
      gpioHigh: 'GPIO 26 HIGH · 5V Relay active',
      gpioLow: 'GPIO 26 LOW · Relay idle',
      deferReason: 'High midday evapotranspiration: deferring irrigation pulse to dawn or dusk.',
      standbyReason: 'Root-zone water reserve is sufficient. No irrigation cycle required.',
      irrigateReason: 'Moisture deficit confirmed by majority vote across the 15 decision trees.',
    },
    kpis: {
      soilMoisture: 'Soil moisture',
      airTemp: 'Air temperature',
      airHumidity: 'Relative humidity',
      vpd: 'Air VPD',
      dewPoint: 'Dew point',
      flowOutput: 'Solenoid flow',
      targetRange: 'Target band',
    },
    charts: {
      diurnalTitle: '24-Hour Soil Moisture & Thermal Cycle',
      diurnalSubtitle: 'Continuous Random Forest irrigation schedule driven by evapotranspiration',
      moistureSeries: 'Soil moisture (%)',
      tempSeries: 'Temperature (°C)',
      irrigationPulse: 'Irrigation pulse',
      targetBand: 'Optimal band',
    },
    forestView: {
      title: 'Random Forest Model Inspector',
      subtitle: 'Ensemble of 15 CART decision trees trained on agronomic thresholds (Gini impurity)',
      oobAccuracy: 'Out-of-Bag accuracy',
      ensembleSize: 'Ensemble size',
      trainingSet: 'Training dataset',
      treesCountLabel: '15 CART trees',
      samplesUnit: 'samples',
      votesTitle: 'Live 15-Tree Ensemble Vote',
      treeInspectorTitle: 'Selected Tree Decision Path',
      treeInspectorHint: 'Select any tree above to trace its exact split path for current sensor readings.',
      featureImportanceTitle: 'Feature Importance (Gini Gain)',
      boundaryTitle: 'Decision Boundary (Moisture × Temperature)',
      boundarySubtitle: 'Full prediction surface at current air humidity and cycle hour',
      featureLabels: {
        soilMoisture: 'Soil moisture (%)',
        airTemp: 'Air temp (°C)',
        airHumidity: 'Air humidity (%)',
        hourOfDay: 'Hour of day',
      },
    },
    hardwareView: {
      title: 'Arduino / ESP32 Hardware Architecture',
      subtitle: 'Sensor wiring schematic, 12-bit ADC calibration, and embedded C++ firmware generator',
      pinoutTitle: 'ESP32 DevKit V1 Pinout Schematic',
      selectPinHint: 'Select any pin or peripheral to inspect electrical ratings and protocol.',
      calibrationTitle: 'Capacitive Sensor Calibration (GPIO 34)',
      adcDryLabel: 'Dry ADC value (in air)',
      adcWetLabel: 'Wet ADC value (in water)',
      currentAdcLabel: 'Simulated ADC reading',
      resetCalibration: 'Reset calibration',
      firmwareTitle: 'Generated C++ Firmware with Random Forest Trees',
      firmwareSubtitle: 'Ready-to-flash Arduino IDE / PlatformIO sketch with trained split thresholds',
      copyCode: 'Copy code',
      copied: 'Copied',
      downloadIno: 'Download .ino',
    },
    historyView: {
      title: 'Telemetry & Irrigation Decision Log',
      subtitle: 'Timestamped sensor readings and solenoid valve actuation history',
      filterAll: 'All',
      searchPlaceholder: 'Filter by note or timestamp...',
      exportCsv: 'Export CSV',
      logCurrent: 'Log Current Reading',
      emptyTitle: 'No matching telemetry entries',
      emptyBody: 'Adjust your search filter or log a new reading from the live sensors.',
      columns: {
        timestamp: 'Timestamp',
        moisture: 'Soil (%)',
        adc: 'Raw ADC',
        temp: 'Temp.',
        humidity: 'Air (%)',
        decision: 'AI Decision',
        confidence: 'Confidence',
        valve: 'Valve',
        note: 'Observation',
      },
    },
  },
};

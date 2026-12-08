export type RobotAccessory =
  | 'belt'
  | 'spikes'
  | 'tesla'
  | 'blades'
  | 'thrusters'
  | 'crown'
  | 'horns'
  | 'frost'
  | 'halo'
  | 'reaper';

export interface RobotFighter {
  id: string;
  stageNumber: number;
  name: string;
  title: string;
  heightLabel: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
  metalness: number;
  roughness: number;
  accessory: RobotAccessory;
  stats: {
    strength: number;
    speed: number;
    armor: number;
  };
  specialMove: string;
  unlockCost: number;
  isBoss?: boolean;
}

export interface ArenaStage {
  stageNumber: number;
  name: string;
  city: string;
  opponentId: string;
  matColor: string;
  matAccent: string;
  ropeColors: [string, string, string];
  turnbuckleColor: string;
  neonPrimary: string;
  neonSecondary: string;
  fogColor: string;
  rewardCoins: number;
  rewardGems: number;
  aiSkill: number; // 0.35 to 0.96
}

export const ROBOT_ROSTER: RobotFighter[] = [
  {
    id: 'steel-brawler',
    stageNumber: 1,
    name: 'STEEL BRAWLER',
    title: 'Golden Champion Mech',
    heightLabel: "8'2\" · 1,420 LBS",
    primaryColor: '#d99b26',
    secondaryColor: '#1e5aa8',
    accentColor: '#cbd5e1',
    glowColor: '#38bdf8',
    metalness: 0.94,
    roughness: 0.17,
    accessory: 'belt',
    stats: { strength: 92, speed: 84, armor: 92 },
    specialMove: 'ROCKET PILEDRIVER',
    unlockCost: 0,
  },
  {
    id: 'cobalt-striker',
    stageNumber: 2,
    name: 'COBALT STRIKER',
    title: 'Arc Reactor Striker',
    heightLabel: "8'0\" · 1,350 LBS",
    primaryColor: '#0284c7',
    secondaryColor: '#0f172a',
    accentColor: '#7dd3fc',
    glowColor: '#22d3ee',
    metalness: 0.9,
    roughness: 0.2,
    accessory: 'thrusters',
    stats: { strength: 84, speed: 92, armor: 82 },
    specialMove: 'PLASMA UPPERCUT',
    unlockCost: 0,
  },
  {
    id: 'crimson-titan',
    stageNumber: 3,
    name: 'CRIMSON TITAN',
    title: 'Spiked Ring Destroyer',
    heightLabel: "8'4\" · 1,580 LBS",
    primaryColor: '#b91c1c',
    secondaryColor: '#1e1b2e',
    accentColor: '#f87171',
    glowColor: '#fb7185',
    metalness: 0.85,
    roughness: 0.26,
    accessory: 'spikes',
    stats: { strength: 94, speed: 74, armor: 90 },
    specialMove: 'INFERNO SLAM',
    unlockCost: 500,
  },
  {
    id: 'volt-overlord',
    stageNumber: 4,
    name: 'VOLT OVERLORD',
    title: 'High-Voltage Grappler',
    heightLabel: "8'1\" · 1,390 LBS",
    primaryColor: '#eab308',
    secondaryColor: '#1e3a8a',
    accentColor: '#fef08a',
    glowColor: '#facc15',
    metalness: 0.92,
    roughness: 0.18,
    accessory: 'tesla',
    stats: { strength: 87, speed: 90, armor: 84 },
    specialMove: 'THUNDER CHOKESLAM',
    unlockCost: 900,
  },
  {
    id: 'emerald-crusher',
    stageNumber: 5,
    name: 'EMERALD CRUSHER',
    title: 'Hydraulic Siege Mech',
    heightLabel: "8'5\" · 1,640 LBS",
    primaryColor: '#059669',
    secondaryColor: '#111827',
    accentColor: '#6ee7b7',
    glowColor: '#34d399',
    metalness: 0.84,
    roughness: 0.28,
    accessory: 'blades',
    stats: { strength: 95, speed: 72, armor: 94 },
    specialMove: 'SEISMIC DROPKICK',
    unlockCost: 1400,
  },
  {
    id: 'phantom-viper',
    stageNumber: 6,
    name: 'PHANTOM VIPER',
    title: 'Stealth Cyber Acrobat',
    heightLabel: "7'11\" · 1,240 LBS",
    primaryColor: '#7c3aed',
    secondaryColor: '#0f172a',
    accentColor: '#e879f9',
    glowColor: '#c084fc',
    metalness: 0.91,
    roughness: 0.19,
    accessory: 'horns',
    stats: { strength: 85, speed: 97, armor: 80 },
    specialMove: 'SHADOW SUPLEX',
    unlockCost: 2000,
  },
  {
    id: 'magma-juggernaut',
    stageNumber: 7,
    name: 'MAGMA JUGGERNAUT',
    title: 'Molten Core Brawler',
    heightLabel: "8'6\" · 1,710 LBS",
    primaryColor: '#ea580c',
    secondaryColor: '#1c1917',
    accentColor: '#fdba74',
    glowColor: '#fb923c',
    metalness: 0.82,
    roughness: 0.3,
    accessory: 'spikes',
    stats: { strength: 97, speed: 73, armor: 95 },
    specialMove: 'VOLCANIC LARIAT',
    unlockCost: 2800,
  },
  {
    id: 'arctic-colossus',
    stageNumber: 8,
    name: 'ARCTIC COLOSSUS',
    title: 'Cryo Titanium Tank',
    heightLabel: "8'4\" · 1,600 LBS",
    primaryColor: '#06b6d4',
    secondaryColor: '#e2e8f0',
    accentColor: '#cffafe',
    glowColor: '#67e8f9',
    metalness: 0.93,
    roughness: 0.16,
    accessory: 'frost',
    stats: { strength: 92, speed: 82, armor: 97 },
    specialMove: 'SUBZERO POWERBOMB',
    unlockCost: 3600,
  },
  {
    id: 'solar-emperor',
    stageNumber: 9,
    name: 'SOLAR EMPEROR',
    title: 'Grand Champion Sovereign',
    heightLabel: "8'5\" · 1,590 LBS",
    primaryColor: '#f59e0b',
    secondaryColor: '#991b1b',
    accentColor: '#fde68a',
    glowColor: '#fbbf24',
    metalness: 0.95,
    roughness: 0.15,
    accessory: 'crown',
    stats: { strength: 96, speed: 89, armor: 95 },
    specialMove: 'SUPERNOVA SPEAR',
    unlockCost: 4800,
  },
  {
    id: 'omega-reaper',
    stageNumber: 10,
    name: 'OMEGA REAPER',
    title: 'Stage 10 Grand Boss',
    heightLabel: "8'8\" · 1,850 LBS",
    primaryColor: '#18181b',
    secondaryColor: '#be123c',
    accentColor: '#f59e0b',
    glowColor: '#ff1e56',
    metalness: 0.94,
    roughness: 0.18,
    accessory: 'reaper',
    stats: { strength: 99, speed: 94, armor: 99 },
    specialMove: 'APOCALYPSE TOMBSTONE',
    unlockCost: 6500,
    isBoss: true,
  },
];

export const ARENA_STAGES: ArenaStage[] = [
  {
    stageNumber: 1,
    name: 'NEON METRO ARENA',
    city: 'NEW YORK DOME',
    opponentId: 'cobalt-striker',
    matColor: '#d8e2ee',
    matAccent: '#1d4ed8',
    ropeColors: ['#ef4444', '#f8fafc', '#2563eb'],
    turnbuckleColor: '#1d4ed8',
    neonPrimary: '#38bdf8',
    neonSecondary: '#ef4444',
    fogColor: '#071124',
    rewardCoins: 350,
    rewardGems: 15,
    aiSkill: 0.36,
  },
  {
    stageNumber: 2,
    name: 'CRIMSON CAGE BOWL',
    city: 'TOKYO COLISEUM',
    opponentId: 'crimson-titan',
    matColor: '#e2d8d8',
    matAccent: '#b91c1c',
    ropeColors: ['#dc2626', '#18181b', '#ef4444'],
    turnbuckleColor: '#991b1b',
    neonPrimary: '#ef4444',
    neonSecondary: '#f97316',
    fogColor: '#1c090e',
    rewardCoins: 450,
    rewardGems: 20,
    aiSkill: 0.43,
  },
  {
    stageNumber: 3,
    name: 'VOLT THUNDERDOME',
    city: 'MUMBAI MECH STADIUM',
    opponentId: 'volt-overlord',
    matColor: '#dce4ef',
    matAccent: '#ca8a04',
    ropeColors: ['#facc15', '#1e40af', '#facc15'],
    turnbuckleColor: '#eab308',
    neonPrimary: '#facc15',
    neonSecondary: '#3b82f6',
    fogColor: '#0b1026',
    rewardCoins: 550,
    rewardGems: 25,
    aiSkill: 0.5,
  },
  {
    stageNumber: 4,
    name: 'EMERALD CYBER DOME',
    city: 'SEOUL ARENA',
    opponentId: 'emerald-crusher',
    matColor: '#d8eae4',
    matAccent: '#059669',
    ropeColors: ['#10b981', '#0f172a', '#34d399'],
    turnbuckleColor: '#047857',
    neonPrimary: '#10b981',
    neonSecondary: '#22d3ee',
    fogColor: '#051b16',
    rewardCoins: 650,
    rewardGems: 30,
    aiSkill: 0.56,
  },
  {
    stageNumber: 5,
    name: 'ULTRAVIOLET CLASH',
    city: 'LAS VEGAS STRIP',
    opponentId: 'phantom-viper',
    matColor: '#e1dcf0',
    matAccent: '#7c3aed',
    ropeColors: ['#a855f7', '#ec4899', '#6366f1'],
    turnbuckleColor: '#6d28d9',
    neonPrimary: '#c084fc',
    neonSecondary: '#ec4899',
    fogColor: '#140924',
    rewardCoins: 800,
    rewardGems: 35,
    aiSkill: 0.63,
  },
  {
    stageNumber: 6,
    name: 'MAGMA FOUNDRY RING',
    city: 'DETROIT IRON WORKS',
    opponentId: 'magma-juggernaut',
    matColor: '#e6ddd6',
    matAccent: '#ea580c',
    ropeColors: ['#f97316', '#292524', '#ef4444'],
    turnbuckleColor: '#c2410c',
    neonPrimary: '#fb923c',
    neonSecondary: '#ef4444',
    fogColor: '#1f0d07',
    rewardCoins: 950,
    rewardGems: 40,
    aiSkill: 0.7,
  },
  {
    stageNumber: 7,
    name: 'GLACIER FROST ARENA',
    city: 'REYKJAVIK ICE DOME',
    opponentId: 'arctic-colossus',
    matColor: '#e0f2fe',
    matAccent: '#0284c7',
    ropeColors: ['#38bdf8', '#f8fafc', '#06b6d4'],
    turnbuckleColor: '#0369a1',
    neonPrimary: '#67e8f9',
    neonSecondary: '#60a5fa',
    fogColor: '#061926',
    rewardCoins: 1150,
    rewardGems: 50,
    aiSkill: 0.76,
  },
  {
    stageNumber: 8,
    name: 'STEEL CHAMPION HALL',
    city: 'LONDON O2 RING',
    opponentId: 'steel-brawler',
    matColor: '#e2e8f0',
    matAccent: '#1d4ed8',
    ropeColors: ['#2563eb', '#f8fafc', '#dc2626'],
    turnbuckleColor: '#dc2626',
    neonPrimary: '#60a5fa',
    neonSecondary: '#f43f5e',
    fogColor: '#0a1224',
    rewardCoins: 1350,
    rewardGems: 60,
    aiSkill: 0.82,
  },
  {
    stageNumber: 9,
    name: 'SOLAR COLISEUM',
    city: 'DUBAI SKY ARENA',
    opponentId: 'solar-emperor',
    matColor: '#f1eadc',
    matAccent: '#d97706',
    ropeColors: ['#f59e0b', '#991b1b', '#fbbf24'],
    turnbuckleColor: '#b45309',
    neonPrimary: '#fbbf24',
    neonSecondary: '#ef4444',
    fogColor: '#1c1206',
    rewardCoins: 1650,
    rewardGems: 75,
    aiSkill: 0.88,
  },
  {
    stageNumber: 10,
    name: 'OMEGA WRESTLEMANIA',
    city: 'GRAND CHAMPIONSHIP FINALS',
    opponentId: 'omega-reaper',
    matColor: '#dcdce6',
    matAccent: '#be123c',
    ropeColors: ['#fbbf24', '#e11d48', '#fbbf24'],
    turnbuckleColor: '#e11d48',
    neonPrimary: '#ff1e56',
    neonSecondary: '#fbbf24',
    fogColor: '#16060d',
    rewardCoins: 3000,
    rewardGems: 150,
    aiSkill: 0.94,
  },
];

export function getRobotById(id: string): RobotFighter {
  return ROBOT_ROSTER.find((r) => r.id === id) ?? ROBOT_ROSTER[0];
}

export function getStageByNumber(num: number): ArenaStage {
  const clamped = Math.max(1, Math.min(10, Math.round(num)));
  return ARENA_STAGES[clamped - 1];
}

export enum GameScreen {
  TITLE = 'title',
  PLAYING = 'playing',
  PAUSED = 'paused',
  SHOP = 'shop',
  LEVEL_COMPLETE = 'level_complete',
  TIME_UP = 'time_up',
}

export type UpgradeKey = 'blade' | 'engine' | 'tires' | 'boost' | 'headlights';

export interface UpgradeDef {
  key: UpgradeKey;
  label: string;
  description: string;
  maxTier: number;
  costs: number[]; // length = maxTier - 1 (upgrade from tier i to i+1)
  tierStats: string[];
}

export interface PaintDef {
  id: string;
  name: string;
  hex: string;
  accentHex: string;
  cost: number;
}

export type HatId = 'none' | 'beanie' | 'santa' | 'viking' | 'tophat' | 'antlers';

export interface HatDef {
  id: HatId;
  name: string;
  cost: number;
}

export interface StreetDef {
  id: string;
  name: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
}

export interface StreetProgress {
  id: string;
  name: string;
  percent: number;
  goalPercent: number;
  completed: boolean;
}

export interface LevelDef {
  id: number;
  name: string;
  subtitle: string;
  timeLimit: number; // seconds
  townGoalPercent: number;
  streetGoals: Record<string, number>;
  snowDepth: number; // 0.6 to 1.0
  snowfallRate: number; // height added per second on cleared roads
  snowParticles: number; // intensity multiplier
  startTimeOfDay: number; // 0..1 (0.25 morning, 0.5 noon, 0.72 golden dusk, 0.88 night)
  daySpeed: number; // cycle speed during level
  star2Percent: number;
  star2TimeLeft: number;
  star3Percent: number;
  star3TimeLeft: number;
  completionReward: number;
}

export interface AudioSettings {
  muted: boolean;
  master: number;
  sfx: number;
  music: number;
}

export interface LevelRecord {
  completed: boolean;
  bestStars: number;
  bestPercent: number;
  bestTimeLeft: number;
}

export interface SaveData {
  coins: number;
  unlockedLevel: number;
  records: Record<number, LevelRecord>;
  upgrades: Record<UpgradeKey, number>; // 1..4
  ownedPaints: string[];
  equippedPaint: string;
  ownedHats: HatId[];
  equippedHat: HatId;
  audio: AudioSettings;
  dayCycleEnabled: boolean;
}

export interface FloatingPopup {
  id: number;
  text: string;
  subtext?: string;
  tone: 'amber' | 'ice' | 'green' | 'red';
  screenX: number; // percentage 0..100
  screenY: number; // percentage 0..100
}

export interface LevelResult {
  levelId: number;
  levelName: string;
  won: boolean;
  stars: number;
  percentCleared: number;
  goalPercent: number;
  timeLeft: number;
  bestCombo: number;
  snowCoins: number;
  comboCoins: number;
  streetCoins: number;
  levelBonus: number;
  totalEarned: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  levelId: number;
  levelName: string;
  levelSubtitle: string;
  goalPercent: number;
  townPercent: number;
  streets: StreetProgress[];
  timeLeft: number;
  timeLimit: number;
  coins: number;
  runCoins: number;
  comboMultiplier: number;
  comboPoints: number;
  comboTimer: number; // 0..1 normalized
  bestCombo: number;
  isDrifting: boolean;
  speedKmh: number;
  boost: number; // 0..1
  bladeAngleDeg: number; // -32..32
  timeOfDayLabel: string;
  timeOfDay: number;
  snowfallActive: boolean;
  levelResult: LevelResult | null;
  lastError: string | null;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'blade',
    label: 'Plow Blade',
    description: 'Widens the steel moldboard to clear wider paths per pass.',
    maxTier: 4,
    costs: [180, 380, 680],
    tierStats: ['3.8 m', '4.6 m', '5.5 m', '6.4 m'],
  },
  {
    key: 'engine',
    label: 'Engine Power',
    description: 'Stronger torque through deep drifts and faster top speed.',
    maxTier: 4,
    costs: [160, 340, 620],
    tierStats: ['Stock V6', 'Turbo V8', 'Alpine HD', 'Blizzard Pro'],
  },
  {
    key: 'tires',
    label: 'Tires & Grip',
    description: 'Chained winter treads for tighter cornering and smoother drifts.',
    maxTier: 4,
    costs: [150, 320, 560],
    tierStats: ['All-Season', 'Studded', 'Snow Chains', 'Ice Claw'],
  },
  {
    key: 'boost',
    label: 'Boost Tank',
    description: 'Larger capacity and quicker recharge for nitro snow blasts.',
    maxTier: 4,
    costs: [140, 300, 520],
    tierStats: ['2.6 s', '3.6 s', '4.8 s', '6.2 s'],
  },
  {
    key: 'headlights',
    label: 'Headlights',
    description: 'Brighter, longer-range warm beams and roof light bar for dusk.',
    maxTier: 4,
    costs: [120, 260, 480],
    tierStats: ['Halogen', 'Dual Amber', 'LED Spots', 'Valley Sun'],
  },
];

export const PAINT_DEFS: PaintDef[] = [
  { id: 'cinnabar', name: 'Barn Red', hex: '#c84b31', accentHex: '#f5b041', cost: 0 },
  { id: 'amber', name: 'Marigold', hex: '#d98a16', accentHex: '#fff3cd', cost: 120 },
  { id: 'spruce', name: 'Pine Spruce', hex: '#2d6a4f', accentHex: '#d8f3dc', cost: 140 },
  { id: 'fjord', name: 'Fjord Blue', hex: '#2c5d8f', accentHex: '#cce3f8', cost: 150 },
  { id: 'copper', name: 'Copper Hearth', hex: '#b5653d', accentHex: '#f6d5b0', cost: 180 },
  { id: 'plum', name: 'Mulberry', hex: '#6d3b5b', accentHex: '#f0d7e8', cost: 200 },
  { id: 'cream', name: 'Birch Cream', hex: '#dfd7c5', accentHex: '#c84b31', cost: 220 },
  { id: 'obsidian', name: 'Night Slate', hex: '#2b3445', accentHex: '#f59e0b', cost: 260 },
];

export const HAT_DEFS: HatDef[] = [
  { id: 'none', name: 'No Hat', cost: 0 },
  { id: 'beanie', name: 'Knit Beanie', cost: 140 },
  { id: 'santa', name: 'Holiday Cap', cost: 200 },
  { id: 'antlers', name: 'Antlers', cost: 240 },
  { id: 'tophat', name: 'Snowman Top Hat', cost: 280 },
  { id: 'viking', name: 'Nordic Helm', cost: 340 },
];

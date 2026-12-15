export type DayType = 'push' | 'pull_1' | 'pull_2' | 'shoulders' | 'legs';

export type Emphasis = 'calibration' | 'heavy' | 'moderate_hypertrophy' | 'high_volume';

export type Role = 'primary' | 'secondary' | 'isolation';

export type Area = 'shoulder' | 'elbow' | 'wrist' | 'back' | 'hip' | 'knee' | 'ankle';

export type Muscle =
  | 'core'
  | 'traps'
  | 'forearms'
  | 'adductors'
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves';

export type Anchor = {
  name: string;
  role: Role;
  loadStepLb: number;
  lowRepHinge?: boolean;
  machine?: boolean;
  areas: Area[];
  muscles: Muscle[];
};

export type LoggedSet = {
  weightLb: number;
  reps: number;
  rir?: number;
  note?: string;
  loggedAt: string;
  type?: 'warmup';
};

export type LoggedExercise = {
  name: string;
  sets: LoggedSet[];
};

export type Session = {
  id: string;
  date: string;
  dayType: DayType;
  emphasis: Emphasis;
  status: 'in_progress' | 'completed';
  exercises: LoggedExercise[];
  focus?: string;
  extras?: string[];
  swaps?: Record<string, string>;
  equipment?: string[];
  timebox?: { minutes: number; from: string };
  pendingSwap?: string;
  gym?: string;
  updatedAt?: string;
  finishedAt?: string;
};

export type RepRange = [number, number];

export type Basis = 'calibration' | 'progression' | 'conversion' | 'no_history' | 'new_gym';

export type Prescription = {
  anchor: Anchor;
  emphasis: Emphasis;
  sets: number;
  repRange: RepRange;
  topSet: boolean;
  topSetLb: number | null;
  loadLb: number | null;
  basis: Basis;
  reason: string;
  source: { date: string; sets: LoggedSet[] } | null;
  skipped: Area | null;
  autoSwap?: { from: string; missing: string };
  cut?: boolean;
};

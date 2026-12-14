import type { Anchor, Area, DayType, Emphasis, RepRange, Role } from './types';

export const DAY_TYPES: DayType[] = ['push', 'pull_1', 'pull_2', 'shoulders', 'legs'];

export const DAY_LABELS: Record<DayType, string> = {
  push: 'Push',
  pull_1: 'Pull 1 (hinge)',
  pull_2: 'Pull 2 (back and biceps)',
  shoulders: 'Shoulders',
  legs: 'Legs',
};

export const EMPHASIS_LABELS: Record<Emphasis, string> = {
  calibration: 'Calibration',
  heavy: 'Heavy',
  moderate_hypertrophy: 'Moderate',
  high_volume: 'High volume',
};

export const ROTATION: Emphasis[] = ['heavy', 'moderate_hypertrophy', 'high_volume'];

type Extra = { step?: number; hinge?: boolean; machine?: boolean };

const a = (name: string, role: Role, areas: Area[], extra: Extra = {}): Anchor => ({
  name,
  role,
  areas,
  loadStepLb: extra.step ?? 5,
  lowRepHinge: extra.hinge ?? false,
  machine: extra.machine ?? false,
});

const M = { machine: true };

export const TEMPLATES: Record<DayType, Anchor[]> = {
  push: [
    a('Incline Dumbbell Press', 'primary', ['shoulder']),
    a('Chest Press', 'secondary', ['shoulder'], M),
    a('Chest Fly', 'isolation', ['shoulder'], M),
    a('Dip', 'secondary', ['shoulder', 'elbow']),
    a('Overhead Tricep', 'isolation', ['elbow', 'shoulder'], M),
    a('Rope Pushdown', 'isolation', ['elbow'], M),
  ],
  pull_1: [
    a('Deadlift', 'primary', ['back', 'hip'], { step: 10, hinge: true }),
    a('Hip Extension', 'secondary', ['back', 'hip']),
    a('Pull-Up', 'secondary', ['shoulder', 'elbow']),
  ],
  pull_2: [
    a('Barbell Row', 'primary', ['back']),
    a('Lat Pulldown', 'secondary', ['shoulder', 'elbow'], M),
    a('Chest Supported Row', 'secondary', ['elbow'], M),
    a('Curl', 'isolation', ['elbow', 'wrist']),
  ],
  shoulders: [
    a('Barbell Shoulder Press', 'primary', ['shoulder', 'back']),
    a('Dumbbell Shoulder Press', 'secondary', ['shoulder']),
    a('Rear Delt', 'isolation', ['shoulder'], M),
    a('Lateral Raise', 'isolation', ['shoulder'], M),
  ],
  legs: [
    a('Back Squat', 'primary', ['knee', 'back', 'hip'], { step: 10, hinge: true }),
    a('Front Squat', 'secondary', ['knee', 'back', 'wrist'], { step: 10 }),
    a('Leg Curl', 'isolation', ['knee'], M),
    a('Calf', 'isolation', ['ankle'], M),
  ],
};

type Ranges = Record<Role, RepRange>;

export const REP_RANGES: Record<Exclude<Emphasis, 'calibration'>, Ranges> = {
  heavy: { primary: [4, 6], secondary: [8, 10], isolation: [10, 15] },
  moderate_hypertrophy: { primary: [8, 12], secondary: [10, 15], isolation: [12, 20] },
  high_volume: { primary: [12, 20], secondary: [15, 20], isolation: [15, 25] },
};

export const HINGE_OVERRIDES: Partial<Record<Exclude<Emphasis, 'calibration'>, RepRange>> = {
  heavy: [3, 5],
  high_volume: [8, 10],
};

export const CALIBRATION_RANGES: Ranges = {
  primary: [5, 5],
  secondary: [10, 15],
  isolation: [12, 20],
};

export const CONVERSION: Record<Exclude<Emphasis, 'calibration'>, number> = {
  heavy: 0.95,
  moderate_hypertrophy: 0.8,
  high_volume: 0.65,
};

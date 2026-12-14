import type { Anchor, Area, DayType, Emphasis, Muscle, RepRange, Role } from './types';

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

const a = (name: string, role: Role, muscles: Muscle[], areas: Area[], extra: Extra = {}): Anchor => ({
  name,
  role,
  muscles,
  areas,
  loadStepLb: extra.step ?? 5,
  lowRepHinge: extra.hinge ?? false,
  machine: extra.machine ?? false,
});

const M = { machine: true };

export const TEMPLATES: Record<DayType, Anchor[]> = {
  push: [
    a('Incline Dumbbell Press', 'primary', ['chest', 'shoulders'], ['shoulder']),
    a('Chest Press', 'secondary', ['chest'], ['shoulder'], M),
    a('Chest Fly', 'isolation', ['chest'], ['shoulder'], M),
    a('Dip', 'secondary', ['chest', 'triceps'], ['shoulder', 'elbow']),
    a('Overhead Tricep', 'isolation', ['triceps'], ['elbow', 'shoulder'], M),
    a('Rope Pushdown', 'isolation', ['triceps'], ['elbow'], M),
  ],
  pull_1: [
    a('Deadlift', 'primary', ['hamstrings', 'glutes', 'back'], ['back', 'hip'], { step: 10, hinge: true }),
    a('Hip Extension', 'secondary', ['glutes', 'hamstrings'], ['back', 'hip']),
    a('Pull-Up', 'secondary', ['back', 'biceps'], ['shoulder', 'elbow']),
  ],
  pull_2: [
    a('Barbell Row', 'primary', ['back'], ['back']),
    a('Lat Pulldown', 'secondary', ['back'], ['shoulder', 'elbow'], M),
    a('Chest Supported Row', 'secondary', ['back'], ['elbow'], M),
    a('Curl', 'isolation', ['biceps'], ['elbow', 'wrist']),
  ],
  shoulders: [
    a('Barbell Shoulder Press', 'primary', ['shoulders', 'triceps'], ['shoulder', 'back']),
    a('Dumbbell Shoulder Press', 'secondary', ['shoulders'], ['shoulder']),
    a('Rear Delt', 'isolation', ['shoulders'], ['shoulder'], M),
    a('Lateral Raise', 'isolation', ['shoulders'], ['shoulder'], M),
  ],
  legs: [
    a('Back Squat', 'primary', ['quads', 'glutes'], ['knee', 'back', 'hip'], { step: 10, hinge: true }),
    a('Front Squat', 'secondary', ['quads'], ['knee', 'back', 'wrist'], { step: 10 }),
    a('Leg Curl', 'isolation', ['hamstrings'], ['knee'], M),
    a('Calf', 'isolation', ['calves'], ['ankle'], M),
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

export const ALL_ANCHORS: Anchor[] = Object.values(TEMPLATES).flat();

export const BARBELL = new Set(['Deadlift', 'Barbell Row', 'Barbell Shoulder Press', 'Back Squat', 'Front Squat']);

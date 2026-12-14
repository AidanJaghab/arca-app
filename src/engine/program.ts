import type { Anchor, DayType, Emphasis, RepRange, Role } from './types';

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

const a = (name: string, role: Role, loadStepLb = 5, lowRepHinge = false): Anchor => ({
  name,
  role,
  loadStepLb,
  lowRepHinge,
});

export const TEMPLATES: Record<DayType, Anchor[]> = {
  push: [
    a('Incline Dumbbell Press', 'primary'),
    a('Chest Press', 'secondary'),
    a('Chest Fly', 'isolation'),
    a('Dip', 'secondary'),
    a('Overhead Tricep', 'isolation'),
    a('Rope Pushdown', 'isolation'),
  ],
  pull_1: [
    a('Deadlift', 'primary', 10, true),
    a('Hip Extension', 'secondary'),
    a('Pull-Up', 'secondary'),
  ],
  pull_2: [
    a('Barbell Row', 'primary'),
    a('Lat Pulldown', 'secondary'),
    a('Chest Supported Row', 'secondary'),
    a('Curl', 'isolation'),
  ],
  shoulders: [
    a('Barbell Shoulder Press', 'primary'),
    a('Dumbbell Shoulder Press', 'secondary'),
    a('Rear Delt', 'isolation'),
    a('Lateral Raise', 'isolation'),
  ],
  legs: [
    a('Back Squat', 'primary', 10, true),
    a('Front Squat', 'secondary', 10),
    a('Leg Curl', 'isolation'),
    a('Calf', 'isolation'),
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

type Entry = { cues: string[]; swaps: string[] };

export const LIBRARY: Record<string, Entry> = {
  'Incline Dumbbell Press': {
    cues: ['Bench at 30 to 45 degrees', 'Shoulder blades pinned back and down', 'Lower to upper chest, elbows about 45 degrees from your sides'],
    swaps: ['Incline barbell press', 'Incline machine press', 'Flat dumbbell press'],
  },
  'Chest Press': {
    cues: ['Handles level with mid chest', 'Keep shoulder blades on the pad', 'Full stretch, stop just short of lockout'],
    swaps: ['Hammer Strength press', 'Flat dumbbell press', 'Push-up'],
  },
  'Chest Fly': {
    cues: ['Soft bend in the elbows, held fixed', 'Open until you feel a chest stretch', 'Bring hands together in an arc, not a press'],
    swaps: ['Pec deck', 'Cable fly', 'Dumbbell fly'],
  },
  Dip: {
    cues: ['Lean slightly forward for chest', 'Lower until shoulders are just below elbows', 'Use assistance if you cannot get clean reps'],
    swaps: ['Assisted dip machine', 'Close-grip bench press', 'Decline push-up'],
  },
  'Overhead Tricep': {
    cues: ['Elbows point forward, not flared', 'Lower behind your head for a deep stretch', 'Extend fully without arching your back'],
    swaps: ['EZ bar overhead extension', 'Single-arm dumbbell extension', 'Cable overhead extension'],
  },
  'Rope Pushdown': {
    cues: ['Elbows pinned to your sides', 'Spread the rope at the bottom', 'Control the way up'],
    swaps: ['Straight bar pushdown', 'Single-arm cable pushdown', 'Close-grip push-up'],
  },
  Deadlift: {
    cues: ['Bar over mid foot, shins close', 'Pull the slack out before the bar leaves the floor', 'Push the floor away, hips and shoulders rise together'],
    swaps: ['Trap bar deadlift', 'Romanian deadlift', 'Rack pull'],
  },
  'Hip Extension': {
    cues: ['Pad just below the hip crease', 'Round slightly and squeeze glutes to come up', 'Stop at a straight line, do not hyperextend'],
    swaps: ['Glute-ham raise', 'Cable pull-through', 'Hip thrust'],
  },
  'Pull-Up': {
    cues: ['Start from a dead hang', 'Drive elbows down toward your ribs', 'Chin over the bar, control the lowering'],
    swaps: ['Assisted pull-up machine', 'Lat pulldown', 'Chin-up'],
  },
  'Barbell Row': {
    cues: ['Torso near parallel, flat back', 'Pull to the lower ribs', 'Let the bar settle on the floor between reps (Pendlay)'],
    swaps: ['Seal row', 'T-bar row', 'Dumbbell row'],
  },
  'Lat Pulldown': {
    cues: ['Thighs locked under the pad', 'Pull to upper chest, lean back slightly', 'Full stretch at the top'],
    swaps: ['Pull-up', 'Single-arm cable pulldown', 'Machine pulldown'],
  },
  'Chest Supported Row': {
    cues: ['Chest stays on the pad', 'Lead with the elbows', 'Pause briefly at the top'],
    swaps: ['Seal row', 'Seated cable row', 'Dumbbell row'],
  },
  Curl: {
    cues: ['Elbows stay at your sides', 'Full range, no swinging', 'Lower slower than you lift'],
    swaps: ['EZ bar curl', 'Incline dumbbell curl', 'Cable curl'],
  },
  'Barbell Shoulder Press': {
    cues: ['Squeeze glutes, ribs down', 'Bar path straight up past your face', 'Head through at the top'],
    swaps: ['Seated dumbbell press', 'Machine shoulder press', 'Landmine press'],
  },
  'Dumbbell Shoulder Press': {
    cues: ['Seat upright, back on the pad', 'Lower to about ear level', 'Press up and slightly in'],
    swaps: ['Machine shoulder press', 'Arnold press', 'Barbell overhead press'],
  },
  'Rear Delt': {
    cues: ['Lead with the pinkies', 'Arms nearly straight', 'Stop when arms line up with your body'],
    swaps: ['Reverse pec deck', 'Cable rear delt fly', 'Face pull'],
  },
  'Lateral Raise': {
    cues: ['Slight forward lean', 'Raise out to the side to shoulder height', 'Control the lowering, no swinging'],
    swaps: ['Dumbbell lateral raise', 'Machine lateral raise', 'Lean-away cable raise'],
  },
  'Back Squat': {
    cues: ['Brace before every rep', 'Knees track over toes', 'Hit depth you can control, then drive up'],
    swaps: ['Safety bar squat', 'Hack squat', 'Leg press'],
  },
  'Front Squat': {
    cues: ['Elbows high, bar on the front delts', 'Stay upright', 'Sit straight down between your heels'],
    swaps: ['Goblet squat', 'Hack squat', 'Leg press'],
  },
  'Leg Curl': {
    cues: ['Knees lined up with the machine pivot', 'Curl fully, squeeze at the top', 'Slow on the way back'],
    swaps: ['Seated leg curl', 'Lying leg curl', 'Nordic curl'],
  },
  Calf: {
    cues: ['Full stretch at the bottom, pause', 'Rise as high as you can', 'No bouncing'],
    swaps: ['Standing calf raise', 'Seated calf raise', 'Leg press calf raise'],
  },
};

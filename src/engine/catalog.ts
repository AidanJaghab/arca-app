import { sameLift } from './matching';
import { ALL_ANCHORS } from './program';
import type { Anchor, Area, Muscle } from './types';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'plate_loaded'
  | 'cable'
  | 'smith'
  | 'bodyweight'
  | 'kettlebell'
  | 'band'
  | 'ez_bar'
  | 'trap_bar'
  | 'landmine'
  | 'other';

export type Pattern =
  | 'horizontal_push'
  | 'incline_push'
  | 'vertical_push'
  | 'chest_fly'
  | 'dip'
  | 'triceps'
  | 'horizontal_pull'
  | 'vertical_pull'
  | 'pullover'
  | 'biceps'
  | 'rear_delt'
  | 'lateral_raise'
  | 'front_raise'
  | 'shrug'
  | 'hinge'
  | 'olympic'
  | 'squat'
  | 'lunge'
  | 'knee_extension'
  | 'knee_flexion'
  | 'hip_thrust'
  | 'hip_abduction'
  | 'hip_adduction'
  | 'calf'
  | 'core'
  | 'carry'
  | 'forearm';

export type Exercise = {
  name: string;
  equipment: Equipment;
  pattern: Pattern;
  muscles: Muscle[];
  areas: Area[];
  compound: boolean;
  aliases: string[];
};

export const ALWAYS_AVAILABLE: Equipment[] = ['bodyweight', 'other'];

export const GYM_PRESETS: { label: string; equipment: Equipment[] }[] = [
  { label: 'Full gym', equipment: ['barbell', 'dumbbell', 'machine', 'plate_loaded', 'cable', 'smith', 'bodyweight', 'kettlebell', 'band', 'ez_bar', 'trap_bar', 'landmine', 'other'] },
  { label: 'Home gym', equipment: ['barbell', 'dumbbell', 'bodyweight', 'kettlebell', 'band', 'ez_bar', 'other'] },
  { label: 'Hotel gym', equipment: ['dumbbell', 'machine', 'cable', 'bodyweight', 'band', 'other'] },
  { label: 'Dumbbells only', equipment: ['dumbbell', 'bodyweight', 'band', 'other'] },
];

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  plate_loaded: 'Plate loaded',
  cable: 'Cable',
  smith: 'Smith machine',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
  band: 'Band',
  ez_bar: 'EZ bar',
  trap_bar: 'Trap bar',
  landmine: 'Landmine',
  other: 'Other',
};

const EQ: Record<string, Equipment> = {
  bb: 'barbell', db: 'dumbbell', mc: 'machine', pl: 'plate_loaded', cb: 'cable', sm: 'smith', bw: 'bodyweight',
  kb: 'kettlebell', bd: 'band', ez: 'ez_bar', tb: 'trap_bar', lm: 'landmine', ot: 'other',
};

const MU: Record<string, Muscle> = {
  ch: 'chest', bk: 'back', sh: 'shoulders', bi: 'biceps', tr: 'triceps', qu: 'quads', hm: 'hamstrings',
  gl: 'glutes', ca: 'calves', co: 'core', tp: 'traps', fa: 'forearms', ad: 'adductors',
};

const AR: Record<string, Area> = { s: 'shoulder', e: 'elbow', w: 'wrist', b: 'back', h: 'hip', k: 'knee', a: 'ankle' };

const ROWS = `
Bench Press|bb|horizontal_push|ch tr sh|s e w|c|barbell bench press;flat bench;bench
Close Grip Bench Press|bb|horizontal_push|tr ch|s e w|c|cgbp;close grip bench
Paused Bench Press|bb|horizontal_push|ch tr sh|s e w|c|pause bench
Spoto Press|bb|horizontal_push|ch tr|s e w|c|
Floor Press|bb|horizontal_push|tr ch|s e|c|barbell floor press
Larsen Press|bb|horizontal_push|ch tr|s e w|c|
Decline Bench Press|bb|horizontal_push|ch tr|s e w|c|decline barbell press
Dumbbell Bench Press|db|horizontal_push|ch tr sh|s e|c|flat dumbbell press;db bench;dumbbell press
Dumbbell Floor Press|db|horizontal_push|tr ch|s e|c|
Neutral Grip Dumbbell Press|db|horizontal_push|ch tr|s e|c|
Single Arm Dumbbell Bench Press|db|horizontal_push|ch tr co|s e|c|one arm dumbbell press
Decline Dumbbell Press|db|horizontal_push|ch tr|s e|c|
Chest Press|mc|horizontal_push|ch tr|s|c|machine chest press;seated chest press
Plate Loaded Chest Press|pl|horizontal_push|ch tr|s|c|hammer strength chest press;iso lateral chest press;hammer strength press
Decline Machine Press|pl|horizontal_push|ch tr|s|c|decline chest press machine
Smith Machine Bench Press|sm|horizontal_push|ch tr|s e|c|smith bench
Cable Chest Press|cb|horizontal_push|ch tr|s|c|standing cable press
Push-Up|bw|horizontal_push|ch tr sh co|s w|c|pushup;push up;pushups
Weighted Push-Up|bw|horizontal_push|ch tr sh co|s w|c|
Deficit Push-Up|bw|horizontal_push|ch tr|s w|c|
Incline Push-Up|bw|horizontal_push|ch tr|s w|c|
Diamond Push-Up|bw|horizontal_push|tr ch|s e w|c|close grip push up
Band Push-Up|bd|horizontal_push|ch tr|s w|c|
Incline Bench Press|bb|incline_push|ch sh tr|s e w|c|incline barbell press;incline bench
Incline Dumbbell Press|db|incline_push|ch sh tr|s|c|incline db press;incline dumbbell bench
Low Incline Dumbbell Press|db|incline_push|ch sh tr|s|c|
Incline Smith Machine Press|sm|incline_push|ch sh tr|s e|c|incline smith press;incline smith
Incline Machine Press|mc|incline_push|ch sh tr|s|c|incline chest press machine
Plate Loaded Incline Press|pl|incline_push|ch sh tr|s|c|hammer strength incline press;iso lateral incline press
Reverse Grip Bench Press|bb|incline_push|ch tr|s e w|c|
Decline Push-Up|bw|incline_push|ch sh tr|s w|c|feet elevated push up
Landmine Press|lm|incline_push|sh ch tr|s|c|
Chest Fly|mc|chest_fly|ch|s|i|machine fly;fly machine
Pec Deck|mc|chest_fly|ch|s|i|pec dec;butterfly machine
Cable Fly|cb|chest_fly|ch|s|i|cable crossover;crossover;cable flye
Low to High Cable Fly|cb|chest_fly|ch sh|s|i|low cable fly
High to Low Cable Fly|cb|chest_fly|ch|s|i|high cable fly
Single Arm Cable Fly|cb|chest_fly|ch|s|i|
Incline Cable Fly|cb|chest_fly|ch sh|s|i|
Dumbbell Fly|db|chest_fly|ch|s|i|dumbbell flye;db fly
Incline Dumbbell Fly|db|chest_fly|ch sh|s|i|incline fly
Svend Press|ot|chest_fly|ch|s e|i|plate squeeze press
Dumbbell Pullover|db|pullover|ch bk|s|i|pullover
Machine Pullover|mc|pullover|bk|s|i|nautilus pullover
Cable Pullover|cb|pullover|bk|s|i|rope pullover
Dip|bw|dip|ch tr|s e|c|chest dip;dips;parallel bar dip
Weighted Dip|bw|dip|ch tr|s e|c|
Assisted Dip|mc|dip|ch tr|s e|c|assisted dip machine
Machine Dip|mc|dip|tr ch|s e|c|seated dip;dip machine
Bench Dip|bw|triceps|tr|s e w|c|
Rope Pushdown|cb|triceps|tr|e|i|rope tricep pushdown;rope extension
Straight Bar Pushdown|cb|triceps|tr|e w|i|tricep pushdown;bar pushdown;triceps pushdown
V-Bar Pushdown|cb|triceps|tr|e w|i|v bar pushdown
Single Arm Pushdown|cb|triceps|tr|e|i|one arm pushdown
Reverse Grip Pushdown|cb|triceps|tr|e w|i|underhand pushdown
Overhead Tricep|mc|triceps|tr|e s|i|overhead tricep machine;overhead tricep extension machine
Cable Overhead Tricep Extension|cb|triceps|tr|e s|i|cable overhead extension;rope overhead extension
Dumbbell Overhead Tricep Extension|db|triceps|tr|e s|i|dumbbell overhead extension;french press
EZ Bar Overhead Extension|ez|triceps|tr|e s|i|
Skull Crusher|ez|triceps|tr|e|i|skullcrusher;lying tricep extension;ez bar skull crusher
Dumbbell Skull Crusher|db|triceps|tr|e|i|
JM Press|bb|triceps|tr ch|e w|c|
Tricep Kickback|db|triceps|tr|e|i|dumbbell kickback
Cable Tricep Kickback|cb|triceps|tr|e|i|
Tricep Extension Machine|mc|triceps|tr|e|i|seated tricep extension;tricep machine
Cross Body Cable Extension|cb|triceps|tr|e|i|
Tate Press|db|triceps|tr|e|i|
Band Pushdown|bd|triceps|tr|e|i|
Barbell Shoulder Press|bb|vertical_push|sh tr|s b|c|ohp;overhead press;military press;standing press
Seated Barbell Shoulder Press|bb|vertical_push|sh tr|s|c|seated ohp
Push Press|bb|vertical_push|sh tr qu|s b|c|
Behind the Neck Press|bb|vertical_push|sh tr|s|c|btn press
Z Press|bb|vertical_push|sh tr co|s|c|
Dumbbell Shoulder Press|db|vertical_push|sh tr|s|c|seated dumbbell press;db shoulder press;seated db press
Standing Dumbbell Shoulder Press|db|vertical_push|sh tr co|s b|c|standing dumbbell press
Arnold Press|db|vertical_push|sh tr|s|c|
Single Arm Dumbbell Shoulder Press|db|vertical_push|sh tr co|s|c|
Shoulder Press Machine|mc|vertical_push|sh tr|s|c|machine shoulder press;seated shoulder press machine
Plate Loaded Shoulder Press|pl|vertical_push|sh tr|s|c|hammer strength shoulder press
Smith Machine Shoulder Press|sm|vertical_push|sh tr|s|c|smith shoulder press;smith ohp
Kettlebell Press|kb|vertical_push|sh tr co|s|c|kettlebell overhead press
Viking Press|ot|vertical_push|sh tr|s|c|
Pike Push-Up|bw|vertical_push|sh tr|s w|c|
Handstand Push-Up|bw|vertical_push|sh tr|s w|c|hspu
Lateral Raise|mc|lateral_raise|sh|s|i|machine lateral raise;lateral raise machine
Dumbbell Lateral Raise|db|lateral_raise|sh|s|i|side raise;lat raise;side lateral raise
Seated Dumbbell Lateral Raise|db|lateral_raise|sh|s|i|
Cable Lateral Raise|cb|lateral_raise|sh|s|i|cable side raise
Lean Away Lateral Raise|cb|lateral_raise|sh|s|i|
Band Lateral Raise|bd|lateral_raise|sh|s|i|
Y Raise|db|lateral_raise|sh tp|s|i|
Upright Row|bb|lateral_raise|sh tp|s w|c|barbell upright row
Cable Upright Row|cb|lateral_raise|sh tp|s w|c|
Dumbbell Upright Row|db|lateral_raise|sh tp|s|c|
Dumbbell Front Raise|db|front_raise|sh|s|i|front raise
Cable Front Raise|cb|front_raise|sh|s|i|
Plate Front Raise|ot|front_raise|sh|s|i|
Barbell Front Raise|bb|front_raise|sh|s|i|
Rear Delt|mc|rear_delt|sh|s|i|reverse pec deck;reverse fly machine;rear delt machine
Dumbbell Rear Delt Fly|db|rear_delt|sh|s|i|bent over reverse fly;rear delt fly;reverse dumbbell fly
Cable Rear Delt Fly|cb|rear_delt|sh|s|i|cable reverse fly
Face Pull|cb|rear_delt|sh tp|s|i|rope face pull;face pulls
Band Pull-Apart|bd|rear_delt|sh tp|s|i|band pull apart;pull aparts
Rear Delt Row|db|rear_delt|sh bk|s|i|
Barbell Shrug|bb|shrug|tp|s|i|shrug;shrugs
Dumbbell Shrug|db|shrug|tp|s|i|db shrug
Trap Bar Shrug|tb|shrug|tp|s|i|
Smith Machine Shrug|sm|shrug|tp|s|i|
Cable Shrug|cb|shrug|tp|s|i|
Machine Shrug|mc|shrug|tp|s|i|
Pull-Up|bw|vertical_pull|bk bi|s e|c|pullup;pull up;pull ups;pullups
Chin-Up|bw|vertical_pull|bk bi|s e|c|chinup;chin up;chin ups
Weighted Pull-Up|bw|vertical_pull|bk bi|s e|c|weighted pullup
Weighted Chin-Up|bw|vertical_pull|bk bi|s e|c|weighted chinup
Neutral Grip Pull-Up|bw|vertical_pull|bk bi|s e|c|hammer grip pull up
Assisted Pull-Up|mc|vertical_pull|bk bi|s e|c|assisted pull up machine;assisted pullup
Muscle-Up|bw|vertical_pull|bk ch tr|s e w|c|muscle up
Lat Pulldown|mc|vertical_pull|bk bi|s e|c|pulldown;wide grip pulldown;lat pull down
Close Grip Lat Pulldown|mc|vertical_pull|bk bi|s e|c|v bar pulldown;close grip pulldown
Neutral Grip Lat Pulldown|mc|vertical_pull|bk bi|s e|c|neutral grip pulldown
Reverse Grip Lat Pulldown|mc|vertical_pull|bk bi|s e|c|underhand pulldown
Single Arm Lat Pulldown|cb|vertical_pull|bk|s e|c|one arm pulldown
Plate Loaded Pulldown|pl|vertical_pull|bk bi|s e|c|hammer strength pulldown;iso lateral pulldown
Straight Arm Pulldown|cb|vertical_pull|bk|s|i|lat pushdown;straight arm lat pulldown;stiff arm pulldown
Barbell Row|bb|horizontal_pull|bk bi|b|c|bent over row;bb row
Pendlay Row|bb|horizontal_pull|bk|b|c|pendlay
Yates Row|bb|horizontal_pull|bk bi|b|c|underhand barbell row
Seal Row|bb|horizontal_pull|bk|s|c|
T-Bar Row|lm|horizontal_pull|bk|b|c|t bar row;landmine row
Chest Supported T-Bar Row|pl|horizontal_pull|bk|e|c|chest supported t bar;seated t bar row;seated t-bar row;t bar row machine
Chest Supported Row|mc|horizontal_pull|bk|e|c|chest supported machine row
Seated Machine Row|mc|horizontal_pull|bk bi|e|c|machine row;seated row machine
Plate Loaded Row|pl|horizontal_pull|bk|e|c|hammer strength row;iso lateral row
Plate Loaded High Row|pl|horizontal_pull|bk|s e|c|high row;hammer strength high row
Plate Loaded Low Row|pl|horizontal_pull|bk|e|c|low row machine
Dumbbell Row|db|horizontal_pull|bk bi|b e|c|one arm dumbbell row;single arm row;db row
Chest Supported Dumbbell Row|db|horizontal_pull|bk|e|c|incline dumbbell row
Kroc Row|db|horizontal_pull|bk fa|b|c|
Helms Row|db|horizontal_pull|bk|e|c|
Seated Cable Row|cb|horizontal_pull|bk bi|b e|c|cable row;low row;seated row
Wide Grip Cable Row|cb|horizontal_pull|bk sh|e|c|
Single Arm Cable Row|cb|horizontal_pull|bk|e|c|one arm cable row
Meadows Row|lm|horizontal_pull|bk|e|c|
Inverted Row|bw|horizontal_pull|bk bi|e|c|bodyweight row;australian pull up
TRX Row|ot|horizontal_pull|bk bi|e|c|suspension row;ring row
Smith Machine Row|sm|horizontal_pull|bk|b|c|smith row
Kettlebell Row|kb|horizontal_pull|bk|b|c|
Band Row|bd|horizontal_pull|bk|e|c|
Curl|db|biceps|bi|e w|i|bicep curl;dumbbell curl;db curl;biceps curl
Barbell Curl|bb|biceps|bi|e w|i|bb curl
EZ Bar Curl|ez|biceps|bi|e w|i|ez curl
Hammer Curl|db|biceps|bi fa|e|i|dumbbell hammer curl
Cross Body Hammer Curl|db|biceps|bi fa|e|i|
Incline Dumbbell Curl|db|biceps|bi|e s|i|incline curl
Preacher Curl|ez|biceps|bi|e|i|ez bar preacher curl
Dumbbell Preacher Curl|db|biceps|bi|e|i|
Machine Preacher Curl|mc|biceps|bi|e|i|preacher curl machine
Machine Curl|mc|biceps|bi|e|i|bicep curl machine
Cable Curl|cb|biceps|bi|e w|i|cable bicep curl
Bayesian Curl|cb|biceps|bi|e s|i|behind the body cable curl
Rope Hammer Curl|cb|biceps|bi fa|e|i|cable hammer curl
Overhead Cable Curl|cb|biceps|bi|e s|i|
Concentration Curl|db|biceps|bi|e|i|
Spider Curl|db|biceps|bi|e|i|
Drag Curl|bb|biceps|bi|e w|i|
Zottman Curl|db|biceps|bi fa|e w|i|
Reverse Curl|ez|biceps|fa bi|e w|i|reverse grip curl
Band Curl|bd|biceps|bi|e|i|
Wrist Curl|db|forearm|fa|w|i|dumbbell wrist curl
Reverse Wrist Curl|db|forearm|fa|w|i|
Barbell Wrist Curl|bb|forearm|fa|w|i|
Plate Pinch|ot|forearm|fa|w|i|
Dead Hang|bw|forearm|fa bk|s|i|hang
Deadlift|bb|hinge|hm gl bk|b h|c|conventional deadlift;deads
Sumo Deadlift|bb|hinge|gl hm ad bk|b h|c|sumo
Romanian Deadlift|bb|hinge|hm gl|b h|c|rdl;barbell rdl
Stiff Leg Deadlift|bb|hinge|hm gl|b h|c|sldl;stiff legged deadlift
Dumbbell Romanian Deadlift|db|hinge|hm gl|b h|c|db rdl;dumbbell rdl
Single Leg Romanian Deadlift|db|hinge|hm gl co|b h a|c|single leg rdl
Trap Bar Deadlift|tb|hinge|qu gl hm bk|b h k|c|hex bar deadlift;trap bar
Deficit Deadlift|bb|hinge|hm gl bk|b h|c|
Paused Deadlift|bb|hinge|hm gl bk|b h|c|
Snatch Grip Deadlift|bb|hinge|hm gl bk tp|b h|c|
Rack Pull|bb|hinge|bk gl tp|b|c|block pull
Good Morning|bb|hinge|hm gl bk|b h|c|
Smith Machine Romanian Deadlift|sm|hinge|hm gl|b h|c|smith rdl
Cable Pull-Through|cb|hinge|gl hm|b h|c|pull through
Kettlebell Swing|kb|hinge|gl hm co|b h|c|kb swing
Kettlebell Deadlift|kb|hinge|gl hm|b h|c|
Hip Extension|ot|hinge|gl hm bk|b h|c|back extension;hyperextension;45 degree hip extension;roman chair back extension
Reverse Hyperextension|mc|hinge|gl hm|b h|i|reverse hyper
Power Clean|bb|olympic|qu gl hm tp|b h k w|c|clean
Hang Clean|bb|olympic|gl hm tp|b h w|c|hang power clean
Power Snatch|bb|olympic|gl hm sh tp|b h s w|c|snatch
Clean and Jerk|bb|olympic|qu gl sh tr|b h k s w|c|
Kettlebell Clean|kb|olympic|gl hm|b h w|c|
Kettlebell Snatch|kb|olympic|gl hm sh|b h s|c|
Back Squat|bb|squat|qu gl|k b h|c|squat;barbell squat;squats
High Bar Squat|bb|squat|qu gl|k b h|c|
Low Bar Squat|bb|squat|gl qu hm|k b h|c|
Paused Squat|bb|squat|qu gl|k b h|c|pause squat
Box Squat|bb|squat|gl qu hm|k b h|c|
Safety Bar Squat|bb|squat|qu gl|k b h|c|ssb squat
Front Squat|bb|squat|qu|k b w|c|
Zercher Squat|bb|squat|qu gl co|k b|c|
Overhead Squat|bb|squat|qu gl sh co|k s w|c|
Goblet Squat|db|squat|qu gl|k|c|kettlebell goblet squat
Dumbbell Squat|db|squat|qu gl|k|c|
Smith Machine Squat|sm|squat|qu gl|k|c|smith squat
Hack Squat|pl|squat|qu gl|k|c|hack squat machine
Pendulum Squat|pl|squat|qu gl|k|c|pendulum
Belt Squat|pl|squat|qu gl|k|c|
V Squat|pl|squat|qu gl|k|c|
Landmine Squat|lm|squat|qu gl|k|c|
Leg Press|pl|squat|qu gl|k|c|45 degree leg press;sled leg press
Horizontal Leg Press|mc|squat|qu gl|k|c|seated leg press;machine leg press
Single Leg Press|pl|squat|qu gl|k|c|single leg leg press
Bodyweight Squat|bw|squat|qu gl|k|c|air squat
Jump Squat|bw|squat|qu gl ca|k a|c|squat jump
Sissy Squat|bw|knee_extension|qu|k|i|
Bulgarian Split Squat|db|lunge|qu gl|k h|c|rear foot elevated split squat;bss;bulgarian
Barbell Bulgarian Split Squat|bb|lunge|qu gl|k h|c|
Smith Machine Split Squat|sm|lunge|qu gl|k h|c|smith split squat
Split Squat|db|lunge|qu gl|k|c|
Walking Lunge|db|lunge|qu gl|k|c|dumbbell lunge;walking lunges;lunges
Barbell Lunge|bb|lunge|qu gl|k|c|
Reverse Lunge|db|lunge|gl qu|k|c|
Lateral Lunge|db|lunge|ad qu gl|k h|c|side lunge
Curtsy Lunge|db|lunge|gl qu|k|c|
Bodyweight Lunge|bw|lunge|qu gl|k|c|
Step-Up|db|lunge|qu gl|k|c|step up;dumbbell step up
Leg Extension|mc|knee_extension|qu|k|i|quad extension;leg extensions
Single Leg Extension|mc|knee_extension|qu|k|i|
Leg Curl|mc|knee_flexion|hm|k|i|lying leg curl;hamstring curl;prone leg curl
Seated Leg Curl|mc|knee_flexion|hm|k|i|
Standing Leg Curl|mc|knee_flexion|hm|k|i|single leg curl
Nordic Curl|bw|knee_flexion|hm|k|i|nordic hamstring curl;nordics
Glute Ham Raise|ot|knee_flexion|hm gl|k|c|ghr
Stability Ball Leg Curl|ot|knee_flexion|hm|k|i|swiss ball leg curl
Dumbbell Leg Curl|db|knee_flexion|hm|k|i|
Barbell Hip Thrust|bb|hip_thrust|gl hm|h|c|hip thrust;hip thrusts
Hip Thrust Machine|mc|hip_thrust|gl|h|c|machine hip thrust;glute drive
Smith Machine Hip Thrust|sm|hip_thrust|gl|h|c|smith hip thrust
Dumbbell Hip Thrust|db|hip_thrust|gl|h|c|
Single Leg Hip Thrust|bw|hip_thrust|gl|h|c|
Glute Bridge|bw|hip_thrust|gl|h|c|
Barbell Glute Bridge|bb|hip_thrust|gl|h|c|
Cable Glute Kickback|cb|hip_thrust|gl|h|i|cable kickback;glute kickback
Glute Kickback Machine|mc|hip_thrust|gl|h|i|
Hip Abduction|mc|hip_abduction|gl|h|i|abductor machine;outer thigh;abduction
Cable Hip Abduction|cb|hip_abduction|gl|h|i|
Band Lateral Walk|bd|hip_abduction|gl|h|i|monster walk;banded walk
Hip Adduction|mc|hip_adduction|ad|h|i|adductor machine;inner thigh;adduction
Cable Hip Adduction|cb|hip_adduction|ad|h|i|
Copenhagen Plank|bw|hip_adduction|ad co|h|i|copenhagen
Calf|mc|calf|ca|a|i|standing calf raise;calf raise machine;calf raise
Seated Calf Raise|pl|calf|ca|a|i|seated calf
Leg Press Calf Raise|pl|calf|ca|a|i|calf press
Smith Machine Calf Raise|sm|calf|ca|a|i|smith calf raise
Dumbbell Calf Raise|db|calf|ca|a|i|single leg calf raise
Donkey Calf Raise|mc|calf|ca|a|i|
Bodyweight Calf Raise|bw|calf|ca|a|i|
Tibialis Raise|ot|calf|ca|a|i|tib raise
Plank|bw|core|co|s|i|front plank
Side Plank|bw|core|co|s|i|
Hanging Leg Raise|bw|core|co|s|i|leg raise
Hanging Knee Raise|bw|core|co|s|i|knee raise
Captain's Chair Leg Raise|mc|core|co|b|i|captains chair;vertical knee raise
Toes to Bar|bw|core|co bk|s|i|t2b
Lying Leg Raise|bw|core|co|b|i|
Cable Crunch|cb|core|co|b|i|kneeling cable crunch
Ab Crunch Machine|mc|core|co|b|i|ab machine;crunch machine
Crunch|bw|core|co|b|i|crunches
Bicycle Crunch|bw|core|co|b|i|bicycle crunches
Sit-Up|bw|core|co|b|i|situp;sit up
Decline Sit-Up|bw|core|co|b|i|decline crunch
Ab Wheel Rollout|ot|core|co|b s|i|ab roller;ab wheel;rollout
Pallof Press|cb|core|co|b|i|
Cable Woodchop|cb|core|co|b|i|woodchopper;wood chop
Russian Twist|ot|core|co|b|i|
Landmine Rotation|lm|core|co sh|b|i|landmine twist
Dead Bug|bw|core|co|b|i|
Bird Dog|bw|core|co|b|i|
Hollow Hold|bw|core|co|b|i|hollow body hold
Dragon Flag|bw|core|co|b s|i|
L-Sit|bw|core|co|s w|i|l sit
Mountain Climber|bw|core|co sh|w|i|mountain climbers
Turkish Get-Up|kb|core|co sh|s|c|turkish get up;tgu
Farmer's Carry|db|carry|fa tp co|w|c|farmers walk;farmer carry;farmers carry
Suitcase Carry|db|carry|co fa|w|c|
Trap Bar Carry|tb|carry|fa tp co|w|c|
Overhead Carry|db|carry|sh co|s|c|waiter walk
Sled Push|ot|carry|qu gl ca|k|c|prowler push;prowler
Sled Pull|ot|carry|hm gl bk|k|c|sled drag
`;

const titleList = (s: string) => s.split(';').map((x) => x.trim()).filter(Boolean);

export const CATALOG: Exercise[] = ROWS.trim()
  .split('\n')
  .map((line) => {
    const [name, eq, pattern, muscles, areas, kind, aliases = ''] = line.split('|');
    return {
      name,
      equipment: EQ[eq],
      pattern: pattern as Pattern,
      muscles: muscles.split(' ').map((m) => MU[m]),
      areas: areas.split(' ').map((a) => AR[a]),
      compound: kind === 'c',
      aliases: titleList(aliases),
    };
  });

export type CustomExercise = { name: string; base: string };

let customs: Exercise[] = [];

export function setCustomExercises(list: CustomExercise[] = []) {
  customs = list
    .map((c): Exercise | null => {
      const base = CATALOG.find((e) => sameLift(e.name, c.base));
      return base ? { ...base, name: c.name, aliases: [] } : null;
    })
    .filter((e): e is Exercise => e !== null);
}

export const allExercises = () => [...CATALOG, ...customs];

export function findExercise(name: string): Exercise | null {
  return allExercises().find((e) => sameLift(e.name, name)) ?? null;
}

export const isBodyweight = (name: string) => findExercise(name)?.equipment === 'bodyweight';

const GYM_SPECIFIC: Equipment[] = ['machine', 'plate_loaded', 'cable', 'smith'];
const BIG_JUMPS: Pattern[] = ['hinge', 'squat', 'olympic'];

export function toAnchor(exercise: Exercise): Anchor {
  const template = ALL_ANCHORS.find((a) => a.name === exercise.name);
  if (template) return template;
  const heavyBar = ['barbell', 'trap_bar', 'plate_loaded', 'smith'].includes(exercise.equipment) && BIG_JUMPS.includes(exercise.pattern);
  return {
    name: exercise.name,
    role: exercise.compound ? 'secondary' : 'isolation',
    loadStepLb: heavyBar || exercise.equipment === 'kettlebell' ? 10 : 5,
    lowRepHinge: false,
    machine: GYM_SPECIFIC.includes(exercise.equipment),
    areas: exercise.areas,
    muscles: exercise.muscles,
  };
}

export function anchorByName(name: string): Anchor | null {
  const template = ALL_ANCHORS.find((a) => sameLift(a.name, name));
  if (template) return template;
  const found = findExercise(name);
  return found ? toAnchor(found) : null;
}

const words = (s: string) => s.toLowerCase().replace(/'/g, '').split(/[^a-z0-9]+/).filter(Boolean);
const stem = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);

const BASE_PHRASES = CATALOG.flatMap((e) => [e.name, ...e.aliases].map((p) => ({ exercise: e, words: words(p).map(stem) })));

const phrases = () => [...BASE_PHRASES, ...customs.map((e) => ({ exercise: e, words: words(e.name).map(stem) }))];

const NOT_VARIANT = new Set(
  'x lb lbs kg rep reps set sets for the a an my i did do on at with and then of to now next just left in tank rir rpe bw bodyweight add log swap replace instead warm warmup w wu up felt easy hard heavy light good today more one two three some new exercise show what how note please also last time'.split(' '),
);

export function exerciseMatch(text: string, prefer: string[] = []): { exercise: Exercise; variant: string[] } | null {
  const raw = words(text.replace(/\bnote:?.*$/i, ''));
  const said = raw.map(stem);
  const at = (seq: string[]) => {
    for (let i = 0; i + seq.length <= said.length; i++) {
      if (seq.every((w, j) => said[i + j] === w)) return i;
    }
    return -1;
  };
  let best: { exercise: Exercise; size: number; index: number } | null = null;
  for (const p of phrases()) {
    if (p.words.length === 0) continue;
    const index = at(p.words);
    if (index < 0) continue;
    const better =
      !best ||
      p.words.length > best.size ||
      (p.words.length === best.size && prefer.includes(p.exercise.name) && !prefer.includes(best.exercise.name));
    if (better) best = { exercise: p.exercise, size: p.words.length, index };
  }
  if (!best) return null;
  const variant: string[] = [];
  for (let i = best.index - 1; i >= 0 && variant.length < 3; i--) {
    const w = raw[i];
    if (/\d/.test(w) || NOT_VARIANT.has(w)) break;
    variant.unshift(w);
  }
  return { exercise: best.exercise, variant };
}

export function exerciseInText(text: string, prefer: string[] = []): Exercise | null {
  return exerciseMatch(text, prefer)?.exercise ?? null;
}

export const titleCase = (s: string) => s.replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bT Bar\b/g, 'T-Bar').replace(/\bEz\b/g, 'EZ');

export function searchExercises(query: string, filters: { muscle?: Muscle; equipment?: Equipment } = {}) {
  const q = words(query).map(stem);
  return allExercises().filter((e) => {
    if (filters.muscle && !e.muscles.includes(filters.muscle)) return false;
    if (filters.equipment && e.equipment !== filters.equipment) return false;
    if (q.length === 0) return true;
    const hay = [e.name, ...e.aliases].flatMap(words).map(stem);
    return q.every((w) => hay.some((h) => h.startsWith(w)));
  });
}

export function alternatives(name: string, limit = 6): Exercise[] {
  const base = findExercise(name);
  if (!base) return [];
  const primary = base.muscles[0];
  const pool = CATALOG.filter((e) => e.name !== base.name && e.pattern === base.pattern && e.muscles[0] === primary);
  const seen = new Set<Equipment>([base.equipment]);
  const first: Exercise[] = [];
  const rest: Exercise[] = [];
  for (const e of pool) {
    if (!seen.has(e.equipment)) {
      seen.add(e.equipment);
      first.push(e);
    } else {
      rest.push(e);
    }
  }
  return [...first, ...rest].slice(0, limit);
}

export function splitSwap(rest: string, planned: string[]): { from: string; to: string } {
  const candidates: { from: string; to: string }[] = [];
  const re = /\s(?:to|for|with)\s/g;
  let m: RegExpExecArray | null;
  if (/^(?:to|for|with)\s/.test(rest)) candidates.push({ from: '', to: rest.replace(/^(?:to|for|with)\s+/, '') });
  while ((m = re.exec(rest))) candidates.push({ from: rest.slice(0, m.index).trim(), to: rest.slice(m.index + m[0].length).trim() });
  candidates.push({ from: rest, to: '' });
  const fits = (c: { from: string; to: string }) => {
    const left = c.from === '' || (exerciseInText(c.from, planned) !== null && planned.includes(exerciseInText(c.from, planned)?.name ?? ''));
    const right = c.to === '' || exerciseInText(c.to) !== null;
    return left && right;
  };
  return candidates.find(fits) ?? { from: '', to: rest };
}

export function hasEquipment(name: string, equipment?: string[]) {
  if (!equipment) return true;
  const e = findExercise(name);
  if (!e) return true;
  return ALWAYS_AVAILABLE.includes(e.equipment) || equipment.includes(e.equipment);
}

export function availableSwap(name: string, equipment: string[], used: string[] = []): Exercise | null {
  const base = findExercise(name);
  if (!base) return null;
  const pool = CATALOG.filter(
    (e) => e.name !== base.name && e.pattern === base.pattern && e.muscles[0] === base.muscles[0] && hasEquipment(e.name, equipment),
  );
  const loose = pool.length > 0 ? pool : CATALOG.filter((e) => e.name !== base.name && e.muscles[0] === base.muscles[0] && e.compound === base.compound && hasEquipment(e.name, equipment));
  const rank = (e: Exercise) => (used.includes(e.name) ? 0 : 1) + (e.equipment === 'bodyweight' && base.equipment !== 'bodyweight' ? 1 : 0);
  return [...loose].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

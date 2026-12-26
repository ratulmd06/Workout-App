import { HOW } from "./how";
import { MOVES } from "./moves";

export interface Exercise { id: string; name: string; primary: string; secondary: string[]; equipment: string; /** How to do it. */ how?: string; /** Code of its animation, see moves.ts. */ move?: string }

// id | name | primary muscle | secondary muscles | equipment
const TABLE = `
bench|Barbell Bench Press|Chest|Triceps,Shoulders|Barbell
incline_bench|Incline Barbell Press|Chest|Shoulders,Triceps|Barbell
close_bench|Close-Grip Barbell Bench Press|Triceps|Chest,Shoulders|Barbell
pause_bench|Paused Bench Press|Chest|Triceps,Shoulders|Barbell
db_bench|Dumbbell Bench Press|Chest|Triceps,Shoulders|Dumbbell
incline_db|Incline Dumbbell Press|Chest|Shoulders,Triceps|Dumbbell
machine_press|Machine Chest Press|Chest|Triceps,Shoulders|Machine
incline_machine|Incline Machine Press|Chest|Shoulders,Triceps|Machine
cable_fly|Cable Fly|Chest|Shoulders|Cable
low_fly|Low-to-High Cable Fly|Chest|Shoulders|Cable
pec_deck|Pec Deck|Chest||Machine
db_fly|Dumbbell Fly|Chest|Shoulders|Dumbbell
dip|Dip|Chest|Triceps,Shoulders|Bodyweight
pushup|Push Up|Chest|Triceps,Core|Bodyweight
pullover|Dumbbell Pullover|Chest|Back|Dumbbell
deadlift|Deadlift|Back|Glutes,Hamstrings,Traps|Barbell
row|Barbell Row|Back|Biceps,Rear Delts|Barbell
db_row|One-Arm Dumbbell Row|Back|Biceps,Rear Delts|Dumbbell
chest_row|Chest-Supported Row|Back|Rear Delts,Biceps|Machine
cable_row|Seated Cable Row|Back|Biceps,Rear Delts|Cable
tbar_row|T-Bar Row|Back|Biceps,Traps|Plate loaded
pullup|Pull-Up|Back|Biceps|Bodyweight
chinup|Chin-Up|Back|Biceps|Bodyweight
pulldown|Lat Pulldown|Back|Biceps|Cable
close_pulldown|Close-Grip Pulldown|Back|Biceps|Cable
straight_pulldown|Straight-Arm Pulldown|Back|Triceps|Cable
rack_pull|Rack Pull|Back|Traps,Glutes|Barbell
back_ext|45° Back Extension|Lower Back|Glutes,Hamstrings|Bodyweight
shrug|Dumbbell Shrug|Traps|Forearms|Dumbbell
ohp|Overhead Press|Shoulders|Triceps,Core|Barbell
push_press|Push Press|Shoulders|Triceps,Quads|Barbell
db_shoulder|Seated Dumbbell Press|Shoulders|Triceps|Dumbbell
machine_shoulder|Machine Shoulder Press|Shoulders|Triceps|Machine
lateral|Dumbbell Lateral Raise|Shoulders|Traps|Dumbbell
cable_lateral|Cable Lateral Raise|Shoulders|Traps|Cable
front_raise|Cable Front Raise|Shoulders|Chest|Cable
rear_fly|Reverse Pec Deck|Rear Delts|Back|Machine
bent_rear|Bent-Over Rear Delt Raise|Rear Delts|Back|Dumbbell
face_pull|Face Pull|Rear Delts|Traps|Cable
upright_row|Cable Upright Row|Shoulders|Traps|Cable
pushdown|Triceps Pushdown|Triceps||Cable
rope_ext|Overhead Rope Extension|Triceps||Cable
skull|EZ-Bar Skull Crusher|Triceps||Barbell
db_ext|Seated Dumbbell Overhead Triceps Extension|Triceps||Dumbbell
bench_dip|Bench Dip|Triceps|Chest|Bodyweight
curl|EZ-Bar Curl|Biceps|Forearms|Barbell
db_curl|Dumbbell Curl|Biceps|Forearms|Dumbbell
incline_curl|Incline Dumbbell Curl|Biceps|Forearms|Dumbbell
hammer|Hammer Curl|Biceps|Forearms|Dumbbell
preacher|Preacher Curl|Biceps|Forearms|Machine
cable_curl|Cable Curl|Biceps|Forearms|Cable
rev_curl|Reverse Curl|Forearms|Biceps|Barbell
wrist_curl|Wrist Curl|Forearms||Dumbbell
squat|Back Squat|Quads|Glutes,Core|Barbell
front_squat|Barbell Front Squat|Quads|Core,Glutes|Barbell
pause_squat|Paused Squat|Quads|Glutes,Core|Barbell
box_squat|Box Squat|Quads|Glutes,Hamstrings|Barbell
goblet|Goblet Squat|Quads|Glutes,Core|Dumbbell
hack|Hack Squat|Quads|Glutes|Machine
leg_press|Leg Press|Quads|Glutes|Machine
leg_ext|Leg Extension|Quads||Machine
split_squat|Bulgarian Split Squat|Quads|Glutes|Dumbbell
lunge|Walking Lunge|Quads|Glutes,Hamstrings|Dumbbell
stepup|Dumbbell Step-Up|Quads|Glutes|Dumbbell
rdl|Romanian Deadlift|Hamstrings|Glutes,Lower Back|Barbell
db_rdl|Dumbbell Romanian Deadlift|Hamstrings|Glutes,Lower Back|Dumbbell
lying_curl|Lying Leg Curl|Hamstrings||Machine
seated_curl|Seated Leg Curl|Hamstrings||Machine
good_morning|Good Morning|Hamstrings|Lower Back,Glutes|Barbell
hip_thrust|Hip Thrust|Glutes|Hamstrings|Barbell
abduction|Hip Abduction|Abductors|Glutes|Machine
adduction|Hip Adduction|Adductors||Machine
stand_calf|Standing Calf Raise|Calves||Machine
seat_calf|Seated Calf Raise|Calves||Machine
tib|Tibialis Raise|Anterior Tibialis||Bodyweight
hang_raise|Hanging Leg Raise|Core|Hips|Bodyweight
cable_crunch|Cable Crunch|Core||Cable
ab_wheel|Ab Wheel Rollout|Core|Shoulders|Bodyweight
pallof|Pallof Press|Core||Cable
carry|Farmer Carry (steps)|Full Body|Forearms,Core|Dumbbell
trap_dead|Trap-Bar Deadlift|Glutes|Quads,Back|Barbell
power_clean|Power Clean|Full Body|Traps,Glutes|Barbell
jump_squat|Jump Squat|Quads|Glutes,Calves|Bodyweight
box_jump|Box Jump|Quads|Glutes,Calves|Bodyweight
med_slam|Medicine Ball Slam|Full Body|Core,Back|Medicine ball
kb_swing|Kettlebell Swing|Glutes|Hamstrings,Core|Kettlebell
sled|Sled Push (steps)|Full Body|Quads,Glutes|Sled
plate_press|Plate-Loaded Chest Press|Chest|Triceps,Shoulders|Plate loaded
incline_neutral|Neutral-Grip Incline Dumbbell Press|Chest|Triceps,Shoulders|Dumbbell
close_incline|Close-Grip Incline Press|Triceps|Chest,Shoulders|Barbell
plate_shoulder|Plate-Loaded Shoulder Press|Shoulders|Triceps|Plate loaded
lateral_machine|Machine Lateral Raise|Shoulders|Traps|Machine
bent_lateral|Bent-Arm Lateral Raise|Shoulders|Traps|Dumbbell
rope_front|Rope Front Raise|Shoulders|Chest|Cable
rope_pushdown|Rope Pushdown|Triceps||Cable
single_pushdown|Single-Arm Reverse-Grip Pushdown|Triceps||Cable
high_row|Machine High Row|Back|Rear Delts,Biceps|Machine
chest_tbar|Chest Supported T-Bar Row|Back|Rear Delts,Traps|Plate loaded
neutral_pullup|Neutral-Grip Pull-Up|Back|Biceps|Bodyweight
cable_rear|Single-Arm Reverse Cable Fly|Rear Delts|Back|Cable
lying_face_pull|Lying Face Pull|Rear Delts|Traps|Cable
spider_curl|35° Incline DB Spider Curl|Biceps|Forearms|Dumbbell
cross_hammer|Cross-Body Hammer Curl|Biceps|Forearms|Dumbbell
belt_squat|Belt Squat|Quads|Glutes|Machine
sissy|Sissy Squat|Quads||Bodyweight
single_press|Single-Leg Press|Quads|Glutes|Machine
single_curl|Standing Single-Leg Curl|Hamstrings||Machine
donkey_calf|Donkey Calf Raise|Calves||Machine
smith_incline|Incline Smith Machine Bench Press|Chest|Shoulders,Triceps|Machine
incline_pullover|15° Decline Dumbbell Pullover|Back|Chest,Triceps|Dumbbell
arnold_press|Seated Dumbbell Arnold Press|Shoulders|Triceps|Dumbbell
arm_pushdown|Single-Arm Cable Triceps Pushdown|Triceps||Cable
`;

export const EXERCISES: Exercise[] = TABLE.trim().split("\n").map((line) => {
  const [id, name, primary, secondary, equipment] = line.split("|");
  return { id, name, primary, secondary: secondary ? secondary.split(",") : [], equipment, how: HOW.get(id), move: MOVES.get(id) };
});
const byId = new Map(EXERCISES.map((e) => [e.id, e]));
let custom = new Map<string, Exercise>();
let names = new Map<string, string>();

/** The signed-in person's own exercises, looked up like the built-in ones. */
export function setCustomExercises(list: Exercise[], everNamed: [string, string][]) {
  custom = new Map(list.map((e) => [e.id, e]));
  names = new Map(everNamed);
}
export const allExercises = () => [...EXERCISES, ...custom.values()].sort((a, b) => a.name.localeCompare(b.name));
export const MUSCLES = [...new Set(EXERCISES.map((e) => e.primary))].sort();
export const EQUIPMENT = [...new Set(EXERCISES.map((e) => e.equipment))].sort();

export function exercise(id: string): Exercise {
  const e = findExercise(id);
  if (!e) throw new Error(`Unknown exercise: ${id}`);
  return e;
}
const findExercise = (id: string) => byId.get(id) ?? custom.get(id);
/** Old logs must still open after an own exercise is deleted. */
export const exerciseName = (id: string) => findExercise(id)?.name ?? names.get(id) ?? "Deleted exercise";
export const exerciseInfo = (id: string): Exercise => findExercise(id)
  ?? { id, name: names.get(id) ?? "Deleted exercise", primary: "", secondary: [], equipment: "" };

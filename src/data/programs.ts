import { exercise } from "./exercises";

export type Level = "Beginner" | "Intermediate" | "Advanced";
export type Style = "Physique" | "Performance" | "Show Prep";
export type SetType = "WRM" | "WRK" | "DRP" | "RPS" | "CS" | "BO" | "DNS" | "PK" | "VMA" | "MID" | "PFI";
export const SET_NAMES: Record<SetType, string> = {
  WRM: "Warm-Up", WRK: "Working", DRP: "Drop", RPS: "Rest-Pause", CS: "Cluster", BO: "Back-Off",
  DNS: "Density", PK: "Peak", VMA: "Variable Muscle Action", MID: "Mid-Range Hold + Reps", PFI: "Pre-Fatigue Hold + Reps",
};

export const SET_HELP: Record<SetType, string> = {
  WRM: "A light set to get ready. It doesn't count toward records.",
  WRK: "A normal hard set.",
  DRP: "Straight after your last set, cut the weight by about 20% and keep going.",
  RPS: "Rest 15 seconds after your last set, then do more reps with the same weight.",
  CS: "Split a heavy set into small groups of reps with 10 to 20 seconds between them.",
  BO: "Lower the weight after the heavy sets and do more reps.",
  DNS: "Pick a total number of reps and reach it with as few short rests as you can.",
  PK: "The heaviest set of the day.",
  VMA: "Do your reps, then hold the hardest position.",
  MID: "Hold halfway, then finish with full reps.",
  PFI: "Hold a stretch under load until it's tough, then do as many reps as you can.",
};

export interface PlannedSet { type: SetType; reps: [number, number]; rest: number }
export interface PlannedExercise { series: string; exerciseId: string; tempo?: string; sets: PlannedSet[] }
export interface Day { id: string; title: string; exercises: PlannedExercise[] }
export interface Phase { name: string; weeks: [number, number]; focus: string; days: Day[] }
export interface Program {
  /** Built by the person from their own workouts. */
  own?: boolean;
  id: string; name: string; style: Style; weeks: number; minutes: string; about: string;
  /** The week in order, by level. "rest" is a rest day. */
  schedule: Record<Level, string[]>;
  phases: Record<Level, Phase[]>;
}

/*
 * How a day is written. One exercise per line:
 *   <series> <exercise> <sets>x<reps> [r<rest seconds>] [@<tempo>] [i|a] [=<beginner swap>] [drop|rp|bo]
 * i: intermediate and up. a: advanced only. =x: beginners do exercise x instead.
 * drop, rp: the last set gets that finisher for advanced lifters. bo: a lighter last set.
 * Exercises that share a letter (B1, B2) are a superset.
 */
interface Source {
  id: string; name: string; style: Style; weeks: number; minutes: string; about: string;
  week: Record<Level, string>;
  /** Added to the reps of the first exercise of each day in the second half. */
  later: { focus: string; mainReps: number };
  first: string;
  /** Exercises that change in the second half. */
  swap?: Record<string, string>;
  days: Record<string, string>;
}

const SOURCES: Source[] = [
  {
    id: "ppl", name: "Push, Pull, Legs", style: "Physique", weeks: 3, minutes: "60-80",
    about: "Groups muscles that work together. Each comes around again before the week is out.",
    week: { Beginner: "push_a rest pull_a rest legs_a rest rest", Intermediate: "push_a pull_a legs_a rest push_b pull_b rest", Advanced: "push_a pull_a legs_a push_b pull_b legs_b rest" },
    first: "Build clean reps, two short of failure.", later: { focus: "Heavier first lift, one rep short of failure.", mainReps: -2 },
    days: {
      "push_a:Push A": `A incline_db 4x6-8 r150 =machine_press
B plate_shoulder 3x8-10 r120
C cable_fly 3x12-15 r60 i
D lateral_machine 3x12-15 r60 drop
E1 rope_pushdown 3x10-12 r15
E2 db_ext 3x10-12 r75 i
F dip 2x10-15 r60 a`,
      "pull_a:Pull A": `A row 4x6-8 r150
B pulldown 3x8-10 r120
C db_row 3x10-12 r90 i
D cable_rear 3x12-15 r45
E preacher 3x8-10 r60 rp
F cross_hammer 3x10-12 r60 i
G neutral_pullup 2x12-15 r60 a`,
      "legs_a:Legs A": `A squat 4x6-8 r180 =belt_squat
B single_press 3x10-12 r90
C seated_curl 3x10-12 r75
D leg_ext 3x12-15 r60 i drop
E adduction 3x12-15 r45 i
F donkey_calf 4x10-15 r45 @2-1-1-1`,
      "push_b:Push B": `A machine_shoulder 4x6-8 r150
B plate_press 3x8-10 r120
C pec_deck 3x12-15 r60 rp
D bent_lateral 3x10-12 r60
E1 single_pushdown 3x12-15 r15
E2 rope_front 3x12-15 r60
F close_incline 3x8-10 r90 a`,
      "pull_b:Pull B": `A neutral_pullup 4x6-10 r150
B chest_tbar 3x8-10 r120
C high_row 3x10-12 r90
D lying_face_pull 3x12-15 r60 drop
E1 spider_curl 3x10-12 r15
E2 hammer 3x10-12 r60
F rev_curl 3x12-15 r45 a`,
      "legs_b:Legs B": `A rdl 4x6-8 r180
B lying_curl 3x10-12 r75 rp
C hack 3x8-10 r150
D single_curl 3x12-15 r60
E1 abduction 3x15-20 r15
E2 sissy 3x10-15 r60
F seat_calf 4x12-15 r45
G tib 3x15-20 r45`,
    },
  },
  {
    id: "bro", name: "Bro Split", style: "Physique", weeks: 3, minutes: "60-80",
    about: "One muscle group a day, with plenty of sets and a full week to recover.",
    week: { Beginner: "chest rest back rest legs shoulders rest", Intermediate: "chest back rest shoulders legs arms rest", Advanced: "chest back rest shoulders legs arms rest" },
    first: "Learn each lift and add a rep where you can.", later: { focus: "Same lifts, heavier first exercise.", mainReps: -2 },
    days: {
      "chest:Chest": `A incline_db 4x6-8 r150 =machine_press
B plate_press 3x8-10 r120
C incline_neutral 3x8-12 r90 i
D cable_fly 3x12-15 r60
E pec_deck 3x12-15 r60 i drop
F pushup 2x15-20 r60 a`,
      "back:Back": `A row 4x6-8 r150
B neutral_pullup 3x6-10 r120 =pulldown
C chest_tbar 3x8-10 r120 i
D db_row 3x10-12 r90
E high_row 3x10-12 r75 i rp
F back_ext 2x12-15 r60 a`,
      "shoulders:Shoulders": `A plate_shoulder 4x6-8 r150 =machine_shoulder
B lateral_machine 4x12-15 r60 drop
C cable_rear 3x12-15 r45
D rope_front 3x12-15 r60 i
E lateral 3x12-15 r45 i
F bent_rear 3x12-15 r45 a`,
      "legs:Legs": `A hack 4x6-8 r180 =leg_press
B rdl 4x8-10 r120 =db_rdl
C seated_curl 3x10-12 r75
D1 leg_ext 3x12-15 r15 i
D2 sissy 3x10-15 r75 i
E donkey_calf 4x10-15 r45 @2-1-1-1`,
      "arms:Arms": `A1 db_curl 4x8-10 r15
A2 close_incline 4x8-10 r120
B1 preacher 3x10-12 r15
B2 db_ext 3x10-12 r75
C1 spider_curl 3x10-12 r15
C2 single_pushdown 3x12-15 r60 drop
D rev_curl 3x12-15 r45 a`,
    },
  },
  {
    id: "arnold", name: "Arnold Split", style: "Physique", weeks: 4, minutes: "60-80",
    about: "Chest with back, shoulders with arms, then legs. Opposing muscles are paired in supersets.",
    week: { Beginner: "chest_back rest sho_arms rest legs rest rest", Intermediate: "chest_back sho_arms legs rest chest_back sho_arms rest", Advanced: "chest_back sho_arms legs chest_back_2 sho_arms_2 legs_2 rest" },
    first: "Moderate loads, short rests between paired lifts.", later: { focus: "Heavier opening pair, same short rests.", mainReps: -2 },
    days: {
      "chest_back:Chest and Back": `A1 incline_db 4x8-10 r45 =machine_press
A2 neutral_pullup 4x6-10 r120 =pulldown
B1 incline_machine 3x8-10 r45
B2 chest_tbar 3x8-10 r120
C1 pec_deck 3x12-15 r15 i
C2 high_row 3x10-12 r75 i
D pushup 3x12-20 r60 a`,
      "sho_arms:Shoulders and Arms": `A machine_shoulder 4x8-10 r120
B1 lateral_machine 3x12-15 r15
B2 cable_rear 3x12-15 r60
C1 preacher 3x8-10 r15
C2 rope_pushdown 3x10-12 r90
D1 hammer 3x10-12 r15 i
D2 db_ext 3x10-12 r60 i drop
E rev_curl 3x12-15 r45 a`,
      "legs:Legs": `A belt_squat 4x8-10 r180
B lying_curl 3x10-12 r90
C1 leg_ext 3x12-15 r15
C2 seated_curl 3x12-15 r75
D donkey_calf 5x10-15 r45
E hang_raise 3x10-15 r60 i`,
      "chest_back_2:Chest and Back 2": `A1 plate_press 4x8-10 r45
A2 row 4x8-10 r120
B1 incline_neutral 3x8-12 r45
B2 pulldown 3x10-12 r90
C1 cable_fly 3x12-15 r15
C2 db_row 3x10-12 r75
D pec_deck 3x12-15 r60 rp`,
      "sho_arms_2:Shoulders and Arms 2": `A plate_shoulder 4x6-8 r150
B1 bent_lateral 4x10-12 r15
B2 lying_face_pull 4x12-15 r60
C1 spider_curl 3x10-12 r15
C2 close_incline 3x8-10 r90
D1 cable_curl 3x12-15 r15
D2 single_pushdown 3x12-15 r60 drop`,
      "legs_2:Legs 2": `A rdl 4x8-10 r150
B single_press 3x10-12 r90 drop
C single_curl 3x10-12 r60
D1 adduction 3x12-15 r15
D2 sissy 3x10-15 r75
E seat_calf 5x12-15 r45
F tib 3x15-20 r45`,
    },
  },
  {
    id: "powerbuild", name: "Power-Building", style: "Performance", weeks: 2, minutes: "60-80",
    about: "Heavy squat, bench, deadlift and press first, then bodybuilding work. Two weeks, made to repeat with a little more weight.",
    week: { Beginner: "squat rest bench rest dead rest rest", Intermediate: "squat bench rest dead press rest rest", Advanced: "squat bench rest dead press pump rest" },
    first: "Sets of five with a rep or two in hand.", later: { focus: "Triples. Stop when bar speed drops.", mainReps: -2 },
    days: {
      "squat:Squat Day": `A squat 5x4-6 r210 bo
B rdl 3x6-8 r150 =db_rdl
C leg_press 3x10-12 r120
D leg_ext 3x12-15 r60 i drop
E donkey_calf 4x10-12 r60
F ab_wheel 3x8-12 r60 i`,
      "bench:Bench Day": `A bench 5x4-6 r210 bo
B row 4x6-8 r120
C incline_db 3x8-10 r90
D lateral 3x12-15 r60 i
E pushdown 3x10-12 r60
F preacher 3x10-12 r60 i`,
      "dead:Deadlift Day": `A deadlift 4x4-6 r240 bo =trap_dead
B pause_squat 3x5-7 r150 i
C pulldown 4x8-10 r90
D seated_curl 3x10-12 r75
E hammer 3x10-12 r60 i
F cable_crunch 3x12-15 r60`,
      "press:Press Day": `A ohp 5x4-6 r180 bo
B close_bench 4x6-8 r150
C pullup 4x6-10 r120
D cable_rear 3x12-15 r60
E1 rope_ext 3x10-12 r15
E2 db_curl 3x10-12 r60`,
      "pump:Pump Day": `A machine_press 3x10-12 r90
B chest_tbar 3x10-12 r90
C hack 3x12-15 r120
D1 cable_lateral 3x15-20 r15
D2 lying_face_pull 3x15-20 r60
E1 preacher 3x12-15 r15
E2 pushdown 3x12-15 r60 drop`,
    },
  },
  {
    id: "athletic", name: "Athletic Strength", style: "Performance", weeks: 3, minutes: "60-90",
    about: "Jumps and throws while fresh, then strength, then conditioning.",
    week: { Beginner: "lower_power rest upper_power rest full rest rest", Intermediate: "lower_power upper_power rest full lower_str rest rest", Advanced: "lower_power upper_power rest lower_str upper_str full rest" },
    first: "Move fast. Leave three reps in hand on jumps and cleans.", later: { focus: "Heavier strength work, same speed.", mainReps: 0 },
    days: {
      "lower_power:Lower Power": `A jump_squat 4x3-5 r90
B squat 4x4-6 r180 =belt_squat
C single_press 3x8-10 r90
D seated_curl 3x8-10 r75
E kb_swing 3x12-15 r75 i
F hang_raise 3x8-12 r45`,
      "upper_power:Upper Power": `A med_slam 4x5-6 r75
B neutral_pullup 4x5-8 r120 =pulldown
C plate_shoulder 4x4-6 r150
D incline_db 3x8-10 r90
E lying_face_pull 3x12-15 r60 i
F carry 3x40-60 r90`,
      "full:Full Body Engine": `A power_clean 5x2-4 r120 =kb_swing
B belt_squat 3x6-8 r150
C chest_tbar 3x8-10 r90
D dip 3x8-12 r90 i
E sled 5x30-40 r75
F pallof 3x10-12 r60`,
      "lower_str:Lower Strength": `A box_jump 3x4-5 r90
B deadlift 5x3-5 r180
C hack 3x6-8 r150
D lying_curl 3x8-10 r75
E donkey_calf 3x12-15 r45
F tib 3x15-20 r45`,
      "upper_str:Upper Strength": `A plate_press 5x4-6 r180
B row 4x5-7 r120
C db_shoulder 3x6-8 r120
D high_row 3x8-10 r90
E1 cable_rear 3x12-15 r15
E2 cross_hammer 3x10-12 r60`,
    },
  },
  {
    id: "short", name: "45 Minutes Flat", style: "Performance", weeks: 6, minutes: "30-45",
    about: "Short sessions built on supersets, for busy weeks.",
    week: { Beginner: "upper rest lower rest full rest rest", Intermediate: "upper lower rest full upper_2 rest rest", Advanced: "upper lower full rest upper_2 lower_2 rest" },
    first: "Keep rests honest. Move straight between paired lifts.", later: { focus: "Same clock, heavier opening pair.", mainReps: -2 },
    days: {
      "upper:Upper": `A1 db_bench 3x8-10 r30
A2 db_row 3x8-10 r75
B1 machine_shoulder 3x10-12 r30
B2 pulldown 3x10-12 r60
C1 db_curl 3x10-12 r15 i
C2 pushdown 3x10-12 r45 i drop`,
      "lower:Lower": `A squat 3x8-10 r120 =goblet
B1 db_rdl 3x10-12 r30
B2 single_press 3x10-12 r75
C1 leg_ext 3x12-15 r15 i
C2 lying_curl 3x12-15 r45 i
D donkey_calf 3x12-15 r30`,
      "full:Full Body": `A deadlift 3x6-8 r120 =db_rdl
B1 incline_db 3x8-10 r30
B2 chest_tbar 3x8-10 r60
C1 leg_press 3x12-15 r30
C2 lateral 3x12-15 r45
D cable_crunch 2x12-15 r30 i`,
      "upper_2:Upper 2": `A1 incline_machine 3x8-10 r30
A2 chest_tbar 3x8-10 r75
B1 cable_fly 3x12-15 r15
B2 lying_face_pull 3x12-15 r45
C1 hammer 3x10-12 r15
C2 rope_ext 3x10-12 r45 drop`,
      "lower_2:Lower 2": `A hack 3x8-10 r120
B1 hip_thrust 3x10-12 r30
B2 single_press 3x10-12 r75
C1 seated_curl 3x12-15 r15
C2 adduction 3x12-15 r45
D seat_calf 3x15-20 r30 rp`,
    },
  },
  {
    id: "stage", name: "Stage Ready", style: "Show Prep", weeks: 6, minutes: "60-90",
    about: "A contest-style block: high volume, stable machines and strict tempo while you diet.",
    week: { Beginner: "chest_delts rest back rest quads arms rest", Intermediate: "chest_delts back rest quads delts_arms hams rest", Advanced: "chest_delts back quads delts_arms hams chest_back rest" },
    first: "Hold on to strength while calories drop.", later: { focus: "More reps and more control. Loads you can own.", mainReps: 2 },
    days: {
      "chest_delts:Chest and Side Delts": `A incline_machine 4x8-10 r120 @3-1-1-0
B plate_press 3x8-10 r120
C cable_fly 3x12-15 r60 @3-0-1-1
D pec_deck 3x12-15 r60 i drop
E lateral_machine 4x12-15 r45 rp
F cable_crunch 3x12-15 r45 i`,
      "back:Back": `A pulldown 4x8-10 r120 @3-0-1-1
B chest_tbar 4x8-10 r120
C db_row 3x10-12 r90 i
D high_row 3x10-12 r75
E lying_face_pull 3x12-15 r60 i drop
F row 3x12-15 r60 a`,
      "quads:Quads and Calves": `A hack 4x8-10 r180 @3-1-1-0 =leg_press
B belt_squat 3x10-12 r90
C single_press 3x12-15 r120 i drop
D leg_ext 4x12-15 r60 @2-0-1-1 rp
E donkey_calf 4x10-12 r60 @2-1-1-1
F adduction 3x12-15 r45 i`,
      "arms:Arms": `A1 cable_curl 3x10-12 r15
A2 pushdown 3x10-12 r75
B1 spider_curl 3x10-12 r15
B2 rope_ext 3x10-12 r75
C lateral 3x12-15 r45`,
      "delts_arms:Delts and Arms": `A plate_shoulder 4x8-10 r120
B lateral 4x12-15 r45 drop
C cable_rear 4x12-15 r45
D1 preacher 3x10-12 r15
D2 pushdown 3x10-12 r60
E1 hammer 3x10-12 r15
E2 single_pushdown 3x12-15 r60 a`,
      "hams:Hamstrings and Glutes": `A seated_curl 4x8-10 r90 @3-0-1-1
B rdl 4x8-10 r120 @3-1-1-0
C hip_thrust 3x10-12 r90
D single_curl 3x12-15 r60 drop
E abduction 3x15-20 r45
F hang_raise 3x10-15 r45`,
      "chest_back:Upper Detail": `A incline_neutral 3x10-12 r90
B chest_tbar 3x10-12 r90
C1 cable_fly 3x12-15 r15
C2 pulldown 3x12-15 r60
D1 cable_lateral 3x15-20 r15
D2 lying_face_pull 3x15-20 r45
E seat_calf 4x15-20 r45`,
    },
  },
  {
    id: "lean45", name: "Lean and Steady", style: "Physique", weeks: 6, minutes: "45",
    about: "Five compact sessions that keep muscle on while you eat a little less.",
    week: { Beginner: "push rest legs rest pull rest rest", Intermediate: "push pull legs rest upper lower rest", Advanced: "push pull legs rest upper lower rest" },
    first: "Short rests, smooth reps, two short of failure.", later: { focus: "Same weights, two more reps on the first lift.", mainReps: 2 },
    days: {
      "push:Press Focus": `A incline_db 3x8-10 r90
B1 machine_shoulder 3x10-12 r30
B2 pec_deck 3x12-15 r60
C1 lateral_machine 3x12-15 r15
C2 rope_pushdown 3x12-15 r45 drop
D pushup 2x12-20 r45 a`,
      "pull:Row Focus": `A chest_tbar 3x8-10 r90
B1 pulldown 3x10-12 r30
B2 cable_rear 3x12-15 r60
C1 db_curl 3x10-12 r15
C2 lying_face_pull 3x12-15 r45 i
D hammer 2x12-15 r45 a drop`,
      "legs:Leg Focus": `A leg_press 3x10-12 r90
B1 db_rdl 3x10-12 r30
B2 leg_ext 3x12-15 r60
C seated_curl 3x12-15 r45 rp
D donkey_calf 3x12-15 r30
E cable_crunch 3x12-15 r30 i`,
      "upper:Upper Circuit": `A1 machine_press 3x10-12 r30
A2 high_row 3x10-12 r60
B1 lateral 3x12-15 r15
B2 pulldown 3x12-15 r45
C1 cable_curl 3x12-15 r15
C2 rope_ext 3x12-15 r45 drop`,
      "lower:Lower Circuit": `A hack 3x10-12 r90
B1 hip_thrust 3x10-12 r30
B2 single_press 3x10-12 r60
C1 lying_curl 3x12-15 r15
C2 abduction 3x15-20 r45
D hang_raise 3x8-12 r30`,
    },
  },
  {
    id: "recomp", name: "Six-Week Recomp", style: "Physique", weeks: 6, minutes: "60-75",
    about: "Upper and lower days with one heavy lift each, then steady volume. Works well near maintenance calories.",
    week: { Beginner: "upper_a rest lower_a rest upper_b rest rest", Intermediate: "upper_a lower_a rest upper_b lower_b arms rest", Advanced: "upper_a lower_a rest upper_b lower_b arms rest" },
    first: "Find weights you can repeat every week.", later: { focus: "Add weight to the first lift and keep the rest steady.", mainReps: -2 },
    days: {
      "upper_a:Upper Heavy": `A plate_press 4x6-8 r150 =machine_press
B chest_tbar 4x8-10 r120
C db_shoulder 3x8-10 r90
D pulldown 3x10-12 r75
E1 lateral 3x12-15 r15 i
E2 rope_ext 3x12-15 r60 i drop
F lying_face_pull 3x10-12 r60 a`,
      "lower_a:Lower Heavy": `A squat 4x6-8 r180 =goblet
B rdl 3x8-10 r120 =db_rdl
C single_press 3x8-10 r90
D leg_ext 3x12-15 r60 i drop
E lying_curl 3x10-12 r60
F donkey_calf 4x10-12 r45`,
      "upper_b:Upper Volume": `A incline_machine 4x8-10 r120
B neutral_pullup 4x10-12 r90
C cable_fly 3x12-15 r60
D high_row 3x10-12 r75
E1 cable_lateral 3x15-20 r15 i
E2 cable_rear 3x15-20 r60 i
F preacher 3x10-12 r60 rp`,
      "lower_b:Lower Volume": `A deadlift 4x6-8 r180
B belt_squat 4x12-15 r120
C seated_curl 4x10-12 r75 drop
D single_press 3x10-12 r90
E adduction 3x12-15 r45
F seat_calf 4x15-20 r45`,
      "arms:Arms and Delts": `A close_bench 4x8-10 r120
B1 preacher 3x10-12 r15
B2 rope_pushdown 3x10-12 r75
C1 cross_hammer 3x10-12 r15
C2 db_ext 3x10-12 r75
D bent_lateral 3x10-12 r60
E bent_rear 3x12-15 r45 a rp`,
    },
  },
  {
    id: "ppl_variety", name: "Push, Pull, Legs: Variety", style: "Physique", weeks: 5, minutes: "60-80",
    about: "Six different sessions a week, with new exercises from the fourth week so nothing goes stale.",
    week: { Beginner: "push_1 rest pull_1 rest legs_1 rest rest", Intermediate: "push_1 pull_1 legs_1 rest push_2 pull_2 rest", Advanced: "push_1 pull_1 legs_1 push_2 pull_2 legs_2 rest" },
    first: "Learn six sessions and note your weights.", later: { focus: "Fresh variations. Start light and build back up.", mainReps: 0 },
    swap: {
      db_bench: "incline_neutral", cable_fly: "pec_deck", plate_shoulder: "machine_shoulder", rope_front: "bent_lateral", rope_ext: "db_ext",
      cable_lateral: "lateral_machine", pushdown: "single_pushdown", db_shoulder: "plate_shoulder", dip: "plate_press",
      pulldown: "pullup", cable_rear: "bent_rear", preacher: "cable_curl", hammer: "cross_hammer", lying_face_pull: "cable_rear",
      hack: "squat", single_press: "belt_squat", lying_curl: "single_curl", donkey_calf: "seat_calf",
    },
    days: {
      "push_1:Push, Chest First": `A plate_press 4x6-8 r150 =machine_press
B db_bench 3x8-10 r120
C plate_shoulder 3x8-10 r90
D cable_fly 3x12-15 r60 i
E rope_ext 3x10-12 r60 drop
F rope_front 2x12-15 r45 a`,
      "pull_1:Pull, Rows First": `A chest_tbar 4x6-8 r150
B pulldown 3x8-10 r120
C high_row 3x10-12 r90 i
D cable_rear 3x12-15 r60
E preacher 3x8-10 r60 rp
F db_row 2x12-15 r60 a`,
      "legs_1:Legs, Quads First": `A hack 4x6-8 r180 =goblet
B single_press 3x8-10 r90
C leg_ext 3x12-15 r60 drop
D lying_curl 3x10-12 r75
E donkey_calf 4x10-12 r60
F hang_raise 3x8-12 r45 i`,
      "push_2:Push, Shoulders First": `A db_shoulder 4x6-8 r150
B dip 3x8-12 r90
C cable_fly 3x12-15 r60
D cable_lateral 4x12-15 r45 rp
E pushdown 3x10-12 r60
F pushup 2x15-20 r45 a`,
      "pull_2:Pull, Lats First": `A neutral_pullup 4x6-10 r150
B chest_tbar 3x8-10 r120
C pulldown 3x12-15 r60 drop
D lying_face_pull 3x12-15 r60
E preacher 3x10-12 r60
F hammer 3x10-12 r60 a`,
      "legs_2:Legs, Hamstrings First": `A rdl 4x6-8 r150
B leg_press 4x10-12 r120
C hip_thrust 3x8-10 r90
D abduction 3x15-20 r45
E tib 3x15-20 r45`,
    },
  },
  {
    id: "bro_variety", name: "Bro Split: Variety", style: "Physique", weeks: 4, minutes: "60-80",
    about: "One main muscle a day, six days a week, with new exercises in the second half.",
    week: { Beginner: "chest rest back rest legs shoulders rest", Intermediate: "chest back shoulders rest legs arms rest", Advanced: "chest back shoulders legs arms second rest" },
    first: "Pick weights that leave two reps in hand.", later: { focus: "New variations with the same effort.", mainReps: 0 },
    swap: {
      db_bench: "incline_db", incline_machine: "plate_press", cable_fly: "incline_neutral", pulldown: "pullup", db_row: "row",
      machine_shoulder: "db_shoulder", cable_rear: "bent_rear", lateral: "cable_lateral", single_press: "belt_squat", seated_curl: "lying_curl",
      db_curl: "preacher", db_ext: "close_bench", pushdown: "single_pushdown", hammer: "cross_hammer",
    },
    days: {
      "chest:Chest": `A db_bench 4x8-10 r120
B incline_machine 4x8-10 r120
C cable_fly 3x12-15 r60
D pec_deck 3x12-15 r60 i rp
E pushup 3x12-20 r60 a`,
      "back:Back": `A pulldown 4x8-10 r120
B db_row 4x8-10 r90
C neutral_pullup 3x10-12 r75
D high_row 3x12-15 r60 i drop
E lying_face_pull 3x10-12 r60 a`,
      "shoulders:Shoulders": `A machine_shoulder 4x8-10 r120
B lateral 4x12-15 r45 drop
C cable_rear 4x12-15 r60
D rope_front 3x12-15 r45 i
E bent_lateral 3x10-12 r60 a`,
      "legs:Legs": `A leg_press 4x8-10 r150
B db_rdl 4x8-10 r120
C single_press 3x10-12 r90
D leg_ext 3x12-15 r60 i drop
E seated_curl 3x12-15 r60
F donkey_calf 4x10-15 r45`,
      "arms:Arms": `A1 db_curl 4x8-10 r15
A2 db_ext 4x8-10 r90
B1 cable_curl 3x12-15 r15
B2 pushdown 3x12-15 r75
C hammer 3x10-12 r60 rp
D rev_curl 3x15-20 r45 a`,
      "second:Second Chance Day": `A high_row 3x10-12 r90
B machine_press 3x10-12 r90
C hack 3x10-12 r120
D bent_rear 3x15-20 r45
E hang_raise 3x10-15 r45
F seat_calf 3x15-20 r45`,
    },
  },
  {
    id: "peak3", name: "Three-Week Peak", style: "Show Prep", weeks: 3, minutes: "60-80",
    about: "A short, hard block for the end of a diet: chosen angles, controlled tempo and no wasted sets.",
    week: { Beginner: "chest rest back rest quads delts rest", Intermediate: "back chest quads rest delts hams rest", Advanced: "back chest quads rest delts hams rest" },
    first: "Hold your weights. Slow the way down.", later: { focus: "Last week: a little lighter, more reps, perfect control.", mainReps: 2 },
    days: {
      "back:Back Width and Detail": `A neutral_pullup 4x8-10 r120 @3-0-1-1
B high_row 4x8-10 r120 @3-0-1-1
C db_row 3x10-12 r75 i
D pulldown 4x12-15 r60 drop
E cable_rear 4x12-15 r45
F chest_tbar 3x12-15 r60 a`,
      "chest:Upper Chest": `A incline_db 4x8-10 r120 @3-1-1-0
B plate_press 4x8-10 r90
C cable_fly 4x12-15 r60 @3-0-1-1
D pec_deck 3x12-15 r60 i rp
E1 cable_lateral 3x15-20 r15
E2 cable_crunch 3x12-15 r45`,
      "quads:Quads": `A leg_ext 4x12-15 r60 @2-0-1-1
B hack 4x8-10 r150 @3-1-1-0 =leg_press
C sissy 3x10-12 r90
D adduction 3x12-15 r45 i drop
E donkey_calf 5x10-15 r45 @2-1-1-1
F hang_raise 3x10-15 r45 a`,
      "delts:Delts and Arms": `A lateral_machine 5x12-15 r45 drop
B machine_shoulder 4x8-10 r90
C bent_rear 4x12-15 r45
D1 cable_curl 4x10-12 r15
D2 db_ext 4x10-12 r60
E1 hammer 3x12-15 r15 a
E2 pushdown 3x12-15 r45 a`,
      "hams:Hamstrings and Glutes": `A lying_curl 4x10-12 r75 @3-0-1-1
B rdl 4x8-10 r120 @3-1-1-0
C hip_thrust 4x10-12 r90
D single_curl 3x12-15 r60 rp
E abduction 3x15-20 r45
F seat_calf 4x15-20 r45 i`,
    },
  },
  {
    id: "show4", name: "Four-Week Show Prep", style: "Show Prep", weeks: 4, minutes: "60",
    about: "Hour-long sessions for a tight deadline. Machines and cables keep effort high when energy is low.",
    week: { Beginner: "push rest pull rest legs arms rest", Intermediate: "push pull legs rest arms posterior rest", Advanced: "push pull legs rest arms posterior rest" },
    first: "Match last week's weights with cleaner reps.", later: { focus: "More reps with shorter rests. Stop before form slips.", mainReps: 2 },
    days: {
      "push:Chest and Delts": `A incline_machine 4x8-10 r90 @3-1-1-0
B pec_deck 3x10-12 r60 @3-0-1-1
C machine_shoulder 3x10-12 r75
D cable_fly 3x12-15 r45 i rp
E bent_lateral 4x12-15 r45 drop`,
      "pull:Back and Rear Delts": `A high_row 4x8-10 r90 @3-0-1-1
B pulldown 4x10-12 r75
C chest_tbar 3x10-12 r75 i
D db_row 3x10-12 r60 drop
E lying_face_pull 4x15-20 r45`,
      "legs:Quads and Calves": `A belt_squat 4x10-12 r120 @3-1-1-0
B hack 3x10-12 r120 i
C leg_ext 4x12-15 r60 drop
D adduction 3x12-15 r45
E seat_calf 5x12-15 r45 @2-1-1-1`,
      "arms:Arms and Abs": `A1 preacher 4x10-12 r15
A2 rope_pushdown 4x10-12 r60
B1 spider_curl 3x10-12 r15
B2 rope_ext 3x12-15 r60
C cross_hammer 3x12-15 r45 a rp
D1 hang_raise 3x10-15 r15 i
D2 cable_crunch 3x12-15 r45 i`,
      "posterior:Hamstrings and Upper Back": `A lying_curl 4x10-12 r75 @3-0-1-1
B db_rdl 4x10-12 r90
C hip_thrust 3x10-12 r75
D pulldown 3x12-15 r45
E cable_rear 4x15-20 r45 rp`,
    },
  },
];

const STYLES: Style[] = ["Physique", "Performance", "Show Prep"];
export const LEVELS: Level[] = ["Beginner", "Intermediate", "Advanced"];

function parseDay(id: string, title: string, text: string, level: Level, mainReps: number, swap: Record<string, string> = {}): Day {
  const rank = LEVELS.indexOf(level);
  const exercises: PlannedExercise[] = [];
  text.split("\n").forEach((line, index) => {
    const [series, name, scheme, ...marks] = line.trim().split(/\s+/);
    const match = /^(\d+)x(\d+)-(\d+)$/.exec(scheme ?? "");
    if (!match) throw new Error(`Bad line in ${id}: ${line}`);
    let exerciseId = name;
    let rest = 90;
    let tempo: string | undefined;
    let finisher: SetType | undefined;
    let minRank = 0;
    for (const mark of marks) {
      if (/^r\d+$/.test(mark)) rest = Number(mark.slice(1));
      else if (mark[0] === "@") tempo = mark.slice(1);
      else if (mark[0] === "=") { if (rank === 0) exerciseId = mark.slice(1); }
      else if (mark === "i") minRank = 1;
      else if (mark === "a") minRank = 2;
      else if (mark === "drop") finisher = "DRP";
      else if (mark === "rp") finisher = "RPS";
      else if (mark === "bo") finisher = "BO";
      else throw new Error(`Unknown mark "${mark}" in ${id}: ${line}`);
    }
    if (rank < minRank) return;
    exerciseId = swap[exerciseId] ?? exerciseId;
    exercise(exerciseId); // throws when the name is wrong
    const shift = index === 0 ? mainReps : 0;
    const reps: [number, number] = [Number(match[2]) + shift, Number(match[3]) + shift];
    const count = Math.max(2, Number(match[1]) - (rank === 0 ? 1 : 0));
    const sets: PlannedSet[] = [];
    const warmups = index === 0 && Number(match[2]) >= 4 ? (rank === 0 ? 1 : 2) : 0;
    for (let i = 0; i < warmups; i++) sets.push({ type: "WRM", reps: i === 0 ? [10, 10] : [5, 5], rest: 60 });
    for (let i = 0; i < count; i++) sets.push({ type: "WRK", reps, rest });
    if (finisher === "BO" && rank > 0) sets[sets.length - 1] = { type: "BO", reps: [reps[0] + 4, reps[1] + 4], rest };
    else if (finisher && finisher !== "BO" && rank === 2) sets.push({ type: finisher, reps: [6, 12], rest });
    exercises.push({ series, exerciseId, tempo, sets });
  });
  // A lone "D1" or "D2" is no superset once its partner is above this level.
  for (const e of exercises) {
    const letter = e.series[0];
    if (exercises.filter((o) => o.series[0] === letter).length === 1) e.series = letter;
  }
  return { id, title, exercises };
}

function build(src: Source): Program {
  const days = new Map(Object.entries(src.days).map(([key, text]) => {
    const [id, title] = key.split(":");
    return [id, { title, text }] as const;
  }));
  const half = Math.ceil(src.weeks / 2);
  const schedule = {} as Program["schedule"];
  const phases = {} as Program["phases"];
  for (const level of LEVELS) {
    const order = src.week[level].split(" ");
    if (order.length !== 7) throw new Error(`${src.id} ${level} needs seven days`);
    schedule[level] = order;
    const ids = [...new Set(order.filter((d) => d !== "rest"))];
    const make = (mainReps: number, swap?: Record<string, string>) => ids.map((id) => {
      const day = days.get(id);
      if (!day) throw new Error(`${src.id} has no day ${id}`);
      return parseDay(id, day.title, day.text, level, mainReps, swap);
    });
    phases[level] = [
      { name: "Phase 1", weeks: [1, half], focus: src.first, days: make(0) },
      { name: "Phase 2", weeks: [half + 1, src.weeks], focus: src.later.focus, days: make(src.later.mainReps, src.swap) },
    ];
  }
  const { id, name, style, weeks, minutes, about } = src;
  return { id, name, style, weeks, minutes, about, schedule, phases };
}

export const PROGRAMS: Program[] = SOURCES.map(build)
  .sort((a, b) => STYLES.indexOf(a.style) - STYLES.indexOf(b.style));
let mine: Program[] = [];
/** The signed-in person's own programs, looked up like the built-in ones. */
export function setOwnPrograms(list: Program[]) { mine = list; }
export const program = (id: string) => PROGRAMS.find((p) => p.id === id) ?? mine.find((p) => p.id === id);
/** One pass through the schedule. Own programs can be longer or shorter than a week. */
export const roundName = (p: Program) => (p.own && p.schedule.Beginner.length !== 7 ? "Round" : "Week");
/** 0 to 0 means as many as possible. */
export const repsText = ([low, high]: [number, number]) => (high === 0 ? "Max" : low === high ? `${low}` : `${low}-${high}`);
export const daysPerWeek = (p: Program, level: Level) => p.schedule[level].filter((d) => d !== "rest").length;

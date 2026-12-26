/**
 * How each built-in exercise moves: its id, then a short code that the
 * animations in `src/lib/patterns.ts` understand. An exercise you add yourself
 * can carry a code of its own.
 */
const TABLE = `
bench|bench bar
incline_bench|bench 35 bar
close_bench|bench close
pause_bench|bench bar pause
db_bench|bench db
incline_db|bench 30 db
machine_press|machinePress 5
incline_machine|machinePress 30
cable_fly|cableFly mid
low_fly|cableFly low
pec_deck|pecDeck
db_fly|fly neutral
dip|dip
pushup|pushup
pullover|pullover
deadlift|deadlift
row|row
db_row|row one
chest_row|proneRow 40
cable_row|cableRow
tbar_row|row landmine 30
pullup|pullup
chinup|pullup under
pulldown|pulldown
close_pulldown|pulldown vbar
straight_pulldown|straightPulldown
rack_pull|deadlift pins
back_ext|backExt
shrug|shrug
ohp|press bar
push_press|pushPress
db_shoulder|press sit db
machine_shoulder|press sit lever
lateral|lateral
cable_lateral|cableLateral
front_raise|frontRaise
rear_fly|pecDeck rear neutral
bent_rear|rearRaise
face_pull|facePull
upright_row|upright cable
pushdown|pushdown
rope_ext|forwardExt
skull|skull ez
db_ext|overheadExt sit
bench_dip|benchDip
curl|curl ez
db_curl|curl db
incline_curl|inclineCurl 50
hammer|curl hammer
preacher|preacher lever
cable_curl|curl cable
rev_curl|curl ez pronated
wrist_curl|wristCurl
squat|squat
front_squat|squat front
pause_squat|squat pause
box_squat|squat box
goblet|squat goblet
hack|hack
leg_press|legPress
leg_ext|legExt
split_squat|splitSquat back
lunge|lunge
stepup|stepup
rdl|rdl
db_rdl|rdl hammer
lying_curl|legCurl
seated_curl|legCurl sit
good_morning|goodMorning
hip_thrust|hipThrust
abduction|spread
adduction|spread in
stand_calf|calf machine
seat_calf|seatedCalf
tib|tibialis
hang_raise|hangingLegs
cable_crunch|crunch kneel
ab_wheel|rollout
pallof|pallof
carry|walk
trap_dead|deadlift trap
power_clean|clean
jump_squat|squat free jump
box_jump|boxJump
med_slam|slam
kb_swing|swing
sled|walk push
plate_press|machinePress 5
incline_neutral|bench 30 hammer
close_incline|bench 30 close
plate_shoulder|press sit lever
lateral_machine|lateral bent
bent_lateral|lateral elbow
rope_front|frontRaise
rope_pushdown|pushdown rope
single_pushdown|pushdown one under
high_row|machineRow high
chest_tbar|proneRow 35 bar lever
neutral_pullup|pullup neutral
cable_rear|cableRearFly
lying_face_pull|cableRearFly lying
spider_curl|spider db
cross_hammer|crossCurl
belt_squat|squat belt
sissy|sissy
single_press|legPress one
single_curl|legCurl stand
donkey_calf|calf donkey
smith_incline|bench 30 bar smith
incline_pullover|pullover -15
arnold_press|arnold sit
arm_pushdown|pushdown one
`;
export const MOVES = new Map(TABLE.trim().split("\n").map((line) => line.split("|") as [string, string]));

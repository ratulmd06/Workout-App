/** How to do each built-in exercise, in a few plain sentences: set up, move, and one thing to watch. */
const TABLE = `
bench|Lie flat with your eyes under the bar, feet planted and shoulder blades pinched together. Lower the bar to your mid-chest with elbows slightly tucked, then press it up over your shoulders. Keep your shoulder blades tight the whole set.
incline_bench|Set the bench to about 30 to 45 degrees and pinch your shoulder blades together. Lower the bar to your upper chest, then press straight up. Keep your hips on the bench and your wrists stacked over your elbows.
close_bench|Lie flat and grip the bar about shoulder-width. Lower it to your lower chest with elbows close to your sides, then press up by straightening your arms. If your wrists hurt, move your hands slightly wider.
pause_bench|Set up as for a normal bench press. Lower the bar to your chest and hold it still for a full second without relaxing, then press hard. Don't let the bar sink or bounce.
db_bench|Lie flat with a dumbbell in each hand at chest level. Press up until your arms are straight, then lower slowly until you feel a stretch across your chest. Keep your wrists over your elbows.
incline_db|Set the bench to about 30 degrees. Start with the dumbbells beside your upper chest, press them up and slightly in, then lower slowly to a deep, comfortable stretch. Keep your shoulder blades back.
machine_press|Set the seat so the handles line up with your mid-chest. Keep your back and shoulder blades against the pad, press until your arms are almost straight, then return slowly without letting the weights touch down.
incline_machine|Set the seat so the handles start level with your upper chest. Press up and forward with your shoulders down, then lower slowly until your chest stretches. Don't shrug as you push.
cable_fly|Stand between the pulleys with a handle in each hand and one foot forward. With a slight, fixed bend in your elbows, sweep your hands together in front of your chest and squeeze. Open slowly to a stretch.
low_fly|Set the pulleys low and take one step forward. With soft elbows and palms facing up, sweep your hands up and together to about chin height. Squeeze your upper chest, then lower slowly.
pec_deck|Set the seat so your hands are level with your chest and keep your back on the pad. Bring the handles together with a slight bend in your elbows, squeeze, then open slowly until your chest stretches.
db_fly|Lie flat with the dumbbells over your chest, palms facing each other. Keep a slight bend in your elbows and lower your arms out wide until your chest stretches, then hug them back together. Use a light weight.
dip|Hold the bars with straight arms and lean your chest slightly forward. Lower until your upper arms are about level with the floor, then push back up. Stop sooner if you feel it in the front of your shoulders.
pushup|Put your hands just wider than your shoulders and make a straight line from head to heels. Lower your chest close to the floor, then push away. Squeeze your glutes so your hips don't sag.
pullover|Lie on a bench holding one dumbbell over your chest with both hands. With soft elbows, lower it back behind your head until you feel a stretch, then pull it back over your chest. Keep your ribs down.
deadlift|Stand with the bar over the middle of your feet. Hinge down, grip it just outside your legs, flatten your back and brace. Push the floor away and stand tall, keeping the bar close. Lower it the same way.
row|Hinge forward with a flat back and soft knees, hands just outside your legs. Pull the bar to your lower ribs by driving your elbows back, then lower it slowly. Keep your body still so your back does the work.
db_row|Put one hand and knee on a bench with your back flat. Let the dumbbell hang, then pull your elbow back toward your hip. Lower slowly to a full stretch without twisting your body.
chest_row|Lie or sit with your chest against the pad and reach forward to a stretch. Pull your elbows back and squeeze your shoulder blades together, then return slowly. Keep your chest on the pad throughout.
cable_row|Sit tall with your knees slightly bent. Let your arms reach forward, then pull the handle to your stomach while keeping your chest up. Squeeze your back, then return slowly without rocking.
tbar_row|Stand over the bar, hinge forward with a flat back and hold the handles. Pull the weight toward your upper stomach, squeeze your shoulder blades, then lower it slowly until your arms are straight.
pullup|Hang with palms facing away, hands just wider than your shoulders. Pull your elbows down toward your sides until your chin clears the bar, then lower all the way. Avoid swinging.
chinup|Hang with palms facing you, hands about shoulder-width. Pull your chest toward the bar by driving your elbows down, then lower slowly to straight arms. Keep your legs still.
pulldown|Set the thigh pad snug and grip the bar just wider than your shoulders. Lean back slightly and pull the bar to your upper chest with your elbows, then let it rise slowly to a full stretch.
close_pulldown|Use a close handle and sit with your thighs under the pad. Pull the handle to your upper chest with your elbows close to your body, squeeze your lats, then let your arms stretch overhead slowly.
straight_pulldown|Stand facing a high pulley and hinge forward slightly. With nearly straight arms, sweep the bar down to your thighs, squeeze your lats, then let it rise slowly. Don't turn it into a triceps push.
rack_pull|Set the bar on safety pins at about knee height. Grip it, flatten your back and brace, then push your hips forward to stand tall. Lower it back to the pins with control and don't lean back at the top.
back_ext|Set the pad just below your hip bones and anchor your feet. Lower your upper body by bending at the hips, then squeeze your glutes to rise until your body is straight. Don't arch past that point.
shrug|Stand tall with a dumbbell in each hand. Lift your shoulders straight up toward your ears, hold for a moment, then lower slowly to a full stretch. Don't roll your shoulders.
ohp|Stand with the bar at your collarbones, hands just outside your shoulders. Brace, squeeze your glutes and press overhead, moving your head slightly back to let the bar pass. Finish with the bar over your mid-foot.
push_press|Hold the bar on your front shoulders. Dip a few inches at the knees with an upright chest, then drive up hard with your legs and finish the press with your arms. Lower with control and reset each rep.
db_shoulder|Sit against an upright bench with the dumbbells at ear height. Press up until your arms are nearly straight, then lower slowly to the start. Keep your ribs down so your lower back doesn't arch.
machine_shoulder|Set the seat so the handles start at about shoulder height. Keep your back on the pad, press up without shrugging, then lower slowly until your hands are back beside your shoulders.
lateral|Stand with the dumbbells by your sides and elbows slightly bent. Raise your arms out to the side until they're level with your shoulders, then lower slowly. Lead with your elbows and don't swing.
cable_lateral|Stand side-on to a low pulley and hold the handle with your far hand. Raise your arm out to shoulder height with a soft elbow, then lower slowly. Keep your body upright and still.
front_raise|Stand facing away from a low pulley with the cable beside or between your legs. Raise the handle in front of you to shoulder height with a soft elbow, then lower slowly. Don't lean back.
rear_fly|Sit facing the pad with the handles at shoulder height. With a slight bend in your elbows, sweep your arms out and back, squeeze the backs of your shoulders, then return slowly. Don't shrug.
bent_rear|Hinge forward until your chest is close to level with the floor. With soft elbows, raise the dumbbells out to the sides, pause, then lower slowly. Keep the weight light and your body still.
face_pull|Set a rope at about face height. Pull it toward your eyes while spreading the ends apart, so your elbows finish high and wide. Squeeze the backs of your shoulders, then return slowly.
upright_row|Stand facing a low pulley with your hands about shoulder-width. Pull the bar up close to your body, leading with your elbows, until they reach shoulder height. Lower slowly and stop lower if your shoulders pinch.
pushdown|Stand at a high pulley with your elbows pinned to your sides. Push the bar down until your arms are straight, squeeze your triceps, then let it rise slowly. Only your forearms should move.
rope_ext|Face away from the pulley with the rope behind your head and one foot forward. Straighten your arms up and forward, then bend slowly to a deep triceps stretch. Keep your upper arms still.
skull|Lie flat with the bar over your chest. Bend only at the elbows to lower it toward the top of your head, then straighten your arms. Keep your elbows pointing up and not flaring out.
db_ext|Hold one dumbbell overhead with both hands. Bend your elbows to lower it behind your head until your triceps stretch, then press it back up. Keep your elbows close and your ribs down.
bench_dip|Put your hands on the edge of a bench behind you and your legs out in front. Bend your elbows to lower your hips, then push up. Stay close to the bench and stop before your shoulders feel strained.
curl|Stand tall with your hands on the angled part of the bar. Keep your elbows by your sides, curl to shoulder height, squeeze, then lower slowly until your arms are straight. Don't lean back.
db_curl|Stand with a dumbbell in each hand. Curl up while turning your palms toward your shoulders, squeeze at the top, then lower slowly to straight arms. Keep your elbows in place.
incline_curl|Sit back on a bench set to about 45 to 60 degrees and let your arms hang straight down. Curl the dumbbells without moving your upper arms forward, then lower slowly to a full stretch.
hammer|Stand with your palms facing each other. Curl the dumbbells up without turning your hands, squeeze at the top, then lower slowly. Keep your elbows by your sides.
preacher|Rest the backs of your upper arms flat on the pad. Curl up until your biceps are tight, then lower slowly until your arms are almost straight. Don't let the weight drop at the bottom.
cable_curl|Stand facing a low pulley with your elbows by your sides. Curl the bar toward your shoulders, squeeze, then lower slowly to straight arms. Stand upright and let the cable keep the tension.
rev_curl|Hold the bar with palms facing down, hands about shoulder-width. Curl it up with straight wrists and elbows by your sides, then lower slowly. Go lighter than for a normal curl.
wrist_curl|Sit with your forearms resting on your thighs, palms up and wrists past your knees. Let the weight lower your hands, then curl your wrists up and squeeze. Move slowly through the full range.
squat|Rest the bar across your upper back with your feet about shoulder-width. Brace, sit down between your hips until your thighs are at least level with the floor, then drive up. Keep your knees in line with your toes.
front_squat|Rest the bar on the front of your shoulders with your elbows high. Sit straight down as deep as you can with an upright chest, then drive up. If your elbows drop, the bar will roll forward.
pause_squat|Squat down as normal and stop at the bottom for two seconds. Stay tight, then drive up without bouncing. Use less weight than for a normal squat.
box_squat|Stand in front of a box at about knee height. Sit your hips back until you touch it, stay braced for a moment, then drive up. Sit down with control and don't rock or drop onto the box.
goblet|Hold one dumbbell upright against your chest. Sit down between your knees with your chest tall, then push through your whole foot to stand. Keep your elbows inside your knees at the bottom.
hack|Set your back and shoulders flat against the pads with your feet about shoulder-width. Lower slowly until your thighs are at least level with the platform, then push up. Keep your heels down.
leg_press|Put your feet about shoulder-width in the middle of the platform. Lower the weight until your knees are deeply bent and your hips stay on the seat, then press up. Don't lock your knees hard.
leg_ext|Line your knees up with the machine's hinge and put the pad just above your feet. Straighten your legs, squeeze your thighs for a moment, then lower slowly. Keep your hips on the seat.
split_squat|Rest your back foot on a bench and step the other foot forward. Lower straight down until your front thigh is about level with the floor, then push through your front foot. Keep most of the weight on that leg.
lunge|Hold a dumbbell in each hand and take a long step forward. Lower until your back knee almost touches the floor, then push through the front foot into the next step. Keep your chest up.
stepup|Put one whole foot on a box or bench. Lean slightly forward and stand up using that leg, then lower slowly. Don't push off the foot on the floor.
rdl|Hold the bar at your thighs with soft knees. Push your hips back and slide the bar down your legs until your hamstrings stretch, then drive your hips forward to stand. Keep your back flat.
db_rdl|Hold the dumbbells in front of your thighs with soft knees. Push your hips straight back, keeping the weights close to your legs, until your hamstrings stretch. Squeeze your glutes to stand back up.
lying_curl|Lie face down with your knees just off the edge of the pad. Curl your heels toward your glutes, squeeze, then lower slowly. Keep your hips pressed down the whole time.
seated_curl|Line your knees up with the machine's hinge and lock the thigh pad down. Pull your heels under you, squeeze, then let your legs straighten slowly. Stay tall against the backrest.
good_morning|Rest a light bar on your upper back with soft knees. Push your hips back and lower your chest with a flat back until your hamstrings stretch, then drive your hips forward to stand.
hip_thrust|Rest your upper back on a bench with a padded bar across your hips. Push through your heels until your body is level from shoulders to knees, squeeze your glutes, then lower slowly. Keep your chin tucked.
abduction|Sit tall with the pads on the outside of your knees. Push your knees apart as far as you can, hold for a moment, then return slowly. Don't let the weights slam together.
adduction|Sit tall with the pads on the inside of your knees. Squeeze your legs together, hold for a moment, then open slowly to a comfortable stretch. Start with a range that feels easy on your groin.
stand_calf|Put the balls of your feet on the edge of the step. Lower your heels to a deep stretch, then rise as high as you can and squeeze. Move slowly and keep your knees almost straight.
seat_calf|Sit with the pad on your lower thighs and the balls of your feet on the step. Lower your heels to a deep stretch, then push up high and hold for a moment. Don't bounce.
tib|Lean your back against a wall with your feet about a step in front of you. Lift your toes toward your shins as high as you can, then lower slowly. Move your feet farther out to make it harder.
hang_raise|Hang from a bar with straight arms. Raise your legs by curling your hips up toward your ribs, then lower slowly without swinging. Bend your knees if straight legs are too hard.
cable_crunch|Kneel facing a high pulley with the rope beside your head. Curl your ribs down toward your hips, squeeze your abs, then rise slowly. Move your spine, not your arms or hips.
ab_wheel|Kneel with your hands on the wheel under your shoulders. Brace, squeeze your glutes and roll forward only as far as your back stays flat, then pull back. Stop before your lower back sags.
pallof|Stand side-on to a cable at chest height and hold the handle at your chest. Press it straight out and hold while resisting the pull to turn, then bring it back. Do both sides.
carry|Pick up a heavy weight in each hand and stand tall. Walk with short, steady steps, shoulders back and stomach tight. Don't lean or let the weights swing.
trap_dead|Stand in the middle of the trap bar with your feet about hip-width. Bend down, grip the handles, flatten your back and brace. Push the floor away until you're standing tall, then lower with control.
power_clean|Start as for a deadlift. Stand up fast, keeping the bar close, then shrug, pull under it and catch it on the front of your shoulders with bent knees. Learn it light before you add weight.
jump_squat|Stand with your feet about shoulder-width. Dip into a partial squat, then jump as high as you can. Land softly with bent knees and reset before the next one.
box_jump|Stand a short step from a sturdy box. Swing your arms, jump and land softly with your whole feet on it, then stand tall. Step down one foot at a time and pick a height you land easily.
med_slam|Lift the ball overhead with your arms stretched tall. Brace your stomach and throw it hard into the floor in front of you, bending your hips and knees. Use a ball that doesn't bounce back.
kb_swing|Hold the kettlebell with both hands and hike it back between your legs. Snap your hips forward so it floats to chest height, then let it swing back. Your hips do the lifting, not your arms.
sled|Hold the poles, lean forward and keep your back flat. Drive the sled with strong, short steps, pushing the ground behind you. Keep your hips low and your stomach tight.
plate_press|Set the seat so the handles line up with your mid-chest. Pinch your shoulder blades back, press until your arms are nearly straight, then lower slowly to a full stretch.
incline_neutral|Set the bench to about 30 degrees and hold the dumbbells with palms facing each other. Lower them beside your chest with your elbows tucked, then press up. Lower slowly to a stretch.
close_incline|Set the bench to about 30 degrees and grip the bar shoulder-width. Lower it to your upper chest with elbows close to your sides, then press up until your arms are straight.
plate_shoulder|Set the seat so the handles start at about ear or shoulder height. Press up with your back on the pad, then lower slowly. Keep your neck relaxed and your shoulders down.
lateral_machine|Line your shoulders up with the machine's hinge and rest your arms on the pads. Raise your elbows out to shoulder height, pause, then lower slowly. Push with your elbows, not your hands.
bent_lateral|Bend your elbows to about 90 degrees with the dumbbells in front of you. Raise your elbows out to shoulder height, then lower slowly. Keep the bend the same through every rep.
rope_front|Stand facing away from a low pulley with the rope between your legs. Raise it in front of you to shoulder height with soft elbows and thumbs up, then lower slowly. Keep your ribs down.
rope_pushdown|Stand at a high pulley with your elbows by your sides. Push the rope down and spread the ends apart as your arms straighten, squeeze, then let it rise slowly. Keep your shoulders still.
single_pushdown|Hold a single handle at a high pulley with your palm facing up. Pin your elbow to your side, pull the handle down until your arm is straight, squeeze, then return slowly. Do both arms.
high_row|Set your chest or thighs firmly against the pads and reach up to the handles. Pull your elbows down and back toward your sides, squeeze your back, then let your arms stretch slowly.
chest_tbar|Lie with your chest on the pad and let your arms hang. Pull the handles up by driving your elbows back, squeeze your shoulder blades together, then lower slowly. Don't lift your chest off the pad.
neutral_pullup|Hang from the handles with your palms facing each other. Pull your chest up by driving your elbows down to your sides, then lower slowly to a full hang. Avoid kicking.
cable_rear|Stand side-on to a pulley at shoulder height and reach across your body for the cable. Sweep your arm out and back with a soft elbow, squeeze your rear shoulder, then return slowly. Do both arms.
lying_face_pull|Lie on your back in front of a low pulley, or under a high one, and hold the rope with straight arms. Pull it toward your forehead with your elbows wide, squeeze, then return slowly.
spider_curl|Lie with your chest on an incline bench and let your arms hang straight down. Curl the dumbbells up without moving your upper arms, squeeze hard, then lower slowly to straight arms.
cross_hammer|Stand with your palms facing in. Curl one dumbbell across your body toward the opposite shoulder, squeeze, then lower slowly. Switch arms and keep your elbow close to your side.
belt_squat|Fasten the belt around your hips and set your feet about shoulder-width. Squat down with a tall chest until your thighs are at least level with the floor, then stand up. Let the belt carry the load.
sissy|Hold something steady and rise onto your toes. Bend your knees forward and lean back, keeping a straight line from knees to shoulders, then use your thighs to come up. Only go as deep as your knees allow.
single_press|Put one foot in the middle of the platform. Lower until your knee is deeply bent and your hips stay flat on the seat, then press up. Keep your knee in line with your toes and do both legs.
single_curl|Stand with one ankle behind the pad and your thigh against the support. Curl your heel toward your glutes, squeeze, then lower slowly. Keep your hips square and do both legs.
donkey_calf|Bend forward at the hips with the balls of your feet on the step and the load on your hips. Drop your heels to a deep stretch, then push up as high as you can. Keep your knees almost straight.
smith_incline|Set the bench to about 30 degrees so the bar meets your upper chest. Unlock the bar, lower it slowly to your upper chest, then press up. Keep your shoulder blades pinched together.
incline_pullover|Lie back on a low incline holding one dumbbell over your chest. With soft elbows, lower it behind your head to a deep stretch, then pull it back over your chest. Don't let your back arch.
arnold_press|Sit upright with the dumbbells in front of your shoulders, palms facing you. Turn your palms forward as you press overhead, then reverse the turn on the way down. Move smoothly.
arm_pushdown|Hold a single handle at a high pulley with your elbow at your side. Push down until your arm is straight, squeeze your triceps, then let it rise slowly. Keep your body square and do both arms.
`;

export const HOW = new Map(TABLE.trim().split("\n").map((line) => line.split("|") as [string, string]));

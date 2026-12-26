/**
 * How to do each built-in exercise. After "# id" come five lines, each a label
 * and what to do: set up, get ready, the two halves of the movement, and the
 * mistake to watch out for.
 */
const TEXT = `
# bench
Set up: Lie flat with your eyes under the bar and both feet planted. Grip the bar a little wider than your shoulders.
Get ready: Pinch your shoulder blades together, lift the bar out and hold it over your shoulders with straight arms.
Lower: Bring the bar down slowly to your mid-chest, with your elbows slightly tucked and your forearms upright.
Press: Push the bar up and slightly back until it is over your shoulders again.
Watch out for: Keep your shoulder blades tight and your hips on the bench the whole set.
# incline_bench
Set up: Set the bench to 30 to 45 degrees. Lie back, plant your feet and grip the bar a little wider than your shoulders.
Get ready: Pinch your shoulder blades together, lift the bar out and hold it over your upper chest.
Lower: Bring the bar down slowly to your upper chest, just below your collarbones.
Press: Push straight up until your arms are straight.
Watch out for: Don't lift your hips off the seat or let your wrists bend back.
# close_bench
Set up: Lie flat with your eyes under the bar and your feet planted. Grip the bar about shoulder-width.
Get ready: Pinch your shoulder blades together and hold the bar over your shoulders with straight arms.
Lower: Bring the bar to your lower chest slowly, with your elbows close to your sides.
Press: Push up by straightening your arms, and squeeze your triceps at the top.
Watch out for: If your wrists hurt, move your hands slightly wider. Closer isn't better.
# pause_bench
Set up: Lie flat with your eyes under the bar and both feet planted. Grip the bar a little wider than your shoulders.
Get ready: Pinch your shoulder blades together, take a breath and hold the bar over your shoulders.
Lower: Bring the bar slowly to your mid-chest and hold it there, still and tight, for a full second.
Press: Push hard until your arms are straight.
Watch out for: Don't relax during the pause, and don't let the bar sink or bounce.
# db_bench
Set up: Sit with the dumbbells on your thighs, then lie back and bring them to the sides of your chest. Plant your feet.
Get ready: Pinch your shoulder blades together, press the dumbbells up and hold them over your shoulders.
Lower: Bring the dumbbells down slowly beside your chest until you feel a stretch.
Press: Push up and slightly in until your arms are straight.
Watch out for: Keep your wrists over your elbows, and don't bang the dumbbells together.
# incline_db
Set up: Set the bench to about 30 degrees. Lie back with the dumbbells beside your upper chest and your feet planted.
Get ready: Pinch your shoulder blades together, press the dumbbells up and hold them over your shoulders.
Lower: Bring the dumbbells down slowly beside your upper chest, to a deep but comfortable stretch.
Press: Push up and slightly in until your arms are straight.
Watch out for: Don't arch your lower back to turn it into a flat press.
# machine_press
Set up: Set the seat so the handles line up with your mid-chest. Sit with your back against the pad and your feet flat.
Get ready: Pull your shoulder blades back and down, and hold the handles with straight wrists.
Press: Push the handles forward until your arms are almost straight, and squeeze your chest.
Return: Let the handles come back slowly until your chest stretches.
Watch out for: Don't let the weights touch down between reps or your shoulders roll forward.
# incline_machine
Set up: Set the seat so the handles start level with your upper chest. Sit back with your feet flat.
Get ready: Keep your shoulder blades back and down, and hold the handles with straight wrists.
Press: Push up and forward until your arms are almost straight.
Lower: Let the handles come back slowly until your upper chest stretches.
Watch out for: Don't shrug your shoulders up as you push.
# cable_fly
Set up: Set both pulleys at about chest height. Take a handle in each hand and stand in the middle with one foot forward.
Get ready: Lean slightly forward, lift your chest and open your arms with a small bend in your elbows.
Bring together: Sweep your hands together in front of your chest, as if you hug a barrel, and squeeze.
Open: Let your arms go back slowly until your chest stretches.
Watch out for: Keep the bend in your elbows the same. If it changes, you are pressing.
# low_fly
Set up: Set both pulleys low. Take a handle in each hand and step forward with one foot.
Get ready: Stand tall with your arms down and out to the sides, palms facing forward and elbows soft.
Raise: Sweep your hands up and together until they meet at about chin height, and squeeze your upper chest.
Lower: Let your hands go back down and out slowly.
Watch out for: Don't shrug or swing your body to start the rep.
# pec_deck
Set up: Set the seat so your hands are level with your chest. Sit with your back flat on the pad and your feet on the floor.
Get ready: Hold the handles with a slight bend in your elbows and keep your chest up.
Bring together: Close your arms until the handles meet in front of you, and squeeze your chest.
Open: Let the handles go back slowly until your chest stretches.
Watch out for: Don't let your shoulders roll forward or your back leave the pad.
# db_fly
Set up: Lie flat with light dumbbells over your chest, palms facing each other. Plant your feet.
Get ready: Pinch your shoulder blades together and put a slight bend in your elbows.
Open: Lower your arms out wide slowly until your chest stretches.
Close: Bring the dumbbells back over your chest in the same wide curve.
Watch out for: Keep the same elbow bend, and don't go lower than feels good for your shoulders.
# dip
Set up: Hold the bars and lift yourself up until your arms are straight. Bend your knees behind you.
Get ready: Push your shoulders down, away from your ears, and lean your chest slightly forward.
Lower: Bend your elbows and go down slowly until your upper arms are about level with the floor.
Push up: Press into the bars until your arms are straight.
Watch out for: Stop a little higher if you feel it in the front of your shoulders.
# pushup
Set up: Put your hands on the floor just wider than your shoulders, and your feet together behind you.
Get ready: Tighten your stomach and glutes so you make a straight line from head to heels.
Lower: Bend your elbows, slightly tucked, until your chest is just above the floor.
Push up: Press the floor away until your arms are straight.
Watch out for: Don't let your hips sag or your head drop.
# pullover
Set up: Lie flat on a bench and hold one dumbbell over your chest, with both palms under its top end so it hangs down between your hands.
Get ready: Plant your feet, keep your ribs down and put a slight bend in your elbows.
Lower: Bring the dumbbell back behind your head slowly until you feel a stretch.
Pull: Bring it back over your chest in the same curve.
Watch out for: Don't arch your lower back to reach further.
# deadlift
Set up: Stand with the bar over the middle of your feet, feet about hip-width. Bend down and grip it just outside your legs.
Get ready: Lift your chest, flatten your back, pull the slack out of the bar and tighten your stomach.
Stand up: Push the floor away and stand tall, with the bar close to your legs the whole way.
Lower: Push your hips back first, then bend your knees once the bar is past them.
Watch out for: Don't round your back or lean back at the top.
# row
Set up: Stand with your feet hip-width and hold the bar just outside your legs, palms facing you.
Get ready: Bend your knees slightly and push your hips back until your body leans well forward with a flat back.
Row: Drive your elbows back and pull the bar to your lower ribs. Squeeze your back.
Lower: Let the bar down slowly until your arms are straight.
Watch out for: Keep your body still. If you have to stand up to finish, use less weight.
# db_row
Set up: Put one hand and the knee on the same side on a bench. Hold the dumbbell in your other hand, foot on the floor.
Get ready: Make your back flat and let the dumbbell hang straight down.
Row: Pull your elbow back toward your hip and squeeze your back.
Lower: Let the dumbbell down slowly to a full stretch.
Watch out for: Don't twist your body to lift it higher. Do both sides.
# chest_row
Set up: Set a bench to about 40 degrees. Lie on it chest down with your feet on the floor and a dumbbell in each hand.
Get ready: Let your arms hang and your shoulder blades spread apart.
Row: Drive your elbows back and squeeze your shoulder blades together.
Lower: Let the weight down slowly until your arms are straight.
Watch out for: Keep your chest on the pad the whole time.
# cable_row
Set up: Sit with your feet on the plates and your knees slightly bent. Take the handle and sit tall.
Get ready: Let your arms reach forward so your back stretches, with your chest still up.
Row: Pull the handle to your stomach with your elbows close to your body, and squeeze your back.
Return: Let your arms go forward slowly until they are straight.
Watch out for: Don't rock back and forth to move the weight.
# tbar_row
Set up: Stand over the bar with your feet either side of it and hold the handle.
Get ready: Bend your knees slightly and lean forward from your hips with a flat back.
Row: Pull the weight toward your upper stomach and squeeze your shoulder blades together.
Lower: Let it down slowly until your arms are straight.
Watch out for: Don't stand up more with each rep. Keep the same lean.
# pullup
Set up: Hold the bar with your palms facing away, hands just wider than your shoulders.
Get ready: Hang with straight arms, cross your feet behind you and tighten your stomach.
Pull up: Drive your elbows down toward your sides until your chin is over the bar.
Lower: Go down slowly until your arms are straight.
Watch out for: Don't swing or kick your legs.
# chinup
Set up: Hold the bar with your palms facing you, hands about shoulder-width.
Get ready: Hang with straight arms and tighten your stomach.
Pull up: Drive your elbows down and bring your chest toward the bar until your chin is over it.
Lower: Go down slowly until your arms are straight.
Watch out for: Don't cut the bottom short or swing your legs.
# pulldown
Set up: Set the thigh pad so it holds you down. Grip the bar just wider than your shoulders, palms facing away, and sit.
Get ready: Lift your chest, lean back slightly and let your arms stretch overhead.
Pull down: Drive your elbows down and bring the bar to your upper chest.
Return: Let the bar rise slowly until your arms are straight.
Watch out for: Don't lean far back or pull the bar behind your neck.
# close_pulldown
Set up: Attach a close handle. Sit with your thighs under the pad and hold it with your palms facing each other.
Get ready: Lift your chest and let your arms stretch overhead.
Pull down: Bring the handle to your upper chest with your elbows close to your body, and squeeze.
Return: Let your arms go up slowly until they are straight.
Watch out for: Don't swing your body to start the pull.
# straight_pulldown
Set up: Attach a bar to a high pulley and take a step back. Hold it with your palms facing down.
Get ready: Bend forward a little at your hips, with a flat back, and keep your arms almost straight.
Pull down: Sweep the bar down to your thighs and squeeze the sides of your back.
Return: Let the bar rise slowly until your back stretches.
Watch out for: Don't bend your elbows, or your triceps take over.
# rack_pull
Set up: Set the bar on safety pins at about knee height. Stand close and grip it just outside your legs.
Get ready: Push your hips back, flatten your back and tighten your stomach.
Stand up: Push your hips forward until you stand tall, with the bar close to your legs.
Lower: Push your hips back and set the bar on the pins with control.
Watch out for: Don't lean back at the top or bounce the bar off the pins.
# back_ext
Set up: Set the pad just below your hip bones and hook your feet in. Cross your arms over your chest.
Get ready: Make a straight line from your head to your heels.
Lower: Bend at your hips and go down slowly with a flat back.
Raise: Squeeze your glutes and come up until your body is straight again.
Watch out for: Stop at straight. Don't arch your back past it.
# shrug
Set up: Stand tall with a dumbbell in each hand, arms at your sides.
Get ready: Keep your chest up and let your shoulders hang all the way down.
Raise: Lift your shoulders straight up toward your ears and hold for a moment.
Lower: Let them down slowly to a full stretch.
Watch out for: Don't roll your shoulders or bend your elbows.
# ohp
Set up: Hold the bar at your collarbones, hands just outside your shoulders, and stand with your feet hip-width.
Get ready: Tighten your stomach, squeeze your glutes and keep your forearms upright.
Press: Push the bar straight up, moving your head back a little to let it pass, until your arms are straight.
Lower: Bring it back to your collarbones slowly.
Watch out for: Don't lean back. Finish with the bar over the middle of your feet.
# push_press
Set up: Hold the bar on the front of your shoulders with your hands just outside them. Stand with your feet hip-width.
Get ready: Tighten your stomach and keep your chest upright.
Dip and drive: Bend your knees a few inches, then push up hard with your legs.
Press: Use that speed to press the bar overhead until your arms are straight, then lower it with control.
Watch out for: Dip straight down. Don't lean forward or let your heels lift early.
# db_shoulder
Set up: Sit against an upright bench with your feet flat and a dumbbell at each side of your head, at ear height.
Get ready: Tighten your stomach and keep your wrists over your elbows.
Press: Push up until your arms are almost straight.
Lower: Bring the dumbbells back to ear height slowly.
Watch out for: Keep your ribs down so your lower back doesn't arch.
# machine_shoulder
Set up: Set the seat so the handles start at about shoulder height. Sit with your back against the pad.
Get ready: Hold the handles, tighten your stomach and keep your feet flat.
Press: Push up until your arms are almost straight.
Lower: Let the handles come down slowly to shoulder height.
Watch out for: Don't shrug or arch your back to push harder.
# lateral
Set up: Stand tall with a light dumbbell in each hand at your sides.
Get ready: Bend your elbows slightly and keep your shoulders down.
Raise: Lift your arms out to the sides until your hands reach shoulder height.
Lower: Bring them down slowly.
Watch out for: Lead with your elbows and don't swing your body.
# cable_lateral
Set up: Set a pulley low and stand side-on to it. Hold the handle in your far hand, with the cable in front of you.
Get ready: Stand tall with a slight bend in your elbow.
Raise: Lift your arm out to the side until your hand reaches shoulder height.
Lower: Let it come down slowly across your body.
Watch out for: Don't lean or shrug to lift it. Do both sides.
# front_raise
Set up: Attach a rope or a short bar to a low pulley. Stand facing away with the cable between your legs, and hold it with both hands.
Get ready: Take a small step forward, tighten your stomach and keep your elbows soft.
Raise: Lift your hands in front of you to shoulder height.
Lower: Let them down slowly until they are in front of your thighs.
Watch out for: Don't lean back or swing to start the rep.
# rear_fly
Set up: Sit facing the pad with your chest against it. Set the seat so the handles are at shoulder height.
Get ready: Hold the handles in front of you with a slight bend in your elbows.
Open: Sweep your arms out and back until they are in line with your body.
Return: Bring the handles forward again slowly.
Watch out for: Don't lift your chest off the pad or shrug.
# bent_rear
Set up: Stand with a light dumbbell in each hand and your feet hip-width.
Get ready: Bend your knees slightly and lean forward from your hips until your back is almost level with the floor.
Raise: Lift your arms out to the sides with soft elbows, until they are level with your back.
Lower: Let them down slowly.
Watch out for: Don't swing your body or squeeze your shoulder blades hard. Your rear shoulders should do it.
# face_pull
Set up: Set a rope at about face height. Hold an end in each hand and step back until your arms are straight.
Get ready: Stand tall with your stomach tight and your shoulders down.
Pull: Bring the rope toward your face with your elbows high, and pull its ends apart beside your ears.
Return: Let your arms go forward slowly until they are straight.
Watch out for: Don't lean back. If you have to, use less weight.
# upright_row
Set up: Attach a rope to a low pulley. Hold the ends close together, thumbs up, and take a small step back.
Get ready: Stand tall with your arms straight and the rope in front of your thighs.
Pull up: Lift your elbows up and out until they reach shoulder height, with your hands close to your body.
Lower: Let the rope down slowly.
Watch out for: Don't lift your elbows above your shoulders. Stop lower if your shoulders pinch.
# pushdown
Set up: Attach a bar to a high pulley. Hold it with your palms facing down, hands about shoulder-width.
Get ready: Stand upright, tighten your stomach and keep your upper arms close to your body.
Push down: Straighten your arms until your hands reach your thighs, and squeeze your triceps.
Return: Let your hands rise slowly without your elbows moving forward.
Watch out for: Only your forearms should move. Don't lean your weight on the bar.
# rope_ext
Set up: Hold a rope from a pulley behind you and step forward with one foot. Your hands start behind your head.
Get ready: Lean slightly forward, tighten your stomach and keep your elbows beside your head.
Extend: Straighten your arms forward and up, and squeeze your triceps.
Return: Bend your elbows slowly until your triceps stretch.
Watch out for: Don't let your elbows drift apart or your back arch.
# skull
Set up: Lie flat and hold an EZ-bar over your shoulders with a narrow grip.
Get ready: Tip your upper arms slightly back toward your head, and plant your feet.
Lower: Bend only your elbows and bring the bar down slowly to just behind the top of your head.
Extend: Straighten your arms and squeeze your triceps.
Watch out for: Don't let your elbows flare out. Go light, since the bar passes your face.
# db_ext
Set up: Sit tall and hold one dumbbell overhead, with both palms under its top end so it hangs down between your hands.
Get ready: Tighten your stomach and point your elbows forward and up.
Lower: Bend your elbows and bring the dumbbell down slowly behind your head until your triceps stretch.
Extend: Straighten your arms overhead.
Watch out for: Keep your ribs down and your upper arms still.
# bench_dip
Set up: Sit on the edge of a bench with your hands beside your hips, fingers forward. Put your heels out in front of you.
Get ready: Lift your hips just off the bench with straight arms and your shoulders down.
Lower: Bend your elbows straight back and go down slowly until your upper arms are about level with the floor.
Push up: Press into the bench until your arms are straight.
Watch out for: Stay close to the bench, and stop higher if your shoulders hurt.
# curl
Set up: Stand tall with your feet hip-width and hold the EZ-bar with your palms facing up on its angled grips.
Get ready: Let your arms hang straight, with your elbows close to your sides.
Curl: Bend your elbows and bring the bar up to your upper chest. Squeeze your biceps.
Lower: Let it down slowly until your arms are straight.
Watch out for: Don't swing your hips or let your elbows move forward.
# db_curl
Set up: Stand tall with a dumbbell in each hand, arms at your sides and palms facing forward.
Get ready: Tighten your stomach and keep your elbows close to your body.
Curl: Bend your elbows and bring the dumbbells up to your shoulders. Squeeze your biceps.
Lower: Let them down slowly until your arms are straight.
Watch out for: Don't lean back or swing the weight.
# incline_curl
Set up: Set a bench to about 50 degrees. Sit back with a dumbbell in each hand.
Get ready: Let your arms hang straight down behind your body, palms facing forward and shoulders back.
Curl: Bend your elbows and bring the dumbbells up without moving your upper arms.
Lower: Let them down slowly to a full stretch.
Watch out for: Keep your head and shoulders on the bench. This one needs less weight.
# hammer
Set up: Stand tall with a dumbbell in each hand, palms facing your body.
Get ready: Tighten your stomach and keep your elbows close to your sides.
Curl: Bend your elbows and bring the dumbbells up with your palms still facing each other.
Lower: Let them down slowly until your arms are straight.
Watch out for: Don't turn your hands or swing the weight.
# preacher
Set up: Set the seat so your armpits sit at the top of the pad. Rest the backs of your upper arms on it and hold the handles.
Get ready: Keep your chest against the pad and your palms facing up.
Curl: Bend your elbows and bring the handles toward your shoulders. Squeeze your biceps.
Lower: Let them down slowly until your arms are almost straight.
Watch out for: Don't lift your elbows off the pad or drop into the bottom.
# cable_curl
Set up: Attach a straight bar to a low pulley. Hold it with your palms facing up and take a small step back.
Get ready: Stand tall with straight arms and your elbows close to your sides.
Curl: Bend your elbows and bring the bar up to your upper chest. Squeeze your biceps.
Lower: Let it down slowly until your arms are straight.
Watch out for: Don't lean back against the cable.
# rev_curl
Set up: Stand tall and hold an EZ-bar with your palms facing down, hands about shoulder-width.
Get ready: Let your arms hang straight and keep your wrists firm.
Curl: Bend your elbows and bring the bar up to chest height.
Lower: Let it down slowly until your arms are straight.
Watch out for: Don't let your wrists drop. Use less weight than for normal curls.
# wrist_curl
Set up: Sit on a bench with your forearms resting on your thighs, palms facing up and hands past your knees.
Get ready: Hold the weight and let your wrists bend back.
Curl: Bend your wrists up as far as you can and squeeze your forearms.
Lower: Let your hands down slowly to a stretch.
Watch out for: Keep your forearms on your thighs. Only your hands should move.
# squat
Set up: Set the bar in the rack at mid-chest height. Step under it so it rests across your upper back, not on your neck, and grip it a little wider than your shoulders.
Get ready: Lift the bar, take two small steps back and stand with your feet shoulder-width, toes turned slightly out. Take a deep breath and tighten your stomach.
Go down: Bend your knees and hips together and sit down slowly, until your thighs are level with the floor or lower.
Come up: Push the floor away with your whole foot and stand up strong.
Watch out for: Don't let your knees fall inward, your heels lift or your back round.
# front_squat
Set up: Set the bar at upper-chest height. Rest it on the front of your shoulders with your fingers under it and your elbows high.
Get ready: Lift the bar, take two small steps back and stand with your feet shoulder-width. Tighten your stomach.
Go down: Bend your knees and sit straight down slowly, with your chest up.
Come up: Push through your whole foot and stand up, leading with your elbows.
Watch out for: If your elbows drop, the bar rolls forward. Use less weight if that happens.
# pause_squat
Set up: Rest the bar across your upper back, not on your neck, and grip it a little wider than your shoulders.
Get ready: Step back, stand with your feet shoulder-width and take a deep breath into your stomach.
Go down: Sit down slowly and hold still at the bottom for one to two seconds, staying tight.
Come up: Push the floor away and stand up without bouncing first.
Watch out for: Don't relax or let your breath out during the pause.
# box_squat
Set up: Put a box behind you at about knee height. Rest the bar across your upper back and stand just in front of the box.
Get ready: Stand a little wider than your shoulders, toes slightly out, and tighten your stomach.
Go down: Push your hips back and sit down slowly until you touch the box, still tight.
Come up: Push the floor away and stand up without rocking.
Watch out for: Don't drop onto the box or relax on it.
# goblet
Set up: Hold one dumbbell upright against your chest, with both palms under its top end so it hangs down between your hands.
Get ready: Stand with your feet about shoulder-width, toes slightly out, and tuck your elbows in.
Go down: Sit down between your knees slowly, with your chest up, until your thighs are level with the floor or lower.
Come up: Push through your whole foot and stand up.
Watch out for: Don't let the dumbbell pull you forward or your heels lift.
# hack
Set up: Stand on the platform with your back flat on the pad and your shoulders under the pads. Put your feet about shoulder-width.
Get ready: Straighten your legs, release the safety handles and tighten your stomach.
Go down: Bend your knees and go down slowly until your thighs are level with the platform or lower.
Come up: Push through your whole foot until your legs are almost straight.
Watch out for: Keep your lower back on the pad and don't lock your knees hard.
# leg_press
Set up: Sit with your back and hips flat on the pads. Put your feet about shoulder-width on the middle of the platform.
Get ready: Push the platform up, release the safety and hold the handles.
Lower: Bend your knees slowly toward your chest as far as your hips stay down.
Press: Push through your whole foot until your legs are almost straight.
Watch out for: Don't let your hips curl off the seat or your knees fall inward.
# leg_ext
Set up: Set the seat so your knees line up with the machine's pivot. Put the roller just above your feet.
Get ready: Sit back against the pad and hold the handles.
Extend: Straighten your legs and squeeze your thighs for a moment.
Lower: Let the roller down slowly until your knees are fully bent.
Watch out for: Don't swing the weight or lift off the seat.
# split_squat
Set up: Stand about two feet in front of a bench and put the top of your back foot on it. Hold a dumbbell in each hand.
Get ready: Put your weight on your front foot and stand tall.
Go down: Bend your front knee and drop straight down slowly until your back knee is close to the floor.
Come up: Push through your front foot and stand up.
Watch out for: Don't push off your back foot. Do both sides.
# lunge
Set up: Stand tall with a dumbbell in each hand, feet hip-width.
Get ready: Tighten your stomach and look ahead.
Step and lower: Take a long step forward and go down until your back knee almost touches the floor.
Come up: Push through your front foot and bring your back foot forward into the next step.
Watch out for: Keep your feet hip-width apart so you don't wobble.
# stepup
Set up: Stand in front of a box at about knee height, with a dumbbell in each hand.
Get ready: Put your whole foot on the box and lean slightly forward.
Step up: Push through the foot on the box until you stand tall on top.
Step down: Go down slowly on the same leg.
Watch out for: Don't jump off your back foot. Do both sides.
# rdl
Set up: Stand tall and hold the bar at your thighs, hands just outside your legs, feet hip-width.
Get ready: Bend your knees slightly, pull your shoulders back and tighten your stomach.
Lower: Push your hips straight back and slide the bar down your legs until the backs of your thighs stretch.
Stand up: Push your hips forward and squeeze your glutes at the top.
Watch out for: Keep your back flat and the bar close. Don't bend your knees more on the way down.
# db_rdl
Set up: Stand tall with a dumbbell in each hand beside your thighs, feet hip-width.
Get ready: Bend your knees slightly, pull your shoulders back and tighten your stomach.
Lower: Push your hips straight back and lower the dumbbells close to your legs until the backs of your thighs stretch.
Stand up: Push your hips forward and squeeze your glutes at the top.
Watch out for: Don't round your back to reach lower.
# lying_curl
Set up: Lie face down with your knees just past the edge of the pad and the roller just above your heels.
Get ready: Hold the handles and press your hips into the pad.
Curl: Bend your knees and bring the roller toward your glutes. Squeeze.
Lower: Let it down slowly until your legs are almost straight.
Watch out for: Don't let your hips lift off the pad.
# seated_curl
Set up: Set the back pad so your knees line up with the machine's pivot. Put your lower legs on the roller and close the thigh pad.
Get ready: Sit tall against the pad and hold the handles.
Curl: Pull your heels down and back under the seat, and squeeze.
Return: Let your legs straighten slowly to a stretch.
Watch out for: Don't let your hips slide forward.
# good_morning
Set up: Rest a light bar across your upper back, not on your neck, and stand with your feet hip-width.
Get ready: Bend your knees slightly and tighten your stomach.
Bend forward: Push your hips back and lean forward slowly with a flat back until the backs of your thighs stretch.
Stand up: Push your hips forward until you stand tall.
Watch out for: Don't round your back. Start much lighter than a squat.
# hip_thrust
Set up: Sit on the floor with your upper back against a bench and a padded bar over your hips. Put your feet flat, about hip-width.
Get ready: Hold the bar, tuck your chin and tighten your stomach.
Lift: Push through your heels and raise your hips until your body is level from knees to shoulders. Squeeze your glutes.
Lower: Let your hips down slowly.
Watch out for: Your shins should be upright at the top. Don't arch your back.
# abduction
Set up: Sit with your back against the pad and the pads on the outside of your knees.
Get ready: Hold the handles and keep your feet on the rests.
Open: Push your knees apart as far as you can and hold for a moment.
Close: Let them come together slowly.
Watch out for: Don't let the weights slam or rock your body.
# adduction
Set up: Sit with your back against the pad and the pads on the inside of your knees. Set a comfortable stretch.
Get ready: Hold the handles and keep your feet on the rests.
Close: Squeeze your knees together and hold for a moment.
Open: Let them go apart slowly until your inner thighs stretch.
Watch out for: Don't force the stretch or let the weights drop.
# stand_calf
Set up: Put your shoulders under the pads and the balls of your feet on the edge of the step.
Get ready: Stand tall with your legs almost straight.
Raise: Push up onto your toes as high as you can and hold for a moment.
Lower: Let your heels down slowly below the step until your calves stretch.
Watch out for: Don't bounce or bend your knees.
# seat_calf
Set up: Sit with the pad just above your knees and the balls of your feet on the edge of the step.
Get ready: Release the safety and sit tall.
Raise: Push up onto your toes as high as you can and hold for a moment.
Lower: Let your heels down slowly until your calves stretch.
Watch out for: Don't bounce at the bottom.
# tib
Set up: Lean your back and hips against a wall with your feet a step or two in front of you.
Get ready: Keep your legs straight and your heels on the floor.
Raise: Pull your toes up toward your shins as high as you can and hold for a moment.
Lower: Let your toes down slowly.
Watch out for: Don't bend your knees. Move your feet closer to the wall to make it easier.
# hang_raise
Set up: Hang from a bar with your hands shoulder-width and your arms straight.
Get ready: Keep your legs together and tighten your stomach.
Raise: Curl your hips up and lift your legs in front of you until they are level with the floor or higher.
Lower: Let them down slowly until you hang straight.
Watch out for: Don't swing. Bend your knees if it's too hard.
# cable_crunch
Set up: Attach a rope to a high pulley and kneel facing it. Hold the rope beside your head.
Get ready: Keep your hips still and tighten your stomach.
Crunch: Round your back and bring your elbows down toward your thighs.
Return: Come up slowly until your stomach stretches.
Watch out for: Don't sit back on your heels or pull with your arms.
# ab_wheel
Set up: Kneel on the floor and hold the wheel under your shoulders with straight arms.
Get ready: Tuck your hips under and tighten your stomach.
Roll out: Roll forward slowly as far as you can without your back dropping.
Roll back: Pull the wheel back with your stomach until it is under your shoulders.
Watch out for: If you feel your lower back, don't go as far.
# pallof
Set up: Set a pulley at chest height and stand side-on to it. Hold the handle at your chest with both hands.
Get ready: Step away from the pulley, stand with your feet shoulder-width and bend your knees slightly.
Press: Push your hands straight out in front of you and hold for a moment.
Return: Bring them back to your chest slowly.
Watch out for: Don't let the cable turn you. Do both sides.
# carry
Set up: Stand between two heavy weights and pick them up with a flat back.
Get ready: Stand tall with your shoulders back and your stomach tight.
Walk: Take short, quick steps and look ahead.
Finish: Stop, then put the weights down with a flat back.
Watch out for: Don't lean to one side or let the weights swing. Log your steps as reps.
# trap_dead
Set up: Stand in the middle of the trap bar with your feet hip-width. Bend down and hold the handles in their middle.
Get ready: Lift your chest, flatten your back and tighten your stomach.
Stand up: Push the floor away until you stand tall.
Lower: Bend your hips and knees together and put the bar down with control.
Watch out for: Don't let your hips shoot up first or your back round.
# power_clean
Set up: Stand with the bar over the middle of your feet and grip it just outside your legs.
Get ready: Lift your chest, flatten your back and keep your arms straight.
Pull: Push the floor away, then jump your hips forward hard once the bar is past your knees, and shrug.
Catch: Drop under the bar and catch it on the front of your shoulders with your elbows high. Stand up.
Watch out for: Don't pull with your arms early. Learn it with a light bar first.
# jump_squat
Set up: Stand with your feet about shoulder-width and your arms free.
Get ready: Tighten your stomach and keep your chest up.
Go down: Bend your hips and knees quickly into a half squat.
Jump: Push off hard and jump as high as you can, then land softly on bent knees.
Watch out for: Reset before each jump, and don't let your knees fall inward.
# box_jump
Set up: Stand about a foot from a sturdy box, feet hip-width.
Get ready: Bend your hips and knees and swing your arms back.
Jump: Swing your arms up, push off hard and land softly with both whole feet on the box.
Finish: Stand up tall, then step down one foot at a time.
Watch out for: Choose a height where you land in a half squat or higher. Don't jump down.
# med_slam
Set up: Stand with your feet shoulder-width and hold the ball in both hands.
Get ready: Lift the ball overhead, stand tall and tighten your stomach.
Slam: Bend your hips and throw the ball down hard, just in front of your feet.
Pick up: Bend your knees, take the ball with a flat back and lift it again.
Watch out for: Use a ball that doesn't bounce back at you.
# kb_swing
Set up: Stand with your feet a bit wider than your hips and the kettlebell a step in front of you.
Get ready: Push your hips back, hold it with both hands and flatten your back.
Swing back: Swing the kettlebell back between your legs, close to your body.
Swing up: Snap your hips forward and let it float up to chest height, with loose arms.
Watch out for: It's not a squat or a front raise. Your hips do the work.
# sled
Set up: Load the sled and hold the posts with straight or slightly bent arms.
Get ready: Lean forward so your body makes a straight line, and tighten your stomach.
Push: Drive one foot into the floor and push the sled forward.
Keep going: Take short, strong steps on the balls of your feet.
Watch out for: Don't round your back or let your hips rise. Log your steps as reps.
# plate_press
Set up: Set the seat so the handles line up with your mid-chest, and load both sides the same.
Get ready: Sit with your back on the pad, your shoulder blades back and your feet flat.
Press: Push the handles forward until your arms are almost straight, and squeeze your chest.
Return: Let them come back slowly until your chest stretches.
Watch out for: Push evenly with both arms and don't let your shoulders roll forward.
# incline_neutral
Set up: Set a bench to about 30 degrees. Lie back with the dumbbells beside your chest, palms facing each other.
Get ready: Pinch your shoulder blades together and press the dumbbells up over your shoulders.
Lower: Bring them down slowly with your elbows close to your body.
Press: Push up until your arms are straight.
Watch out for: Don't let the dumbbells drift toward your feet.
# close_incline
Set up: Set a bench to about 30 degrees. Lie back and grip the bar about shoulder-width.
Get ready: Pinch your shoulder blades together and hold the bar over your upper chest.
Lower: Bring the bar down slowly to your chest with your elbows close to your sides.
Press: Push up until your arms are straight, and squeeze your triceps.
Watch out for: Don't let your elbows flare or your wrists bend back.
# plate_shoulder
Set up: Set the seat so the handles start at about shoulder height, and load both sides the same.
Get ready: Sit with your back on the pad, your feet flat and your stomach tight.
Press: Push up until your arms are almost straight.
Lower: Let the handles down slowly to shoulder height.
Watch out for: Don't arch your back or shrug to finish.
# lateral_machine
Set up: Set the seat so your shoulders line up with the machine's pivots. Put your arms against the pads with your elbows bent.
Get ready: Sit tall and keep your shoulders down.
Raise: Push the pads out and up with your elbows until they reach shoulder height.
Lower: Let them down slowly.
Watch out for: Push with your arms, not your hands, and don't shrug.
# bent_lateral
Set up: Stand tall with a dumbbell in each hand and your elbows bent to about 90 degrees.
Get ready: Keep your elbows by your sides, your palms facing in and your shoulders down.
Raise: Lift your elbows out to the sides until they reach shoulder height.
Lower: Bring them down slowly.
Watch out for: Keep the bend in your elbows the same, and don't swing.
# rope_front
Set up: Attach a rope to a low pulley. Stand facing away with the cable between your legs and hold an end in each hand.
Get ready: Lean very slightly forward and tighten your stomach.
Raise: Lift the rope in front of you to shoulder height with almost straight arms.
Lower: Let it down slowly.
Watch out for: Don't swing your body or shrug.
# rope_pushdown
Set up: Attach a rope to a high pulley. Hold an end in each hand with your palms facing each other.
Get ready: Stand upright and keep your upper arms close to your body.
Push down: Straighten your arms and pull the ends of the rope apart at the bottom. Squeeze your triceps.
Return: Let your hands rise slowly without your elbows moving forward.
Watch out for: Only your forearms should move.
# single_pushdown
Set up: Attach a single handle to a high pulley. Hold it with your palm facing up.
Get ready: Stand upright with your elbow against your side.
Push down: Straighten your arm until your hand is beside your thigh, and squeeze your triceps.
Return: Let your hand rise slowly without your elbow moving.
Watch out for: Keep your wrist straight. This one needs little weight. Do both sides.
# high_row
Set up: Set the seat so your chest is on the pad and you can just reach the handles above you.
Get ready: Hold the handles, keep your chest on the pad and let your arms stretch up.
Pull: Drive your elbows down and back, and squeeze your back.
Return: Let the handles go up slowly until your arms are straight.
Watch out for: Don't lean back to finish the pull.
# chest_tbar
Set up: Set the pad so it supports your chest and your feet are flat on the platform. Hold the handles.
Get ready: Keep your chest on the pad and let your arms hang straight.
Row: Drive your elbows back and squeeze your shoulder blades together.
Lower: Let the weight down slowly until your back stretches.
Watch out for: Don't lift your chest off the pad.
# neutral_pullup
Set up: Hold the parallel handles with your palms facing each other.
Get ready: Hang with straight arms and tighten your stomach.
Pull up: Drive your elbows down to your sides until your chin is over your hands.
Lower: Go down slowly until your arms are straight.
Watch out for: Don't swing or cut the bottom short.
# cable_rear
Set up: Set a pulley at shoulder height and stand side-on to it. Hold the cable in your far hand, across your body.
Get ready: Stand tall with a slight bend in your elbow.
Open: Sweep your arm out and back until it is in line with your shoulders.
Return: Let it come back across your body slowly.
Watch out for: Don't turn your body to help. Do both sides.
# lying_face_pull
Set up: Put a flat bench in front of a high pulley with a rope on it. Lie on your back with your feet toward the pulley and hold an end in each hand.
Get ready: Reach up toward the pulley with straight arms, and keep your head and hips on the bench.
Pull: Bring the rope toward your face with your elbows wide, and pull its ends apart beside your ears.
Return: Let your arms go back up slowly until they are straight.
Watch out for: Keep your lower back on the bench and your shoulders away from your ears.
# spider_curl
Set up: Set a bench to about 45 degrees and lie on it chest down, with a dumbbell in each hand.
Get ready: Let your arms hang straight down, palms facing forward.
Curl: Bend your elbows and bring the dumbbells up without moving your upper arms. Squeeze your biceps.
Lower: Let them down slowly until your arms are straight.
Watch out for: Don't let your elbows swing back or forward.
# cross_hammer
Set up: Stand tall with a dumbbell in each hand, palms facing your body.
Get ready: Tighten your stomach and keep your elbows close to your sides.
Curl: Bring one dumbbell up across your body toward the opposite shoulder, palm facing you.
Lower: Let it down slowly, then do the other arm.
Watch out for: Don't twist your body to lift it.
# belt_squat
Set up: Put the belt around your hips, clip it to the machine and stand on the platform with your feet about shoulder-width.
Get ready: Stand tall, release the safety and hold the handles lightly.
Go down: Bend your knees and sit down slowly, until your thighs are level with the floor or lower.
Come up: Push through your whole foot and stand up.
Watch out for: Don't pull yourself up with your hands.
# sissy
Set up: Stand with your feet hip-width and hold something sturdy with one hand.
Get ready: Lift your heels and make a straight line from your knees to your shoulders.
Go down: Bend your knees forward and lean back slowly, keeping your hips straight.
Come up: Push through the balls of your feet and squeeze your thighs until you stand tall.
Watch out for: Go only as low as your knees feel good.
# single_press
Set up: Sit with your back and hips flat on the pads. Put one foot on the middle of the platform and the other on the floor.
Get ready: Push the platform up, release the safety and hold the handles.
Lower: Bend your knee slowly toward your chest as far as your hips stay down.
Press: Push through your whole foot until your leg is almost straight.
Watch out for: Don't let your hips twist or your knee fall inward. Do both sides.
# single_curl
Set up: Stand facing the machine with your thigh against the pad and the roller just above your heel.
Get ready: Hold the handles and put your weight on your other leg.
Curl: Bend your knee and bring your heel up toward your glutes. Squeeze.
Lower: Let it down slowly until your leg is almost straight.
Watch out for: Don't let your hip bend or your back arch. Do both sides.
# donkey_calf
Set up: Put the balls of your feet on the edge of the step, bend forward at your hips and rest your forearms on the pad.
Get ready: If your machine has a hip pad, set it on your lower back. Keep your legs almost straight.
Raise: Push up onto your toes as high as you can and hold for a moment.
Lower: Let your heels down slowly to a deep stretch.
Watch out for: Don't bounce or bend your knees.
# smith_incline
Set up: Set a bench to about 30 degrees under the bar, so the bar comes down to your upper chest. Grip a little wider than your shoulders.
Get ready: Pinch your shoulder blades together, unhook the bar and straighten your arms.
Lower: Bring the bar down slowly to your upper chest.
Press: Push up until your arms are almost straight.
Watch out for: Set the safety stops, and don't bounce the bar off your chest.
# incline_pullover
Set up: Set a bench to a slight decline of about 15 degrees and hook your feet under the pads. Hold one dumbbell over your chest with both hands under its top end, so it hangs down between your palms.
Get ready: Keep your ribs down and put a slight bend in your elbows.
Lower: Bring the dumbbell back past your head in an arc, slowly, until your lats stretch and it is close to the floor.
Pull: Bring it back over your chest in the same curve.
Watch out for: Hold the dumbbell firmly with your thumbs around the handle, and don't bend your elbows more on the way down.
# arnold_press
Set up: Sit against an upright bench and hold the dumbbells in front of your shoulders, palms facing you.
Get ready: Tighten your stomach and keep your feet flat.
Press: Open your elbows and turn your palms forward as you push up, until your arms are almost straight.
Lower: Turn your palms back toward you as you bring the dumbbells down slowly.
Watch out for: Move smoothly, and don't arch your back.
# arm_pushdown
Set up: Attach a single handle to a high pulley. Hold it with your palm facing down.
Get ready: Stand upright with your elbow against your side and your shoulders square.
Push down: Straighten your arm until your hand is beside your thigh, and squeeze your triceps.
Return: Let your hand rise slowly without your elbow moving.
Watch out for: Don't lean into it. Do both sides.
`;

export const HOW = new Map(TEXT.trim().slice(2).split("\n# ").map((part) => {
  const [id, ...steps] = part.split("\n");
  return [id, steps.join("\n")] as [string, string];
}));

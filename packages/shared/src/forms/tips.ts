/**
 * What people often miss, and a trick that fixes it, per exercise.
 *
 * Written in our own words from widely taught coaching cues. Each one points
 * at a part of the body so it can be numbered on the picture. They're things
 * to try, not rules, and none of them promises a result.
 */

export const BODY_PARTS = ["head", "neck", "shoulders", "elbows", "hands", "back", "core", "hips", "knees", "ankles", "heels", "toes"] as const;
export type BodyPart = (typeof BODY_PARTS)[number];

type Tip = readonly [at: BodyPart, miss: string, trick: string];

export const FORM_TIPS: Readonly<Record<string, readonly Tip[]>> = {
  squat: [
    ["heels", "Weight rolls onto the toes and the heels peel up.", "Keep three points down: heel, big toe, little toe. If your heels still lift, try them on a thin book."],
    ["knees", "Knees drift inward on the way up.", "Think about spreading the floor apart with your feet."],
    ["hips", "Bending the knees first, so you tip forward.", "Put a low chair behind you and reach for it with your hips."],
  ],
  "back-squat": [
    ["back", "Bracing only once the bar is already moving.", "Big breath into your belly before each rep, as if someone's about to poke it."],
    ["hips", "Hips rise faster than the chest.", "Push your upper back into the bar as you drive up."],
    ["heels", "Soft, squashy shoes under a heavy bar.", "Try flat, firm shoes and grip the floor with your toes."],
  ],
  "goblet-squat": [
    ["hands", "The weight drifts away from the body.", "Keep it touching your breastbone the whole way."],
    ["elbows", "Stopping high because the knees get in the way.", "Let your elbows slide down the inside of your knees."],
    ["heels", "Heels lifting at the bottom.", "Turn your toes out slightly more and press through the whole foot."],
  ],
  "split-squat": [
    ["toes", "Feet in one line, so you wobble.", "Stand on train tracks, one foot on each rail."],
    ["knees", "Pushing forward instead of down.", "Aim the back knee straight at the floor, like a lift going down."],
    ["hips", "Hips tip forward and the lower back arches.", "Lightly squeeze the glute of the back leg."],
  ],
  "reverse-lunge": [
    ["toes", "Stepping straight behind, as if on a tightrope.", "Step back and slightly out, keeping hip width."],
    ["heels", "Pushing off the back foot to get up.", "Keep most of your weight in the front heel and middle of the foot."],
    ["back", "Folding over the front leg.", "A small lean is fine. Keep head, ribs and hips moving as one piece."],
  ],
  "side-lunge": [
    ["hips", "Dropping down instead of sitting back.", "Reach your hip toward the wall behind you."],
    ["toes", "The straight leg's foot rolls onto its edge.", "Press the whole sole flat, big toe included."],
    ["knees", "The bending knee falls inside the foot.", "Point it over your second toe."],
  ],
  "step-up": [
    ["toes", "Bouncing off the floor foot.", "Lift the toes of your bottom foot before you push."],
    ["heels", "Only half the foot on the step.", "Get the heel on too, then drive through it."],
    ["knees", "Dropping back down fast.", "Count three on the way down. That's half the exercise."],
  ],
  "wall-sit": [
    ["hands", "Hands pressing on the thighs.", "Cross your arms or rest them on the wall."],
    ["back", "The lower back drifts off the wall.", "Press your ribs back as if flattening your shirt against it."],
    ["neck", "Holding your breath.", "Breathe out longer than you breathe in."],
  ],
  "calf-raise": [
    ["ankles", "Ankles roll outward at the top.", "Push up through the big toe."],
    ["heels", "Bouncing through the bottom.", "Pause one second at the top and the bottom."],
    ["toes", "Short range on flat ground.", "Stand on the edge of a step and let the heels sink first."],
  ],
  deadlift: [
    ["shoulders", "Yanking the bar off the floor.", "Pull the slack out until the bar clicks, then push the floor away."],
    ["hands", "The bar drifts forward off the legs.", "Squeeze your armpits shut, as if holding a newspaper under each."],
    ["hips", "Leaning back at the top.", "Finish by standing tall and squeezing your glutes. Nothing more."],
  ],
  "romanian-deadlift": [
    ["hips", "Bending over instead of hinging.", "Stand a step from a wall and touch it with your bottom."],
    ["hands", "Weights drift forward.", "Paint your legs with them, all the way down and up."],
    ["knees", "Going lower by bending the knees.", "Stop when your hips can't go further back. Often that's just below the knee."],
  ],
  "single-leg-deadlift": [
    ["hips", "The hip of the lifted leg opens to the side.", "Point that foot's toes at the floor."],
    ["toes", "The standing foot goes loose.", "Grip the floor with your toes and look at one spot ahead of you."],
    ["hands", "Losing balance before the muscles get tired.", "Keep two fingers on a wall. It still counts."],
  ],
  "kettlebell-swing": [
    ["shoulders", "Lifting the bell with the arms.", "Your arms are ropes. The hips snap and the bell floats."],
    ["hips", "Squatting it.", "Let the bell come close to your hips before you fold, then hinge."],
    ["core", "Leaning back at the top.", "Finish like a standing plank."],
  ],
  "glute-bridge": [
    ["core", "Lifting by arching the lower back.", "Tuck your hips first, as if pulling your zip toward your chin, then lift."],
    ["heels", "Feet too far away, so the hamstrings cramp.", "At the top your shins should be upright. Shuffle until they are."],
    ["knees", "Knees fall outward or inward.", "Hold a cushion between them, or a band around them."],
  ],
  "hip-thrust": [
    ["head", "Looking at the ceiling and arching.", "Keep your chin tucked and eyes forward the whole time."],
    ["knees", "Feet too close or too far.", "Shins upright at the top. Adjust before adding weight."],
    ["hips", "Rushing the top.", "Pause for one second with your glutes tight."],
  ],
  "good-morning": [
    ["hips", "Bowing from the waist.", "Push your bottom back as if closing a car door with it."],
    ["neck", "Cranking the head up to look forward.", "Let your eyes travel down to the floor ahead of you."],
    ["knees", "Locking the knees.", "Keep a soft bend and don't change it."],
  ],
  "push-up": [
    ["elbows", "Elbows flared straight out like a T.", "From above, make an arrow with your arms, not a T."],
    ["hips", "Hips sag when you get tired.", "Squeeze your glutes before you start and keep them on."],
    ["hands", "Loose hands and sore wrists.", "Screw your palms into the floor, fingers spread. Hold dumbbells if your wrists complain."],
  ],
  "knee-push-up": [
    ["hips", "Folding at the hips.", "Keep one straight line from knees to head."],
    ["hands", "Hands up by the face.", "Set them level with the middle of your chest."],
    ["elbows", "Dropping quickly.", "Lower for three seconds. That's what builds the full one."],
  ],
  "bench-press": [
    ["shoulders", "Shoulders roll forward off the bench.", "Pinch your shoulder blades together and keep them there."],
    ["hands", "Wrists bent back.", "Let the bar sit low in your palm, over the forearm bone."],
    ["toes", "Feet dancing about.", "Plant your feet and push the floor gently away."],
  ],
  "overhead-press": [
    ["core", "Leaning back as it gets heavy.", "Squeeze your glutes and pull your ribs down before every press."],
    ["head", "Pressing around the face in a curve.", "Move your head back a touch, then through once the weight passes."],
    ["hands", "Wrists folding back.", "Knuckles to the ceiling."],
  ],
  "lateral-raise": [
    ["shoulders", "Shrugging the weight up.", "Reach your hands toward the side walls, not the ceiling."],
    ["hands", "Arms dead level with the body.", "Let your arms come slightly forward. It's often kinder on the shoulders."],
    ["core", "Swinging to start.", "Try half the weight and pause at the top."],
  ],
  "triceps-dip": [
    ["hips", "Hips drift away from the bench.", "Let your back brush the edge."],
    ["shoulders", "Shoulders creep up to the ears.", "Push the bench down before you bend."],
    ["elbows", "Going as deep as possible.", "Stop when your upper arms are level."],
  ],
  "pike-push-up": [
    ["head", "Lowering straight down between the hands.", "Aim your head in front of them, so hands and head make a triangle."],
    ["hips", "Hips sink into a normal push-up.", "Walk your feet closer until your hips are the highest point."],
    ["heels", "Tight legs pulling you out of shape.", "Stay on your toes and bend your knees a little."],
  ],
  "pull-up": [
    ["shoulders", "Starting by bending the arms.", "First pull your shoulders down away from your ears, then pull."],
    ["elbows", "Thinking about the hands.", "Drive your elbows down to your back pockets."],
    ["core", "Legs swinging.", "Ribs down, legs a little in front, like a shallow banana."],
  ],
  "bent-over-row": [
    ["back", "Standing up a bit more each rep.", "Pick a spot on the floor and keep your nose over it."],
    ["elbows", "Pulling up to the chest with the hands.", "Pull your elbows toward your hips."],
    ["knees", "Straight legs, strained lower back.", "Bend your knees softly and push your hips back."],
  ],
  "one-arm-row": [
    ["shoulders", "Twisting open to get the weight higher.", "Pretend there's a cup of tea on your back."],
    ["elbows", "Pulling straight up.", "Pull in an arc toward your hip, like starting a mower slowly."],
    ["hands", "Squeezing the handle hard.", "Hold it with hooks for fingers and let the back do the work."],
  ],
  "biceps-curl": [
    ["elbows", "Elbows slide forward.", "Stand with your back on a wall and keep your elbows touching it."],
    ["hands", "Dropping the weight.", "Take three seconds to lower."],
    ["hips", "Hips helping.", "Squeeze your glutes, or curl sitting down."],
  ],
  "lat-pulldown": [
    ["shoulders", "Shrugged shoulders at the top.", "Pull your shoulders down first, then bend your arms."],
    ["back", "Leaning back into a row.", "Lean a touch, then stay there."],
    ["elbows", "Pulling with the hands.", "Elbows to your back pockets."],
  ],
  "face-pull": [
    ["elbows", "Elbows drop and it becomes a row.", "Keep them as high as your shoulders."],
    ["hands", "Stopping at the chin.", "Finish with your thumbs pointing behind you."],
    ["core", "Leaning back.", "Stagger your feet and use less weight."],
  ],
  superman: [
    ["neck", "Lifting the chin.", "Look at the floor just ahead of your nose."],
    ["hands", "Lifting as high as possible.", "Reach long instead of high."],
    ["hips", "Pinching in the lower back.", "Press your hip bones down and squeeze your glutes first."],
  ],
  plank: [
    ["hips", "Hips sag, then you just hang there.", "Tuck your hips under, as if shortening the distance from belt to ribs."],
    ["elbows", "Passive arms.", "Pull your elbows toward your toes without moving them. It gets harder at once."],
    ["neck", "Looking forward.", "Look between your hands. Breathe."],
  ],
  "side-plank": [
    ["shoulders", "Sinking into the bottom shoulder.", "Push the floor away."],
    ["hips", "Hips drift back.", "Press your hips gently forward, as if between two panes of glass."],
    ["toes", "Wobbly, stacked feet.", "Put the top foot in front."],
  ],
  "dead-bug": [
    ["back", "The lower back lifts as the leg lowers.", "Slide a hand under your back. If the gap opens, go less far."],
    ["core", "Holding your breath.", "Blow all the air out as you reach."],
    ["knees", "Rushing.", "Touch, pause, return. Slow is the whole point."],
  ],
  "bird-dog": [
    ["hips", "Hips tip as the leg lifts.", "Balance a book on your lower back."],
    ["heels", "Lifting the leg high.", "Push your heel at the wall behind you."],
    ["neck", "Looking up.", "Keep your eyes on the floor between your hands."],
  ],
  crunch: [
    ["neck", "Pulling the head with the hands.", "Imagine an orange between chin and chest."],
    ["core", "Sitting all the way up.", "Bring your ribs toward your hips and stop there."],
    ["shoulders", "Dropping back.", "Lower one bone at a time."],
  ],
  "mountain-climber": [
    ["hips", "Hips climb as you speed up.", "Slow down until they stay level."],
    ["shoulders", "Shoulders drift behind the hands.", "Keep them stacked over your wrists."],
    ["toes", "Loud, heavy feet.", "Land quietly."],
  ],
  "russian-twist": [
    ["shoulders", "Only the arms move.", "Keep your hands in front of your breastbone and turn that."],
    ["back", "Slumping.", "Grow tall first. Lean back only as far as you stay long."],
    ["heels", "Lifting the feet too soon.", "Leave your heels down until the turn feels steady."],
  ],
  "leg-raise": [
    ["back", "The lower back pops off the floor.", "Put your hands under your bottom, and lower only until it starts to lift."],
    ["knees", "Straight legs at any cost.", "Bend your knees a little. It's still a leg raise."],
    ["heels", "Letting the legs drop.", "Count four on the way down."],
  ],
  "hamstring-stretch": [
    ["back", "Rounding to reach the toes.", "Aim your chest forward, not your head down."],
    ["hips", "Tucking the hips under.", "Tip your hips forward as if pouring water from a bowl."],
    ["knees", "Locking the knee.", "Keep a soft bend. You'll feel it in the muscle, not behind the knee."],
  ],
  "hip-flexor-stretch": [
    ["hips", "Lunging far forward and arching.", "Squeeze the glute of the back leg and tuck. Move less, feel more."],
    ["knees", "A sore knee on a hard floor.", "Fold a towel under it."],
    ["core", "Ribs flaring up.", "Breathe out and let them drop."],
  ],
  "cat-cow": [
    ["back", "Only the lower back moves.", "Start at your tailbone and let the wave reach your head last."],
    ["elbows", "Bending the arms.", "Keep them long and push the floor away."],
    ["neck", "Rushing.", "One breath in, one breath out, one round."],
  ],
  "world-s-greatest-stretch": [
    ["knees", "The back leg goes soft.", "Push your back heel away."],
    ["shoulders", "Only the arm lifts.", "Follow your hand with your eyes and turn your chest."],
    ["heels", "The front heel lifts.", "Step your foot a little further forward."],
  ],
  "chest-stretch": [
    ["shoulders", "The shoulder rolls forward.", "Set it back and down before you turn."],
    ["elbows", "Pushing hard.", "Turn your feet away instead of leaning in."],
    ["core", "Arching to get further.", "Keep your ribs over your hips."],
  ],
  "child-s-pose": [
    ["hips", "Hips hovering.", "Put a pillow between your heels and bottom."],
    ["knees", "Knees squeezed together.", "Let them go wide so your belly has room."],
    ["neck", "The head hanging.", "Rest your forehead on your hands."],
  ],
  "downward-dog": [
    ["heels", "Forcing the heels down.", "Bend your knees, lift your hips, and let the heels follow on their own time."],
    ["hands", "Weight dumped into the wrists.", "Press through the base of your first finger and thumb."],
    ["shoulders", "Shoulders by the ears.", "Turn your upper arms outward and give your neck space."],
  ],
  "warrior-2": [
    ["knees", "The front knee falls inward.", "Point it at your second toe."],
    ["shoulders", "Leaning over the front leg.", "Reach back as hard as you reach forward."],
    ["heels", "The back foot rolls.", "Press its outer edge down."],
  ],
  "tree-pose": [
    ["toes", "Eyes wandering.", "Pick one still spot and look at it."],
    ["knees", "Foot pressed on the side of the knee.", "Calf or thigh, never the joint. Toes on the floor counts."],
    ["hips", "Sinking into the standing hip.", "Press your foot and leg into each other."],
  ],
  cobra: [
    ["hands", "Pushing up with the arms.", "Lift your hands off for a second. That's how high your back can go today."],
    ["shoulders", "Shoulders up by the ears.", "Pull your chest forward, between your arms."],
    ["toes", "Loose legs.", "Press the tops of your feet down."],
  ],
  "chair-pose": [
    ["toes", "Weight in the toes.", "You should be able to wiggle them."],
    ["core", "Arching as the arms lift.", "Draw your ribs down, then reach."],
    ["hips", "Barely bending.", "Reach back for a seat that's slightly too far away."],
  ],
  triangle: [
    ["hands", "Reaching for the floor.", "Rest your hand on your shin or a stack of books."],
    ["hips", "Bending sideways from the waist.", "Reach forward first, then down."],
    ["knees", "Locking the front knee.", "Soften it and lift the kneecap."],
  ],
  running: [
    ["toes", "Reaching the foot out in front.", "Take slightly shorter, quicker steps."],
    ["hands", "Clenched fists, tight shoulders.", "Hold an imaginary crisp in each hand without breaking it."],
    ["head", "Looking at your feet.", "Look about twenty steps ahead."],
  ],
  "jumping-jack": [
    ["knees", "Landing stiff.", "Land quietly with soft knees."],
    ["hands", "Arms stop halfway.", "Touch your fingertips above your head."],
    ["toes", "Landing flat and heavy.", "Ball of the foot first, then the heel."],
  ],
  burpee: [
    ["hips", "Hips sag as you kick back.", "Brace before your feet leave the floor, or step back one at a time."],
    ["hands", "Hands too far from the feet.", "Plant them right in front of your toes."],
    ["heels", "Jumping up from the toes.", "Get your feet flat before you stand."],
  ],
  "high-knees": [
    ["back", "Leaning back to lift the knees.", "Hold your hands at hip height and bring your knees to them."],
    ["toes", "Slapping the floor.", "Stay light on the balls of your feet."],
    ["elbows", "Forgetting the arms.", "Drive your elbows back. The legs follow."],
  ],
  "box-jump": [
    ["knees", "Landing in a deep crouch.", "Use a lower box until you land the way you took off."],
    ["heels", "Landing on the edge.", "Whole foot on, quietly."],
    ["toes", "Jumping back down.", "Step down. Save your legs for the jump."],
  ],
};

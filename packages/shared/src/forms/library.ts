/**
 * The form library: common exercises and what good form looks like on camera.
 *
 * Written in our own words from widely agreed coaching points, not copied from
 * any one source. Every check is something a phone camera can see from the
 * given side. `start` and `end` describe the two poses for the avatar, so they
 * spell out joint positions: an image model will otherwise draw a vague crouch.
 */

import type { ExerciseForm, FormGroup } from "./index.js";
import { FORM_TIPS } from "./tips.js";

type Checks = readonly (readonly [name: string, good: string])[];

interface Entry {
  gear?: string;
  view?: "side" | "front";
  hold?: boolean;
  aka?: readonly string[];
  checks: Checks;
  steps: readonly string[];
  avoid: string;
  start: string;
  end: string;
}

const idOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function group(id: FormGroup, entries: Record<string, Entry>): ExerciseForm[] {
  return Object.entries(entries).map(([name, e]) => ({
    id: idOf(name),
    name,
    group: id,
    gear: e.gear ?? "No equipment",
    view: e.view ?? "side",
    hold: e.hold ?? false,
    aka: [...(e.aka ?? [])],
    checks: e.checks.map(([check, good]) => ({ name: check, good })),
    steps: [...e.steps],
    avoid: e.avoid,
    tips: (FORM_TIPS[idOf(name)] ?? []).map(([at, miss, trick]) => ({ at, miss, trick })),
    start: e.start,
    end: e.end,
  }));
}

export const FORM_LIBRARY: readonly ExerciseForm[] = [
  ...group("legs", {
    Squat: {
      aka: ["air squat", "bodyweight squat"],
      checks: [["Depth", "thighs close to level with the floor"], ["Knees", "in line with the toes, not falling inward"], ["Back", "long and flat, chest up"], ["Heels", "flat on the floor"]],
      steps: ["Feet about shoulder width, toes turned out a little.", "Sit down and back as if to a low chair.", "Press the whole foot into the floor and stand tall."],
      avoid: "Letting the knees fall in on the way up.",
      start: "seen from the side, standing tall with feet shoulder width apart and arms held straight out in front",
      end: "seen from the side, at the bottom of a bodyweight squat: hips at knee height, thighs level with the floor, heels flat, chest up, back straight, arms straight out in front",
    },
    "Back squat": {
      gear: "Barbell", aka: ["barbell squat"],
      checks: [["Depth", "hip crease near knee height"], ["Knees", "tracking over the toes"], ["Back", "braced, no rounding"], ["Bar path", "straight up and down over mid-foot"]],
      steps: ["Set the bar on your upper back, not your neck.", "Breathe in, brace, and sit down between your hips.", "Drive up evenly and breathe out near the top."],
      avoid: "Hips shooting up first so the chest drops.",
      start: "seen from the side, standing tall with a loaded barbell across the upper back, hands gripping the bar",
      end: "seen from the side, at the bottom of a barbell back squat: thighs level with the floor, barbell across the upper back over the middle of the feet, heels flat, back straight",
    },
    "Goblet squat": {
      gear: "Dumbbell or kettlebell", aka: ["kettlebell squat", "dumbbell squat"],
      checks: [["Depth", "elbows reach the inside of the knees"], ["Torso", "upright"], ["Weight", "held close to the chest"], ["Heels", "flat"]],
      steps: ["Hold the weight against your chest.", "Sit down between your knees.", "Stand up without letting the weight drift forward."],
      avoid: "Letting the weight pull your chest down.",
      start: "seen from the side, standing tall holding one dumbbell vertically against the chest with both hands",
      end: "seen from the side, at the bottom of a goblet squat: thighs level with the floor, one dumbbell held vertically against the chest, torso upright, heels flat",
    },
    "Split squat": {
      aka: ["static lunge", "bulgarian split squat"],
      checks: [["Front knee", "over the mid-foot"], ["Torso", "tall, or leaning slightly"], ["Back knee", "drops straight down"], ["Balance", "hips level"]],
      steps: ["Take a long step and stay there.", "Lower the back knee straight toward the floor.", "Push through the front foot to rise."],
      avoid: "A stance so short the front heel lifts.",
      start: "seen from the side, standing tall in a long split stance, one foot well in front of the other, hands on hips",
      end: "seen from the side, at the bottom of a split squat: front thigh level with the floor, both knees bent about 90 degrees, back knee just above the floor, torso upright, hands on hips",
    },
    "Reverse lunge": {
      aka: ["lunge", "step back lunge", "walking lunge", "forward lunge"],
      checks: [["Front knee", "stacked over the foot"], ["Torso", "tall"], ["Depth", "back knee near the floor"], ["Push", "through the front heel"]],
      steps: ["Stand tall, then step one foot straight back.", "Lower until both knees are well bent.", "Push through the front foot to stand."],
      avoid: "Stepping onto a tightrope. Keep your feet hip width apart.",
      start: "seen from the side, standing tall with feet together and hands on hips",
      end: "seen from the side, in a deep lunge: front thigh level with the floor, front foot flat, back knee just above the floor, torso upright, hands on hips",
    },
    "Side lunge": {
      view: "front", aka: ["lateral lunge", "cossack"],
      checks: [["Working knee", "in line with the toes"], ["Straight leg", "fully long"], ["Hips", "sitting back"], ["Feet", "both flat"]],
      steps: ["Step wide to one side.", "Sit back into that hip and keep the other leg straight.", "Push back to the middle."],
      avoid: "Dropping straight down instead of sitting back.",
      start: "seen from the front, standing tall with feet together and hands clasped at the chest",
      end: "seen from the front, in a deep side lunge: one leg bent with the hip sitting back, the other leg completely straight out to the side, both feet flat, hands clasped at the chest",
    },
    "Step-up": {
      gear: "Bench or box", aka: ["box step up"],
      checks: [["Foot", "whole foot on the box"], ["Knee", "in line with the toes"], ["Torso", "tall"], ["Lower", "slow and controlled"]],
      steps: ["Put one whole foot on the box.", "Stand up using that leg.", "Lower yourself slowly."],
      avoid: "Bouncing off the back foot.",
      start: "seen from the side, with one whole foot placed on a low box and the other foot on the floor, about to step up",
      end: "seen from the side, standing tall on top of the low box on one straight leg, the other knee lifted to hip height",
    },
    "Wall sit": {
      hold: true,
      checks: [["Thighs", "level with the floor"], ["Knees", "above the ankles"], ["Back", "flat on the wall"], ["Hands", "off the thighs"]],
      steps: ["Lean on a wall and walk your feet out.", "Slide down until your thighs are level.", "Hold and keep breathing."],
      avoid: "Pushing on your legs with your hands.",
      start: "seen from the side, standing with the back flat against a plain wall and feet a step in front of the wall",
      end: "seen from the side, in a wall sit: back flat against a plain wall, thighs level with the floor, knees bent 90 degrees above the ankles, arms hanging by the sides",
    },
    "Calf raise": {
      aka: ["heel raise"],
      checks: [["Height", "right up onto the toes"], ["Ankles", "straight, not rolling out"], ["Knees", "straight"], ["Lower", "slow"]],
      steps: ["Stand tall with a hand on a wall if you like.", "Rise as high as you can.", "Pause, then lower slowly."],
      avoid: "Bouncing through short reps.",
      start: "seen from the side, standing tall with both feet flat on the floor and one hand lightly on a wall",
      end: "seen from the side, standing as high as possible on the balls of the feet with heels well off the floor, legs straight, one hand lightly on a wall",
    },
  }),

  ...group("hinge", {
    Deadlift: {
      gear: "Barbell", aka: ["conventional deadlift", "barbell deadlift"],
      checks: [["Back", "flat from hips to head"], ["Bar path", "close to the legs"], ["Hips and shoulders", "rising together"], ["Lockout", "standing tall, not leaning back"]],
      steps: ["Bar over mid-foot, shins close to it.", "Brace, then push the floor away.", "Finish tall and lower it the same way."],
      avoid: "Rounding your lower back. Drop the weight if it starts.",
      start: "seen from the side, at the start of a barbell deadlift: hips pushed back above knee height, knees bent, back completely flat, straight arms holding a loaded barbell on the floor against the shins",
      end: "seen from the side, standing fully upright holding a loaded barbell against the thighs with straight arms",
    },
    "Romanian deadlift": {
      gear: "Barbell or dumbbells", aka: ["rdl", "stiff leg deadlift", "dumbbell deadlift"],
      checks: [["Hips", "pushed far back"], ["Back", "flat"], ["Knees", "softly bent and still"], ["Weight", "close to the legs"]],
      steps: ["Start standing with the weight.", "Push your hips back until your hamstrings pull tight.", "Drive your hips forward to stand."],
      avoid: "Turning it into a squat by bending the knees.",
      start: "seen from the side, standing tall holding two dumbbells in front of the thighs",
      end: "seen from the side, hinged at the hips: hips far back, knees slightly bent, back completely flat and nearly level with the floor, two dumbbells hanging close to the shins",
    },
    "Single-leg deadlift": {
      aka: ["single leg rdl"],
      checks: [["Hips", "level and facing the floor"], ["Back", "flat"], ["Standing knee", "softly bent"], ["Back leg", "long, in line with the body"]],
      steps: ["Stand on one foot.", "Tip forward as the other leg reaches behind you.", "Squeeze your glute to stand back up."],
      avoid: "Opening your hip out to the side.",
      start: "seen from the side, standing tall balanced on one leg with the other foot just off the floor",
      end: "seen from the side, in a single-leg deadlift: balanced on one slightly bent leg, torso and the other leg forming one straight line level with the floor, arms hanging down",
    },
    "Kettlebell swing": {
      gear: "Kettlebell", aka: ["kb swing"],
      checks: [["Hinge", "hips back, not a squat"], ["Back", "flat"], ["Finish", "tall with glutes tight"], ["Arms", "relaxed, bell floats to the chest"]],
      steps: ["Hike the bell back between your legs.", "Snap your hips forward.", "Let it float, then hinge again."],
      avoid: "Lifting the bell with your arms.",
      start: "seen from the side, hinged at the hips with a flat back, a kettlebell swung back between the legs, held with both hands",
      end: "seen from the side, standing fully upright with a kettlebell held by both hands straight out at chest height",
    },
    "Glute bridge": {
      aka: ["hip bridge", "bridge"],
      checks: [["Hips", "in line with knees and shoulders"], ["Shins", "upright"], ["Ribs", "down, no arched back"], ["Heels", "pressing down"]],
      steps: ["Lie on your back with knees bent.", "Press your heels down and lift your hips.", "Pause, then lower slowly."],
      avoid: "Arching your back to get higher.",
      start: "seen from the side, lying on the back on a mat with knees bent, feet flat, arms by the sides and hips on the floor",
      end: "seen from the side, in a glute bridge on a mat: shoulders on the floor, feet flat, hips lifted so shoulders, hips and knees form one straight line",
    },
    "Hip thrust": {
      gear: "Bench and weight", aka: ["barbell hip thrust"],
      checks: [["Top", "hips level with the shoulders"], ["Shins", "upright at the top"], ["Chin", "tucked"], ["Ribs", "down"]],
      steps: ["Rest your shoulder blades on the bench.", "Drive your hips up until they're level.", "Lower with control."],
      avoid: "Finishing with an arched back.",
      start: "seen from the side, sitting on the floor with shoulder blades against a bench, knees bent, feet flat, a barbell across the hips",
      end: "seen from the side, at the top of a hip thrust: shoulder blades on a bench, torso level with the floor, knees bent 90 degrees, barbell across the hips",
    },
    "Good morning": {
      checks: [["Hips", "pushed back"], ["Back", "flat"], ["Knees", "softly bent"], ["Neck", "in line with the spine"]],
      steps: ["Stand with hands behind your head.", "Push your hips back and tip forward.", "Squeeze your glutes to stand."],
      avoid: "Going lower than you can with a flat back.",
      start: "seen from the side, standing tall with hands behind the head and elbows wide",
      end: "seen from the side, hinged at the hips with hands behind the head, knees slightly bent, back completely flat and nearly level with the floor",
    },
  }),

  ...group("push", {
    "Push-up": {
      aka: ["press up", "pushup", "press-up"],
      checks: [["Body line", "straight from head to heels"], ["Elbows", "about 45 degrees from the body"], ["Depth", "chest close to the floor"], ["Hands", "under the shoulders"]],
      steps: ["Set up in a straight line.", "Lower your chest between your hands.", "Push the floor away in one piece."],
      avoid: "Hips sagging or lifting first.",
      start: "seen from the side, at the top of a push-up: arms straight, hands under shoulders, body in one straight line from head to heels, on the toes",
      end: "seen from the side, at the bottom of a push-up: chest just above the floor, elbows bent and close to the body, body in one straight line from head to heels, on the toes",
    },
    "Knee push-up": {
      aka: ["beginner push up", "modified push up"],
      checks: [["Body line", "straight from head to knees"], ["Elbows", "about 45 degrees"], ["Depth", "chest close to the floor"]],
      steps: ["Knees down, hips forward.", "Lower your chest with control.", "Push back up in one piece."],
      avoid: "Leaving your hips behind.",
      start: "seen from the side, at the top of a kneeling push-up on a mat: knees on the mat, arms straight, straight line from head to knees",
      end: "seen from the side, at the bottom of a kneeling push-up on a mat: knees on the mat, chest just above the floor, elbows bent, straight line from head to knees",
    },
    "Bench press": {
      gear: "Barbell and bench", aka: ["barbell bench", "flat bench", "dumbbell bench press", "chest press"],
      checks: [["Wrists", "stacked over the elbows"], ["Elbows", "not flared straight out"], ["Feet", "planted"], ["Bar path", "lower chest to above the shoulders"]],
      steps: ["Feet flat, shoulder blades squeezed together.", "Lower the bar to your lower chest.", "Press up and slightly back."],
      avoid: "Going heavy without a spotter.",
      start: "seen from the side, lying on a flat bench with feet flat on the floor, holding a barbell above the chest with straight arms",
      end: "seen from the side, lying on a flat bench with feet flat on the floor, barbell lowered to the lower chest, elbows bent, wrists straight",
    },
    "Overhead press": {
      gear: "Dumbbells or barbell", view: "front", aka: ["shoulder press", "military press", "dumbbell press"],
      checks: [["Finish", "arms straight, by the ears"], ["Ribs", "down, no leaning back"], ["Wrists", "straight"], ["Even", "both sides rise together"]],
      steps: ["Start with the weights at your shoulders.", "Squeeze your glutes and press overhead.", "Lower with control."],
      avoid: "Arching your back to finish.",
      start: "seen from the front, standing tall holding two dumbbells at shoulder height with elbows bent, palms facing forward",
      end: "seen from the front, standing tall holding two dumbbells directly overhead with both arms straight",
    },
    "Lateral raise": {
      gear: "Dumbbells", view: "front", aka: ["side raise", "shoulder raise"],
      checks: [["Height", "hands at shoulder level"], ["Elbows", "softly bent"], ["Shoulders", "away from the ears"], ["Torso", "still, no swinging"]],
      steps: ["Dumbbells by your sides.", "Raise them out to shoulder height.", "Lower slowly."],
      avoid: "Swinging a weight that's too heavy.",
      start: "seen from the front, standing tall holding two light dumbbells by the sides with arms straight",
      end: "seen from the front, standing tall with both arms raised straight out to the sides at shoulder height, a light dumbbell in each hand",
    },
    "Triceps dip": {
      gear: "Bench or chair", aka: ["bench dip", "dip", "chair dip"],
      checks: [["Shoulders", "down, away from the ears"], ["Elbows", "pointing back"], ["Depth", "upper arms no lower than level"], ["Hips", "close to the bench"]],
      steps: ["Hands on the edge, hips just in front.", "Bend your elbows straight back.", "Press up until your arms are straight."],
      avoid: "Dropping too deep, which strains the shoulders.",
      start: "seen from the side, hands behind on the edge of a bench, arms straight, hips just in front of the bench, knees bent, feet flat",
      end: "seen from the side, in a bench dip: hands behind on the edge of a bench, elbows bent 90 degrees pointing back, hips lowered just in front of the bench, feet flat",
    },
    "Pike push-up": {
      checks: [["Hips", "high"], ["Head", "lowers in front of the hands"], ["Elbows", "not flaring wide"], ["Back", "long"]],
      steps: ["Make an upside-down V.", "Lower the top of your head toward the floor.", "Press back up."],
      avoid: "Letting it turn into a normal push-up.",
      start: "seen from the side, in an upside-down V: hands and feet on the floor, arms and legs straight, hips high",
      end: "seen from the side, at the bottom of a pike push-up: upside-down V with hips high, elbows bent, top of the head just above the floor in front of the hands",
    },
  }),

  ...group("pull", {
    "Pull-up": {
      gear: "Pull-up bar", aka: ["chin up", "chin-up", "pullup"],
      checks: [["Start", "arms fully straight"], ["Top", "chin over the bar"], ["Body", "still, no kicking"], ["Shoulders", "pulled down first"]],
      steps: ["Hang with straight arms.", "Pull your shoulders down, then your elbows.", "Lower all the way."],
      avoid: "Half reps that skip the bottom.",
      start: "hanging from a pull-up bar with both arms completely straight, feet off the floor",
      end: "at the top of a pull-up: chin above the bar, elbows bent and pulled down to the sides, feet off the floor",
    },
    "Bent-over row": {
      gear: "Barbell or dumbbells", aka: ["barbell row", "dumbbell row", "row"],
      checks: [["Back", "flat and still"], ["Elbows", "drive back past the body"], ["Torso", "stays tipped forward"], ["Neck", "in line with the spine"]],
      steps: ["Hinge forward with a flat back.", "Pull the weight to your lower ribs.", "Lower until your arms are straight."],
      avoid: "Standing up to heave the weight.",
      start: "seen from the side, hinged forward at the hips with a flat back, knees slightly bent, two dumbbells hanging with straight arms",
      end: "seen from the side, hinged forward at the hips with a flat back, two dumbbells pulled up to the lower ribs, elbows behind the body",
    },
    "One-arm row": {
      gear: "Dumbbell and bench", aka: ["single arm row"],
      checks: [["Back", "flat as a table"], ["Elbow", "pulls toward the hip"], ["Shoulders", "level, no twisting"]],
      steps: ["One hand and knee on the bench.", "Pull the dumbbell toward your hip.", "Lower with a long arm."],
      avoid: "Twisting your chest open.",
      start: "seen from the side, one hand and one knee on a flat bench, back flat and level, other arm hanging straight down holding a dumbbell",
      end: "seen from the side, one hand and one knee on a flat bench, back flat and level, other arm pulling a dumbbell up beside the hip with the elbow above the back",
    },
    "Biceps curl": {
      gear: "Dumbbells", aka: ["bicep curl", "arm curl", "hammer curl"],
      checks: [["Elbows", "pinned to your sides"], ["Torso", "still"], ["Range", "all the way up and down"], ["Wrists", "straight"]],
      steps: ["Stand tall with straight arms.", "Curl without moving your elbows.", "Lower slowly."],
      avoid: "Swinging your hips to help.",
      start: "seen from the side, standing tall holding two dumbbells with arms straight by the sides",
      end: "seen from the side, standing tall with two dumbbells curled up to the shoulders, elbows pinned to the sides",
    },
    "Lat pulldown": {
      gear: "Cable machine", view: "front", aka: ["pulldown"],
      checks: [["Bar", "to the upper chest"], ["Torso", "nearly upright"], ["Elbows", "pull down, not back"], ["Shoulders", "away from the ears"]],
      steps: ["Sit with your thighs under the pads.", "Pull the bar to your upper chest.", "Let it up until your arms are long."],
      avoid: "Leaning far back to use your weight.",
      start: "seated at a lat pulldown machine with both arms straight overhead holding a wide bar",
      end: "seated at a lat pulldown machine with the wide bar pulled down to the upper chest, elbows bent and pointing down",
    },
    "Face pull": {
      gear: "Cable or band", aka: ["band pull apart", "rear delt"],
      checks: [["Hands", "beside the ears"], ["Elbows", "high and wide"], ["Torso", "still"]],
      steps: ["Hold the rope at face height.", "Pull toward your forehead and spread your hands.", "Return slowly."],
      avoid: "Using so much weight you lean back.",
      start: "seen from the side, standing with both arms straight out in front at face height holding a cable rope",
      end: "seen from the side, standing with a cable rope pulled to the face, hands beside the ears, elbows high and wide",
    },
    Superman: {
      hold: true, aka: ["back extension"],
      checks: [["Arms and legs", "long"], ["Neck", "in line, looking down"], ["Lift", "chest and thighs just off the floor"]],
      steps: ["Lie face down, arms ahead.", "Lift your chest and legs a little.", "Pause, then lower."],
      avoid: "Cranking your neck up.",
      start: "seen from the side, lying face down flat on a mat with arms stretched out ahead",
      end: "seen from the side, lying face down on a mat with straight arms, chest and straight legs lifted slightly off the floor, looking down",
    },
  }),

  ...group("core", {
    Plank: {
      hold: true, aka: ["forearm plank"],
      checks: [["Hips", "level with the shoulders"], ["Elbows", "under the shoulders"], ["Neck", "long, looking down"], ["Ribs", "tucked, no sagging"]],
      steps: ["Elbows under shoulders.", "Squeeze your glutes and tuck your ribs.", "Hold and breathe."],
      avoid: "Letting your lower back sag.",
      start: "seen from the side, kneeling on a mat on forearms with elbows under the shoulders",
      end: "seen from the side, holding a forearm plank on a mat: elbows under shoulders, body in one perfectly straight line from head to heels",
    },
    "Side plank": {
      hold: true, view: "front",
      checks: [["Hips", "lifted, in line"], ["Elbow", "under the shoulder"], ["Shoulders", "stacked"], ["Feet", "stacked or staggered"]],
      steps: ["Lie on your side, elbow under shoulder.", "Lift your hips into a straight line.", "Hold, then swap."],
      avoid: "Rolling your chest toward the floor.",
      start: "lying on one side on a mat facing the camera, propped on one forearm, hips on the floor",
      end: "holding a side plank on a mat facing the camera: one forearm on the floor under the shoulder, hips lifted, body in one straight line, top hand on the hip",
    },
    "Dead bug": {
      checks: [["Lower back", "pressed to the floor"], ["Opposite limbs", "lower together"], ["Pace", "slow"]],
      steps: ["On your back, arms up, knees above hips.", "Lower the opposite arm and leg.", "Return and swap."],
      avoid: "Lowering so far your back arches.",
      start: "seen from the side, lying on the back on a mat, arms straight up to the ceiling, knees bent 90 degrees above the hips",
      end: "seen from the side, lying on the back on a mat, one arm stretched overhead near the floor and the opposite leg straight just above the floor, other arm up and other knee above the hip",
    },
    "Bird dog": {
      aka: ["bird-dog"],
      checks: [["Hips", "level"], ["Reach", "arm and leg at body height"], ["Back", "flat"], ["Neck", "looking down"]],
      steps: ["Hands and knees.", "Reach the opposite arm and leg long.", "Pause, return, swap."],
      avoid: "Lifting the leg so high your back arches.",
      start: "seen from the side, on hands and knees on a mat with a flat back",
      end: "seen from the side, on one hand and one knee on a mat, the opposite arm reaching straight forward and the opposite leg straight back, both level with a flat back",
    },
    Crunch: {
      aka: ["sit up", "sit-up", "ab crunch"],
      checks: [["Lower back", "stays down"], ["Neck", "relaxed, chin off the chest"], ["Lift", "shoulder blades just off the floor"]],
      steps: ["On your back, knees bent.", "Curl your ribs toward your hips.", "Lower slowly."],
      avoid: "Pulling on your neck.",
      start: "seen from the side, lying on the back on a mat, knees bent, feet flat, fingertips behind the ears",
      end: "seen from the side, in a crunch on a mat: knees bent, feet flat, shoulder blades lifted just off the floor, lower back down, fingertips behind the ears",
    },
    "Mountain climber": {
      checks: [["Hips", "low and steady"], ["Hands", "under the shoulders"], ["Knees", "drive toward the chest"]],
      steps: ["Start in a high plank.", "Drive one knee in.", "Switch quickly without bouncing."],
      avoid: "Letting your hips climb.",
      start: "seen from the side, in a high plank with straight arms and the left knee driven toward the chest, right leg straight back",
      end: "seen from the side, in a high plank with straight arms and the right knee driven toward the chest, left leg straight back",
    },
    "Russian twist": {
      view: "front",
      checks: [["Chest", "lifted"], ["Turn", "from the ribs, not only the arms"], ["Back", "long"]],
      steps: ["Sit and lean back a little.", "Turn your ribs to one side.", "Turn to the other."],
      avoid: "Rounding your back to lean further.",
      start: "sitting on a mat facing the camera, knees bent, leaning back slightly with a long back, hands clasped and turned to the left hip",
      end: "sitting on a mat facing the camera, knees bent, leaning back slightly with a long back, hands clasped and turned to the right hip",
    },
    "Leg raise": {
      aka: ["lying leg raise"],
      checks: [["Lower back", "flat on the floor"], ["Legs", "long"], ["Lower", "slow"]],
      steps: ["On your back, hands by your hips.", "Raise your legs to the ceiling.", "Lower only as far as your back stays flat."],
      avoid: "Your back lifting off the floor.",
      start: "seen from the side, lying flat on the back on a mat with straight legs just above the floor, hands by the hips",
      end: "seen from the side, lying flat on the back on a mat with both straight legs pointing up to the ceiling, hands by the hips",
    },
  }),

  ...group("stretch", {
    "Hamstring stretch": {
      hold: true, aka: ["seated forward fold", "toe touch"],
      checks: [["Back", "long, folding from the hips"], ["Knee", "soft, not locked"], ["Breath", "relaxed shoulders"]],
      steps: ["Sit with one leg long.", "Tip forward from your hips.", "Hold and breathe out."],
      avoid: "Rounding your back to reach your toes.",
      start: "seen from the side, sitting upright on a mat with both legs straight out in front, hands on thighs",
      end: "seen from the side, sitting on a mat with both legs straight out in front, folded forward from the hips with a long back, hands reaching toward the feet",
    },
    "Hip flexor stretch": {
      hold: true, aka: ["kneeling lunge stretch", "couch stretch"],
      checks: [["Hips", "tucked under"], ["Torso", "tall"], ["Front knee", "over the ankle"]],
      steps: ["Kneel with one foot in front.", "Tuck your hips under.", "Ease forward until you feel the front of the hip."],
      avoid: "Arching your back.",
      start: "seen from the side, half kneeling on a mat, one knee down and the other foot flat in front, torso upright, hands on hips",
      end: "seen from the side, half kneeling on a mat with hips shifted forward, back leg stretched behind with the knee down, torso upright, hands on hips",
    },
    "Cat-cow": {
      aka: ["cat cow"],
      checks: [["Spine", "moving one piece at a time"], ["Hands", "under the shoulders"], ["Knees", "under the hips"]],
      steps: ["Hands and knees.", "Round your back to the ceiling.", "Then let your belly drop and chest lift."],
      avoid: "Rushing. Match it to your breath.",
      start: "seen from the side, on hands and knees on a mat with the back rounded up toward the ceiling and the head dropped",
      end: "seen from the side, on hands and knees on a mat with the belly dropped, back gently arched, and the chest and head lifted",
    },
    "World's greatest stretch": {
      aka: ["lunge twist", "spiderman stretch"],
      checks: [["Back leg", "long and straight"], ["Twist", "chest opens to the side"], ["Front foot", "flat"]],
      steps: ["Step into a deep lunge, hands down.", "Turn and reach one arm up.", "Return and swap."],
      avoid: "Letting the back knee collapse.",
      start: "seen from the side, in a deep lunge with one foot flat beside the hands, both hands on the floor, the back leg straight",
      end: "seen from the side, in a deep lunge with one hand on the floor and the other arm reaching straight up to the ceiling, chest turned open, the back leg straight",
    },
    "Chest stretch": {
      hold: true, view: "front", aka: ["doorway stretch", "pec stretch"],
      checks: [["Elbow", "at shoulder height"], ["Shoulder", "down"], ["Ribs", "down"]],
      steps: ["Forearm on a door frame.", "Step through gently.", "Hold, then swap."],
      avoid: "Forcing it. It should feel mild.",
      start: "standing in a doorway with both forearms on the door frame, elbows at shoulder height",
      end: "standing in a doorway with both forearms on the door frame, elbows at shoulder height, one foot stepped through and the chest moved gently forward",
    },
    "Child's pose": {
      hold: true, aka: ["childs pose"],
      checks: [["Hips", "toward the heels"], ["Arms", "long"], ["Neck", "relaxed"]],
      steps: ["Kneel and sit back.", "Walk your hands forward.", "Rest your forehead and breathe."],
      avoid: "Forcing your hips down if your knees complain.",
      start: "seen from the side, sitting upright on the heels on a mat with hands on thighs",
      end: "seen from the side, in child's pose on a mat: hips resting on heels, torso folded over the thighs, forehead on the mat, arms stretched forward",
    },
  }),

  ...group("yoga", {
    "Downward dog": {
      hold: true, aka: ["downward facing dog", "down dog"],
      checks: [["Hips", "high and back"], ["Back", "long and straight"], ["Arms", "straight, ears between them"], ["Knees", "bent if your back rounds"]],
      steps: ["From hands and knees, lift your hips.", "Press the floor away.", "Lengthen your back before your legs."],
      avoid: "Rounding your back to get your heels down.",
      start: "seen from the side, on hands and knees on a yoga mat with toes tucked",
      end: "seen from the side, in downward dog on a yoga mat: hands and feet on the mat, hips high, arms and back in one straight line, legs straight",
    },
    "Warrior 2": {
      hold: true, view: "front", aka: ["warrior ii", "warrior two"],
      checks: [["Front knee", "over the ankle"], ["Arms", "level"], ["Torso", "upright, over the hips"], ["Back leg", "straight"]],
      steps: ["Step wide, front foot turned out.", "Bend the front knee.", "Reach both arms and look over the front hand."],
      avoid: "Leaning over the front leg.",
      start: "seen from the front on a yoga mat, standing with feet very wide apart, legs straight, arms by the sides",
      end: "seen from the front on a yoga mat, in warrior two: one knee bent 90 degrees, the other leg straight, torso upright, both arms straight out to the sides at shoulder height, looking over the hand above the bent knee",
    },
    "Tree pose": {
      hold: true, view: "front", aka: ["vrksasana"],
      checks: [["Foot", "on the calf or thigh, not the knee"], ["Hips", "level"], ["Torso", "tall"]],
      steps: ["Stand on one leg.", "Place the other foot on your calf or inner thigh.", "Bring your hands together and breathe."],
      avoid: "Pressing your foot into the side of your knee.",
      start: "seen from the front on a yoga mat, standing tall with feet together and palms together at the chest",
      end: "seen from the front on a yoga mat, in tree pose: balanced on one straight leg, the sole of the other foot on the inner thigh with the knee out to the side, palms together at the chest",
    },
    Cobra: {
      hold: true, aka: ["cobra pose", "upward dog"],
      checks: [["Hips", "on the floor"], ["Shoulders", "down, away from the ears"], ["Elbows", "softly bent"]],
      steps: ["Lie face down, hands under shoulders.", "Lift your chest using your back.", "Hold for a few breaths."],
      avoid: "Pushing up so far your lower back pinches.",
      start: "seen from the side, lying face down on a yoga mat with hands under the shoulders and forehead down",
      end: "seen from the side, in cobra pose on a yoga mat: hips and legs on the mat, chest lifted, elbows slightly bent, shoulders down",
    },
    "Chair pose": {
      hold: true, aka: ["utkatasana"],
      checks: [["Hips", "sitting back"], ["Knees", "together, behind the toes"], ["Arms", "long by the ears"], ["Back", "long"]],
      steps: ["Feet together.", "Sit back as if into a chair.", "Reach your arms up and breathe."],
      avoid: "Letting your weight go into your toes.",
      start: "seen from the side on a yoga mat, standing tall with feet together and arms by the sides",
      end: "seen from the side on a yoga mat, in chair pose: feet together, knees well bent, hips sitting back, torso leaning slightly forward, arms straight up beside the ears",
    },
    Triangle: {
      hold: true, view: "front", aka: ["triangle pose", "trikonasana"],
      checks: [["Legs", "both straight"], ["Arms", "one vertical line"], ["Chest", "open to the front"]],
      steps: ["Feet wide, front foot turned out.", "Reach forward, then tip down.", "Open your top arm to the ceiling."],
      avoid: "Collapsing your chest to reach the floor.",
      start: "seen from the front on a yoga mat, standing with feet very wide apart, legs straight, both arms straight out to the sides",
      end: "seen from the front on a yoga mat, in triangle pose: feet wide, both legs straight, torso tipped sideways, one hand on the shin, the other arm straight up, chest open to the camera",
    },
  }),

  ...group("cardio", {
    Running: {
      aka: ["run", "jog", "treadmill", "running form"],
      checks: [["Posture", "tall with a slight lean from the ankles"], ["Foot strike", "landing under the hips"], ["Arms", "elbows bent, swinging back"], ["Shoulders", "relaxed"]],
      steps: ["Run tall and look ahead.", "Take quick, light steps.", "Swing your arms back, not across."],
      avoid: "Reaching your foot far out in front.",
      start: "seen from the side, running tall on a path with the left knee driving forward, elbows bent 90 degrees",
      end: "seen from the side, running tall on a path with the right knee driving forward, elbows bent 90 degrees",
    },
    "Jumping jack": {
      view: "front", aka: ["star jump"],
      checks: [["Arms", "all the way overhead"], ["Landing", "soft knees"], ["Knees", "in line with the toes"]],
      steps: ["Start with feet together.", "Jump wide as your arms go up.", "Land softly and return."],
      avoid: "Landing with stiff legs.",
      start: "seen from the front, standing with feet together and arms by the sides",
      end: "seen from the front, in a jumping jack with feet wide apart and both arms straight overhead",
    },
    Burpee: {
      checks: [["Plank", "no sagging hips"], ["Landing", "soft, feet flat"], ["Jump", "standing tall"]],
      steps: ["Hands down, feet back to a plank.", "Bring your feet in.", "Stand and jump."],
      avoid: "Dropping into a sagging plank when tired.",
      start: "seen from the side, in a high plank with straight arms and the body in one straight line",
      end: "seen from the side, jumping straight up with both feet off the floor and both arms overhead",
    },
    "High knees": {
      aka: ["running on the spot"],
      checks: [["Knees", "up to hip height"], ["Torso", "tall"], ["Feet", "light, on the balls"]],
      steps: ["Stand tall.", "Drive one knee to hip height.", "Switch quickly and stay light."],
      avoid: "Leaning back to lift your knees.",
      start: "seen from the side, standing tall with the left knee driven up to hip height, opposite arm forward",
      end: "seen from the side, standing tall with the right knee driven up to hip height, opposite arm forward",
    },
    "Box jump": {
      gear: "Box",
      checks: [["Landing", "soft, knees bent"], ["Knees", "in line with the toes"], ["Feet", "whole foot on the box"]],
      steps: ["Swing your arms and dip.", "Jump and land softly with both feet.", "Stand tall, then step down."],
      avoid: "Jumping back down. Step instead.",
      start: "seen from the side, in a shallow squat with arms swung back, facing a low sturdy box",
      end: "seen from the side, landed on top of a low sturdy box in a shallow squat, both whole feet on the box",
    },
  }),
];

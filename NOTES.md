# GYMVERSE — anatomical exercise animation (changed files)

Drop these over the repo root, same paths.

## Files changed
- `js/rig.js` — rewritten animation layer (the whole change lives here).
- `js/exercises.js` — pose fixes for bench_press, deadlift, back_squat, push_up, plank, and a foot platform for leg_press.
- `js/app.js` — one line: list thumbnails now draw the mid-rep pose instead of the start frame (`a.paused = true; a.still();`).
- `css/app.css` — added the anatomical styles (.skin .mus .seam .joint .hair .pad .weight .hub .plate .pring .bar .shadow .padline).
- `sw.js` — cache name bumped gymverse-v3 -> gymverse-v4 so installed PWAs actually pick up the new rig.js.

## What the new rig does
- **Filled anatomical body**: tapered capsules for limbs, a curved torso silhouette (shoulders > waist), head with skull/jaw/nose/ear/hair, fists and feet. Far-side limbs are dimmed for depth. Joints read as light bone discs (acromion, elbow, wrist, hip, patella, ankle).
- **Muscle groups** drawn as bellies over the skeleton: pec, deltoid (ant/lat/post), biceps, triceps, forearm flexors/extensors, abs, obliques, lats, traps, erectors, glutes, quads, hamstrings, calves.
- **Working muscles light up**: each exercise's `muscles[]` is mapped to those groups; the prime mover (muscles[0]) peaks at full lime, synergists dimmer, and the highlight follows the rep (brightest at the top of the lift, fading on the way down). Nothing is animated with filters, just fill interpolation.
- **Tempo**: each cycle = concentric (0.82 x dur, smoothstep) + a short hold at the top + eccentric (1.18 x dur, smootherstep, i.e. slower lowering) + a shorter hold at the bottom. Which half of the keyframes is the lift is derived from the exercise's `pat` (push = hand away from shoulder, pull = toward, squat = hips up, hinge = torso upright, etc.).
- **Equipment**: plates are drawn as a proper disc + rim + hub + ring, dumbbells as a handle with two weights oriented to the forearm, plus bench (padded, tilted, legs), rack with J-hooks, pull-up bar, cable tower with a live cable, seat, foot platform.
- Still SVG (the app mounts `<svg>` in app.js), no network, no video, no filters. List thumbnails stay static (one draw per row) and are drawn with less padding and no seams so they read at 52px.

## Known weak spots (honest list)
- leg_press: the machine is only implied (seat + platform); it reads as a leg press but not as a specific machine.
- dead_bug, russian_twist, superman, mountain_climbers: floor core moves where both arms and legs are at odd angles; the dimmed far limbs still clutter.
- leg_curl / leg_extension: bench/seat geometry is schematic.
- Thumbnails at 52px are legible as "a body in a pose" but the muscle detail is lost; the detail screen is where it reads.
- Front-view exercises (5) use a simpler front body (no far/near depth), so they look flatter than the side views.

# Nano Banana 3 exercise art progress

Rules: one image at a time via `agy` in this folder; stop at the first 429 (quota) or 503 (capacity). Frame 2 = edit of frame 1. Check every pair with the overlay (`python3 tools/build.py`, needs pillow, writes `<slug>_overlay.png` and rebuilds comparison.html from tools/pairs.json). Add new exercises to tools/pairs.json.

Slug = exercise slug in public/anatomy (chest press machine uses file prefix `chest-press`; push-up uses `push-up`). Next priority: the ones in tools/pairs.json (leg-press, lat-pulldown), then the rest alphabetically.

Status: 18 / 119 pairs done. Run 2026-12-22 (latest): barbell-back-squat, barbell-bench-press, barbell-bent-over-row, barbell-calf-raise, barbell-curl done (13 image calls, 12 succeeded). barbell-front-squat frame 1 is good and saved (crossed-arm front rack); frame 2 got 503 UNAVAILABLE (no capacity, no reset time; not a quota 429). Next: barbell-front-squat frame 2 by editing frame 1 (parallel-depth squat, feet fixed, arms and bar unchanged, just lower), then barbell-hip-thrust. For barbell-overhead-press, `barbell-overhead-press_base.png` already has the right start pose and grip: edit it into frame 1 by making the quads grayscale and the deltoids and triceps red. Note: new figures can come out 864x1152 (not square); build.py squashes to square for thumbnails.

| exercise | status |
|---|---|
| arnold-press | done |
| assisted-chest-dip | done |
| assisted-pull-up | done |
| back-extension | done |
| barbell-back-squat | done (thighs slightly above parallel) |
| barbell-bench-press | done |
| barbell-bent-over-row | done |
| barbell-calf-raise | done (frame 2 body rise corrected locally; flat-heel start) |
| barbell-curl | done |
| barbell-front-squat | done |
| barbell-hip-thrust | done |
| barbell-overhead-press | done |
| barbell-push-press | done (frame 1 body drop corrected locally; frame 2 composited) |
| barbell-reverse-curl | todo |
| barbell-romanian-deadlift | todo |
| barbell-upright-row | todo |
| bench-dip | todo |
| bent-over-dumbbell-reverse-fly | todo |
| bicycle-crunch | todo |
| bodyweight-squat | todo |
| bulgarian-split-squat | todo |
| cable-crossover | todo |
| cable-crunch | todo |
| cable-curl | todo |
| cable-glute-kickback | todo |
| cable-lateral-raise | todo |
| cable-overhead-triceps-extension | todo |
| cable-pull-through | todo |
| cable-rope-hammer-curl | todo |
| cable-triceps-pressdown | todo |
| chest-supported-dumbbell-row | todo |
| chin-up | todo |
| close-grip-bench-press | todo |
| concentration-curl | todo |
| conventional-deadlift | todo |
| crunch | todo |
| curtsy-lunge | todo |
| dead-bug | todo |
| decline-push-up | todo |
| diamond-push-up | todo |
| dumbbell-calf-raise | todo |
| dumbbell-chest-press | todo |
| dumbbell-fly | todo |
| dumbbell-front-raise | todo |
| dumbbell-front-squat | todo |
| dumbbell-goblet-squat | todo |
| dumbbell-hip-thrust | todo |
| dumbbell-lateral-lunge | todo |
| dumbbell-lateral-raise | todo |
| dumbbell-lunge | todo |
| dumbbell-pullover | todo |
| dumbbell-romanian-deadlift | todo |
| dumbbell-shrug | todo |
| dumbbell-step-up | todo |
| dumbbell-sumo-squat | todo |
| dumbbell-triceps-kickback | todo |
| dumbbell-walking-lunge | todo |
| dumbbell-zottman-curl | todo |
| face-pull | todo |
| forward-lunge | todo |
| front-plank | todo |
| glute-bridge | todo |
| good-morning | todo |
| hack-squat | todo |
| hammer-curl | todo |
| hanging-knee-raise | todo |
| hanging-leg-raise | todo |
| heel-taps | todo |
| incline-barbell-bench-press | todo |
| incline-dumbbell-curl | todo |
| incline-dumbbell-press | todo |
| incline-push-up | todo |
| incline-reverse-fly | todo |
| kettlebell-goblet-squat | todo |
| kettlebell-overhead-press | todo |
| kettlebell-russian-twist | todo |
| kettlebell-swing | todo |
| knee-push-up | todo |
| lat-pulldown | done |
| leg-extension | done |
| leg-press | done (frame 1 start is mid-range, not deep) |
| lying-barbell-triceps-extension | todo |
| lying-dumbbell-triceps-extension | todo |
| lying-leg-curl | todo |
| lying-leg-raise | todo |
| machine-biceps-curl | todo |
| machine-calf-raise | todo |
| machine-chest-press | done (file prefix chest-press) |
| machine-crunch | todo |
| machine-high-row | todo |
| machine-hip-abduction | todo |
| machine-shoulder-press | todo |
| machine-triceps-extension | todo |
| mountain-climber | todo |
| one-arm-dumbbell-row | todo |
| overhead-dumbbell-triceps-extension | todo |
| pec-deck-fly | todo |
| pike-push-up | todo |
| pull-up | todo |
| push-up | done |
| reverse-crunch | todo |
| reverse-lunge | todo |
| reverse-pec-deck-fly | todo |
| seated-cable-row | todo |
| seated-calf-raise | todo |
| seated-dumbbell-curl | todo |
| seated-dumbbell-press | todo |
| seated-leg-curl | todo |
| seated-machine-row | todo |
| side-plank | todo |
| single-leg-calf-raise | todo |
| single-leg-dumbbell-rdl | todo |
| single-leg-glute-bridge | todo |
| sit-up | todo |
| standing-calf-raise | todo |
| standing-machine-calf-raise | todo |
| straight-arm-pulldown | todo |
| sumo-deadlift | todo |
| wall-sit | todo |

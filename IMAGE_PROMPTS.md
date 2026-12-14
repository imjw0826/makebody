> 현재 119개 운동의 [ImageGen 프롬프트](design/atlas-prompts.json)와 [사진 출처](docs/PHOTO_REFERENCES.md)는 별도 파일에 있습니다. 아래는 이전 버전의 작업 기록입니다. 현재 그림과 재생 방식은 [미디어 문서](docs/IMAGE_RESOLUTION.md)를 참고하세요.

# Anatomical animation sprite prompts

Historical assets: `public/anatomy/*.gif`; original ImageGen sheets: `design/animation-sheets/*.png`. Built-in ImageGen mode, November 15, 2026. Previous skin-tone still illustrations have been superseded.

Shared prompt: exactly four columns and two rows of eight equally sized square cells, edge-to-edge, no gutters, no labels. Identical camera, scale, equipment and white background in all frames. Grayscale anatomical male illustration with muscle fibers, black shorts and RED main working muscles; never photographic skin. Frames 1–4 show a controlled movement from start to contraction; frames 5–8 return. Stable floor baseline and full visible body. Isometric plank/wall sit retain correct pose with subtle breathing. Each exercise supplies its English name and available Korean technique instructions. The eight cells are encoded as a genuine looping GIF using Pillow.

Exercise prompts:
- bodyweight-squat: Bodyweight Squat
- dumbbell-front-squat: Dumbbell Front Squat
- dumbbell-lateral-lunge: Dumbbell Lateral Lunge
- dumbbell-hip-thrust: Bench Dumbbell Hip Thrust
- front-plank: Front Plank
- barbell-push-press: Barbell Push Press
- pike-push-up: Pike Push-up
- hanging-knee-raise: Hanging Knee Raise
- kettlebell-russian-twist: Kettlebell Russian Twist
- reverse-lunge: Bodyweight Reverse Lunge
- dumbbell-walking-lunge: Dumbbell Walking Lunge
- wall-sit: Wall Sit
- barbell-hip-thrust: Barbell Hip Thrust
- dumbbell-sumo-squat: Dumbbell Sumo Squat

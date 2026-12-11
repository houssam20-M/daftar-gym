<h1><img src="icon-512.png" alt="Logo" width="56" align="middle">&nbsp; Daftar l-Gym</h1>

A small phone app to track the gym and your weight. It works offline, and all data stays on your own phone.

**Link:** https://houssam20-m.github.io/daftar-gym/

## How to install it

1. Open the link in Chrome on your phone (once, with internet).
2. The three dots at the top, "Install app" or "Add to Home screen".
3. From then on you open it from the icon, even with no internet.

## What it does

| Tab | What it does |
|---|---|
| Today | Your weight and how far you are from the goal, the water counter (12 glasses = 3 L), and the session of the day. Tick the exercises and type the kg and the reps: it saves as you type. It has a 5-minute warm-up, a rest timer (60/90/120 seconds), a streak of days in a row, a "Rest today" button, "Change exercise" when a machine is taken or something hurts, one line to write what you ate, and today's report to copy for a coach. |
| Week | The weekly check-in: weight, waist, sleep, energy, food. At the top, a recap of the last 7 days with a "Share" button, and a calorie nudge when the weight is not moving or is dropping too fast. |
| Progress | The weight chart, weekly or monthly, last 12 weeks or everything, a dashed line for the expected pace (0.75 kg a week), and the exercise progression: every exercise with its last kg x reps and a hint (add 2.5 kg / more reps / go lighter). |
| More | The report for your coach, your numbers (height, goal, calories, protein), your weekly program, the backup, and body photos (once a month). |

The app's main language is **English**; Darija is an option (on the first screen or in Settings).

Settings open from the gear at the top right of every tab: light, dark or auto, six colour themes (Khdar, Majorelle, Zafran, Ward, Zitoun, Bnafsaji), and the language. The week number sits in the middle under the header.

## The programme

The week is yours. Under **More > Weekly program**, each weekday is a weights day, a light day, or rest. On a weights day you add your exercises with a name, sets and reps (from your coach, or your own), and you untick "Takes a weight" for the ones you only tick, like a plank. A day can have a name ("Back", "Legs"...). Save, and "Today" shows the list of the day.

Until you change a day, it holds the base program of the app:

| Day | Morning | Evening |
|---|---|---|
| A | Leg press, plank, walk | Chest press, lat pulldown, lateral raises |
| B | Romanian deadlift, leg curl, walk | Seated row, shoulder press, biceps curl |
| C | Goblet squat, calf raises, walk | Incline dumbbell press, cable row, triceps pushdown |
| Light | Bike or treadmill, 30 minutes | Stretching, plank |

A new week starts with A, B, C, A, B, C, light. In the base program the first two weeks stay at two sets, and from week 3 one core exercise is added at the end of days B and C. With two sessions a day, legs and walking are the morning and upper body the evening.

The streak counts the days you did what the plan says. A weights day counts when it is ticked or marked as rest, a light day counts when it is ticked, and free days are skipped.

## Calories

The setup screen works out the goal from the current and goal weight: lose, keep, or gain.

| Goal | Calories | Protein |
|---|---|---|
| Lose | Burn minus a deficit aimed at about 0.75% of body weight a week (never more than 1 kg a week, never below 1500 kcal for men or 1200 for women) | 2.0 g per kg of goal weight |
| Keep | Same as the burn | 1.6 g per kg |
| Gain | Burn plus 10% (150 to 350 kcal) | 1.8 g per kg |

The burn is Mifflin-St Jeor times an activity factor from the days per week (1.375 for 3 days up to 1.6 for 6-7, plus 0.1 for two sessions a day).

The app gives you the target and does not add up food: you write what you ate in one line on "Today", and it goes into both reports.

## The data

- Everything is stored in the browser's `localStorage` on the phone. Nothing goes to any server.
- If you clear Chrome's data or change phone, it is lost. Make an "Export backup" in the More tab once a week. If 7 days pass without a backup, the app shows a banner at the top.
- "Copy report" gives you a text with your program, the weigh-ins, the exercise weights and reps, and your food notes, ready to paste to your coach.
- Body photos are kept in `IndexedDB` on this phone (compressed), not in `localStorage` and not in the backup. If you change phone the photos are lost, but everything else is in the backup.
- The calorie nudge works when there are two weigh-ins at least 7 days apart in the last 28 days. Once you accept the change, it stays quiet for 14 days.

## The files

Each part of the screen has its own file, and its code is in another file.

| Folder / file | What it is |
|---|---|
| `index.html` | Only the shell: it loads the other files in order |
| `views/` | The HTML of each part: `splash`, `setup`, `header`, `lyoum`, `simana`, `t9eddom`, `kter`, `nav`, `photo-viewer` |
| `js/` | The code: `store` (saving), `lang` (Darija/English), `ui`, `helpers`, `stats`, `session` (the programme, the session, the weekly editor), `food` (water, the food note, the day report, the recap), `photos`, `report`, `boot` (start-up) |
| `css/` | The styles: `base`, `components`, `tools`, `progress`, `motion`, `food` |
| `sw.js` | Service worker: it is what makes the app work offline |
| `manifest.webmanifest` | Name, colours and icons for the install |
| `icon-192.png`, `icon-512.png` | The logo |

## How to change something

1. Edit the file for that part: `views/` for what a screen shows, `js/` for what it does, `css/` for how it looks.
2. If you add a new file, add it to `FILES` in `sw.js`. Then bump the number in `CACHE` (for example `daftar-gym-v13`). Without it, the phone keeps the old version.
3. `git commit` and `git push`. The phone picks up the new version the next time you open the app with internet.

The calorie numbers in the app are estimates.

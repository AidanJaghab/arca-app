# Arca: milestone plan

Build one milestone at a time. Each one must work on a real phone, and pass typecheck, lint and tests, before the next starts. Start a fresh Claude Code session for each milestone.

## 1. Core loop, on the phone only (done)

- Home screen with the five day types and the emphasis due next
- Workout screen with prescriptions from the coaching engine
- Log sets with weight, reps, reps in reserve and note
- Finish a session, which advances the rotation
- History screen
- Data saved on the phone
- Coaching engine in `src/engine` with tests

## 2. Chat interface (done)

- The home screen is a chat: name a day or ask what's today
- The workout appears as a live card inside the chat
- Log sets by typing (225x5, 225 for 5, 2 left, bw x 8, note: seat 4) or tapping a suggested set
- next, undo, done and discard commands
- Parsing runs on the phone, no AI and no cost
- Free-form questions get an honest "not yet" until milestone 6

## 2b. Fixes from competitor reviews (done)

See `docs/competitors.md`.

- Rest timer after every set, with +30s, skip, vibration and a notification when the phone is locked
- "why" shows the reason and the exact logged sets behind a weight
- Gyms: "gym Equinox" switches gyms, machine weights are tracked per gym, free weights carry over
- Injuries: "my shoulder hurts" skips lifts that load it until "shoulder is better"
- Say an exercise name to jump to it (machine taken, stay at one station)
- PR callouts using estimated 1RM
- "plates 225" and "plates 135 bar 25"

## 2c. Competitor feature pass (done)

- Tabs: Coach, Progress, Exercises, Profile
- Onboarding: pitch, units, workouts per week, gym
- Progress: weekly workouts vs target, week streak, sets per muscle vs 10-20, bodyweight trend, best lifts, workout list
- Lift pages: estimated max chart, history, form cues, swap options
- Workout pages: delete sets or the whole workout, share summary
- Warm-up sets (w 135x5) and a warm-up ramp, never counted toward progress or PRs
- lb or kg, rest timer length, CSV export, bodyweight logging (weigh 182)

Needs a real app build (not Expo Go): Apple Watch, Apple Health and Health Connect, Lock Screen live countdown, widgets. Not planned for v1: social feed, exercise videos, form-check camera.

## 3. In-workout tools

- Warmup ramp for barbell lifts
- Import history from Hevy and Strong CSV exports
- Exercise notes that reappear next time (seat height, grip)
- Edit or delete a logged set

## 4. Accounts and sync (done: Supabase project arca, Apple and email on, Google pending)

- Supabase project, email and Apple sign-in
- Sessions stored in Supabase, logged offline first and synced later
- Row level security so users only see their own data

## 5. Gym profiles

- Equipment list per gym
- Swap an exercise for one with the same movement pattern
- A swapped or new machine needs a calibration set, never an old baseline

## 6. AI coach

- Supabase Edge Function calls the Claude API, the key never ships in the app
- Engine output is passed in as context, the model never picks loads on its own
- "Why this weight" line on each prescription
- Free cap on coach messages, spend limit set in the Anthropic Console

## 7. Progress

- History detail, PRs, estimated 1RM trend per lift
- Weekly hard sets per muscle group against a target

## 8. Beta

- EAS builds, TestFlight and Google Play internal testing
- App icon, name, store screenshots, privacy policy

## 9. Launch extras

- Subscriptions and paywall
- Instagram share card
- Voice mode for AirPods

## Next changes (from phone testing)

- Done: input placeholder. Replace the fixed "225x5" with text that fits the moment. Use the current lift's prescribed weight and reps (like "185x8"), "weight x reps" during calibration when there is no weight yet, "bw x 10" for bodyweight lifts, and a day prompt when no workout is open.
- Done: "Seated t bar row" was matched to T-Bar Row. Add it as an alias of Chest Supported T-Bar Row.

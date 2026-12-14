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

## 2. In-workout tools

- Rest timer that starts after each logged set
- Warmup ramp and plate calculator for barbell lifts
- Exercise notes that reappear next time (seat height, grip)
- Edit or delete a logged set

## 3. Accounts and sync

- Supabase project, email and Apple sign-in
- Sessions stored in Supabase, logged offline first and synced later
- Row level security so users only see their own data

## 4. Gym profiles

- Equipment list per gym
- Swap an exercise for one with the same movement pattern
- A swapped or new machine needs a calibration set, never an old baseline

## 5. AI coach

- Supabase Edge Function calls the Claude API, the key never ships in the app
- Engine output is passed in as context, the model never picks loads on its own
- "Why this weight" line on each prescription
- Free cap on coach messages, spend limit set in the Anthropic Console

## 6. Progress

- History detail, PRs, estimated 1RM trend per lift
- Weekly hard sets per muscle group against a target

## 7. Beta

- EAS builds, TestFlight and Google Play internal testing
- App icon, name, store screenshots, privacy policy

## 8. Launch extras

- Subscriptions and paywall
- Instagram share card
- Voice mode for AirPods

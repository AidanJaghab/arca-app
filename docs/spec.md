# Arca: product spec

## What it is

Arca is a lifting coach in your pocket. It tells you what to lift next, based only on what you have actually lifted before, and logs every set as you go.

## Who it's for

Lifters who already train 3 to 5 days a week, want structured progression without writing their own program, and are tired of apps that guess their weights.

## The core idea

Arca never invents a weight. Every prescription comes from a set the user actually logged. When there is no history for a lift, Arca says so and runs a calibration instead of guessing.

## Program

- Five lifting day types: Push, Pull 1 (hinge), Pull 2 (back and biceps), Shoulders, Legs.
- Each day type starts with one calibration session, then rotates heavy, moderate hypertrophy, high volume, on repeat.
- The rotation is tracked separately for each day type.
- Rep ranges and load conversions follow `programming` rules ported from the aidan_fitness repo.
- Progression is double progression: add reps within the range, then add load when every set hits the top of the range.

## Interface

Arca is a chat. You type what you're training and it replies with the workout as a card inside the conversation. You log sets by typing them (225x5) or tapping a suggested set. Simple messages are understood on the phone for free. Only real questions go to the AI coach.

Screens:

1. **Chat:** the whole workout happens here, with a bar above the keyboard showing the current exercise and set.
2. **History:** past sessions, newest first.

## Data

- Session: date, day type, emphasis, status, exercises.
- Exercise: name, sets.
- Set: weight in lb, reps, reps in reserve (optional), note (optional).

## v1 features

- Rotation and prescriptions
- Set logging with reps in reserve and notes
- Rest timer
- Warmup and plate calculator
- Accounts and cloud sync with offline logging
- Gym profiles with exercise swaps and recalibration
- AI coach for questions and "why this weight", with a free usage cap

## Later

- PR detection and estimated 1RM charts
- Weekly sets per muscle group
- Stall detection and deload suggestions
- Apple Health and Health Connect sync
- Instagram share card
- Import from Strong or Hevy
- Voice mode for AirPods
- Apple Watch

## Out of scope for v1

Social feed, meal tracking, form check video, cardio programming.

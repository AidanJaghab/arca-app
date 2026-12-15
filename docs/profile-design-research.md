# Profile design research

Research date: December 2026. Goal: a profile screen for Arca that feels current, stays minimal, and runs on the existing Expo stack. No new packages.

## What the reference apps do well

**Apple Fitness and iOS 26 Liquid Glass.** Apple calls Liquid Glass its biggest visual change since iOS 7. Controls, toolbars and navigation float as translucent layers over the content. Even within Apple's own apps, people found the clear version hard to read. Apple added a frosted look during the beta and later a Tinted option in Settings. Lesson: use glass sparingly, keep text on solid or tinted surfaces, and rely on big type and rings for the "alive" feel.

**Whoop.** The home screen opens with three dials (Sleep, Recovery, Strain), each tapping into a deep dive. In April 2026 Whoop refreshed its profile so that achievements, badges and streak milestones come first, with headline all-time stats (best sleep, peak recovery, max strain) near the top. Lesson: a profile is a trophy case, not a settings dump. Lead with your own numbers.

**Oura.** The 2025 redesign cut five tabs to three (Today, Vitals, My Health). It gives "one big thing" to focus on each day, and colors shift with your data as an at-a-glance cue. Lesson: one focal element per screen, and color carries meaning.

**Ladder.** An Apple Editors' Choice app that reviewers often praise for design. It uses dark full-bleed photography, one bold accent color, a big green tick for each day you work out, and a recently rebuilt settings view. Lesson: a simple daily mark is the most motivating visual. A consistency grid is the gym version of that tick.

**Opal.** Reviews keep calling the design "amazing". Its strength is turning abstract data (screen time) into a score and gem rewards. The warning: users pushed back hard when an update added screens and complexity. Lesson: don't add steps to settings.

**Arc Search.** Praised for minimalism, a keyboard-ready start and small playful touches. Lesson: one delightful micro-interaction beats ten features.

**Linear Mobile.** Its October 2025 redesign built a custom frosted-glass material for depth and contrast instead of adopting Apple's system glass wholesale, so it works on older iOS too. Lesson: you can get the glass feel with your own tinted, layered surfaces. That suits Arca, since it has no blur library.

**Cal AI.** Onboarding puts the main action ("Scan Food") before any setup, and units are one inline toggle above the pickers. Lesson: settings should be inline controls with values visible, not separate screens.

## Trends that matter here

- **Large display type.** Bigger headline type keeps growing year over year. Use it for the name and hero numbers.
- **Bento grids.** Bento is still a staple in 2026: modular cards of varied sizes. On mobile, keep tiles to two or three per row and stack the rest.
- **Soft depth and frosted layers.** Translucent, tinted cards over a soft glow, not heavy shadows.
- **Motion and haptics on interaction.** Counts that tick up, grids that fill in, a tap on every toggle.
- **Fewer rows, more summary.** Show the value on the row (units: lb) and expand inline to change it.

## Three layout options

**A. Hero + bento + quiet settings (chosen).** A large name, a member-since line and an avatar at the top. Below that, a bento row of three tiles (week streak, total workouts, this week out of the target). Then one "alive" card: a 16-week consistency grid that fills in day by day from real workouts. Below that, four grouped cards (Training, Gym and equipment, App, Account). Every row shows its current value in grey and expands inline to edit.

**B. Ring-first.** One large Activity-style ring as the hero (workouts this week against the target), with name and stats wrapped around it, and settings in a plain list below. It feels alive, but it repeats the rings on the Stats screen and gives the profile less identity.

**C. Year timeline.** A full-width year of training as a heatmap, with the name overlaid and settings in a bottom sheet. It is striking, but a new user has an empty year, and a bottom sheet hides settings behind another step.

## Why A

It has the clearest hierarchy: who you are, how consistent you are, then controls. The consistency grid is real data that looks good from week one and gets better every workout, like Ladder's daily tick. The bento tiles echo Whoop's headline stats without copying a badge wall that Stats already has. Settings drop from stacked segmented controls to rows with quiet values, which fixes the clutter the old screen had.

## Rules for the build

- One accent (the current system blue), the system font only (SF Pro on iPhone), no custom fonts.
- Use solid card backgrounds for anything you read. The glass feel comes from a soft tinted glow behind the hero, not from blur.
- 24 pt between groups, 16 pt card padding, hairline dividers inside cards.
- A haptic tap on every toggle and row expand. Respect Reduce Motion.

## Sources

- MacRumors, iOS 26 Liquid Glass guide: https://www.macrumors.com/guide/ios-26-liquid-glass/
- Apple Newsroom, new software design: https://apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design
- CNET via AOL, Liquid Glass Clear and Tinted setting: https://www.aol.com/articles/not-fan-iphones-liquid-glass-184900770.html
- Whoop, new Home screen: https://www.whoop.com/thelocker/the-all-new-whoop-home-screen
- Gadgets & Wearables, Whoop profile refresh (April 2026): https://gadgetsandwearables.com/2026/04/07/whoop-achievements/
- 9to5Google, Oura app redesign: https://9to5google.com/2025/10/20/oura-app-redesign/
- Oura, new app experience: https://ouraring.com/blog/new-oura-app-experience/
- Ladder on the App Store: https://apps.apple.com/us/app/-/id1502936453
- Opal on the App Store: https://apps.apple.com/us/app/opal-screen-time-for-focus/id1497465230
- Arc Search on the App Store: https://apps.apple.com/app/arc-search/id6472513080
- Linear, mobile app redesign changelog: https://linear.app/changelog/2025-10-16-mobile-app-redesign
- Linear, a Linear spin on Liquid Glass: https://linear.app/now/linear-liquid-glass
- Screensdesign, Cal AI onboarding analysis: https://screensdesign.com/articles/cal-ai-onboarding-paywall-analysis/
- ABP, UI and UX trends for 2026: https://abp.io/community/articles/ui-ux-trends-that-will-shape-2026-bx4c2kow
- Moburst, app design trends 2026: https://www.moburst.com/blog/top-mobile-web-design-trends/

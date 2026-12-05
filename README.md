# Cryo Potentiometer (G1253)

A 2D puzzle game built with HTML5 Canvas and JavaScript. Slide wipers along frost-valve potentiometers to split 12 V between twin motors, time the red/amber/cyan barriers with phase countdowns, and avoid frost fractures.

## Run
Open `index.html` in any modern browser. No install, build step, or internet connection needed.

## Features
- **Five progressive vaults**:
  1. *Tutorial Vault* (1 lane, no timer, 6 s fracture delay)
  2. *Split-Lane Vault* (2 lanes, 70 s timer)
  3. *Cryo Resonance Chamber* (2 lanes, faster barrier & fracture cycles, 80 s timer)
  4. *Tri-Valve Core* (3 simultaneous lanes, 95 s timer)
  5. *Absolute Zero Gauntlet* (3 lanes, tight tolerance, staggered barriers, 105 s timer)
- **Main menu, How to Play guide, level select & progression**: Unlockable levels with 1–3 star ratings and best clear times saved in `localStorage`.
- **Settings**: Brightness, key sensitivity, theme selector (`auto` / `dark` / `light`), sound toggle, and progress reset.
- **Visual & audio feedback**: Animated circuit current flow, target-lock motor glow, frost & spark particle bursts, and Web Audio synthesizer cues.
- **Input & accessibility**: Keyboard, mouse, and touch input; pause, restart, fullscreen, and ARIA status attributes.

## Controls
- **Move wiper**: Drag, or `Left`/`Right` (`A`/`D`); hold `Shift` for fine control
- **Switch lane**: `Tab`, `Up`/`Down` (`W`/`S`), or `1`–`3` quick-select keys
- **Utilities**: `P` pause, `Esc` menu/pause, `R` restart, `M` mute sound, `F` fullscreen

## Project Structure
- `index.html` — Game container, HUD controls, and script loader
- `styles.css` — Responsive layout and Auto/Dark/Light theme styles
- `js/levels.js` — Level definitions for all 5 vaults
- `js/audio.js` — Web Audio API sound effects
- `js/particles.js` — Frost and spark particle system
- `js/game.js` — Core game loop, rendering, physics, and UI screens
- `tests/validate.ps1` — Asset, delimiter, and level-clearance validation script

## Validation
Run the validation script from PowerShell:
```powershell
powershell -ExecutionPolicy Bypass -File tests/validate.ps1
```

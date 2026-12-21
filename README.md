# Project Flexit (`projectflexit`)

Unified AI fitness platform combining three projects into one Next.js 15 application:

1. **AI Program Coach** (from `flexifit`) — Voice-driven AI fitness & diet plan generator powered by Clerk, Convex, Vapi, and Google Gemini (`/generate-program`, `/profile`, `/programs/[id]`).
2. **AI Workout Tracker** (from `workout`) — Real-time Push-Up & Squat rep counter using MoveNet + custom TensorFlow.js classifier models, angle overlays, countdown/voice cues, live form advice, video upload mode, CSV keypoint recorder, and score history (`/workout`).
3. **AI Yoga Trainer** (from `yo`) — Real-time pose coach for 7 yoga poses (Tree, Chair, Cobra, Warrior III, Downward Dog, Triangle, Shoulderstand) using MoveNet Thunder + custom 8-class TensorFlow.js model, skeleton feedback, hold timers, best score tracking, and pose tutorials (`/yoga`).

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- **`/workout`**, **`/yoga`**, **`/generate-program`**, and **`/profile`** require Clerk sign-in (configured via `.env.local`; see `.env.example` for required keys).
- After login, `/workout` and `/yoga` run TensorFlow.js inference locally in the browser; `/generate-program` and `/profile` connect to Vapi and Convex.

## Build & Production

```bash
npm run build
npm run start
```

## Project Structure

- `src/app/page.tsx` — Unified Home hub & featured programs
- `src/app/workout/page.tsx` — AI Workout Tracker (Push-Ups & Squats)
- `src/app/yoga/page.tsx` — AI Yoga Trainer & Pose Tutorials
- `src/app/generate-program/page.tsx` — Vapi Voice AI Program Generator
- `src/app/profile/page.tsx` — User Profile, Saved Plans & Unified Activity Summary
- `src/app/programs/[id]/page.tsx` — Featured Program Detail View
- `src/lib/` — Shared storage, audio, workout engine, and yoga pose definitions
- `public/workout-assets/` — Push-up & squat TFJS models, rules, audio cues, and illustrations
- `public/yoga-assets/` — Yoga TFJS model, pose reference images, and audio cue
- `convex/` — Convex schema, user sync, plan mutations, and HTTP endpoints

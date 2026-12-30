# SkyJourney Lab (Voyage)
A 3D globe web app for students and travelers to plot and animate multi-city journeys in the browser.
<!-- demo GIF: add docs/demo.gif here -->
```bash
npm install && npm run dev
```

## What it does
- Lets you build a multi-stop route by searching cities, reordering waypoints, or removing stops (starts with Mumbai).
- Resolves city names to latitude and longitude using the Open-Meteo Geocoding API with no API key required.
- Renders an interactive 3D Earth with a starfield, atmosphere shell, city markers, and animated flight paths.
- Provides playback controls to pause, resume, adjust speed, and track progress across legs.
- Includes a `VideoGenerator` component that records a 10-second WebM clip from the WebGL canvas using `canvas.captureStream(60)` and `MediaRecorder`.

## How it works
- **Stack**: React 19, TypeScript, Vite 6, and Three.js (`0.160.0`).
- `App.tsx`: Waypoint builder UI with search, up/down reordering, deletion, and toggle into the 3D view.
- `services/geoService.ts`: Calls `geocoding-api.open-meteo.com/v1/search` to turn city queries into coordinates.
- `components/FlightVisualizer.tsx`: Three.js scene, Earth textures loaded from `unpkg.com/three-globe`, spherical coordinate mapping, and playback loop.
- `components/VideoGenerator.tsx`: Client-side VP9 WebM recording via `MediaRecorder` (not currently wired into `App.tsx`).
- `services/geminiService.ts`: Deprecated stub kept in the repo; `@google/genai` remains in `package.json`.

## Run it locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

Other scripts from `package.json`:
```bash
npm run build
npm run preview
```

## Project context
Personal frontend project created for the global student community to visualize multi-city travel paths in 3D.

## License
No license file yet.

Built by [Ajith Srikanth](https://manufx.vercel.app) · [GitHub](https://github.com/dreamerskymaster)

# music-viz

**Turn your music into something you can see.**

<p align="center">
  <a href="https://off-by-some.github.io/music-viz/">🎵 Try it live</a>
</p>

music-viz is a web-based audio visualizer that creates real-time graphics synchronized to your music. You drop in an audio file, it analyzes the beats and frequency patterns, and then renders everything as animated visuals that react to what's happening in the song. You can watch it live or export the whole thing as a video.

## Example

Here's a demo featuring one of my original tracks:

<p align="center">
  <video width="800" controls style="border-radius: 8px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);">
    <source src="examples/When the Edibles Hit.mp4" type="video/mp4">
    Your browser does not support the video tag.
  </video>
</p>

This shows the circular visualization mode with automatic beat detection and reactive visual effects.

## How it actually works

The visualizer runs entirely in your browser using the Web Audio API. When you upload a track, it first does a complete pass through the audio to detect beats—looking for kicks and significant rhythmic events by analyzing spectral flux. This gives it a map of when important moments happen throughout the song.

During playback, it continuously breaks down the audio into frequency bands. Bass frequencies go one way, mids another, highs somewhere else. Each band drives different parts of the visualization, so you get bars pulsing with the kick drum, colors shifting with the melody, and effects triggering right when the beat drops.

The rendering happens on an HTML canvas, drawing everything frame by frame. When you hit record, it captures both the canvas output and the audio using MediaRecorder, keeping everything perfectly synced before bundling it into a video file you can download.

Nothing gets sent to a server. The entire process happens locally on your machine.

## Getting started

```bash
git clone https://github.com/off-by-some/music-viz.git
cd music-viz
npm install
npm run build
```

After building, just open `dist/music-viz.html` in your browser. It works straight from the file system, no web server required.

## What you can do with it

There are a couple visualization modes built in—one shows frequency data arranged in a circle with bars radiating outward, another creates flowing particle ribbons that move with the music. You can upload a background image and drag it around to position it how you want. When you're happy with how everything looks, hit the download button and it'll record a video with your audio perfectly synced.

The beat detection works automatically, so visualizations react to rhythmic patterns without you having to manually mark anything. It picks up kicks, adjusts visual effects based on energy levels, and responds to changes in the frequency spectrum as the music evolves.

## Important: Recording requirements

**You must keep the browser tab active and visible while recording.** If you switch tabs, minimize the window, or let your screen lock, the recording will develop frame gaps and timing issues. The browser throttles background tabs, which breaks the frame-by-frame capture process. Just let it run in the foreground until the recording finishes—it'll stop automatically when the track ends.

## If you want to customize things

All the visual parameters live in a config file at `js/config.ts`. You can adjust how many frequency bars get drawn, change the cutoff points between bass/mids/highs, tune the beat detection sensitivity, modify how fast visual effects decay, and control dozens of other parameters. Every setting has a comment explaining what it does.

```typescript
export const VISUALIZATION_CONFIG = Object.freeze({
  BAR_COUNT: 360,                    // Number of frequency bars
  BASS_CUTOFF_HZ: 250,               // Where bass ends, mids begin
  KICK_MIN_TIME_BETWEEN: 0.1,        // Min seconds between detected kicks
  SHAKE_DECAY: 0.9,                  // How quickly shake effects fade
  // ... plenty more
});
```

Change whatever you want, run `npm run build` again, and your adjustments take effect.

## Adding your own visualizations

If you want to create a new visualization mode, make a new file in `js/visualization/` and extend the base renderer class:

```typescript
export class MyVisualization extends BaseVisualizationRenderer {
  renderVisualization(state: VisualizationState, audioData: AudioData) {
    // Your rendering code goes here
    // Beat detection and audio processing are already handled
  }
}
```

The base class takes care of all the audio analysis, beat detection, and state management. You just focus on drawing things to the canvas based on the data it gives you. Export your visualization from `js/visualization/index.ts` and add it to the mode selector in `main.ts`.

## Contributing

If you want to contribute, feel free to fork the repo and submit a pull request. The codebase uses TypeScript with strict type checking enabled, so make sure everything passes `npx tsc --noEmit` before you submit. If you're adding a new visualization, just include a quick description of what makes it different from the existing ones.

## Development

```bash
npm install        # Get dependencies
npm run build      # Bundle everything into a single HTML file
npm run deploy     # Push to GitHub Pages
```

The build outputs a single HTML file with all JavaScript inlined. Vite handles the bundling, and the result works offline without needing a server running.

---

Built with TypeScript and the Web Audio API  
Created by [Cassidy Bridges](https://github.com/off-by-some)

MIT Licensed • 2025
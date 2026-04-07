# AudioMath Quest: Kerala Adventure

An accessible, audio-first math learning game designed specifically for visually impaired users.

## 🚀 Setup Instructions

This game is built with pure HTML, CSS, and JavaScript, meaning there are no complex build tools or dependencies required. It is fully offline-capable once loaded.

1. **Clone or Download** this directory.
2. **Open `index.html`** in any modern web browser (Chrome, Edge, Firefox, Safari).
3. **Turn your volume up.**
4. Click "Start Adventure" or press **Enter** (if using a screen reader focusing via keyboard) to begin.

## ♿ Accessibility Features

- **Audio-First Design**: All instructions, feedback, and math questions are read aloud using the Web Speech API (Text-to-Speech).
- **Keyboard Navigation**:
  - `Enter`: Submit answer or start game.
  - `Space`: Replay the current question or instruction.
  - `H`: Receive an audio hint for the current problem.
- **Screen Reader Compatibility**: 
  - Uses `aria-live="polite"` and `aria-live="assertive"` to dynamically announce UI updates.
  - Uses `aria-hidden="true"` selectively to prevent screen readers from reading raw text on top of the in-built Text-to-Speech narration, preventing overlapping voiceover.
- **High Contrast UI**: For users with low vision, a dark mode aesthetic with large, neon-accented typography ensures maximum legibility.

## 🧠 Adaptive Difficulty System

The game dynamically adjusts its difficulty based on the player's real-time performance to prevent frustration or boredom:

- **Tracking**: The engine tracks the most recent 5 completed questions.
- **Leveling Up**: If accuracy hits >= 80% (4 out of 5 correct) and the player has answered at least 5 questions, the difficulty increases (e.g., from Addition to Subtraction, or Multiplication).
- **Leveling Down**: If accuracy falls to <= 40% (2 or fewer correct in the last 5), the difficulty safely steps down.
- **Stages**: Scoring points unlocks progressively challenging, thematic stages (Village -> Forest -> Mountain) which introduce dynamic ambient background noises synthesized dynamically.
- **State Saving**: Score and Level are saved locally in the browser so progress isn't lost upon quick refreshes.

---

## 💡 Developer Reflection

Building "AudioMath Quest: Kerala Adventure" reinforced the value of designing *with* audio constraints rather than bolting them onto a visually complete product. Emphasizing keyboard shortcuts and Text-to-Speech immediately reshaped the architecture, centralizing control flow around asynchronous `speechSynthesis` callbacks to ensure the user is never overwhelmed by overlapping narration or unexpected inputs.

I learned that relying purely on HTML/JS allows for robust offline capabilities, heavily utilizing the Web Audio API to synthesize ambient noises (like river flow or wind) using mathematical filters and oscillators. This prevents the need to ship heavy `.mp3` assets, ensuring near-instant loading and guaranteed offline functionality.

One major challenge was balancing the built-in screen reader software (e.g., NVDA or VoiceOver) with the app's internal Web Speech API. Adding strategic `aria-hidden` attributes to visual question text solved double-read issues, giving total control over the pacing and intonation of the math problem delivery—which is critical for cognition. Ultimately, making accessibility the foremost design pillar produced an interface that is remarkably clean and fundamentally distinct in its user interaction loop.

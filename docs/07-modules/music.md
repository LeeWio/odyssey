# Music player

Open the shared player with the headphones in the navbar, the command palette, the control center, or Ctrl+Alt+M (⌘+Option+M on macOS).

## Interaction

- Click the capsule or press Enter on its expand button to open the full player. The play button works independently in either size.
- The chevron returns to the capsule. Escape goes back one level from the queue, full controls or capsule. An outside press also steps back while passing the press through to the page.
- The player uses the HeroUI Sheet surface styles without the modal backdrop, focus trap or swipe transform. The page remains interactive.
- The capsule expands upward and equally to both sides. Its bottom edge stays above the safe area and its horizontal center stays fixed throughout expansion and collapse. Both sizes inherit the site theme. Motion projects the same cover, track information and play control between positions. A shared spring changes the actual dimensions, corner radii and typography. The thumbnail spreads into a blurred, full-panel backdrop. Its color fades into the theme surface beneath the text and dims when the queue opens. The controls fade in separately. Reduced motion jumps directly to the final layout.

## Playback

The global MediaProvider hosts one HeroUI Pro AudioPlayer. Closing the controls or navigating within the app preserves playback. A full reload ends the session.

- First open requests the weekly Audius Lo-Fi chart, skipping gated or unavailable tracks and repeated artwork. Up to twelve tracks play in sequence.
- Audio loads on play. The cover shows a Waveform processing indicator while loading or buffering. It uses no microphone input and does not fetch the stream for analysis.
- Click, drag or use the arrow keys to seek on the waveform. The elapsed time previews a drag and the audio seeks on release. Tracks without normalized `peaks` share one illustrative waveform. Position and duration always follow the track.
- Previous, next and the queue switch tracks. Shuffle and save use HeroUI toggle buttons. The heart saves a track locally under `odyssey_music_saved`.
- The play control retries a failed stream. If the catalog fails, retry reloads the catalog.

## Verification

Run `bun x playwright test tests/e2e/music-player.spec.ts` to check layout, shared element identity, uninterrupted playback, keyboard and touch interaction, queue selection, reduced motion and recovery with intercepted responses.

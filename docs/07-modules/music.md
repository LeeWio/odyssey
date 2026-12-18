# Music player

Open the shared player with the headphones in the navbar, the command palette, the control center, or Ctrl+Alt+M (⌘+Option+M on macOS).

## Interaction

- Click the capsule or press Enter on its expand button to open the full player. The play button works independently in either size.
- The chevron returns to the capsule. Escape goes back one level from the queue, full controls or capsule. An outside press also steps back while passing the press through to the page.
- The player uses the HeroUI Sheet surface styles without the modal backdrop, focus trap or swipe transform. The page remains interactive.
- The capsule expands upward and equally to both sides. Its bottom edge stays above the safe area and its horizontal center stays fixed throughout expansion and collapse. Both sizes inherit the site theme. Motion projects the same cover, track information and play control between positions. A shared spring changes the actual dimensions, corner radii and typography. The thumbnail spreads into a blurred, full-panel backdrop. Its color fades into the theme surface beneath the text and dims when the queue opens. The controls fade in separately. Reduced motion jumps directly to the final layout.

## Publishing music

Start Nexus with Docker Compose. Apply migrations through V208 before using the music endpoints. V206 stores the ordered article soundtrack and V207 adds track details, cover references and homepage order to uploaded files. V208 backfills the searchable title, artist and album. Search also checks the original file name.

- In Dashboard → Materials → Music library, upload one or more files, preview tracks and edit the title, artist, album, artwork or LRC lyrics. Files are limited to 50 MiB each. The upload limit is 20 requests per minute, including cover uploads. Imports report the current file and stage. Cancel stops the current request and remaining queue. Retry resumes unfinished steps while the picker remains mounted. Rate-limited imports resume after a minute unless dismissed. An interrupted cover upload leaves a playable song and can be completed by retrying or importing the file again.
- Select tracks across pages to update artist and album, add homepage recommendations in selection order or review usage before deletion. Blank fields keep existing values. Stale edits fail individually. Only verified unused files qualify for permanent deletion. The server checks usage again on deletion.
- Add tracks to the featured list, reorder them and save. The homepage and empty player use this list. Uploading alone keeps the song off the homepage.
- In Article settings → Article music, choose uploaded tracks or upload directly. Drag or use the arrow buttons to change the order. Selecting up to 50 distinct tracks creates one looping queue. Remove all tracks to clear the soundtrack.
- The editor stores the selection separately from the document. Omitting music on update keeps the saved soundtrack. Explicit null clears it. Nexus checks the audio file IDs and URLs and snapshots track details for the article and its revisions. Published articles retain their saved titles and artwork until updated. Lyrics are fetched on demand for tracks with a lyrics key.
- Check usage in Materials before deletion. References from articles, revisions, drafts, featured tracks and cover assignments protect files.

## Playback

The shared MediaProvider hosts one HeroUI Pro AudioPlayer. Closing the controls preserves playback. Reloading the tab restores the last regular queue and position paused.

- Article music starts on entry if the reader allows it and another queue is idle. On articles with a soundtrack, the headphones in the reading toolbar open the global player without changing playback. If the browser blocks autoplay, a tap on non-interactive article text retries the same track once. WeChat can also retry once when its bridge becomes ready. If playback is still blocked, press Play in the global player. Pausing or starting another audio source cancels the pending retry. If another queue is active, open the queue in the expanded player to switch to article music. Code wrapping is available under More on articles with code. Inline audio temporarily pauses music and completing that clip resumes it. Leaving restores the previous paused queue unless the reader selected something else.
- The player skips a broken stream and stops after exhausting the queue. Playback settings control volume, mute, article autoplay and single-track repeat. Shuffle and single-track repeat are mutually exclusive.
- The browser stores favorites, up to 30 recently played tracks, volume and article autoplay preference locally. Clearing site data resets them.
- Click, drag or use arrow keys to seek. Uploads use locally measured peaks when decoding finishes within budget. Files over 12 MiB or 180 seconds use an illustrative waveform. Timestamps in LRC lyrics let readers jump to a line.

## Verification

Run `bun run test:unit` and the Playwright suites for article music, the music player, the home lanyard, dashboard assets, editor drafts and rich-text audio. For an end-to-end storage check, upload a tagged audio file through the Next.js proxy to a Docker test instance, publish an article and verify a byte range request receives HTTP 206.

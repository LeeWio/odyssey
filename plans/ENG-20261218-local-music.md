# ENG-20261218-LOCAL-MUSIC

Use uploaded audio for music throughout Odyssey. Let authors select tracks in publication order without introducing separate single-track and playlist modes. Preserve the rich-text audio node and the shared player.

1. Deploy [Nexus #56](https://github.com/LeeWio/nexus/pull/56) through V207 first. Check the five music operations and the public featured list. No automatic import of third-party playlists.
2. Upload and edit tracks in Materials. Verify the homepage only uses selected tracks, article settings survive drafts and removal clears the soundtrack.
3. Check looping, browser autoplay denial, inline audio interruptions, failed files, mobile controls and reduced motion. Playback history and preferences stay in the browser.
4. Verify the retired music proxy and shared-list routes return 404. Keep the API console usable. No production test uploads or publication.

Run preflight, the pinned OpenAPI operation check, production build and focused Chromium tests. Verify the served revision after rollout. Restore the previous web image before any backend rollback. Keep stored audio and schema intact.

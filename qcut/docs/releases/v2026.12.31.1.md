---
version: "2026.12.31.1"
date: "2026-12-31"
channel: "stable"
---

# Offcut v2026.12.31.1

### Added

- Razor tool (B). Hold Shift to cut every track at once.
- Split all tracks (Ctrl+Shift+B), ripple delete, and jump from cut to cut.
- Markers with names and colors. Press M to add one, Shift+M for the next.
- Voice-over recording from the timeline toolbar.
- Volume and fade handles on audio clips, and keyframe marks on clips.
- J, K, L playback, loop, preview speed, and a compare button in the player.
- Undo history list, fit timeline to window, close all gaps, and rename tracks.

### Changed

- The split key cuts every selected clip under the playhead, so a clip and its linked audio are cut together.

### Fixed

- Ripple delete across tracks no longer removes clips that were not selected.
- Ripple delete and closing a gap move every later clip, so none is left behind for others to land on.
- After a cut, linked video and audio stay in pairs, so deleting one part leaves the others alone.
- Animations, color, audio, and mask keyframes keep their timing when a clip is cut.
- Closing a gap no longer pushes clips on other tracks into each other, and leaves locked tracks alone.
- Fades are no longer repeated at a cut, and a cut at a clip's edge no longer leaves a sliver.
- Shortcuts that change nothing no longer add an empty undo step.
- The clock under the player moves during playback, and actions use the live playhead.
- Color previews show the real result instead of an approximation.
- On Windows, a composed export can no longer replace its own source file when the names differ only in upper and lower case.
- On Windows, the app shows its own name in Task Manager and security prompts.

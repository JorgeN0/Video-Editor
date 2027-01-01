---
version: "2027.01.01.2"
date: "2027-01-01"
channel: "stable"
---

# Offcut v2027.01.01.2

### Fixed

- Some exports had a single black picture where two clips meet, or at the very end. Every picture is now filled, also when a cut falls between two pictures of the video.
- Exports with a blend mode on a clip could take many times longer than needed.

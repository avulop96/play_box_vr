# VR Box Player

Offline-first static web app for Android Chrome + passive dual-lens VR viewers.

## Run / deploy
- Serve this folder from a local static HTTP server or publish it to GitHub Pages.
- HTTPS is required for Device Orientation on many browsers and for PWA installation.
- No backend, account, remote API, or CDN is used.

## Current implementation
- Local image/video import (JPEG, PNG, WebP, MP4, WebM); metadata and Blob records stored in IndexedDB.
- WebGL renderer draws independent left/right eye viewports. SBS/TB content is sampled from the matching half for each eye; Mono content is duplicated. Eye swap is available for incorrectly authored sources.
- Library filenames are visually shortened to 12 characters (full name remains available on hover/title); each item has explicit Play and Delete actions.
- 2D Cinema preserves source aspect ratio in a centered 16:9 viewing area. VR mode uses two side-by-side eye viewports with optional oval edge mask; it does not crop each eye to a hard circle.
- 2D cinema mode; panorama sampling for 180°/360° equirectangular media.
- Mono, side-by-side and top-bottom source layouts; sensor permission, smoothing, recenter, touch drag fallback.
- Calibration controls: zoom, global offsets, stereo alignment offset, FOV, Brown-style radial K1/K2 approximation, vignette, oval mask and eye swap. Distortion and vignette default to zero until calibrated.
- PWA shell cache and offline app shell.

## Important limitations (honest)
- Renderer is a small custom WebGL implementation, **not Three.js**. Three.js could not be bundled in this environment without retrieving its package source; no CDN dependency was introduced.
- SBS expects one video/image containing left-eye and right-eye views side by side. The app maps each half to its corresponding eye; it does not create two separate video files or synthesize depth from ordinary 2D media. Mono content in VR180/360 is duplicated for both eyes and remains 2D.
- VR180 expects a compatible equirectangular 180° source; fisheye / dual-fisheye formats are not automatically converted.
- Lens distortion is a per-eye radial approximation, not Google Cardboard’s device-specific distortion mesh. Correct K1/K2, optical centers and lens geometry depend on the exact headset; use a grid test through the physical lenses and keep distortion at zero until adjusted. The viewer profile does not yet import Cardboard QR/device parameters.
- Stereo alignment is a small opposing horizontal image shift for the two eyes. It is not a physical IPD measurement and cannot replace adjusting the viewer or loading a measured headset profile.
- Video audio starts muted to comply with browser autoplay policies; tap unmute after playback.
- IndexedDB Blob persistence is quota-dependent. Large media may fail to store; the app does not upload media.
- PWA offline shell is cached after the first successful HTTPS visit. Imported media is kept in IndexedDB on that device, not in the service-worker cache.
- Device orientation support and permission prompts vary by browser/device. Sensor permission is requested only after pressing Sensor.

## Validation
Static syntax and file-integrity checks should be run after changes. Real Android headset, device orientation, fullscreen, media codec, GPU and offline-install behavior still require device testing.


### Playback controls
- Replay (↻) seeks the active video to the beginning and starts it again.
- Loop (⟲) toggles native video looping for the active video; it is off by default.
- Both controls are disabled for still images.


## Aspect-ratio rendering fix (V4.2)

Cinema and SBS/Mono flat-frame rendering now use a contain/letterbox calculation based on the actual source dimensions and the active eye viewport. The complete frame is preserved; non-matching aspect ratios show black bars rather than stretching or cropping. SBS uses the aspect ratio of one eye's half-frame; Top/Bottom uses the aspect ratio of one eye's half-height frame. Panorama modes still require compatible equirectangular media and are projected through the panorama mapping path rather than treated as flat 16:9 video. Service worker shell cache is `vrbox-shell-v4`.

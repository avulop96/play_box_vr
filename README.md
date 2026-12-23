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


## V4.1 – Media playback reliability
- Playback UI follows actual `play`, `pause`, `ended`, `loadedmetadata`, and `error` media events.
- Replay waits for metadata before seeking to the beginning.
- Seeking is guarded until duration and metadata are available.
- Closing or switching media detaches the previous source before revoking its object URL.
- Loop state is reflected by the button and applied to the next opened video.
- Service worker cache key bumped to `vrbox-shell-v4` to refresh deployed clients.

Automated checks performed in this build: JavaScript syntax checks, HTML ID/reference validation, manifest JSON validation, archive integrity, and MP4 fixture decode. A full Chromium page run was attempted, but the available browser runtime blocks navigation with `ERR_BLOCKED_BY_ADMINISTRATOR`; real browser playback therefore remains unverified in this environment.

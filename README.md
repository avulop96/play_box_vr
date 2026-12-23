# VR Box Player

Offline-first static web app for Android Chrome + passive dual-lens VR viewers.

## Run / deploy
- Serve this folder from a local static HTTP server or publish it to GitHub Pages.
- HTTPS is required for Device Orientation on many browsers and for PWA installation.
- No backend, account, remote API, or CDN is used.

## Current implementation
- Local image/video import (JPEG, PNG, WebP, MP4, WebM); metadata and Blob records stored in IndexedDB.
- WebGL renderer draws independent left/right eye viewports for VR modes; mono panorama sources are duplicated to both eyes, while SBS/TB sources are mapped to the corresponding eye.
- Library filenames are visually shortened to 12 characters (full name remains available on hover/title); each item has explicit Play and Delete actions.
- 2D Cinema uses a centered 16:9 viewing frame; VR modes use two circular/oval lens windows across the phone display.
- 2D cinema mode; panorama sampling for 180°/360° equirectangular media.
- Mono, side-by-side and top-bottom source layouts; sensor permission, smoothing, recenter, touch drag fallback.
- Calibration controls: zoom, offsets, FOV, approximate radial distortion and vignette.
- PWA shell cache and offline app shell.

## Important limitations (honest)
- Renderer is a small custom WebGL implementation, **not Three.js**. Three.js could not be bundled in this environment without retrieving its package source; no CDN dependency was introduced.
- SBS expects one video/image containing left-eye and right-eye views side by side. The app maps each half to its corresponding eye; it does not create two separate video files or synthesize depth from ordinary 2D media. Mono content in VR180/360 is duplicated for both eyes and remains 2D.
- VR180 expects a compatible equirectangular 180° source; fisheye / dual-fisheye formats are not automatically converted.
- Lens distortion is a generic radial approximation; true optical calibration requires the specific headset lens profile.
- The IPD slider is stored as a calibration parameter but does not yet shift camera projection by physical eye separation.
- Video audio starts muted to comply with browser autoplay policies; tap unmute after playback.
- IndexedDB Blob persistence is quota-dependent. Large media may fail to store; the app does not upload media.
- PWA offline shell is cached after the first successful HTTPS visit. Imported media is kept in IndexedDB on that device, not in the service-worker cache.
- Device orientation support and permission prompts vary by browser/device. Sensor permission is requested only after pressing Sensor.

## Validation
Static syntax and file-integrity checks should be run after changes. Real Android headset, device orientation, fullscreen, media codec, GPU and offline-install behavior still require device testing.

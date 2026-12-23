# VR Box Player

Offline-first static web app for Android Chrome + passive dual-lens VR viewers.

## Run / deploy
- Serve this folder from a local static HTTP server or publish it to GitHub Pages.
- HTTPS is required for Device Orientation on many browsers and for PWA installation.
- No backend, account, remote API, or CDN is used.

## Current implementation
- Local image/video import (JPEG, PNG, WebP, MP4, WebM); metadata and Blob records stored in IndexedDB.
- WebGL renderer draws independent left/right eye viewports for stereo layouts.
- 2D cinema mode; panorama sampling for 180°/360° equirectangular media.
- Mono, side-by-side and top-bottom source layouts; sensor permission, smoothing, recenter, touch drag fallback.
- Calibration controls: zoom, offsets, FOV, approximate radial distortion and vignette.
- PWA shell cache and offline app shell.

## Important limitations (honest)
- Renderer is a small custom WebGL implementation, **not Three.js**. Three.js could not be bundled in this environment without retrieving its package source; no CDN dependency was introduced.
- 3D SBS is a source-layout presentation mode. It does not synthesize depth from 2D media.
- VR180 expects a compatible equirectangular 180° source; fisheye / dual-fisheye formats are not automatically converted.
- Lens distortion is a generic radial approximation; true optical calibration requires the specific headset lens profile.
- The IPD slider is stored as a calibration parameter but does not yet shift camera projection by physical eye separation.
- Video audio starts muted to comply with browser autoplay policies; tap unmute after playback.
- IndexedDB Blob persistence is quota-dependent. Large media may fail to store; the app does not upload media.
- PWA offline shell is cached after the first successful HTTPS visit. Imported media is kept in IndexedDB on that device, not in the service-worker cache.
- Device orientation support and permission prompts vary by browser/device. Sensor permission is requested only after pressing Sensor.

## Validation
Static syntax and file-integrity checks should be run after changes. Real Android headset, device orientation, fullscreen, media codec, GPU and offline-install behavior still require device testing.

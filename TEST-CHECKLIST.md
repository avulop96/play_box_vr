# Manual acceptance checklist
- [ ] Open on Android Chrome over HTTPS.
- [ ] Import JPEG/PNG/WebP and MP4/WebM.
- [ ] Reload and confirm IndexedDB library persistence.
- [ ] Confirm stereo left/right viewport split in landscape.
- [ ] Confirm 180/360 panorama orientation and seam behavior.
- [ ] Grant/revoke device orientation permission; test recenter.
- [ ] Test touch drag when sensor is off.
- [ ] Test calibration sliders and reload persistence.
- [ ] Install PWA, reload once, then test offline shell.
- [ ] Test large files and storage quota behavior on target device.


## VR optics regression checks (V2)
- [ ] SBS test chart: left half red, right half blue; left/right eye must receive the correct full half.
- [ ] Toggle eye swap and verify the two eyes reverse.
- [ ] Mono 16:9 source in VR duplicates to both eyes without stretching (letterbox/pillarbox as needed).
- [ ] SBS 16:9 source (each eye 8:9) fills the corresponding eye viewport without stretching.
- [ ] Cinema remains a single 16:9 image and ignores VR lens mask/distortion.
- [ ] With K1/K2 = 0, no radial warp; adjust through physical lenses using a straight-line grid.
- [ ] Oval mask can be disabled; verify its edge does not crop important content.
- [ ] Test left/right swap and stereo alignment on the actual viewer.
- [ ] Verify orientation and fullscreen on Android Chrome in landscape.

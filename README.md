# THE HOLLOW: HUNTER  (VR, you are the monster)

Kill 4 of 6 humans before 3 of them escape. They are trying to restore power (3 stations) to open the exit.

Maps: THE BACKROOMS, ST. MERCY HOSPITAL, OMEGA SCIENCE LAB (new layout every run).

## Controls (Quest)
- Arm locomotion (Gorilla Tag style): touch floors, walls and ceilings with your hands and push/pull to move. Let go to fly.
- Touch a human with a claw, or get your head near them, to kill.
- A/B/X/Y: Sense (see humans through walls, 14s cooldown).
- Right stick: snap turn. Left stick click: switch between ARM and STICK movement (stick = left stick walks).
- Menu: point with either controller, pull trigger.

Desktop test: WASD, mouse, Q = sense, Enter = back to menu.

## Play it now (no APK)
WebXR needs HTTPS. Upload this whole folder to GitHub Pages / Netlify / itch.io (HTML5), open the link in the
Meta Quest Browser, press "Enter VR".  (Local test: `python3 -m http.server`, open http://localhost:8000 on a PC.)

## Make an APK (Quest)
This folder is already a PWA (manifest.webmanifest, sw.js, icons, three.js bundled locally, works offline).
Meta's packaging tool turns a hosted PWA into an APK:

1. Host the folder over HTTPS (see above). Edit `ovr_package_name` in manifest.webmanifest to your own id, e.g. com.yourname.hollowhunter.
2. Install Node 18+, a JDK and the Android SDK (Bubblewrap can download these for you the first time it runs).
3. `npm install --global @meta-quest/bubblewrap-cli`
4. `mkdir apk && cd apk && bubblewrap init --manifest=https://YOUR-HOST/manifest.webmanifest`
   - choose the *immersive* mode when asked, create a signing key when asked
5. `bubblewrap build`  -> produces app-release-signed.apk
6. Sideload: enable Developer Mode on the headset, then `adb install app-release-signed.apk`
   (it shows under Unknown Sources in the Quest library).

Full, current instructions: https://developers.meta.com/horizon/documentation/web/pwa-packaging/
If the app opens with a URL bar, you need to publish the Digital Asset Links file that Bubblewrap prints at the end of the build.

# SHIOKAZE (潮風) — Multi-Agent GTA-Style Coastal Mobile Game Architecture

A lightweight, **100% offline-playable** 3D open-world mobile game combining a peaceful Japanese seaside town (*HANAMI* vibe) with **GTA 5–inspired Pacific Coast freedom**: smooth **non-blocky sculpted 3D assets**, **3rd-person / 1st-person camera toggle**, **live coastal minimap radar**, **drivable rounded retro coastal car**, working railway crossing, enterable cafe & stationery shop, living NPCs, street cat, photography mode, and a **zero-PC-load GitHub Actions Cloud APK Builder**.

## Specialized Agent Roster

| Agent Name | Dedicated Module(s) | Responsibility |
|---|---|---|
| `environment-sculptor` | `src/world.js` | Smooth coastal terrain, Rayleigh sky dome, cumulus clouds, Fresnel ocean shader, curved-hull boats & lighthouse, piers, organic alpha-cutout trees, torii gates, stairs, seagulls, puddles, fallen petals |
| `architecture-builder` | `src/town.js` | 12 curved-roof Japanese coastal houses, balconies, AC units, gutters, fences, utility poles w/ transformers & wires, swaying laundry, curved parked bicycles, vending machine, postbox, lamps |
| `railway-engineer` | `src/railway.js` | Sky-reflecting steel rails, curved-roof Shiokaze station, animated crossing barriers & lights, smoothly rounded 2-car coastal train |
| `interiors-designer` | `src/interiors.js` | Enterable Kissaten Nagisa Cafe & Bunbougu Umibe Shop, openable sliding glass doors, warm pendant lamps, copper kettle, jars, postcard table, sculpted Kenji-san & Hana-san owners |
| `vehicle-character-artist` | `src/vehicles.js`, `src/player.js` | Sleek rounded drivable coastal Kei-coupe + parked scooter; sculpted 3rd-person/1st-person player character, held coffee/bag, driving physics & mobile controls |
| `living-town-animator` | `src/npcs.js` | 12 smooth sculpted walking NPCs (bump-to-stop dialogue), 3 ambient NPCs, roaming sculpted calico cat "Mikan" |
| `gameplay-ui-engineer` | `src/minimap.js`, `src/minigames.js`, `src/cameraMode.js`, `src/ui.js`, `styles/main.css`, `index.html` | GTA-style circular minimap radar, mobile HUD, 1st/3rd-person toggle, coffee/toast mini-games, 3D postcard inspector, Camera Mode, Photo Album & Settings |

## Cloud Android APK Build (Zero PC Load!)

Push this folder to a GitHub repository and open **Actions → Build Offline Android APK → Run workflow**. GitHub's cloud runner compiles and uploads a ready-to-install **`shiokaze-debug.apk`** (~5 MB) with zero Android Studio or Node.js load on your PC!

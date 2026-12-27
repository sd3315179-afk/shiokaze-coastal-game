# SHIOKAZE (潮風) — Phase 1 Constraints & Phase 3 Measured Town Blueprint

## Phase 1 — Target Mobile Hardware & Engine Constraints

- **Engine**: Offline Three.js WebGL (`./vendor/three.min.js`, zero external network assets or 3D model downloads).
- **Offline Delivery**: PWA Service Worker (`sw.js`) caches HTML, CSS, local Three.js, manifest, and every `src/*.js` module for 100% offline play.
- **Mobile GPU Quality Tiers & Dynamic Resolution Scaling**:
  - `Low`: pixel ratio capped at `0.75–1.0×`, shadows disabled, 1-pass PostFX bloom disabled.
  - `Medium`: pixel ratio capped at `1.0–1.25×`, PCF shadows enabled, PostFX disabled for thermal efficiency.
  - `High`: pixel ratio capped at `1.25–1.75×`, PCFSoftShadowMap enabled, 1-pass custom ACES + bloom PostFX enabled.
  - **Dynamic Resolution Scaling (DRS)**: samples rolling FPS every 1.2s and adjusts `pixelRatio` within `[0.65, tierMax]` smoothly when FPS drops below 34 or recovers above 52.
- **Target Budgets (mid-range smartphone)**:
  - Active Draw Calls: `< 260` (merged geometries for rails, sleepers, fences, foliage, railings)
  - Visible Triangles: `< 250k`
  - Texture Memory: procedural offscreen `<canvas>` textures (`256–512px`, `anisotropy <= 4`)
  - Touch Viewport: `viewport-fit=cover`, safe-area padding, `touch-action: none` on joystick, multi-touch separated IDs for joystick vs look drag vs camera pinch-zoom.
- **Authentic Japanese Coastal Town Details Planned & Implemented**:
  - Overhead catenary utility poles with ceramic insulators, drum transformers & sagging service drops
  - Weathered plaster/cedar walls, tiled gabled roofs, balconies, AC condenser units with conduit hoses, gutters
  - Shop signboards (`喫茶 渚`, `文房具 うみべ`, `みなと茶屋`), stickers, indigo swaying noren curtains
  - Cycle stands with curved retro bicycles, Ramune vending machine, red cylindrical postbox, town map boards (Central Street + Hilltop Viewpoint)
  - Hanging laundry swaying in ocean breeze, stone garden walls, potted hydrangeas, fallen sakura petals, wet puddle reflections
  - Living world: 12 walking townspeople (bump-to-stop + turn + greet), Shige-san watering hydrangeas with falling droplets, ambient coastal NPCs, and roaming calico cat **Mikan** snapped strictly to terrain height.

---

## Phase 3 — Measured Town Blueprint (Exact Coordinates, Meters)

Coordinate convention: `Y` up (`0.0` = Central Street & Promenade pavement), `North = -Z` (Hilltop), `South = +Z` (Ocean), `West = -X`, `East = +X`.

### Playable Bounds & Terrain Zones (`src/worldHeight.js`, `src/collision.js`)
| Zone | X Range | Z Range | Ground Y | Surface |
|---|---|---|---|---|
| World Clamp (Foot) | `-42.0 .. +42.0` | `-50.5 .. +39.0` | varies | — |
| World Clamp (Car) | `-42.0 .. +42.0` | `-19.0 .. +24.6` | `0.0` | pavement / gravel |
| Central Street | `-4.2 .. +4.2` | `-20.0 .. +17.5` | `0.0` | pavement |
| Seaside Back Alleys | `|X| > 4.4` | `+0.6 .. +4.2` | `0.0` | pavement |
| Railway Corridor | `-86.0 .. +86.0` | `+12.65 .. +16.35` | `0.04` (rails `0.24`) | gravel |
| Railway Crossing | `-4.2 .. +4.2` | `+11.7 .. +17.3` | `0.0` | pavement |
| Shiokaze Station Platform | `-30.5 .. -13.5` | `+9.6 .. +12.6` | `0.36` | concrete |
| Harbour Promenade | `-42.0 .. +42.0` | `+17.5 .. +25.4` | `0.0` | pavement |
| Quiet Cove Beach | `-4.8 .. +5.4` | `+25.4 .. +31.8` | `0.0 → -1.55` | sand |
| West Harbour Pier | `-19.8 .. -16.2` | `+25.4 .. +38.4` | `0.0` | wood |
| East Harbour Pier | `+15.2 .. +18.8` | `+25.4 .. +38.4` | `0.0` | wood |
| East Lighthouse Breakwater | `+29.4 .. +40.6` | `+25.4 .. +37.3` | `0.0` (`lh` at `35.2, 33.4`) | stone |
| Shrine Staircase (34 steps) | `-3.2 .. +3.2` | `-40.0 .. -20.0` | `0.0 → +11.5` | stone |
| Hilltop Viewpoint Deck | `-10.8 .. +10.8` | `-51.2 .. -40.2` | `+11.5` | stone |
| Ocean Level | all open water | `> +25.4` | `-1.6 ± 0.26` wave | GLSL Fresnel water |

### 3 Enterable, Interactive Spaces (`src/interiors.js`)
| Building | Center `(X, Z)` | Footprint `(W × D)` | Floor Y | Door `(X, Z)` | NPC Owner | Interactions |
|---|---|---|---|---|---|---|
| **Kissaten Nagisa (Cafe)** | `(-8.2, -4.3)` | `7.6 × 7.4` | `0.04` | `(-4.4, -4.3)` faces `+X` | Kenji-san | Sliding door, Menu, Touch Pour-Over Coffee (filter → grounds → touch pour/swirl), Thick Buttered Toast |
| **Bunbougu Umibe (Stationery)** | `(+8.2, -4.3)` | `7.6 × 7.4` | `0.04` | `(+4.4, -4.3)` faces `-X` | Hana-san | Sliding door, 3D Postcard Drag/Flip Inspector, Hand-Bound Notebooks, Paper Shopping Bag |
| **Minato Chaya (Harbour Matcha & Bakery)** | `(-24.0, +22.0)` | `4.8 × 3.8` | `0.04` | `(-21.6, +22.0)` faces `+X` | Mina-san | Sliding door, Matcha Latte, Warm Melonpan, Seaside Taiyaki, Harbour Stamp Book |

### Exterior Residential Houses (11 non-overlapping houses, `src/town.js`)
| # | Center `(X, Z)` | Size `(W × D)` | Facing | Stories |
|---|---|---|---|---|
| 0 | `(-10.5, -14.2)` | `5.8 × 4.6` | South (`0`) | 2 |
| 1 | `(+10.5, -14.2)` | `5.8 × 4.6` | South (`0`) | 2 |
| 2 | `(-20.2, -5.0)` | `5.6 × 4.5` | South (`0`) | 2 |
| 3 | `(-20.6, -14.2)` | `5.6 × 4.5` | South (`0`) | 1 |
| 4 | `(+20.2, -5.0)` | `5.6 × 4.5` | South (`0`) | 2 |
| 5 | `(+20.6, -14.2)` | `5.6 × 4.5` | South (`0`) | 1 |
| 6 | `(-21.2, +5.8)` | `5.6 × 4.4` | North (`π`) | 2 |
| 7 | `(+12.2, +6.8)` | `5.4 × 4.5` | North (`π`) | 2 |
| 8 | `(+22.0, +6.8)` | `5.4 × 4.5` | North (`π`) | 1 |
| 9 | `(-29.2, -4.8)` | `5.4 × 4.4` | South (`0`) | 1 |
| 10 | `(+29.8, -4.6)` | `5.4 × 4.4` | South (`0`) | 1 |

### Key Landmarks, Vehicles & Interactables
- **Player Spawn**: `(0.0, 0.0, +8.2)` facing North (`yaw = 0`)
- **Parked Coastal Kei-Coupe (Drivable)**: `(+2.0, 0.0, +2.2)`
- **Ramune Vending Machine**: `(+5.45, 0.0, +6.2)`
- **Central Town Map Board**: `(-3.35, 0.0, +7.6)`
- **Hilltop Viewpoint Town Map Board**: `(-3.6, +11.5, -45.4)` overlooking the harbour & railway
- **Hilltop Overlook Plaque**: `(0.0, +11.5, -43.2)`
- **Shiokaze Station Timetable**: West platform `(-22.0, +0.36, +11.1)`
- **East Point Lighthouse**: `(+35.2, +0.16, +33.4)`, plaque at `(+32.3, 0.0, +30.6)`
- **Gardener Shige-san (watering hydrangeas)**: `(-15.6, 0.0, +2.5)`
- **Roaming Calico Cat (Mikan)**: grounded dynamically every frame via `WorldHeight.getGroundHeight(x, z)`
- **28s Railway Cycle**: Warning `8.4s–19.8s`, Gates down `9.0s–17.9s`, Train passes `10.4s–22.8s` (`X = -85 → +85`).

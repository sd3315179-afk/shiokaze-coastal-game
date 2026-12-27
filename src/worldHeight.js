/* Single source of truth for ground height, surface type, ocean height & zone names.
 * Expanded 2-sided island: Shiokaze Town (South Z=+38..-20) -> Mountain Ridge (-55..-108)
 * -> Distant Kaze no Sato Village (North Z=-122..-188). */
window.WorldHeight = (() => {
  const STAIR_X_HALF = 3.2;
  const STAIR_Z_START = -20.0;
  const STAIR_Z_END = -40.0;
  const HILL_HEIGHT = 11.5;

  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const smoothstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  function getHillFactor(z) {
    if (z >= STAIR_Z_START) return 0;
    if (z <= STAIR_Z_END) return 1;
    return (STAIR_Z_START - z) / (STAIR_Z_START - STAIR_Z_END);
  }

  function getGroundHeight(x, z) {
    // Far-side Kaze no Sato Village Station platform (X=-9..+9, Z=-128.4..-124.8)
    if (x >= -9.0 && x <= 9.0 && z >= -128.6 && z <= -124.6) return 0.36;
    // Arched Village Footbridge across stream at (-20, -142)
    if (x >= -23.7 && x <= -16.3 && z >= -143.3 && z <= -140.7) {
      const t = (x + 20.0) / 3.7;
      return Math.max(0, (1.0 - t * t) * 0.72 + 0.14);
    }
    // Village stream bed
    if (x >= -22.2 && x <= -17.8 && z >= -176.0 && z <= -129.0) return -0.18;
    // Distant Kaze no Sato Village flat plateau (North side of island, Z=-188..-112)
    if (z <= -112.0 && z >= -190.0 && Math.abs(x) <= 64.0) return 0.0;
    // Gentle East scenic coastal road linking South town <-> North village (X=40..54, Z=-115..+22)
    if (x >= 40.0 && x <= 68.0 && z <= 25.0 && z >= -120.0) return 0.0;
    // Symmetrical West railway shelf (flat at rail height)
    if (x <= -42.0 && x >= -68.0 && z <= 20.0 && z >= -120.0) return 0.0;

    if (z > 26.0 && z <= 33.5 && x >= -5.2 && x <= 5.8) return -((z - 26.0) / 7.5) * 1.55;
    if (z > 26.0 && z <= 39.2 && ((x >= -20.2 && x <= -15.8) || (x >= 14.8 && x <= 19.2))) return 0.0;
    if (x >= 29.0 && x <= 41.0 && z >= 27.0 && z <= 38.0) return 0.0;
    if (z < STAIR_Z_START && z > STAIR_Z_END && Math.abs(x) <= STAIR_X_HALF + 0.6) {
      return ((STAIR_Z_START - z) / (STAIR_Z_START - STAIR_Z_END)) * HILL_HEIGHT;
    }
    if (z <= STAIR_Z_END && Math.abs(x) <= 13.5 && z >= -53.5) return HILL_HEIGHT;
    if (z < STAIR_Z_START && z > -112.0) {
      const f = smoothstep(getHillFactor(z));
      const northTaper = z < -78.0 ? smoothstep((-112.0 - z) / -34.0) : 1.0;
      const undul = Math.sin(x * 0.08) * 0.65 + Math.cos(z * 0.09 + x * 0.04) * 0.45;
      const edgeRise = Math.max(0, (Math.abs(x) - 18) * 0.14);
      return (f * (HILL_HEIGHT + edgeRise) + f * undul * (Math.abs(x) < 12 && z < -38 ? 0.0 : 0.7)) * Math.max(0, Math.min(1, northTaper));
    }
    if (x >= -30.5 && x <= -13.5 && z >= 9.6 && z <= 12.6) return 0.36;
    if (z >= -8.0 && z <= -0.6 && ((x >= -12.0 && x <= -4.4) || (x >= 4.4 && x <= 12.0))) return 0.04;
    if (x >= -26.4 && x <= -21.6 && z >= 20.1 && z <= 23.9) return 0.04;
    if (Math.abs(z - 14.5) < 1.85 && Math.abs(x) > 4.2) return 0.04;
    return 0.0;
  }

  function getSurfaceType(x, z) {
    if (x >= -23.7 && x <= -16.3 && z >= -143.3 && z <= -140.7) return 'wood';
    if (Math.abs(x) <= 9.0 && z >= -156.0 && z <= -140.0) return 'stone';
    if (z <= -112.0) return 'gravel';
    if (z >= -8.0 && z <= -0.6 && ((x >= -12.0 && x <= -4.4) || (x >= 4.4 && x <= 12.0))) return 'wood';
    if (x >= -26.4 && x <= -21.6 && z >= 20.1 && z <= 23.9) return 'wood';
    if (z > 26.0 && ((x >= -20.2 && x <= -15.8) || (x >= 14.8 && x <= 19.2))) return 'wood';
    if (z > 26.0 && z <= 33.5 && x >= -5.2 && x <= 5.8) return 'sand';
    if (z < STAIR_Z_START && z > STAIR_Z_END && Math.abs(x) <= STAIR_X_HALF + 0.6) return 'stone';
    if (Math.abs(z - 14.5) < 1.85) return 'gravel';
    return 'pavement';
  }

  function getZoneName(x, z) {
    if (x >= -9.5 && x <= 9.5 && z >= -129.0 && z <= -123.5) return 'Kaze no Sato Station';
    if (x >= -24 && x <= -16 && z >= -144 && z <= -140) return 'Waterwheel Bridge';
    if (x >= -7 && x <= 7 && z >= -180 && z <= -168) return 'Village Bell Shrine';
    if (x >= -10 && x <= 10 && z >= -157 && z <= -139) return 'Kaze no Sato Plaza';
    if (x >= 18 && z <= -125) return 'Rice Terraces';
    if (z <= -112.0) return 'Kaze no Sato Village';
    if (z < -52.0 && x > 38) return 'East Mountain Pass';
    if (z < -52.0 && x < -38) return 'West Tunnel Pass';
    if (z >= -8.0 && z <= -0.6 && x >= -12.0 && x <= -4.4) return 'Kissaten Nagisa';
    if (z >= -8.0 && z <= -0.6 && x >= 4.4 && x <= 12.0) return 'Bunbougu Umibe';
    if (x >= -26.4 && x <= -21.6 && z >= 20.1 && z <= 23.9) return 'Minato Chaya';
    if (z <= -39.5) return 'Hilltop Viewpoint';
    if (z < -20.0 && Math.abs(x) <= 4.0) return 'Shrine Staircase';
    if (z < -20.0) return 'Sakura Hillside';
    if (x >= -31 && x <= -13 && z >= 9.0 && z <= 13.0) return 'Shiokaze Station';
    if (Math.abs(z - 14.5) <= 2.8 && Math.abs(x) <= 5.2) return 'Railway Crossing';
    if (z > 26.0 && x >= 28) return 'East Lighthouse';
    if (z > 26.0 && x >= -5.2 && x <= 5.8) return 'Quiet Cove Beach';
    if (z > 26.0) return 'Harbour Pier';
    if (z > 17.5) return 'Harbour Promenade';
    if (z >= 0.6 && z <= 4.2 && Math.abs(x) > 4.4) return 'Seaside Back Alley';
    return 'Central Street';
  }

  function getWaterHeight(x, z, t) {
    return -1.6 + Math.sin(x * 0.21 + t * 1.15) * 0.11 + Math.cos(z * 0.25 - t * 0.92) * 0.09 + Math.sin((x + z) * 0.13 + t * 0.65) * 0.06;
  }

  return { STAIR_X_HALF, STAIR_Z_START, STAIR_Z_END, HILL_HEIGHT, getGroundHeight, getSurfaceType, getZoneName, getWaterHeight };
})();

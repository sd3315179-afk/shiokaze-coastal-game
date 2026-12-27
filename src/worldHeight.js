/* Single source of truth for ground height, surface type, ocean height & zone names. */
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
    // Walkable arched Village Footbridge across stream at (66.0, -3.0)
    if (x >= 62.3 && x <= 69.7 && z >= -4.3 && z <= -1.7) {
      const t = (x - 66.0) / 3.7;
      return Math.max(0, (1.0 - t * t) * 0.72 + 0.14);
    }
    // Village stream bed depression
    if (x >= 64.0 && x <= 68.0 && z >= -10.5 && z <= 25.0) return -0.18;
    // Kaze no Sato Village Station Platform (X=75.5..92.5, Z=-24.6..-21.6)
    if (x >= 75.5 && x <= 92.5 && z >= -24.6 && z <= -21.6) return 0.36;
    // Flat Kaze no Sato Village plateau east of Shiokaze
    if (x >= 42.0 && z >= -28.0 && z <= 26.0) return 0.0;
    if (x >= 42.0 && z < -28.0) {
      const f = smoothstep(clamp((-28.0 - z) / 22.0, 0, 1));
      return f * 8.5 + Math.sin(x * 0.08) * 0.45 * f;
    }
    if (z > 26.0 && z <= 33.5 && x >= -5.2 && x <= 5.8) return -((z - 26.0) / 7.5) * 1.55;
    if (z > 26.0 && z <= 39.2 && ((x >= -20.2 && x <= -15.8) || (x >= 14.8 && x <= 19.2))) return 0.0;
    if (x >= 29.0 && x <= 41.0 && z >= 27.0 && z <= 38.0) return 0.0;
    if (z < STAIR_Z_START && z > STAIR_Z_END && Math.abs(x) <= STAIR_X_HALF + 0.6) {
      return ((STAIR_Z_START - z) / (STAIR_Z_START - STAIR_Z_END)) * HILL_HEIGHT;
    }
    if (z <= STAIR_Z_END && Math.abs(x) <= 13.5 && z >= -53.5) return HILL_HEIGHT;
    if (z < STAIR_Z_START) {
      const f = smoothstep(getHillFactor(z));
      const undul = Math.sin(x * 0.08) * 0.65 + Math.cos(z * 0.09 + x * 0.04) * 0.45;
      const edgeRise = Math.max(0, (Math.abs(x) - 18) * 0.14);
      return f * (HILL_HEIGHT + edgeRise) + f * undul * (Math.abs(x) < 12 && z < -38 ? 0.0 : 0.7);
    }
    if (x >= -30.5 && x <= -13.5 && z >= 9.6 && z <= 12.6) return 0.36;
    if (z >= -8.0 && z <= -0.6 && ((x >= -12.0 && x <= -4.4) || (x >= 4.4 && x <= 12.0))) return 0.04;
    if (x >= -26.4 && x <= -21.6 && z >= 20.1 && z <= 23.9) return 0.04;
    if (Math.abs(z - 14.5) < 1.85 && Math.abs(x) > 4.2) return 0.04;
    return 0.0;
  }

  function getSurfaceType(x, z) {
    if (x >= 62.3 && x <= 69.7 && z >= -4.3 && z <= -1.7) return 'wood';
    if (x >= 76 && x <= 92 && z >= -4 && z <= 12) return 'stone';
    if (x >= 42.0 && x <= 58.0 && z >= 18.0 && z <= 24.5) return 'pavement';
    if (x >= 42.0) return 'gravel';
    if (z >= -8.0 && z <= -0.6 && ((x >= -12.0 && x <= -4.4) || (x >= 4.4 && x <= 12.0))) return 'wood';
    if (x >= -26.4 && x <= -21.6 && z >= 20.1 && z <= 23.9) return 'wood';
    if (z > 26.0 && ((x >= -20.2 && x <= -15.8) || (x >= 14.8 && x <= 19.2))) return 'wood';
    if (z > 26.0 && z <= 33.5 && x >= -5.2 && x <= 5.8) return 'sand';
    if (z < STAIR_Z_START && z > STAIR_Z_END && Math.abs(x) <= STAIR_X_HALF + 0.6) return 'stone';
    if (Math.abs(z - 14.5) < 1.85) return 'gravel';
    return 'pavement';
  }

  function getZoneName(x, z) {
    if (x >= 75.5 && x <= 92.5 && z >= -25.0 && z <= -21.2) return 'Kaze no Sato Station';
    if (x >= 62.3 && x <= 69.7 && z >= -4.3 && z <= -1.7) return 'Waterwheel Bridge';
    if (x >= 78 && x <= 90 && z >= -23 && z <= -14) return 'Village Bell Shrine';
    if (x >= 76 && x <= 92 && z >= -4 && z <= 12) return 'Kaze no Sato Plaza';
    if (x >= 103 && z >= -20 && z <= 14) return 'Rice Terraces';
    if (x >= 56 && x <= 128) return 'Kaze no Sato Village';
    if (x >= 42 && x < 56 && z >= 16) return 'Coastal Causeway';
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

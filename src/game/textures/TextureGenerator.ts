import Phaser from 'phaser';
import type { VehicleKind } from '../types';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function addCanvasTexture(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): void {
  if (scene.textures.exists(key)) {
    scene.textures.remove(key);
  }
  scene.textures.addCanvas(key, canvas);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates all high-craft procedural 2D painted textures at boot.
 * Zero external requests, crisp visuals, instant mobile startup.
 */
export function generateAllTextures(scene: Phaser.Scene): void {
  generateGroundTiles(scene);
  generateRoofTiles(scene);
  generateDecals(scene);
  generateVehicles(scene);
  generateProps(scene);
  generateLightingAndParticles(scene);
  generateSurvivorParts(scene);
  generateCombatTextures(scene);
  generateZombieTextures(scene);
  generateExtendedWeaponTextures(scene);
  generateSpecialZombiesAndBosses(scene);
}

function generateGroundTiles(scene: Phaser.Scene): void {
  // 1. Weathered cracked asphalt road tile (128x128)
  {
    const { canvas, ctx } = makeCanvas(128, 128);
    const rand = seededRand(101);
    ctx.fillStyle = '#26292d';
    ctx.fillRect(0, 0, 128, 128);

    // Aggregate mineral grain
    for (let i = 0; i < 1400; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const shade = 28 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 5}, ${0.28 + rand() * 0.35})`;
      ctx.fillRect(x, y, rand() > 0.75 ? 2 : 1, rand() > 0.75 ? 2 : 1);
    }

    // Subtle dark oil mottling
    for (let i = 0; i < 5; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const r = 14 + rand() * 24;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(12, 13, 16, 0.25)');
      g.addColorStop(1, 'rgba(12, 13, 16, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Micro-fissure
    ctx.strokeStyle = 'rgba(12, 13, 15, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(18, 14);
    ctx.lineTo(36, 26);
    ctx.lineTo(44, 42);
    ctx.lineTo(59, 48);
    ctx.stroke();

    addCanvasTexture(scene, 'tile_asphalt', canvas);
  }

  // 2. Concrete sidewalk slabs (128x128)
  {
    const { canvas, ctx } = makeCanvas(128, 128);
    const rand = seededRand(202);
    ctx.fillStyle = '#4e504c';
    ctx.fillRect(0, 0, 128, 128);

    // Subtle per-slab tone variation
    const tones = ['#52544f', '#4b4d49', '#4f514c', '#555752'];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = tones[row * 2 + col];
        ctx.fillRect(col * 64 + 1, row * 64 + 1, 62, 62);
        // Inner subtle highlight bevel
        ctx.strokeStyle = 'rgba(255, 250, 238, 0.06)';
        ctx.lineWidth = 1;
        ctx.strokeRect(col * 64 + 2, row * 64 + 2, 60, 60);
      }
    }

    // Grain speckles
    for (let i = 0; i < 950; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const light = rand() > 0.5 ? 220 : 28;
      ctx.fillStyle = `rgba(${light}, ${light - 4}, ${light - 10}, ${0.05 + rand() * 0.09})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    // Expansion joint seams
    ctx.strokeStyle = 'rgba(20, 21, 18, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(128, 64);
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 128);
    ctx.stroke();

    // Outer seam
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.5, 0.5, 127, 127);

    // Faint mossy crack
    ctx.strokeStyle = 'rgba(28, 30, 24, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(86, 12);
    ctx.lineTo(94, 30);
    ctx.lineTo(108, 38);
    ctx.stroke();

    addCanvasTexture(scene, 'tile_sidewalk', canvas);
  }

  // 3. Dry earth / overgrown lot ground (128x128)
  {
    const { canvas, ctx } = makeCanvas(128, 128);
    const rand = seededRand(303);
    ctx.fillStyle = '#31322a';
    ctx.fillRect(0, 0, 128, 128);

    // Dirt patches
    for (let i = 0; i < 18; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const r = 10 + rand() * 20;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      const isMoss = rand() > 0.45;
      g.addColorStop(0, isMoss ? 'rgba(54, 62, 41, 0.42)' : 'rgba(66, 57, 45, 0.36)');
      g.addColorStop(1, 'rgba(49, 50, 42, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Pebbles & dry blades
    for (let i = 0; i < 650; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      const r = rand();
      if (r > 0.65) {
        ctx.fillStyle = `rgba(92, 96, 68, ${0.22 + rand() * 0.25})`;
      } else {
        ctx.fillStyle = `rgba(28, 25, 20, ${0.28 + rand() * 0.25})`;
      }
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    addCanvasTexture(scene, 'tile_ground', canvas);
  }
}

function generateRoofTiles(scene: Phaser.Scene): void {
  const styles: Array<{ key: string; base: string; grain: string; line: string; seed: number }> = [
    { key: 'roof_concrete', base: '#45484a', grain: '#6a6d70', line: '#2d3033', seed: 401 },
    { key: 'roof_tar', base: '#2c2d30', grain: '#434549', line: '#1a1b1d', seed: 402 },
    { key: 'roof_metal', base: '#3d454b', grain: '#5e6b73', line: '#262d32', seed: 403 },
    { key: 'roof_brick', base: '#4b3b36', grain: '#6e5850', line: '#2e221e', seed: 404 },
  ];

  for (const s of styles) {
    const { canvas, ctx } = makeCanvas(128, 128);
    const rand = seededRand(s.seed);
    ctx.fillStyle = s.base;
    ctx.fillRect(0, 0, 128, 128);

    if (s.key === 'roof_metal') {
      for (let x = 0; x < 128; x += 12) {
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(x, 0, 4, 128);
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(x + 6, 0, 3, 128);
      }
    } else if (s.key === 'roof_concrete') {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      for (let p = 0; p < 128; p += 32) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, 128);
        ctx.moveTo(0, p);
        ctx.lineTo(128, p);
        ctx.stroke();
      }
    }

    // Weathering speckles
    for (let i = 0; i < 600; i++) {
      const x = rand() * 128;
      const y = rand() * 128;
      ctx.fillStyle = rand() > 0.5 ? `${s.grain}22` : `${s.line}44`;
      ctx.fillRect(x, y, rand() > 0.8 ? 3 : 1.5, rand() > 0.8 ? 2 : 1.5);
    }

    // Damp stain
    const g = ctx.createRadialGradient(44, 72, 4, 44, 72, 36);
    g.addColorStop(0, 'rgba(15, 16, 18, 0.25)');
    g.addColorStop(1, 'rgba(15, 16, 18, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(8, 36, 72, 72);

    addCanvasTexture(scene, s.key, canvas);
  }
}

function generateDecals(scene: Phaser.Scene): void {
  // Manhole cover
  {
    const { canvas, ctx } = makeCanvas(44, 44);
    ctx.translate(22, 22);
    ctx.fillStyle = '#1b1d20';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#383b40';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f2226';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.stroke();
    }
    addCanvasTexture(scene, 'decal_manhole', canvas);
  }

  // Asphalt crack web
  {
    const { canvas, ctx } = makeCanvas(96, 96);
    ctx.strokeStyle = 'rgba(10, 11, 13, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(48, 48);
    ctx.lineTo(22, 26);
    ctx.lineTo(10, 12);
    ctx.moveTo(22, 26);
    ctx.lineTo(12, 42);
    ctx.moveTo(48, 48);
    ctx.lineTo(74, 34);
    ctx.lineTo(88, 22);
    ctx.moveTo(48, 48);
    ctx.lineTo(66, 74);
    ctx.lineTo(82, 86);
    ctx.moveTo(48, 48);
    ctx.lineTo(26, 68);
    ctx.lineTo(16, 84);
    ctx.stroke();
    addCanvasTexture(scene, 'decal_crack', canvas);
  }

  // Tire skidmarks
  {
    const { canvas, ctx } = makeCanvas(128, 48);
    ctx.fillStyle = 'rgba(12, 13, 14, 0.42)';
    ctx.fillRect(4, 8, 118, 7);
    ctx.fillRect(8, 32, 112, 7);
    ctx.fillStyle = 'rgba(12, 13, 14, 0.18)';
    ctx.fillRect(0, 9, 128, 5);
    ctx.fillRect(0, 33, 128, 5);
    addCanvasTexture(scene, 'decal_skid', canvas);
  }

  // Oil / dark stain
  {
    const { canvas, ctx } = makeCanvas(80, 64);
    const g = ctx.createRadialGradient(40, 32, 4, 40, 32, 34);
    g.addColorStop(0, 'rgba(16, 17, 19, 0.58)');
    g.addColorStop(0.55, 'rgba(20, 21, 22, 0.3)');
    g.addColorStop(1, 'rgba(20, 21, 22, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 80, 64);
    addCanvasTexture(scene, 'decal_stain', canvas);
  }

  // Scattered yellowed newspapers / debris
  {
    const { canvas, ctx } = makeCanvas(56, 56);
    const papers = [
      { x: 14, y: 18, w: 14, h: 10, r: 0.3, c: '#b8aa8d' },
      { x: 30, y: 30, w: 12, h: 9, r: -0.5, c: '#9e927a' },
      { x: 22, y: 40, w: 10, h: 8, r: 0.85, c: '#a89f8b' },
    ];
    for (const p of papers) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(-p.w / 2 + 1, -p.h / 2 + 1, p.w, p.h);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = 'rgba(35,32,28,0.45)';
      ctx.fillRect(-p.w / 2 + 2, -p.h / 2 + 2, p.w - 4, 1.5);
      ctx.fillRect(-p.w / 2 + 2, -p.h / 2 + 5, p.w - 5, 1);
      ctx.restore();
    }
    addCanvasTexture(scene, 'decal_paper', canvas);
  }

  // Weeds / grass blades pushing through cracks
  {
    const { canvas, ctx } = makeCanvas(64, 64);
    const rand = seededRand(505);
    ctx.translate(32, 32);
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2;
      const len = 8 + rand() * 14;
      ctx.strokeStyle = i % 3 === 0 ? '#5b663e' : '#434d2e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 2, Math.sin(a) * 2);
      ctx.quadraticCurveTo(
        Math.cos(a + 0.25) * len * 0.6,
        Math.sin(a + 0.25) * len * 0.6,
        Math.cos(a) * len,
        Math.sin(a) * len
      );
      ctx.stroke();
    }
    addCanvasTexture(scene, 'decal_weeds', canvas);
  }
}

function generateVehicles(scene: Phaser.Scene): void {
  const variants: Array<{ key: string; kind: VehicleKind; color: string; w: number; h: number }> = [
    { key: 'veh_sedan_olive', kind: 'sedan', color: '#535a4b', w: 120, h: 60 },
    { key: 'veh_sedan_rust', kind: 'sedan', color: '#6b3e35', w: 120, h: 60 },
    { key: 'veh_sedan_slate', kind: 'sedan', color: '#45515c', w: 120, h: 60 },
    { key: 'veh_taxi', kind: 'taxi', color: '#b48a2c', w: 120, h: 60 },
    { key: 'veh_police', kind: 'police', color: '#1f2329', w: 126, h: 62 },
    { key: 'veh_ambulance', kind: 'ambulance', color: '#c4bfb4', w: 150, h: 68 },
    { key: 'veh_van', kind: 'van', color: '#7b7870', w: 144, h: 66 },
  ];

  for (const v of variants) {
    const pad = 16;
    const { canvas, ctx } = makeCanvas(v.w + pad * 2, v.h + pad * 2);
    const x = pad;
    const y = pad;
    const { w, h } = v;

    // Grounded contact shadow offset downward-right
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    roundRectPath(ctx, x + 5, y + 7, w, h, 10);
    ctx.fill();

    // Tires peeking slightly from arches
    ctx.fillStyle = '#151618';
    ctx.fillRect(x + 14, y - 3, 22, 6);
    ctx.fillRect(x + w - 38, y - 3, 22, 6);
    ctx.fillRect(x + 14, y + h - 3, 22, 6);
    ctx.fillRect(x + w - 38, y + h - 3, 22, 6);

    // Side mirrors
    ctx.fillStyle = v.color;
    ctx.fillRect(x + w * 0.62, y - 6, 8, 6);
    ctx.fillRect(x + w * 0.62, y + h, 8, 6);

    // Main chassis body
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
    bodyGrad.addColorStop(0, shadeColor(v.color, 18));
    bodyGrad.addColorStop(0.5, v.color);
    bodyGrad.addColorStop(1, shadeColor(v.color, -24));
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, x, y, w, h, v.kind === 'ambulance' || v.kind === 'van' ? 7 : 11);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 11, 13, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Police white doors / roof center
    if (v.kind === 'police') {
      ctx.fillStyle = '#bfc3c6';
      ctx.fillRect(x + 34, y + 2, 48, h - 4);
      ctx.strokeStyle = 'rgba(10,11,13,0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 34, y + 2, 48, h - 4);
    }

    // Hood / front contour (facing right = +X)
    const isBox = v.kind === 'ambulance' || v.kind === 'van';
    const hoodX = isBox ? x + w - 38 : x + w - 42;
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hoodX, y + 7);
    ctx.lineTo(x + w - 4, y + 10);
    ctx.moveTo(hoodX, y + h - 7);
    ctx.lineTo(x + w - 4, y + h - 10);
    ctx.stroke();

    // Front windshield
    const wsX = isBox ? x + w - 40 : x + w - 50;
    ctx.fillStyle = '#1f2b33';
    roundRectPath(ctx, wsX, y + 7, 16, h - 14, 3);
    ctx.fill();
    // Reflection diagonal & crack
    ctx.strokeStyle = 'rgba(195, 220, 232, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wsX + 3, y + 12);
    ctx.lineTo(wsX + 12, y + 26);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(210, 225, 235, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(wsX + 6, y + h - 18);
    ctx.lineTo(wsX + 11, y + h - 12);
    ctx.lineTo(wsX + 8, y + h - 8);
    ctx.stroke();

    // Roof panel
    if (isBox) {
      ctx.fillStyle = shadeColor(v.color, 10);
      roundRectPath(ctx, x + 6, y + 5, w - 48, h - 10, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (v.kind === 'ambulance') {
        // Red stripe & cross on roof
        ctx.fillStyle = '#9e2a25';
        ctx.fillRect(x + 12, y + h / 2 - 4, w - 62, 8);
        ctx.fillRect(x + 42, y + 12, 12, h - 24);
        ctx.fillRect(x + 30, y + h / 2 - 6, 36, 12);
      } else {
        // Van roof ribs
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        for (let rx = x + 18; rx < x + w - 48; rx += 16) {
          ctx.beginPath();
          ctx.moveTo(rx, y + 8);
          ctx.lineTo(rx, y + h - 8);
          ctx.stroke();
        }
      }
    } else {
      // Rear window
      ctx.fillStyle = '#1b242b';
      roundRectPath(ctx, x + 22, y + 9, 13, h - 18, 3);
      ctx.fill();

      // Roof
      ctx.fillStyle = v.kind === 'police' ? '#cfd3d6' : shadeColor(v.color, 12);
      roundRectPath(ctx, x + 36, y + 7, 36, h - 14, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (v.kind === 'police') {
        // Lightbar (red / blue cracked lenses)
        ctx.fillStyle = '#111214';
        ctx.fillRect(x + 56, y + 13, 8, h - 26);
        ctx.fillStyle = '#b9342d';
        ctx.fillRect(x + 57, y + 14, 6, 14);
        ctx.fillStyle = '#2d68a8';
        ctx.fillRect(x + 57, y + h - 28, 6, 14);
      } else if (v.kind === 'taxi') {
        ctx.fillStyle = '#d9b54a';
        ctx.fillRect(x + 51, y + h / 2 - 7, 7, 14);
        ctx.strokeStyle = '#1c1a14';
        ctx.strokeRect(x + 51, y + h / 2 - 7, 7, 14);
      }
    }

    // Headlights & taillights
    ctx.fillStyle = '#d9cfa8';
    ctx.fillRect(x + w - 4, y + 8, 4, 11);
    ctx.fillRect(x + w - 4, y + h - 19, 4, 11);
    ctx.fillStyle = '#8b2622';
    ctx.fillRect(x, y + 7, 3, 12);
    ctx.fillRect(x, y + h - 19, 3, 12);

    // Rust & grime streaks
    ctx.fillStyle = 'rgba(84, 46, 28, 0.34)';
    ctx.beginPath();
    ctx.arc(x + w * 0.25, y + h * 0.2, 8, 0, Math.PI * 2);
    ctx.arc(x + w * 0.78, y + h * 0.78, 7, 0, Math.PI * 2);
    ctx.fill();

    addCanvasTexture(scene, v.key, canvas);
  }
}

function generateProps(scene: Phaser.Scene): void {
  // Concrete Jersey barrier with hazard stripes
  {
    const { canvas, ctx } = makeCanvas(86, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(5, 9, 76, 16);
    ctx.fillStyle = '#71736e';
    roundRectPath(ctx, 4, 4, 76, 18, 3);
    ctx.fill();
    ctx.fillStyle = '#8a8d87';
    ctx.fillRect(6, 7, 72, 5);
    // Hazard stripes
    ctx.fillStyle = '#b58928';
    ctx.fillRect(10, 12, 12, 5);
    ctx.fillRect(36, 12, 12, 5);
    ctx.fillRect(62, 12, 12, 5);
    ctx.fillStyle = '#242524';
    ctx.fillRect(22, 12, 10, 5);
    ctx.fillRect(48, 12, 10, 5);
    ctx.strokeStyle = 'rgba(20,21,19,0.75)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, 4, 4, 76, 18, 3);
    ctx.stroke();
    addCanvasTexture(scene, 'prop_barrier', canvas);
  }

  // Industrial dumpster
  {
    const { canvas, ctx } = makeCanvas(82, 54);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(8, 9, 68, 40);
    ctx.fillStyle = '#2f4539';
    roundRectPath(ctx, 5, 5, 68, 38, 3);
    ctx.fill();
    // Lid bevels
    ctx.fillStyle = '#222624';
    ctx.fillRect(8, 8, 30, 32);
    ctx.fillRect(41, 8, 29, 32);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    for (let i = 14; i < 36; i += 7) {
      ctx.beginPath();
      ctx.moveTo(i, 10);
      ctx.lineTo(i, 38);
      ctx.moveTo(i + 32, 10);
      ctx.lineTo(i + 32, 38);
      ctx.stroke();
    }
    ctx.strokeStyle = '#151917';
    ctx.lineWidth = 2;
    roundRectPath(ctx, 5, 5, 68, 38, 3);
    ctx.stroke();
    addCanvasTexture(scene, 'prop_dumpster', canvas);
  }

  // Wooden supply crate
  {
    const { canvas, ctx } = makeCanvas(48, 48);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(7, 8, 36, 36);
    ctx.fillStyle = '#6f5236';
    ctx.fillRect(4, 4, 36, 36);
    // Horizontal planks
    ctx.strokeStyle = '#3d2c1c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(4, 4, 36, 36);
    ctx.beginPath();
    ctx.moveTo(4, 16);
    ctx.lineTo(40, 16);
    ctx.moveTo(4, 28);
    ctx.lineTo(40, 28);
    ctx.stroke();
    // Diagonal brace
    ctx.strokeStyle = '#876646';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(36, 36);
    ctx.stroke();
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, 32, 32);
    addCanvasTexture(scene, 'prop_crate', canvas);
  }

  // Sandbags barricade
  {
    const { canvas, ctx } = makeCanvas(76, 34);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(6, 10, 64, 18);
    const bags = [
      { x: 14, y: 15 },
      { x: 32, y: 14 },
      { x: 50, y: 15 },
      { x: 23, y: 20 },
      { x: 42, y: 20 },
      { x: 59, y: 19 },
    ];
    for (const b of bags) {
      ctx.fillStyle = '#7e7157';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, 12, 6.5, (b.x % 3) * 0.08 - 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3e3628';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    addCanvasTexture(scene, 'prop_sandbags', canvas);
  }

  // Rusted metal barrel
  {
    const { canvas, ctx } = makeCanvas(38, 38);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(21, 22, 13, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a2b';
    ctx.beginPath();
    ctx.arc(18, 18, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3c251b';
    ctx.beginPath();
    ctx.arc(18, 18, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b5d44';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(18, 18, 12, 0, Math.PI * 2);
    ctx.stroke();
    addCanvasTexture(scene, 'prop_barrel_rust', canvas);
  }

  // Burning barrel base
  {
    const { canvas, ctx } = makeCanvas(44, 44);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(24, 25, 14, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d2522';
    ctx.beginPath();
    ctx.arc(21, 21, 13.5, 0, Math.PI * 2);
    ctx.fill();
    const ember = ctx.createRadialGradient(21, 21, 2, 21, 21, 11);
    ember.addColorStop(0, '#fff0b8');
    ember.addColorStop(0.45, '#ff7d1a');
    ember.addColorStop(0.85, '#99220e');
    ember.addColorStop(1, '#2d2522');
    ctx.fillStyle = ember;
    ctx.beginPath();
    ctx.arc(21, 21, 10.5, 0, Math.PI * 2);
    ctx.fill();
    addCanvasTexture(scene, 'prop_barrel_fire', canvas);
  }

  // Streetlamp top-down fixture
  {
    const { canvas, ctx } = makeCanvas(40, 40);
    ctx.fillStyle = '#232629';
    ctx.beginPath();
    ctx.arc(20, 20, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#43484e';
    ctx.fillRect(18, 14, 4, 16);
    ctx.fillStyle = '#e7b96b';
    ctx.beginPath();
    ctx.arc(20, 12, 4.5, 0, Math.PI * 2);
    ctx.fill();
    addCanvasTexture(scene, 'prop_lamp', canvas);
  }

  // Traffic cone
  {
    const { canvas, ctx } = makeCanvas(24, 24);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(13, 14, 7, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b94c1f';
    ctx.fillRect(5, 5, 12, 12);
    ctx.beginPath();
    ctx.arc(11, 11, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8d5cc';
    ctx.beginPath();
    ctx.arc(11, 11, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d45d28';
    ctx.beginPath();
    ctx.arc(11, 11, 2.5, 0, Math.PI * 2);
    ctx.fill();
    addCanvasTexture(scene, 'prop_cone', canvas);
  }

  // Trash bags
  {
    const { canvas, ctx } = makeCanvas(42, 38);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(22, 22, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const bags = [
      { x: 15, y: 18, r: 9, c: '#1f2224' },
      { x: 26, y: 16, r: 8, c: '#292d2f' },
      { x: 21, y: 24, r: 7, c: '#181a1c' },
    ];
    for (const b of bags) {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.beginPath();
      ctx.arc(b.x - 2, b.y - 2, b.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    addCanvasTexture(scene, 'prop_trash', canvas);
  }

  // Overgrown bush
  {
    const { canvas, ctx } = makeCanvas(64, 64);
    const rand = seededRand(606);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(34, 35, 22, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 18; i++) {
      const a = rand() * Math.PI * 2;
      const dist = rand() * 14;
      const r = 7 + rand() * 8;
      ctx.fillStyle = i % 3 === 0 ? '#4d5d36' : i % 2 === 0 ? '#374627' : '#2a361e';
      ctx.beginPath();
      ctx.arc(32 + Math.cos(a) * dist, 32 + Math.sin(a) * dist, r, 0, Math.PI * 2);
      ctx.fill();
    }
    addCanvasTexture(scene, 'prop_bush', canvas);
  }

  // Dead / autumn tree canopy
  {
    const { canvas, ctx } = makeCanvas(130, 130);
    const rand = seededRand(707);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.arc(71, 73, 46, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 28; i++) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 30;
      const r = 13 + rand() * 14;
      const palette = ['#3d4a2d', '#4c5231', '#313a23', '#5c5334', '#29301e'];
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.beginPath();
      ctx.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, Math.PI * 2);
      ctx.fill();
    }
    addCanvasTexture(scene, 'prop_tree', canvas);
  }

  // Chain-link fence (horizontal)
  {
    const { canvas, ctx } = makeCanvas(96, 18);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 10, 96, 6);
    ctx.strokeStyle = '#6c7276';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(96, 9);
    ctx.stroke();
    ctx.fillStyle = '#474c50';
    ctx.fillRect(2, 4, 5, 10);
    ctx.fillRect(46, 4, 5, 10);
    ctx.fillRect(89, 4, 5, 10);
    addCanvasTexture(scene, 'prop_fence_h', canvas);
  }

  // Chain-link fence (vertical)
  {
    const { canvas, ctx } = makeCanvas(18, 96);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(10, 0, 6, 96);
    ctx.strokeStyle = '#6c7276';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(9, 96);
    ctx.stroke();
    ctx.fillStyle = '#474c50';
    ctx.fillRect(4, 2, 10, 5);
    ctx.fillRect(4, 46, 10, 5);
    ctx.fillRect(4, 89, 10, 5);
    addCanvasTexture(scene, 'prop_fence_v', canvas);
  }
}

function generateLightingAndParticles(scene: Phaser.Scene): void {
  // Warm radial light halo
  {
    const { canvas, ctx } = makeCanvas(256, 256);
    const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    g.addColorStop(0, 'rgba(255, 224, 165, 0.92)');
    g.addColorStop(0.28, 'rgba(255, 168, 76, 0.42)');
    g.addColorStop(0.62, 'rgba(220, 110, 38, 0.14)');
    g.addColorStop(1, 'rgba(220, 110, 38, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    addCanvasTexture(scene, 'light_glow_warm', canvas);
  }

  // Streetlamp sodium halo
  {
    const { canvas, ctx } = makeCanvas(256, 256);
    const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
    g.addColorStop(0, 'rgba(255, 232, 185, 0.68)');
    g.addColorStop(0.35, 'rgba(235, 190, 118, 0.28)');
    g.addColorStop(0.7, 'rgba(180, 140, 82, 0.08)');
    g.addColorStop(1, 'rgba(180, 140, 82, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    addCanvasTexture(scene, 'light_lamp_halo', canvas);
  }

  // Directional flashlight cone (pointing +X)
  {
    const { canvas, ctx } = makeCanvas(260, 170);
    const g = ctx.createRadialGradient(8, 85, 4, 130, 85, 195);
    g.addColorStop(0, 'rgba(255, 248, 225, 0.52)');
    g.addColorStop(0.38, 'rgba(255, 238, 196, 0.24)');
    g.addColorStop(0.8, 'rgba(230, 210, 170, 0.06)');
    g.addColorStop(1, 'rgba(230, 210, 170, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(6, 85);
    ctx.lineTo(256, 8);
    ctx.arc(6, 85, 252, -0.34, 0.34);
    ctx.closePath();
    ctx.fill();
    addCanvasTexture(scene, 'light_flashlight', canvas);
  }

  // Soft smoke / dust puff
  {
    const { canvas, ctx } = makeCanvas(32, 32);
    const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
    g.addColorStop(0, 'rgba(215, 212, 206, 0.72)');
    g.addColorStop(0.55, 'rgba(155, 152, 146, 0.34)');
    g.addColorStop(1, 'rgba(110, 108, 104, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    addCanvasTexture(scene, 'fx_smoke', canvas);
  }

  // Tiny drifting ash / ember particle
  {
    const { canvas, ctx } = makeCanvas(12, 12);
    const g = ctx.createRadialGradient(6, 6, 0.5, 6, 6, 5.5);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.5, 'rgba(255, 224, 180, 0.55)');
    g.addColorStop(1, 'rgba(255, 180, 100, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 12, 12);
    addCanvasTexture(scene, 'fx_ember', canvas);
  }
}

/** Articulated multi-part top-down survivor sprite (facing +X) */
function generateSurvivorParts(scene: Phaser.Scene): void {
  // Ground contact shadow
  {
    const { canvas, ctx } = makeCanvas(56, 44);
    const g = ctx.createRadialGradient(28, 22, 4, 28, 22, 24);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
    g.addColorStop(0.65, 'rgba(0, 0, 0, 0.25)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(28, 22, 23, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    addCanvasTexture(scene, 'surv_shadow', canvas);
  }

  // Tactical boot
  {
    const { canvas, ctx } = makeCanvas(24, 14);
    ctx.fillStyle = '#25221e';
    roundRectPath(ctx, 2, 2, 19, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#474139';
    ctx.fillRect(4, 3, 11, 8);
    ctx.strokeStyle = '#12110f';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, 2, 2, 19, 10, 4);
    ctx.stroke();
    addCanvasTexture(scene, 'surv_boot', canvas);
  }

  // Torso + weathered canvas jacket + tactical backpack with sleeping mat
  {
    const { canvas, ctx } = makeCanvas(64, 64);
    const cx = 32;
    const cy = 32;

    // Backpack base (behind torso, at -X)
    ctx.fillStyle = '#464d36';
    roundRectPath(ctx, cx - 22, cy - 15, 19, 30, 5);
    ctx.fill();
    ctx.strokeStyle = '#1f2318';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Backpack center flap & straps
    ctx.fillStyle = '#5a6345';
    roundRectPath(ctx, cx - 20, cy - 10, 12, 20, 3);
    ctx.fill();
    ctx.fillStyle = '#2d3122';
    ctx.fillRect(cx - 17, cy - 13, 3, 26);
    // Metallic buckle
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(cx - 16.5, cy - 7, 2.5, 4);
    ctx.fillRect(cx - 16.5, cy + 3, 2.5, 4);

    // Rolled sleeping mat strapped horizontally on top edge of backpack
    ctx.fillStyle = '#6f5c41';
    roundRectPath(ctx, cx - 24, cy - 17, 7, 34, 3);
    ctx.fill();
    ctx.strokeStyle = '#2d2419';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Shoulders & jacket torso
    const jacketGrad = ctx.createLinearGradient(cx - 10, cy - 22, cx + 10, cy + 22);
    jacketGrad.addColorStop(0, '#5a4e42');
    jacketGrad.addColorStop(0.5, '#463d34');
    jacketGrad.addColorStop(1, '#2f2923');
    ctx.fillStyle = jacketGrad;
    roundRectPath(ctx, cx - 8, cy - 20, 21, 40, 9);
    ctx.fill();
    ctx.strokeStyle = '#1c1814';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Shoulder pads
    ctx.fillStyle = '#6b5e4e';
    ctx.beginPath();
    ctx.ellipse(cx + 1, cy - 16, 9, 5.5, 0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + 1, cy + 16, 9, 5.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#211c17';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Backpack shoulder straps over jacket
    ctx.fillStyle = '#2b2f21';
    ctx.fillRect(cx - 4, cy - 11, 14, 4);
    ctx.fillRect(cx - 4, cy + 7, 14, 4);

    // Rugged scarf / collar (accent amber-tan for figure-ground contrast!)
    ctx.fillStyle = '#9a6838';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#472c14';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    addCanvasTexture(scene, 'surv_torso', canvas);
  }

  // Left arm (swings naturally)
  {
    const { canvas, ctx } = makeCanvas(32, 16);
    ctx.fillStyle = '#493f35';
    roundRectPath(ctx, 2, 3, 21, 10, 5);
    ctx.fill();
    ctx.strokeStyle = '#1d1915';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Glove
    ctx.fillStyle = '#222427';
    ctx.beginPath();
    ctx.arc(24, 8, 4.8, 0, Math.PI * 2);
    ctx.fill();
    addCanvasTexture(scene, 'surv_arm_left', canvas);
  }

  // Right arm holding tactical flashlight
  {
    const { canvas, ctx } = makeCanvas(44, 18);
    ctx.fillStyle = '#4f4439';
    roundRectPath(ctx, 2, 4, 21, 10, 5);
    ctx.fill();
    ctx.strokeStyle = '#1d1915';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Flashlight body
    ctx.fillStyle = '#1e2124';
    ctx.fillRect(21, 6, 17, 6);
    ctx.fillStyle = '#5c646c';
    ctx.fillRect(33, 5, 6, 8);
    // Warm lens tip
    ctx.fillStyle = '#fff3cf';
    ctx.fillRect(39, 6, 2.5, 6);
    // Glove gripping flashlight
    ctx.fillStyle = '#26292c';
    ctx.beginPath();
    ctx.arc(24, 9, 4.8, 0, Math.PI * 2);
    ctx.fill();
    addCanvasTexture(scene, 'surv_arm_right', canvas);
  }

  // Head with tactical cap & subtle skin/hair rim
  {
    const { canvas, ctx } = makeCanvas(42, 42);
    const cx = 20;
    const cy = 21;

    // Ears
    ctx.fillStyle = '#9e7559';
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 11.5, 2.6, 0, Math.PI * 2);
    ctx.arc(cx - 1, cy + 11.5, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Base head
    ctx.fillStyle = '#b48768';
    ctx.beginPath();
    ctx.arc(cx + 1, cy, 11.5, 0, Math.PI * 2);
    ctx.fill();

    // Dark hair back/sides
    ctx.fillStyle = '#29221d';
    ctx.beginPath();
    ctx.arc(cx - 1, cy, 11.2, Math.PI * 0.45, Math.PI * 1.55);
    ctx.fill();

    // Baseball cap crown (desaturated dark olive-charcoal)
    ctx.fillStyle = '#333b35';
    ctx.beginPath();
    ctx.arc(cx, cy, 11.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#181c19';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cap seam lines
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx + 10, cy);
    ctx.stroke();

    // Cap visor pointing forward (+X)
    ctx.fillStyle = '#242a25';
    ctx.beginPath();
    ctx.ellipse(cx + 11, cy, 7.5, 8.6, 0, -Math.PI * 0.48, Math.PI * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#151816';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Subtle rim highlight along top-left
    ctx.strokeStyle = 'rgba(255, 232, 198, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 9.8, -Math.PI * 0.78, -Math.PI * 0.15);
    ctx.stroke();

    addCanvasTexture(scene, 'surv_head', canvas);
  }
}

function generateCombatTextures(scene: Phaser.Scene): void {
  // Equipped pistol rig (pointing +X)
  {
    const { canvas, ctx } = makeCanvas(44, 18);
    // Slide steel body
    ctx.fillStyle = '#22262b';
    roundRectPath(ctx, 14, 5.5, 24, 7, 1.5);
    ctx.fill();
    // Top slide bevel highlight
    ctx.fillStyle = '#535c66';
    ctx.fillRect(16, 6.2, 20, 2);
    // Front sight & barrel tip
    ctx.fillStyle = '#121417';
    ctx.fillRect(38, 6.8, 3.5, 4.4);
    ctx.fillStyle = '#d4dde3';
    ctx.fillRect(35, 8, 2, 2);
    // Grip rear hint
    ctx.fillStyle = '#3a332d';
    ctx.fillRect(13, 6.5, 5, 5);
    // Soft tactical light under-rail
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(28, 12.2, 7, 2.2);
    ctx.strokeStyle = '#0e1012';
    ctx.lineWidth = 1;
    roundRectPath(ctx, 14, 5.5, 24, 7, 1.5);
    ctx.stroke();
    addCanvasTexture(scene, 'gun_pistol', canvas);
  }

  // Muzzle flash burst (pointing +X)
  {
    const { canvas, ctx } = makeCanvas(64, 48);
    const g = ctx.createRadialGradient(10, 24, 1, 20, 24, 28);
    g.addColorStop(0, 'rgba(255, 255, 240, 1)');
    g.addColorStop(0.28, 'rgba(255, 214, 112, 0.92)');
    g.addColorStop(0.65, 'rgba(255, 112, 28, 0.45)');
    g.addColorStop(1, 'rgba(255, 80, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 48);

    // Sharp star spike forward
    ctx.fillStyle = 'rgba(255, 250, 220, 0.95)';
    ctx.beginPath();
    ctx.moveTo(4, 24);
    ctx.lineTo(20, 18);
    ctx.lineTo(60, 24);
    ctx.lineTo(20, 30);
    ctx.closePath();
    ctx.fill();

    // Side gas vents
    ctx.fillStyle = 'rgba(255, 225, 150, 0.8)';
    ctx.beginPath();
    ctx.moveTo(12, 24);
    ctx.lineTo(24, 6);
    ctx.lineTo(26, 20);
    ctx.lineTo(24, 42);
    ctx.closePath();
    ctx.fill();

    addCanvasTexture(scene, 'fx_muzzle', canvas);
  }

  // Tracer bullet streak (pointing +X)
  {
    const { canvas, ctx } = makeCanvas(34, 8);
    const g = ctx.createLinearGradient(0, 4, 34, 4);
    g.addColorStop(0, 'rgba(255, 178, 66, 0)');
    g.addColorStop(0.5, 'rgba(255, 206, 98, 0.72)');
    g.addColorStop(0.88, 'rgba(255, 248, 220, 1)');
    g.addColorStop(1, 'rgba(255, 255, 255, 1)');
    ctx.fillStyle = g;
    roundRectPath(ctx, 0, 2.2, 33, 3.6, 1.8);
    ctx.fill();
    addCanvasTexture(scene, 'fx_bullet', canvas);
  }

  // Ejected brass casing
  {
    const { canvas, ctx } = makeCanvas(12, 6);
    ctx.fillStyle = '#c89b3c';
    ctx.fillRect(1, 1.5, 9, 3);
    ctx.fillStyle = '#f2d98d';
    ctx.fillRect(2, 1.5, 5, 1.2);
    ctx.fillStyle = '#7c5c1d';
    ctx.fillRect(1, 1.5, 2, 3);
    addCanvasTexture(scene, 'fx_casing', canvas);
  }

  // Ricochet spark particle
  {
    const { canvas, ctx } = makeCanvas(16, 6);
    const g = ctx.createLinearGradient(0, 3, 16, 3);
    g.addColorStop(0, 'rgba(255, 140, 32, 0)');
    g.addColorStop(0.6, 'rgba(255, 212, 92, 0.95)');
    g.addColorStop(1, 'rgba(255, 255, 240, 1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 1.8, 16, 2.4);
    addCanvasTexture(scene, 'fx_spark', canvas);
  }

  // Bullet impact hole decal
  {
    const { canvas, ctx } = makeCanvas(14, 14);
    ctx.fillStyle = 'rgba(20, 20, 22, 0.78)';
    ctx.beginPath();
    ctx.arc(7, 7, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 128, 122, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(7, 7, 4.8, 0, Math.PI * 2);
    ctx.stroke();
    addCanvasTexture(scene, 'decal_bullet_hole', canvas);
  }

  // Steel tactical training target stand (top-down angled)
  {
    const { canvas, ctx } = makeCanvas(56, 56);
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.46)';
    ctx.beginPath();
    ctx.ellipse(30, 32, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cross base stand
    ctx.fillStyle = '#33383d';
    ctx.fillRect(10, 25, 36, 6);
    ctx.fillRect(25, 10, 6, 36);
    // Painted target disc (visible orange/ivory silhouette)
    ctx.fillStyle = '#d4cbb8';
    ctx.beginPath();
    ctx.arc(28, 28, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d2024';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Concentric bullseye rings
    ctx.strokeStyle = '#b9382c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(28, 28, 10.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c94328';
    ctx.beginPath();
    ctx.arc(28, 28, 5, 0, Math.PI * 2);
    ctx.fill();
    addCanvasTexture(scene, 'prop_target', canvas);
  }

  // Auto-aim / lock reticle ring
  {
    const { canvas, ctx } = makeCanvas(64, 64);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.92)';
    ctx.lineWidth = 2.4;
    const cx = 32;
    const cy = 32;
    const r = 24;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI / 2) + 0.25;
      const a1 = a0 + 0.95;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
    ctx.fillRect(cx - 1.5, cy - 29, 3, 6);
    ctx.fillRect(cx - 1.5, cy + 23, 3, 6);
    ctx.fillRect(cx - 29, cy - 1.5, 6, 3);
    ctx.fillRect(cx + 23, cy - 1.5, 6, 3);
    addCanvasTexture(scene, 'fx_target_lock', canvas);
  }
}

function generateZombieTextures(scene: Phaser.Scene): void {
  // Helper for painted top-down reaching zombie silhouette (facing +X)
  const paintZombie = (
    key: string,
    size: number,
    opts: {
      skin: string;
      skinDark: string;
      cloth: string;
      clothAccent: string;
      shoulderW: number;
      armLen: number;
      headR: number;
      hair?: string;
      helmet?: boolean;
      vest?: boolean;
      pustules?: boolean;
      crawler?: boolean;
      bloody?: boolean;
    }
  ) => {
    const { canvas, ctx } = makeCanvas(size, size);
    const cx = size / 2;
    const cy = size / 2;

    if (opts.crawler) {
      // Low dragging torso & trailing tattered legs
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(cx - 2, cy + 2, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trailing ragged smear
      ctx.fillStyle = '#3d1514';
      ctx.beginPath();
      ctx.ellipse(cx - 14, cy, 8, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tattered shirt body
      ctx.fillStyle = opts.cloth;
      roundRectPath(ctx, cx - 12, cy - 10, 20, 20, 7);
      ctx.fill();
      ctx.strokeStyle = '#141715';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Clawing reaching arms
      ctx.fillStyle = opts.skin;
      roundRectPath(ctx, cx + 2, cy - 13, 18, 7, 3);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, cx + 2, cy + 6, 18, 7, 3);
      ctx.fill();
      ctx.stroke();

      // Pale bloodied head
      ctx.fillStyle = opts.skin;
      ctx.beginPath();
      ctx.arc(cx + 8, cy, opts.headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#7c1e1b';
      ctx.beginPath();
      ctx.arc(cx + 12, cy - 2, 3, 0, Math.PI * 2);
      ctx.fill();

      addCanvasTexture(scene, key, canvas);
      return;
    }

    // Reaching undead arms (+X)
    const armY = opts.shoulderW * 0.72;
    ctx.fillStyle = opts.skin;
    ctx.strokeStyle = '#121513';
    ctx.lineWidth = 1.6;

    // Left reaching arm
    roundRectPath(ctx, cx + 2, cy - armY - 4, opts.armLen, 8.5, 4);
    ctx.fill();
    ctx.stroke();
    // Sleeve cuff
    ctx.fillStyle = opts.cloth;
    roundRectPath(ctx, cx - 2, cy - armY - 4.5, 11, 9.5, 3);
    ctx.fill();
    ctx.stroke();

    // Right reaching arm
    ctx.fillStyle = opts.skin;
    roundRectPath(ctx, cx + 2, cy + armY - 4.5, opts.armLen - 2, 8.5, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = opts.cloth;
    roundRectPath(ctx, cx - 2, cy + armY - 5, 11, 9.5, 3);
    ctx.fill();
    ctx.stroke();

    // Bloody claw tips
    if (opts.bloody) {
      ctx.fillStyle = '#8b1e1a';
      ctx.beginPath();
      ctx.arc(cx + opts.armLen + 1, cy - armY, 3.2, 0, Math.PI * 2);
      ctx.arc(cx + opts.armLen - 1, cy + armY, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Broad hunched torso / shoulders
    const torsoGrad = ctx.createLinearGradient(cx - 10, cy - opts.shoulderW, cx + 10, cy + opts.shoulderW);
    torsoGrad.addColorStop(0, opts.clothAccent);
    torsoGrad.addColorStop(0.55, opts.cloth);
    torsoGrad.addColorStop(1, opts.skinDark);
    ctx.fillStyle = torsoGrad;
    roundRectPath(ctx, cx - 12, cy - opts.shoulderW, 24, opts.shoulderW * 2, 10);
    ctx.fill();
    ctx.strokeStyle = '#121513';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Armored tactical vest plates
    if (opts.vest) {
      ctx.fillStyle = '#262b30';
      roundRectPath(ctx, cx - 8, cy - opts.shoulderW + 4, 17, opts.shoulderW * 2 - 8, 5);
      ctx.fill();
      ctx.strokeStyle = '#535c66';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#3c434a';
      ctx.fillRect(cx - 4, cy - 9, 10, 7);
      ctx.fillRect(cx - 4, cy + 2, 10, 7);
    }

    // Bomber volatile glowing pustules / explosive canisters
    if (opts.pustules) {
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
      glow.addColorStop(0, 'rgba(255, 198, 66, 0.9)');
      glow.addColorStop(0.55, 'rgba(235, 92, 24, 0.5)');
      glow.addColorStop(1, 'rgba(235, 92, 24, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 24, cy - 24, 48, 48);

      const sacs = [
        { x: cx - 5, y: cy - 10, r: 5.5 },
        { x: cx - 3, y: cy + 10, r: 6 },
        { x: cx + 2, y: cy, r: 5 },
      ];
      for (const s of sacs) {
        ctx.fillStyle = '#ff9d2e';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath();
        ctx.arc(s.x + 1, s.y - 1, s.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Zombie head
    ctx.fillStyle = opts.skin;
    ctx.beginPath();
    ctx.arc(cx + 5, cy, opts.headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#121513';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (opts.helmet) {
      // Riot helmet + cracked visor
      ctx.fillStyle = '#252c33';
      ctx.beginPath();
      ctx.arc(cx + 4, cy, opts.headR + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#626d78';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#1a232b';
      ctx.fillRect(cx + opts.headR - 2, cy - 7, 5, 14);
      ctx.fillStyle = 'rgba(155, 195, 220, 0.35)';
      ctx.fillRect(cx + opts.headR - 1, cy - 5, 3, 6);
    } else if (opts.hair) {
      ctx.fillStyle = opts.hair;
      ctx.beginPath();
      ctx.arc(cx + 2, cy, opts.headR - 0.5, Math.PI * 0.45, Math.PI * 1.55);
      ctx.fill();
    }

    // Faint glowing pale/red eyes hinting direction
    ctx.fillStyle = opts.pustules ? '#fff099' : '#d8d4a2';
    ctx.beginPath();
    ctx.arc(cx + 5 + opts.headR * 0.55, cy - 3.6, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + 5 + opts.headR * 0.55, cy + 3.6, 1.8, 0, Math.PI * 2);
    ctx.fill();

    addCanvasTexture(scene, key, canvas);
  };

  paintZombie('zmb_walker', 64, {
    skin: '#7c8b6e',
    skinDark: '#3f4739',
    cloth: '#4f5452',
    clothAccent: '#69645a',
    shoulderW: 17,
    armLen: 21,
    headR: 10.5,
    hair: '#2b2a26',
    bloody: true,
  });

  paintZombie('zmb_runner', 64, {
    skin: '#8b8373',
    skinDark: '#4a2623',
    cloth: '#6c2924',
    clothAccent: '#8c3b34',
    shoulderW: 15,
    armLen: 23,
    headR: 9.8,
    hair: '#1e1917',
    bloody: true,
  });

  paintZombie('zmb_brute', 80, {
    skin: '#6e7c52',
    skinDark: '#2f3822',
    cloth: '#3d4638',
    clothAccent: '#555c3c',
    shoulderW: 25,
    armLen: 26,
    headR: 12.5,
    hair: '#23281d',
    bloody: true,
  });

  paintZombie('zmb_bomber', 68, {
    skin: '#8a8559',
    skinDark: '#4a3d20',
    cloth: '#544128',
    clothAccent: '#784e24',
    shoulderW: 19,
    armLen: 20,
    headR: 10.5,
    pustules: true,
  });

  paintZombie('zmb_armored', 68, {
    skin: '#6b7566',
    skinDark: '#282d33',
    cloth: '#363c42',
    clothAccent: '#4b545e',
    shoulderW: 19,
    armLen: 21,
    headR: 10.8,
    helmet: true,
    vest: true,
  });

  paintZombie('zmb_crawler', 56, {
    skin: '#7c856b',
    skinDark: '#3c211f',
    cloth: '#4b4540',
    clothAccent: '#635c55',
    shoulderW: 11,
    armLen: 18,
    headR: 9,
    crawler: true,
  });

  // Blood / ichor splatter decal
  {
    const { canvas, ctx } = makeCanvas(56, 56);
    const rand = seededRand(808);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(28, 28, 12, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a = rand() * Math.PI * 2;
      const d = 10 + rand() * 14;
      const r = 2 + rand() * 4.8;
      ctx.beginPath();
      ctx.arc(28 + Math.cos(a) * d, 28 + Math.sin(a) * d, r, 0, Math.PI * 2);
      ctx.fill();
    }
    addCanvasTexture(scene, 'decal_blood', canvas);
  }

  // Explosion blast scorch mark
  {
    const { canvas, ctx } = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(10, 10, 12, 0.88)');
    g.addColorStop(0.45, 'rgba(28, 24, 20, 0.58)');
    g.addColorStop(0.8, 'rgba(40, 32, 24, 0.22)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    addCanvasTexture(scene, 'decal_scorch', canvas);
  }

  // Explosion shockwave ring
  {
    const { canvas, ctx } = makeCanvas(160, 160);
    const g = ctx.createRadialGradient(80, 80, 12, 80, 80, 78);
    g.addColorStop(0, 'rgba(255, 250, 210, 0.95)');
    g.addColorStop(0.45, 'rgba(255, 148, 38, 0.72)');
    g.addColorStop(0.8, 'rgba(220, 58, 24, 0.35)');
    g.addColorStop(1, 'rgba(220, 58, 24, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(80, 80, 78, 0, Math.PI * 2);
    ctx.fill();
    addCanvasTexture(scene, 'fx_explosion', canvas);
  }
}

function generateExtendedWeaponTextures(scene: Phaser.Scene): void {
  const makeGun = (
    key: string,
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  ) => {
    const { canvas, ctx } = makeCanvas(w, h);
    draw(ctx, w, h);
    addCanvasTexture(scene, key, canvas);
  };

  // Heavy pistol
  makeGun('gun_pistol_heavy', 48, 20, (ctx) => {
    ctx.fillStyle = '#262a2e';
    roundRectPath(ctx, 12, 5.5, 30, 9, 2);
    ctx.fill();
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(14, 6.5, 25, 2.8);
    ctx.fillStyle = '#121417';
    ctx.fillRect(42, 7.5, 4, 5);
    ctx.strokeStyle = '#0e1012';
    ctx.lineWidth = 1;
    roundRectPath(ctx, 12, 5.5, 30, 9, 2);
    ctx.stroke();
  });

  // Revolver .44
  makeGun('gun_revolver', 50, 20, (ctx) => {
    ctx.fillStyle = '#63432c';
    ctx.fillRect(10, 6.5, 8, 7);
    ctx.fillStyle = '#9aa3ab';
    ctx.fillRect(17, 5, 11, 10);
    ctx.fillStyle = '#cfd6dc';
    ctx.fillRect(28, 7.5, 19, 5);
    ctx.fillStyle = '#262a2e';
    ctx.fillRect(45, 7.5, 3, 5);
    ctx.strokeStyle = '#1c1f24';
    ctx.lineWidth = 1;
    ctx.strokeRect(17, 5, 11, 10);
  });

  // Tactical suppressed pistol
  makeGun('gun_pistol_tac', 56, 18, (ctx) => {
    ctx.fillStyle = '#22262b';
    roundRectPath(ctx, 12, 5.5, 22, 7, 1.5);
    ctx.fill();
    ctx.fillStyle = '#17191c';
    roundRectPath(ctx, 34, 6, 19, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#536878';
    ctx.fillRect(24, 12.2, 8, 2);
    ctx.fillStyle = '#d4dde3';
    ctx.fillRect(30, 7.8, 2, 2);
  });

  // Pump shotgun
  makeGun('gun_shotgun', 64, 20, (ctx) => {
    ctx.fillStyle = '#5d3e28';
    ctx.fillRect(4, 6.5, 18, 7);
    ctx.fillStyle = '#272c30';
    ctx.fillRect(22, 6, 18, 8);
    ctx.fillStyle = '#484f56';
    ctx.fillRect(40, 7, 22, 6);
    ctx.fillStyle = '#6c4930';
    ctx.fillRect(34, 5.5, 12, 9);
  });

  // Semi-auto shotgun
  makeGun('gun_shotgun_semi', 66, 20, (ctx) => {
    ctx.fillStyle = '#25292e';
    ctx.fillRect(4, 6.5, 20, 7);
    ctx.fillStyle = '#3c434a';
    ctx.fillRect(24, 5.5, 22, 9);
    ctx.fillStyle = '#1d2024';
    ctx.fillRect(46, 7, 18, 6);
    ctx.fillStyle = '#8b6f4e';
    ctx.fillRect(27, 6.5, 10, 7);
  });

  // Heavy combat shotgun
  makeGun('gun_shotgun_heavy', 68, 22, (ctx) => {
    ctx.fillStyle = '#1f2326';
    ctx.fillRect(4, 7, 18, 8);
    ctx.fillStyle = '#3b4248';
    ctx.fillRect(22, 5, 24, 12);
    ctx.fillStyle = '#624830';
    ctx.fillRect(28, 17, 9, 4);
    ctx.fillStyle = '#25292d';
    ctx.fillRect(46, 6.5, 20, 9);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(28, 9.5, 8, 3);
  });

  // SMG compact
  makeGun('gun_smg', 50, 18, (ctx) => {
    ctx.fillStyle = '#212529';
    roundRectPath(ctx, 12, 5.5, 24, 7.5, 2);
    ctx.fill();
    ctx.fillStyle = '#495057';
    ctx.fillRect(15, 6.2, 16, 2.5);
    ctx.fillStyle = '#191c20';
    ctx.fillRect(36, 7, 11, 4.5);
    ctx.fillStyle = '#3c4248';
    ctx.fillRect(25, 13, 5, 4);
  });

  // Assault rifle AK style
  makeGun('gun_rifle', 68, 20, (ctx) => {
    ctx.fillStyle = '#6c472a';
    ctx.fillRect(4, 7, 18, 6);
    ctx.fillStyle = '#262b30';
    ctx.fillRect(22, 6, 22, 8);
    ctx.fillStyle = '#7c5130';
    ctx.fillRect(40, 6.5, 10, 7);
    ctx.fillStyle = '#1f2226';
    ctx.fillRect(50, 7.8, 16, 4.4);
  });

  // Tactical rifle
  makeGun('gun_rifle_tac', 70, 20, (ctx) => {
    ctx.fillStyle = '#2a2f35';
    ctx.fillRect(4, 6.8, 18, 6.4);
    ctx.fillStyle = '#3e464e';
    ctx.fillRect(22, 5.8, 26, 8.4);
    ctx.fillStyle = '#5c6670';
    ctx.fillRect(29, 7, 10, 6);
    ctx.fillStyle = '#1a1d21';
    ctx.fillRect(48, 7.6, 19, 4.8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(32, 9, 5, 2);
  });

  // Heavy rifle
  makeGun('gun_rifle_heavy', 74, 22, (ctx) => {
    ctx.fillStyle = '#23272b';
    ctx.fillRect(4, 7.2, 20, 7.6);
    ctx.fillStyle = '#383f45';
    ctx.fillRect(24, 5.5, 28, 11);
    ctx.fillStyle = '#5c4e3d';
    ctx.fillRect(30, 16.5, 10, 4);
    ctx.fillStyle = '#1c1f23';
    ctx.fillRect(52, 7.8, 20, 6.4);
  });

  // Hunting / Tactical / Heavy sniper rifles
  makeGun('gun_sniper', 80, 18, (ctx) => {
    ctx.fillStyle = '#6b472b';
    ctx.fillRect(2, 6.5, 42, 5);
    ctx.fillStyle = '#262b30';
    ctx.fillRect(24, 5, 18, 8);
    ctx.fillStyle = '#1f2326';
    ctx.fillRect(44, 7.2, 34, 3.6);
    ctx.fillStyle = '#474f57';
    ctx.fillRect(26, 4.2, 16, 4);
  });

  makeGun('gun_sniper_tac', 82, 20, (ctx) => {
    ctx.fillStyle = '#293036';
    ctx.fillRect(2, 7, 22, 6);
    ctx.fillStyle = '#3d464f';
    ctx.fillRect(24, 6, 26, 8);
    ctx.fillStyle = '#181b1e';
    ctx.fillRect(50, 8, 30, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(30, 5.2, 12, 3.2);
  });

  makeGun('gun_sniper_heavy', 88, 22, (ctx) => {
    ctx.fillStyle = '#262a2e';
    ctx.fillRect(2, 7, 24, 8);
    ctx.fillStyle = '#43494f';
    ctx.fillRect(26, 5.5, 28, 11);
    ctx.fillStyle = '#1c1f23';
    ctx.fillRect(54, 8.2, 28, 5.6);
    // Heavy muzzle brake
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(80, 6.5, 6, 9);
  });

  // Flamethrower
  makeGun('gun_flamethrower', 68, 26, (ctx) => {
    // Fuel tank
    ctx.fillStyle = '#b45309';
    roundRectPath(ctx, 18, 3, 20, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#343a40';
    ctx.fillRect(6, 12, 40, 8);
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(46, 13.5, 18, 5);
    ctx.fillStyle = '#ffb703';
    ctx.fillRect(62, 14, 4, 4);
  });

  // Minigun
  makeGun('gun_minigun', 76, 28, (ctx) => {
    ctx.fillStyle = '#212529';
    roundRectPath(ctx, 10, 6, 26, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(36, 7.5, 36, 3.5);
    ctx.fillRect(36, 12.2, 36, 3.5);
    ctx.fillRect(36, 17, 36, 3.5);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(58, 7, 5, 14);
    ctx.fillRect(42, 7, 4, 14);
  });

  // Tesla electric gun
  makeGun('gun_tesla', 68, 24, (ctx) => {
    ctx.fillStyle = '#252c35';
    roundRectPath(ctx, 8, 6, 34, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(42, 8.5, 22, 7);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(45, 10.5, 16, 3);
    // Copper rings
    ctx.fillStyle = '#d97706';
    ctx.fillRect(46, 6.5, 3, 11);
    ctx.fillRect(54, 6.5, 3, 11);
    ctx.fillRect(61, 6.5, 3, 11);
  });

  // Hand grenade
  makeGun('prop_grenade', 22, 22, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.arc(12, 13, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f5136';
    ctx.beginPath();
    ctx.arc(11, 11, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b2417';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#d97706';
    ctx.fillRect(9, 4, 4, 3);
  });

  // Proximity mine
  makeGun('prop_mine', 28, 28, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.arc(15, 16, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#374151';
    ctx.beginPath();
    ctx.arc(14, 14, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(14, 14, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Flame jet puff
  {
    const { canvas, ctx } = makeCanvas(40, 40);
    const g = ctx.createRadialGradient(20, 20, 2, 20, 20, 19);
    g.addColorStop(0, 'rgba(255, 250, 200, 0.96)');
    g.addColorStop(0.35, 'rgba(255, 162, 42, 0.85)');
    g.addColorStop(0.75, 'rgba(220, 58, 18, 0.42)');
    g.addColorStop(1, 'rgba(220, 40, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 40, 40);
    addCanvasTexture(scene, 'fx_flame', canvas);
  }

  // Glowing emerald XP crystal orb
  {
    const { canvas, ctx } = makeCanvas(28, 28);
    const glow = ctx.createRadialGradient(14, 14, 1, 14, 14, 13);
    glow.addColorStop(0, 'rgba(167, 243, 208, 0.95)');
    glow.addColorStop(0.45, 'rgba(16, 185, 129, 0.65)');
    glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 28, 28);

    ctx.fillStyle = '#ecfdf5';
    ctx.beginPath();
    ctx.moveTo(14, 6);
    ctx.lineTo(20, 14);
    ctx.lineTo(14, 22);
    ctx.lineTo(8, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    addCanvasTexture(scene, 'fx_xp_orb', canvas);
  }

  // Level-up golden shockwave ring
  {
    const { canvas, ctx } = makeCanvas(128, 128);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.95)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.stroke();

    const g = ctx.createRadialGradient(64, 64, 34, 64, 64, 62);
    g.addColorStop(0, 'rgba(251, 191, 36, 0)');
    g.addColorStop(0.65, 'rgba(251, 191, 36, 0.25)');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    addCanvasTexture(scene, 'fx_level_ring', canvas);
  }

  // ---- Stage 6 Loot Pickups ----
  // Cash bundle
  {
    const { canvas, ctx } = makeCanvas(28, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(5, 9, 19, 13);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(4, 7, 19, 12);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(6, 9, 15, 8);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(11.5, 7, 4, 12);
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(4, 7, 19, 12);
    addCanvasTexture(scene, 'loot_money', canvas);
  }

  // Medkit pouch
  {
    const { canvas, ctx } = makeCanvas(28, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(6, 8, 17, 15);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(5, 6, 18, 16);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(5, 6, 18, 16);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(12, 9, 4, 10);
    ctx.fillRect(9, 12, 10, 4);
    addCanvasTexture(scene, 'loot_medkit', canvas);
  }

  // Ammo pack
  {
    const { canvas, ctx } = makeCanvas(28, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(6, 8, 18, 14);
    ctx.fillStyle = '#57534e';
    ctx.fillRect(5, 6, 18, 14);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(7, 9, 3, 8);
    ctx.fillRect(12, 9, 3, 8);
    ctx.fillRect(17, 9, 3, 8);
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(5, 6, 18, 14);
    addCanvasTexture(scene, 'loot_ammo', canvas);
  }

  // Armor plate
  {
    const { canvas, ctx } = makeCanvas(28, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.moveTo(14, 5);
    ctx.lineTo(23, 9);
    ctx.lineTo(21, 19);
    ctx.lineTo(14, 24);
    ctx.lineTo(7, 19);
    ctx.lineTo(5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(14, 4);
    ctx.lineTo(22, 8);
    ctx.lineTo(20, 18);
    ctx.lineTo(14, 23);
    ctx.lineTo(8, 18);
    ctx.lineTo(6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    addCanvasTexture(scene, 'loot_armor', canvas);
  }

  // Scrap / components gear
  {
    const { canvas, ctx } = makeCanvas(28, 28);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(14, 14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(14, 14, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(12.5, 4, 3, 3);
    ctx.fillRect(12.5, 21, 3, 3);
    ctx.fillRect(4, 12.5, 3, 3);
    ctx.fillRect(21, 12.5, 3, 3);
    addCanvasTexture(scene, 'loot_scrap', canvas);
  }

  // ---- Stage 6 Interactive Containers ----
  const drawCrate = (
    key: string,
    bodyColor: string,
    trimColor: string,
    badgeColor: string,
    open = false
  ) => {
    const { canvas, ctx } = makeCanvas(44, 36);
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(5, 7, 36, 26);

    ctx.fillStyle = open ? '#1f2326' : bodyColor;
    ctx.fillRect(4, 4, 36, 26);

    if (open) {
      // Opened hollow interior
      ctx.fillStyle = '#101214';
      ctx.fillRect(8, 8, 28, 18);
      ctx.fillStyle = bodyColor;
      ctx.fillRect(4, 1, 36, 6);
    } else {
      ctx.fillStyle = trimColor;
      ctx.fillRect(4, 11, 36, 3);
      ctx.fillRect(4, 20, 36, 3);
      ctx.fillStyle = badgeColor;
      ctx.fillRect(17, 9, 10, 14);
      ctx.fillStyle = '#0d0f12';
      ctx.fillRect(20, 14, 4, 4);
    }

    ctx.strokeStyle = '#0f1215';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 36, 26);
    addCanvasTexture(scene, key, canvas);
  };

  drawCrate('cont_supply', '#785a38', '#4f3a22', '#f59e0b');
  drawCrate('cont_ammo', '#3f4f3c', '#293327', '#eab308');
  drawCrate('cont_med', '#e2e8f0', '#94a3b8', '#dc2626');
  drawCrate('cont_stash', '#4c1d95', '#312e81', '#fbbf24');
  drawCrate('cont_open', '#3f3832', '#26221e', '#57534e', true);
}

function shadeColor(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + percent));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + percent));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + percent));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Stage 9 special infected & towering boss silhouettes */
function generateSpecialZombiesAndBosses(scene: Phaser.Scene): void {
  // Glowing toxic acid bolt projectile
  {
    const { canvas, ctx } = makeCanvas(22, 22);
    const g = ctx.createRadialGradient(11, 11, 1, 11, 11, 10);
    g.addColorStop(0, '#ecfccb');
    g.addColorStop(0.45, '#84cc16');
    g.addColorStop(0.8, 'rgba(101, 163, 13, 0.45)');
    g.addColorStop(1, 'rgba(101, 163, 13, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 22, 22);
    addCanvasTexture(scene, 'fx_acid_bolt', canvas);
  }

  // Spitter (bright toxic green sacks on shoulders)
  {
    const { canvas, ctx } = makeCanvas(56, 56);
    ctx.save();
    ctx.translate(28, 28);
    // Arms reaching forward
    ctx.fillStyle = '#4d7c0f';
    roundRectPath(ctx, 6, -18, 20, 9, 4);
    ctx.fill();
    roundRectPath(ctx, 6, 9, 20, 9, 4);
    ctx.fill();
    // Bulging acid torso
    ctx.fillStyle = '#365314';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glowing toxic blisters
    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.arc(-4, -10, 6.5, 0, Math.PI * 2);
    ctx.arc(-5, 10, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Head
    ctx.fillStyle = '#65a30d';
    ctx.beginPath();
    ctx.arc(8, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a2e05';
    ctx.stroke();
    // Glowing eyes
    ctx.fillStyle = '#ecfccb';
    ctx.fillRect(13, -4.5, 3, 2.5);
    ctx.fillRect(13, 2, 3, 2.5);
    ctx.restore();
    addCanvasTexture(scene, 'zmb_spitter', canvas);
  }

  // Screamer (pale crimson-veined runner with open shrieking jaw)
  {
    const { canvas, ctx } = makeCanvas(56, 56);
    ctx.save();
    ctx.translate(28, 28);
    ctx.fillStyle = '#9f1239';
    roundRectPath(ctx, 6, -16, 18, 7, 3.5);
    ctx.fill();
    roundRectPath(ctx, 6, 9, 18, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = '#4c1d24';
    ctx.beginPath();
    ctx.ellipse(-1, 0, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f0d12';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Head
    ctx.fillStyle = '#d6b4b4';
    ctx.beginPath();
    ctx.arc(8, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Bright red shrieking eyes & mouth
    ctx.fillStyle = '#ff2b4e';
    ctx.fillRect(12, -4, 3, 2.4);
    ctx.fillRect(12, 1.6, 3, 2.4);
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.arc(15, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    addCanvasTexture(scene, 'zmb_screamer', canvas);
  }

  // Boss: Juggernaut (massive riot-plated armored titan)
  {
    const { canvas, ctx } = makeCanvas(84, 84);
    ctx.save();
    ctx.translate(42, 42);
    // Heavy steel arms
    ctx.fillStyle = '#27272a';
    roundRectPath(ctx, 8, -29, 28, 13, 6);
    ctx.fill();
    roundRectPath(ctx, 8, 16, 28, 13, 6);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Wide armored shoulders
    ctx.fillStyle = '#3f3f46';
    roundRectPath(ctx, -18, -27, 36, 54, 14);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Crimson hazard stripes
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-10, -23, 20, 6);
    ctx.fillRect(-10, 17, 20, 6);
    // Armored helmet
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(11, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#71717a';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Glowing amber visor
    ctx.fillStyle = '#f97316';
    ctx.fillRect(19, -7, 5, 14);
    ctx.restore();
    addCanvasTexture(scene, 'zmb_boss_jugg', canvas);
  }

  // Boss: Abomination Alpha (spined glowing toxic mutant)
  {
    const { canvas, ctx } = makeCanvas(84, 84);
    ctx.save();
    ctx.translate(42, 42);
    // Clawed mutant arms
    ctx.fillStyle = '#3f6212';
    roundRectPath(ctx, 6, -28, 30, 12, 6);
    ctx.fill();
    roundRectPath(ctx, 6, 16, 30, 12, 6);
    ctx.fill();
    // Massive pulsing torso
    ctx.fillStyle = '#1a2e05';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c1603';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Glowing bio-sacs along spine
    ctx.fillStyle = '#84cc16';
    ctx.beginPath();
    ctx.arc(-8, -14, 8, 0, Math.PI * 2);
    ctx.arc(-8, 14, 8, 0, Math.PI * 2);
    ctx.arc(-14, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bef264';
    ctx.beginPath();
    ctx.arc(-14, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Horned skull
    ctx.fillStyle = '#4d7c0f';
    ctx.beginPath();
    ctx.arc(13, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c1603';
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(20, -6, 4.5, 3.5);
    ctx.fillRect(20, 2.5, 4.5, 3.5);
    ctx.restore();
    addCanvasTexture(scene, 'zmb_boss_alpha', canvas);
  }
}

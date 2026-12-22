import * as THREE from 'three';
import type { BeanPalette } from '@shared/constants';
import type { PatternType } from '@shared/types';

const cache = new Map<string, THREE.CanvasTexture>();

function makeTex(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const existing = cache.get(key);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

export function getCheckerTexture(c1 = '#FFFFFF', c2 = '#1A1429', repeatX = 6, repeatY = 2): THREE.CanvasTexture {
  return makeTex(`checker_${c1}_${c2}_${repeatX}_${repeatY}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = c2;
    const half = w / 2;
    ctx.fillRect(0, 0, half, half);
    ctx.fillRect(half, half, half, half);
  }, repeatX, repeatY);
}

export function getConveyorTexture(baseColor: string, arrowColor = '#FFFFFF'): THREE.CanvasTexture {
  const tex = makeTex(`conv_${baseColor}_${arrowColor}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);
    // Subtle darker side rails
    ctx.fillStyle = 'rgba(26,20,41,0.22)';
    ctx.fillRect(0, 0, 20, h);
    ctx.fillRect(w - 20, 0, 20, h);
    // Bold Splatoon-style chevron arrow
    ctx.strokeStyle = '#1A1429';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 178);
    ctx.lineTo(w / 2, 74);
    ctx.lineTo(w - 46, 178);
    ctx.stroke();

    ctx.strokeStyle = arrowColor;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(46, 178);
    ctx.lineTo(w / 2, 74);
    ctx.lineTo(w - 46, 178);
    ctx.stroke();
  }, 1, 3);
  return tex;
}

export function getHalftonePlatformTexture(baseColor: string, dotColor = 'rgba(255,255,255,0.22)'): THREE.CanvasTexture {
  return makeTex(`halftone_${baseColor}_${dotColor}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = dotColor;
    const step = 32;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const offset = (y / step) % 2 === 0 ? 0 : step / 2;
        ctx.beginPath();
        ctx.arc((x + offset) % w, y + step / 2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Crisp subtle grid seam
    ctx.strokeStyle = 'rgba(26,20,41,0.12)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  }, 3, 3);
}

export function getHazardStripeTexture(c1 = '#FFB703', c2 = '#1A1429'): THREE.CanvasTexture {
  return makeTex(`hazard_${c1}_${c2}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = c2;
    for (let i = -w; i < w * 2; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 32, 0);
      ctx.lineTo(i + 32 - h, h);
      ctx.lineTo(i - h, h);
      ctx.closePath();
      ctx.fill();
    }
  }, 2, 1);
}

export function getBeanBodyTexture(palette: BeanPalette, pattern: PatternType): THREE.CanvasTexture {
  return makeTex(`bean_${palette.name}_${pattern}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = palette.primary;
    ctx.fillRect(0, 0, w, h);

    // Cute lower dip color (like Fall Guys lower half)
    ctx.fillStyle = palette.secondary;
    ctx.fillRect(0, h * 0.64, w, h * 0.36);

    // Bold ink seam between upper and lower half
    ctx.fillStyle = '#1A1429';
    ctx.fillRect(0, h * 0.635, w, 5);

    if (pattern === 'stripes') {
      ctx.fillStyle = palette.secondary;
      for (let y = 26; y < h * 0.6; y += 34) {
        ctx.fillRect(0, y, w, 14);
      }
    } else if (pattern === 'spots') {
      ctx.fillStyle = palette.accent;
      for (let y = 24; y < h * 0.6; y += 44) {
        for (let x = 20; x < w; x += 48) {
          ctx.beginPath();
          ctx.arc(x + ((y / 44) % 2) * 20, y, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pattern === 'star') {
      ctx.fillStyle = palette.accent;
      drawStar(ctx, w * 0.5, h * 0.36, 5, 36, 17);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1A1429';
      ctx.stroke();
    }
  }, 1, 1);
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerR: number, innerR: number): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

export function getBlobShadowTexture(): THREE.CanvasTexture {
  return makeTex('blob_shadow', 128, 128, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(20, 14, 38, 0.62)');
    grad.addColorStop(0.65, 'rgba(20, 14, 38, 0.32)');
    grad.addColorStop(1, 'rgba(20, 14, 38, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 1, 1);
}

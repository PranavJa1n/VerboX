'use client';

import { useEffect, useRef } from 'react';

// Draw two fans of curved filaments. Each thread follows a slightly different
// cubic path so the crossings form the veins and bright edges of the wings.
export default function WingField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const scale = 2;
    canvas.width = 640 * scale;
    canvas.height = 560 * scale;
    ctx.scale(scale, scale);
    ctx.translate(320, 289);
    ctx.globalCompositeOperation = 'lighter';
    let seed = 711;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      for (const upper of [true, false]) {
        for (let row = 0; row <= 116; row++) {
          const k = row / 116;
          const curve = Math.sin(k * Math.PI);
          const start = upper ? [7 + k * 4, -9 + 9 * k] : [6 + k * 6, 14 - 5 * k];
          const c1 = upper ? [56 + k * 148, -98 + k * 95] : [38 + k * 92, 68 - k * 47];
          const c2 = upper ? [202 + curve * 94 + 56 * k, -264 + k * 176] : [130 + curve * 66, 209 - k * 151];
          const end = upper
            ? [253 - 14 * k - 116 * k ** 3, -211 + 162 * k + 25 * curve]
            : [101 + 39 * k, 198 - 135 * k];
          ctx.beginPath();
          for (let i = 0; i <= 164; i++) {
            const t = i / 164,
              u = 1 - t;
            const point = (j: number) =>
              u ** 3 * start[j] + 3 * u * u * t * c1[j] + 3 * u * t * t * c2[j] + t ** 3 * end[j];
            const ripple = Math.sin(t * 8 + k * 5) * Math.sin(t * Math.PI) * curve;
            const x = point(0) + 14 * ripple,
              y = point(1) + 22 * ripple;
            ctx.lineTo(x, y);
            if (random() < 0.37) {
              const bright = (i + row * 0.45) % 24 < 2;
              const size = bright ? 1.3 : random() * 0.94 + 0.23;
              const spread = random() < 0.11 ? 50 : 1.8;
              ctx.fillStyle =
                'rgba(255,' +
                (65 + Math.floor(84 * t)) +
                ',24,' +
                (spread > 2 ? 0.24 : 0.45 + 0.45 * random()) +
                ')';
              ctx.fillRect(x + (random() - 0.5) * spread, y + (random() - 0.5) * spread, size, size);
            }
          }
          ctx.lineWidth = row % 9 === 0 ? 0.95 : 0.45;
          ctx.strokeStyle = row % 9 === 0 ? 'rgba(255,102,24,.68)' : 'rgba(255,75,10,.29)';
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    for (let i = 0; i < 1350; i++) {
      const x = random() * 620 - 310,
        y = random() * 490 - 260;
      const radius = random() ** 3 * 1.85 + 0.35;
      ctx.fillStyle = 'rgba(255,115,35,' + random() ** 3 * 0.85 + ')';
      ctx.fillRect(x, y, radius, radius);
    }
  }, []);
  return (
    <div className="wing-field" aria-hidden="true">
      <canvas ref={ref} />
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}

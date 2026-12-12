import React, { useMemo } from 'react';

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

/**
 * Pure TypeScript deterministic offline matrix code renderer for PWA Ticket Wallet passes.
 */
export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({ value, size = 112 }) => {
  const cells = useMemo(() => {
    const dim = 21;
    const grid: boolean[][] = Array.from({ length: dim }, () => Array(dim).fill(false));

    const drawFinder = (ox: number, oy: number) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const border = x === 0 || x === 6 || y === 0 || y === 6;
          const center = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          grid[oy + y][ox + x] = border || center;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(dim - 7, 0);
    drawFinder(0, dim - 7);

    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        const inFinder =
          (x < 8 && y < 8) || (x >= dim - 8 && y < 8) || (x < 8 && y >= dim - 8);
        if (inFinder) continue;
        hash ^= (x * 31 + y * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[y][x] = ((hash >>> 24) & 1) === 1;
      }
    }

    const rects: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        if (grid[y][x]) rects.push({ x, y });
      }
    }
    return { dim, rects };
  }, [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`-1 -1 ${cells.dim + 2} ${cells.dim + 2}`}
      className="rounded-lg bg-white p-1"
      aria-label={`Pass code ${value}`}
    >
      <rect x={-1} y={-1} width={cells.dim + 2} height={cells.dim + 2} fill="#ffffff" />
      {cells.rects.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={1} height={1} fill="#0f172a" />
      ))}
    </svg>
  );
};

import React from 'react';
import type { SightlineConePreview, VenueBlueprint } from '@turnstile/core';

interface SightlineConeSvgProps {
  blueprint: VenueBlueprint;
  preview: SightlineConePreview;
}

const RATING_STYLES = {
  clear: {
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    label: 'Clear Sightline',
    coneFill: 'rgba(16, 185, 129, 0.18)',
    coneStroke: '#34d399',
  },
  'side-angle': {
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    label: 'Steep Side Angle',
    coneFill: 'rgba(245, 158, 11, 0.18)',
    coneStroke: '#fbbf24',
  },
  'potential-obstruction': {
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    label: 'Potential Obstruction',
    coneFill: 'rgba(244, 63, 94, 0.18)',
    coneStroke: '#fb7185',
  },
};

/**
 * Baseline v0.5 SVG Vector Wireframe + Sightline Cone preview.
 * Renders both a top-down cone schematic (highlighting intersecting obstructions)
 * and a side-elevation profile (showing rake height, stage height, and ceiling overhang).
 */
export const SightlineConeSvg: React.FC<SightlineConeSvgProps> = ({ blueprint, preview }) => {
  const style = RATING_STYLES[preview.rating];
  const hitIds = new Set(preview.obstructionHits.map((h) => h.obstructionId));

  // Compute top-down bounding box covering stage + seat + nearby obstructions
  const pointsX = [
    preview.seatPosition.x,
    preview.stageLeftEdge.x,
    preview.stageRightEdge.x,
    preview.stageCenter.x,
  ];
  const pointsY = [
    preview.seatPosition.y,
    preview.stageLeftEdge.y,
    preview.stageRightEdge.y,
    preview.stageCenter.y - 6,
  ];

  const pad = 10;
  const minX = Math.min(...pointsX) - pad;
  const maxX = Math.max(...pointsX) + pad;
  const minY = Math.min(...pointsY) - pad;
  const maxY = Math.max(...pointsY) + pad;
  const width = Math.max(24, maxX - minX);
  const height = Math.max(24, maxY - minY);

  // Side-elevation schematic coordinates (horizontal distance 0..maxD -> x: 30..290, z: 0..maxZ -> y: 92..18)
  const maxD = Math.max(25, preview.horizontalDistanceM + 8);
  const maxZ = Math.max(12, preview.seatPosition.z + 4, (preview.overhangClearanceM ?? 0) + preview.seatPosition.z + 2);
  const toElevX = (distFromStage: number) => 35 + (distFromStage / maxD) * 250;
  const toElevY = (z: number) => 94 - (z / maxZ) * 76;

  const seatElevX = toElevX(preview.horizontalDistanceM);
  const seatElevY = toElevY(preview.seatPosition.z);
  const stageElevX = toElevX(0);
  const stageElevY = toElevY(preview.stageCenter.z);

  return (
    <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            SVG Wireframe &amp; Sightline Cone
          </h4>
          <p className="text-xs text-slate-400">2D geometric sightline projection</p>
        </div>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.badge}`}>
          {style.label}
        </span>
      </div>

      {/* Top-down SVG Sightline Cone */}
      <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
        <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider text-slate-500">
          <span>Top-Down Sightline Cone</span>
          <span>FOV {preview.stageHorizontalFovDeg}° · Off-Center {preview.offCenterAngleDeg}°</span>
        </div>
        <svg
          viewBox={`${minX} ${minY} ${width} ${height}`}
          className="h-44 w-full"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Stage elements */}
          {blueprint.stageElements.map((el) => (
            <g key={el.id}>
              <rect
                x={el.x - el.widthM / 2}
                y={el.y - el.depthM / 2}
                width={el.widthM}
                height={el.depthM}
                rx={0.8}
                fill={el.kind === 'main_stage' ? '#1e293b' : '#0f172a'}
                stroke={el.kind === 'main_stage' ? '#38bdf8' : '#475569'}
                strokeWidth={0.45}
              />
            </g>
          ))}

          {/* Sightline Cone Polygon */}
          <polygon
            points={`${preview.seatPosition.x},${preview.seatPosition.y} ${preview.stageLeftEdge.x},${preview.stageLeftEdge.y} ${preview.stageRightEdge.x},${preview.stageRightEdge.y}`}
            fill={style.coneFill}
            stroke={style.coneStroke}
            strokeWidth={0.45}
            strokeDasharray="1.2 0.8"
          />

          {/* Center ray */}
          <line
            x1={preview.seatPosition.x}
            y1={preview.seatPosition.y}
            x2={preview.stageCenter.x}
            y2={preview.stageCenter.y}
            stroke={style.coneStroke}
            strokeWidth={0.5}
          />

          {/* Obstruction volumes */}
          {blueprint.obstructions
            .filter((o) => o.kind !== 'balcony_overhang')
            .map((obs) => {
              const isHit = hitIds.has(obs.id);
              return (
                <rect
                  key={obs.id}
                  x={obs.x - obs.widthM / 2}
                  y={obs.y - obs.depthM / 2}
                  width={obs.widthM}
                  height={obs.depthM}
                  fill={isHit ? 'rgba(244, 63, 94, 0.55)' : 'rgba(148, 163, 184, 0.25)'}
                  stroke={isHit ? '#fb7185' : '#64748b'}
                  strokeWidth={isHit ? 0.7 : 0.35}
                />
              );
            })}

          {/* Seat marker */}
          <circle
            cx={preview.seatPosition.x}
            cy={preview.seatPosition.y}
            r={Math.max(1.1, width * 0.022)}
            fill="#38bdf8"
            stroke="#f8fafc"
            strokeWidth={0.5}
          />
        </svg>
      </div>

      {/* Side Elevation Wireframe */}
      <div className="rounded-lg border border-slate-800 bg-slate-950 p-2">
        <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider text-slate-500">
          <span>Side Elevation Profile</span>
          <span>
            Eye Z: {preview.seatPosition.z}m · Look {preview.verticalLookAngleDeg > 0 ? 'Down' : 'Up'}{' '}
            {Math.abs(preview.verticalLookAngleDeg)}°
          </span>
        </div>
        <svg viewBox="0 0 310 108" className="h-24 w-full">
          {/* Floor datum */}
          <line x1={20} y1={94} x2={295} y2={94} stroke="#334155" strokeWidth={1} />
          {/* Stage deck + performer stick figure */}
          <rect x={22} y={toElevY(1.6)} width={26} height={94 - toElevY(1.6)} fill="#1e293b" stroke="#38bdf8" strokeWidth={1} />
          <circle cx={stageElevX} cy={stageElevY} r={2.5} fill="#38bdf8" />
          <text x={24} y={104} fill="#94a3b8" fontSize={8}>
            Stage
          </text>

          {/* Optional overhang ceiling lip */}
          {preview.overhangClearanceM !== null && (
            <g>
              <line
                x1={Math.max(95, seatElevX - 45)}
                y1={toElevY(preview.seatPosition.z + preview.overhangClearanceM)}
                x2={292}
                y2={toElevY(preview.seatPosition.z + preview.overhangClearanceM)}
                stroke={preview.overhangClearanceM < 2.1 ? '#fb7185' : '#94a3b8'}
                strokeWidth={2}
                strokeDasharray="4 2"
              />
              <text
                x={Math.max(100, seatElevX - 42)}
                y={Math.max(12, toElevY(preview.seatPosition.z + preview.overhangClearanceM) - 4)}
                fill={preview.overhangClearanceM < 2.1 ? '#fda4af' : '#94a3b8'}
                fontSize={7.5}
              >
                Overhang ({preview.overhangClearanceM}m clearance)
              </text>
            </g>
          )}

          {/* Sightline ray */}
          <line
            x1={seatElevX}
            y1={seatElevY}
            x2={stageElevX}
            y2={stageElevY}
            stroke={style.coneStroke}
            strokeWidth={1.5}
            strokeDasharray="3 2"
          />

          {/* Seat elevation marker */}
          <line x1={seatElevX} y1={94} x2={seatElevX} y2={seatElevY} stroke="#475569" strokeWidth={1.5} />
          <circle cx={seatElevX} cy={seatElevY} r={4} fill="#38bdf8" stroke="#ffffff" strokeWidth={1} />
          <text x={Math.min(248, seatElevX - 18)} y={104} fill="#94a3b8" fontSize={8}>
            Seat ({preview.horizontalDistanceM}m)
          </text>
        </svg>
      </div>

      <p className="text-xs leading-relaxed text-slate-300">{preview.summary}</p>

      {preview.obstructionHits.length > 0 && (
        <ul className="space-y-1.5 rounded-lg border border-rose-500/30 bg-rose-950/30 p-2.5 text-xs text-rose-200">
          {preview.obstructionHits.map((hit) => (
            <li key={hit.obstructionId}>
              <span className="font-semibold">{hit.label}</span> ({hit.distanceFromSeatM}m ahead)
              {hit.note ? <span className="block text-rose-300/80">{hit.note}</span> : null}
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
        <div className="rounded-lg bg-slate-950 px-2 py-1.5">
          <div className="text-slate-500">Distance</div>
          <div className="font-semibold text-slate-200">{preview.directDistanceM}m</div>
        </div>
        <div className="rounded-lg bg-slate-950 px-2 py-1.5">
          <div className="text-slate-500">Angle</div>
          <div className="font-semibold text-slate-200">{preview.offCenterAngleDeg}°</div>
        </div>
        <div className="rounded-lg bg-slate-950 px-2 py-1.5">
          <div className="text-slate-500">Elevation</div>
          <div className="font-semibold text-slate-200">{preview.seatPosition.z}m</div>
        </div>
      </div>
    </div>
  );
};

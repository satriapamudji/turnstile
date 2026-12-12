import React, { useMemo, useRef, useState } from 'react';
import type { PriceTier, SeatWithStatus, VenueBlueprint } from '@turnstile/core';

interface VenueMap2DProps {
  blueprint: VenueBlueprint;
  tiers: PriceTier[];
  seats: SeatWithStatus[];
  selectedSeatId: string | null;
  cartSeatIds: Set<string>;
  activeSectionFilter: string | null;
  onSelectSeat: (seat: SeatWithStatus) => void;
  onFilterSection: (sectionId: string | null) => void;
}

export const VenueMap2D: React.FC<VenueMap2DProps> = ({
  blueprint,
  tiers,
  seats,
  selectedSeatId,
  cartSeatIds,
  activeSectionFilter,
  onSelectSeat,
  onFilterSection,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredSeat, setHoveredSeat] = useState<SeatWithStatus | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const tierColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of tiers) map.set(t.tierCode, t.colorHex);
    return map;
  }, [tiers]);

  const bounds = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const s of seats) {
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.y < minY) minY = s.y;
      if (s.y > maxY) maxY = s.y;
    }
    for (const el of blueprint.stageElements) {
      minX = Math.min(minX, el.x - el.widthM / 2);
      maxX = Math.max(maxX, el.x + el.widthM / 2);
      minY = Math.min(minY, el.y - el.depthM / 2);
      maxY = Math.max(maxY, el.y + el.depthM / 2);
    }
    const pad = 6;
    return {
      minX: (Number.isFinite(minX) ? minX : -40) - pad,
      maxX: (Number.isFinite(maxX) ? maxX : 40) + pad,
      minY: (Number.isFinite(minY) ? minY : -15) - pad,
      maxY: (Number.isFinite(maxY) ? maxY : 70) + pad,
    };
  }, [blueprint.stageElements, seats]);

  const visibleSeats = useMemo(() => {
    if (!activeSectionFilter) return seats;
    return seats.filter((s) => s.sectionId === activeSectionFilter);
  }, [seats, activeSectionFilter]);

  const viewWidth = (bounds.maxX - bounds.minX) / zoom;
  const viewHeight = (bounds.maxY - bounds.minY) / zoom;
  const centerX = (bounds.minX + bounds.maxX) / 2 + pan.x;
  const centerY = (bounds.minY + bounds.maxY) / 2 + pan.y;
  const viewBox = `${centerX - viewWidth / 2} ${centerY - viewHeight / 2} ${viewWidth} ${viewHeight}`;

  const seatRadius = Math.max(0.32, Math.min(0.62, 0.48 / Math.sqrt(zoom)));

  const handleWheel: React.WheelEventHandler<SVGSVGElement> = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.2 : 0.84;
    setZoom((z) => Math.max(0.8, Math.min(8, z * factor)));
  };

  const handleMouseDown: React.MouseEventHandler<SVGSVGElement> = (e) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handleMouseMove: React.MouseEventHandler<SVGSVGElement> = (e) => {
    if (!dragRef.current.active) return;
    const scale = viewWidth / 760;
    const dx = (e.clientX - dragRef.current.startX) * scale;
    const dy = (e.clientY - dragRef.current.startY) * scale;
    setPan({ x: dragRef.current.origX - dx, y: dragRef.current.origY - dy });
  };

  const handleMouseUp = () => {
    dragRef.current.active = false;
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/70">
      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => onFilterSection(null)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              activeSectionFilter === null
                ? 'bg-sky-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            All Sections ({seats.length.toLocaleString()})
          </button>
          <select
            value={activeSectionFilter ?? ''}
            onChange={(e) => onFilterSection(e.target.value || null)}
            className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
          >
            <option value="">Jump to section...</option>
            {blueprint.sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.name} ({sec.level})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setZoom((z) => Math.min(8, z * 1.35))}
            className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold hover:bg-slate-700"
            title="Zoom in"
          >
            +
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.8, z / 1.35))}
            className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold hover:bg-slate-700"
            title="Zoom out"
          >
            −
          </button>
          <button
            onClick={resetView}
            className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
          >
            Reset ({Math.round(zoom * 100)}%)
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="relative flex-1 overflow-hidden bg-slate-950">
        <svg
          viewBox={viewBox}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="h-[540px] w-full cursor-grab select-none active:cursor-grabbing lg:h-[640px]"
        >
          {/* Stage Elements */}
          {blueprint.stageElements.map((el) => (
            <g key={el.id}>
              <rect
                x={el.x - el.widthM / 2}
                y={el.y - el.depthM / 2}
                width={el.widthM}
                height={el.depthM}
                rx={1.2}
                fill={el.kind === 'main_stage' ? '#1e293b' : '#111827'}
                stroke={el.kind === 'main_stage' ? '#38bdf8' : '#64748b'}
                strokeWidth={0.45}
              />
              <text
                x={el.x}
                y={el.y + 0.6}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize={Math.max(1.5, Math.min(2.8, el.widthM * 0.14))}
                fontWeight={600}
              >
                {el.label}
              </text>
            </g>
          ))}

          {/* Production / Structural Obstructions */}
          {blueprint.obstructions
            .filter((o) => o.kind !== 'balcony_overhang')
            .map((obs) => (
              <g key={obs.id}>
                <rect
                  x={obs.x - obs.widthM / 2}
                  y={obs.y - obs.depthM / 2}
                  width={obs.widthM}
                  height={obs.depthM}
                  rx={0.4}
                  fill="rgba(244, 63, 94, 0.35)"
                  stroke="#fb7185"
                  strokeWidth={0.35}
                />
                <title>{`${obs.label}: ${obs.note ?? obs.kind}`}</title>
              </g>
            ))}

          {/* Seats */}
          {visibleSeats.map((seat) => {
            const isSelected = seat.seatId === selectedSeatId;
            const inCart = cartSeatIds.has(seat.seatId);
            const isSold = seat.status !== 'available';
            const baseColor = tierColorMap.get(seat.tierCode) ?? '#38bdf8';

            let fill = baseColor;
            if (isSold) fill = '#1e293b';
            if (inCart) fill = '#facc15';
            if (isSelected) fill = '#ffffff';

            return (
              <circle
                key={seat.seatId}
                cx={seat.x}
                cy={seat.y}
                r={isSelected || inCart ? seatRadius * 1.45 : seatRadius}
                fill={fill}
                fillOpacity={isSold ? 0.55 : 0.95}
                stroke={isSelected ? '#38bdf8' : seat.isAccessible && !isSold ? '#f8fafc' : 'none'}
                strokeWidth={isSelected ? 0.35 : 0.18}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredSeat(seat)}
                onMouseLeave={() => setHoveredSeat(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSeat(seat);
                }}
              />
            );
          })}
        </svg>

        {/* Floating hover pill */}
        {hoveredSeat && (
          <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-1.5 text-xs shadow-xl">
            <span className="font-semibold text-white">{hoveredSeat.sectionName}</span> · Row{' '}
            {hoveredSeat.rowLabel}, Seat {hoveredSeat.seatNumber}
            <span className="ml-2 uppercase text-slate-400">({hoveredSeat.status})</span>
            {hoveredSeat.isAccessible && (
              <span className="ml-2 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                ADA
              </span>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 px-4 py-2 text-[11px] text-slate-400">
        {tiers.map((tier) => (
          <span key={tier.tierCode} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: tier.colorHex }}
            />
            {tier.label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-800 ring-1 ring-slate-600" />
          Sold
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm border border-rose-400 bg-rose-500/40" />
          Obstruction / Tower
        </span>
      </div>
    </div>
  );
};

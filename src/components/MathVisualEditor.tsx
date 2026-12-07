import React from 'react';
import { Sparkles } from 'lucide-react';
import type { MathVisual, MathVisualKind } from '../lib/types';
import { MathVisualSvg } from './MathVisualSvg';

interface MathVisualEditorProps {
  enabled: boolean;
  visual?: MathVisual;
  onToggle: () => void;
  onChange: (next: MathVisual) => void;
}

const VISUAL_CATALOG: { id: MathVisualKind; label: string }[] = [
  { id: 'clock', label: 'Clock' },
  { id: 'abacus', label: 'Abacus' },
  { id: 'fraction', label: 'Fraction' },
  { id: 'numberline', label: 'Num Line' },
  { id: 'geometry', label: 'Geometry' },
  { id: 'angle', label: 'Angle' },
  { id: 'base10', label: 'Base-10' },
  { id: 'thermometer', label: 'Thermo' },
  { id: 'bargraph', label: 'Bar Graph' },
  { id: 'science', label: 'Science' },
];

export const MathVisualEditor: React.FC<MathVisualEditorProps> = ({
  enabled,
  visual,
  onToggle,
  onChange,
}) => {
  const patch = (p: Partial<MathVisual>) => {
    if (!visual) return;
    onChange({ ...visual, ...p });
  };

  return (
    <div className="rounded-2xl bg-sky-50/70 border border-sky-200/80 p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-emerald-500 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-slate-800">
              SVG Visual Studio (10 Types)
            </div>
            <div className="text-[10px] text-slate-500">
              Clock, Abacus, Fractions, Geometry, Graphs &amp; Science
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className={`btn-bouncy px-3 py-1.5 rounded-full text-xs font-bold ${
            enabled
              ? 'bg-sky-500 text-white'
              : 'bg-white text-sky-700 border border-sky-200'
          }`}
        >
          {enabled ? 'Remove' : '+ Add SVG'}
        </button>
      </div>

      {enabled && visual && (
        <div className="space-y-3 pt-1">
          {/* 5x2 Zero-Scroll Visual Picker Grid */}
          <div className="grid grid-cols-5 gap-1">
            {VISUAL_CATALOG.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => patch({ kind: item.id, widthPct: undefined })}
                className={`btn-bouncy py-1.5 px-1 rounded-xl text-[10px] font-extrabold border truncate ${
                  visual.kind === item.id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* 1. CLOCK CONTROLS */}
          {visual.kind === 'clock' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700">
                    <span>Hour</span>
                    <span>{visual.hours ?? 3}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={12}
                    value={visual.hours ?? 3}
                    onChange={(e) => patch({ hours: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700">
                    <span>Minute</span>
                    <span>{String(visual.minutes ?? 45).padStart(2, '0')}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={59}
                    step={1}
                    value={visual.minutes ?? 45}
                    onChange={(e) => patch({ minutes: Number(e.target.value) })}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex gap-1">
                  {(
                    [
                      { id: 'arabic', label: '1-12' },
                      { id: 'roman', label: 'I-XII' },
                      { id: 'none', label: 'No Nums' },
                    ] as const
                  ).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => patch({ clockNumerals: n.id })}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                        (visual.clockNumerals || 'arabic') === n.id
                          ? 'bg-sky-500 text-white border-sky-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {n.label}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(visual.blankClock)}
                    onChange={(e) => patch({ blankClock: e.target.checked })}
                    className="accent-sky-500 w-3.5 h-3.5"
                  />
                  Blank Hands
                </label>
              </div>
            </div>
          )}

          {/* 2. ABACUS CONTROLS */}
          {visual.kind === 'abacus' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1">
                  {([2, 3, 4] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => patch({ abacusRods: r })}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                        (visual.abacusRods || 3) === r
                          ? 'bg-sky-500 text-white border-sky-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {r} Rods
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(visual.blankAbacus)}
                    onChange={(e) => patch({ blankAbacus: e.target.checked })}
                    className="accent-sky-500 w-3.5 h-3.5"
                  />
                  Blank Rods
                </label>
              </div>
              {!visual.blankAbacus && (
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { key: 'thousands', label: 'Th', minRods: 4 },
                      { key: 'hundreds', label: 'H', minRods: 3 },
                      { key: 'tens', label: 'T', minRods: 2 },
                      { key: 'ones', label: 'O', minRods: 2 },
                    ] as const
                  )
                    .filter((rod) => (visual.abacusRods || 3) >= rod.minRods)
                    .map((rod) => (
                      <div
                        key={rod.key}
                        className="bg-white rounded-xl p-1.5 border border-slate-200 text-center"
                      >
                        <div className="text-[10px] font-extrabold text-slate-700">
                          {rod.label}: {visual[rod.key] ?? 0}
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={9}
                          value={visual[rod.key] ?? 0}
                          onChange={(e) => patch({ [rod.key]: Number(e.target.value) })}
                          className="w-full accent-sky-500 mt-1"
                        />
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* 3. FRACTION CONTROLS */}
          {visual.kind === 'fraction' && (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {(['circle', 'bar', 'grid'] as const).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => patch({ fractionShape: sh })}
                    className={`py-1.5 rounded-xl text-[11px] font-bold capitalize border ${
                      (visual.fractionShape || 'circle') === sh
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {sh}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['hatch', 'solid', 'dots'] as const).map((fm) => (
                  <button
                    key={fm}
                    type="button"
                    onClick={() => patch({ fractionFill: fm })}
                    className={`py-1 rounded-xl text-[10px] font-bold capitalize border ${
                      (visual.fractionFill || 'hatch') === fm
                        ? 'bg-sky-500 text-white border-sky-500'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {fm} fill
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700">
                    <span>Total Parts</span>
                    <span>{visual.totalParts ?? 8}</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={12}
                    value={visual.totalParts ?? 8}
                    onChange={(e) => {
                      const total = Number(e.target.value);
                      patch({
                        totalParts: total,
                        shadedParts: Math.min(total, visual.shadedParts ?? 3),
                      });
                    }}
                    className="w-full accent-sky-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-700">
                    <span>Shaded</span>
                    <span>{visual.shadedParts ?? 3}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={visual.totalParts ?? 8}
                    value={visual.shadedParts ?? 3}
                    onChange={(e) => patch({ shadedParts: Number(e.target.value) })}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4. NUMBER LINE CONTROLS */}
          {visual.kind === 'numberline' && (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <label className="text-[10px] font-bold text-slate-500">Start</label>
                  <input
                    type="number"
                    value={visual.nlStart ?? -4}
                    onChange={(e) => patch({ nlStart: Number(e.target.value) })}
                    className="glass-input w-full rounded-xl px-2 py-1.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500">End</label>
                  <input
                    type="number"
                    value={visual.nlEnd ?? 6}
                    onChange={(e) => patch({ nlEnd: Number(e.target.value) })}
                    className="glass-input w-full rounded-xl px-2 py-1.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500">Step</label>
                  <input
                    type="number"
                    min={1}
                    value={visual.nlStep ?? 1}
                    onChange={(e) => patch({ nlStep: Math.max(1, Number(e.target.value) || 1) })}
                    className="glass-input w-full rounded-xl px-2 py-1.5 text-xs font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5 items-end">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 pb-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visual.nlShowMark !== false}
                    onChange={(e) => patch({ nlShowMark: e.target.checked })}
                    className="accent-sky-500 w-3.5 h-3.5"
                  />
                  Mark Dot
                </label>
                <div>
                  <label className="text-[10px] font-bold text-slate-500">From</label>
                  <input
                    type="number"
                    value={visual.nlMark ?? -2}
                    onChange={(e) => patch({ nlMark: Number(e.target.value) })}
                    className="glass-input w-full rounded-xl px-2 py-1.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500">Jump To</label>
                  <input
                    type="number"
                    value={visual.nlJumpTo ?? ''}
                    placeholder="None"
                    onChange={(e) =>
                      patch({
                        nlJumpTo: e.target.value === '' ? undefined : Number(e.target.value),
                      })
                    }
                    className="glass-input w-full rounded-xl px-2 py-1.5 text-xs font-bold"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 5. 2D GEOMETRY CONTROLS */}
          {visual.kind === 'geometry' && (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'triangle', label: 'Triangle' },
                    { id: 'right-triangle', label: 'Right Δ' },
                    { id: 'rectangle', label: 'Rectangle' },
                    { id: 'square', label: 'Square' },
                    { id: 'circle', label: 'Circle' },
                    { id: 'parallel', label: 'Parallel ||' },
                    { id: 'chord', label: 'Chord' },
                    { id: 'trapezium', label: 'Trapezium' },
                    { id: 'cylinder', label: 'Cylinder' },
                    { id: 'cone', label: 'Cone' },
                    { id: 'cuboid', label: 'Cuboid' },
                    { id: 'coordinate', label: 'XY Plane' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => patch({ geoShape: g.id })}
                    className={`py-1.5 rounded-xl text-[10px] font-bold border ${
                      (visual.geoShape || 'triangle') === g.id
                        ? 'bg-sky-500 text-white border-sky-500'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={visual.geoVertices ?? 'A,B,C,D'}
                  onChange={(e) => patch({ geoVertices: e.target.value })}
                  placeholder="Vertices (e.g. A,B,C)"
                  className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold"
                />
                <input
                  type="text"
                  value={visual.geoLabel1 ?? '5 cm'}
                  onChange={(e) => patch({ geoLabel1: e.target.value })}
                  placeholder="Label 1 (e.g. 5 cm)"
                  className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold"
                />
                <input
                  type="text"
                  value={visual.geoLabel2 ?? '4 cm'}
                  onChange={(e) => patch({ geoLabel2: e.target.value })}
                  placeholder="Label 2 (e.g. 4 cm / x°)"
                  className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold"
                />
                <input
                  type="text"
                  value={visual.geoLabel3 ?? ''}
                  onChange={(e) => patch({ geoLabel3: e.target.value })}
                  placeholder="Label 3 (optional)"
                  className="glass-input rounded-xl px-2.5 py-1.5 text-xs font-bold"
                />
              </div>
            </div>
          )}

          {/* 6. ANGLE & PROTRACTOR CONTROLS */}
          {visual.kind === 'angle' && (
            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-700">
                  <span>Angle</span>
                  <span>{visual.angleDeg ?? 60}°</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={180}
                  step={5}
                  value={visual.angleDeg ?? 60}
                  onChange={(e) => patch({ angleDeg: Number(e.target.value) })}
                  className="w-full accent-sky-500"
                />
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visual.angleShowLabel !== false}
                    onChange={(e) => patch({ angleShowLabel: e.target.checked })}
                    className="accent-sky-500 w-3.5 h-3.5"
                  />
                  Show Degrees
                </label>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(visual.angleProtractor)}
                    onChange={(e) => patch({ angleProtractor: e.target.checked })}
                    className="accent-emerald-500 w-3.5 h-3.5"
                  />
                  Protractor Scale
                </label>
              </div>
            </div>
          )}

          {/* 7. BASE-10 BLOCKS CONTROLS */}
          {visual.kind === 'base10' && (
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: 'b10Hundreds', label: '100s', max: 4 },
                  { key: 'b10Tens', label: '10s', max: 9 },
                  { key: 'b10Ones', label: '1s', max: 9 },
                ] as const
              ).map((b) => (
                <div key={b.key} className="bg-white rounded-xl p-2 border border-slate-200 text-center">
                  <div className="text-[11px] font-extrabold text-slate-700">
                    {b.label}: {visual[b.key] ?? 0}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={b.max}
                    value={visual[b.key] ?? 0}
                    onChange={(e) => patch({ [b.key]: Number(e.target.value) })}
                    className="w-full accent-sky-500 mt-1"
                  />
                </div>
              ))}
            </div>
          )}

          {/* 8. THERMOMETER CONTROLS */}
          {visual.kind === 'thermometer' && (
            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-700">
                  <span>Temperature Reading</span>
                  <span>{visual.tempValue ?? 37}°C</span>
                </div>
                <input
                  type="range"
                  min={visual.tempMin ?? 0}
                  max={visual.tempMax ?? 100}
                  value={visual.tempValue ?? 37}
                  onChange={(e) => patch({ tempValue: Number(e.target.value) })}
                  className="w-full accent-rose-500"
                />
              </div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visual.tempShowLabel !== false}
                  onChange={(e) => patch({ tempShowLabel: e.target.checked })}
                  className="accent-sky-500 w-3.5 h-3.5"
                />
                Show °C Value Label (uncheck for &quot;Read the temperature&quot; Qs)
              </label>
            </div>
          )}

          {/* 9. BAR GRAPH CONTROLS */}
          {visual.kind === 'bargraph' && (
            <div className="space-y-2">
              <input
                type="text"
                value={visual.barTitle ?? 'Books Read'}
                onChange={(e) => patch({ barTitle: e.target.value })}
                placeholder="Chart Title (optional)"
                className="glass-input w-full rounded-xl px-2.5 py-1.5 text-xs font-bold"
              />
              <input
                type="text"
                value={visual.barData ?? 'Mon:4, Tue:7, Wed:5, Thu:9'}
                onChange={(e) => patch({ barData: e.target.value })}
                placeholder="Label:Value separated by commas"
                className="glass-input w-full rounded-xl px-2.5 py-1.5 text-xs font-semibold"
              />
            </div>
          )}

          {/* 10. SCIENCE CIRCUIT & OPTICS CONTROLS */}
          {visual.kind === 'science' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'circuit', label: 'Electric Circuit' },
                    { id: 'concave-mirror', label: 'Concave Mirror' },
                    { id: 'convex-mirror', label: 'Convex Mirror' },
                    { id: 'convex-lens', label: 'Convex Lens' },
                  ] as const
                ).map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => patch({ sciKind: sc.id })}
                    className={`py-1.5 rounded-xl text-[11px] font-bold border ${
                      (visual.sciKind || 'circuit') === sc.id
                        ? 'bg-emerald-500 text-white border-emerald-500'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2">
                {(visual.sciKind || 'circuit') === 'circuit' && (
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(visual.sciSwitchClosed)}
                      onChange={(e) => patch({ sciSwitchClosed: e.target.checked })}
                      className="accent-emerald-500 w-3.5 h-3.5"
                    />
                    Switch Closed (ON)
                  </label>
                )}
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visual.sciShowLabels !== false}
                    onChange={(e) => patch({ sciShowLabels: e.target.checked })}
                    className="accent-sky-500 w-3.5 h-3.5"
                  />
                  Show Labels
                </label>
              </div>
            </div>
          )}

          {/* Live Monochrome Preview */}
          <div className="p-2 rounded-xl bg-white border border-slate-200">
            <MathVisualSvg visual={visual} />
          </div>
        </div>
      )}
    </div>
  );
};

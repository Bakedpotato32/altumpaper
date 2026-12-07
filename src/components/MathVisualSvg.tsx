import React, { useId } from 'react';
import type { FigureBox, MathVisual } from '../lib/types';

const ROMAN_CLOCK = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

export const FigureBoxView: React.FC<{ box: FigureBox; fillContainer?: boolean }> = ({
  box,
  fillContainer = false,
}) => {
  const widthPct = box.widthPct || 42;
  return (
    <div className={fillContainer ? 'w-full flex flex-col items-center' : 'my-2 flex flex-col items-center'}>
      <div
        className="border-[1.2pt] border-black bg-white flex items-center justify-center"
        style={{
          width: fillContainer ? '100%' : `${widthPct}%`,
          aspectRatio: '4 / 3',
        }}
      />
      {box.caption && (
        <div className="mt-0.5 text-[8.5pt] font-bold italic text-center">
          {box.caption}
        </div>
      )}
    </div>
  );
};

export const MathVisualSvg: React.FC<{ visual: MathVisual; fillContainer?: boolean }> = ({
  visual,
  fillContainer = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const wrapCls = fillContainer ? 'w-full' : 'my-2 flex justify-center';
  const svgCls = fillContainer ? 'w-full h-auto block bg-white' : 'max-w-full bg-white';

  // 1. ANALOG CLOCK
  if (visual.kind === 'clock') {
    const hrs = ((visual.hours ?? 3) % 12) || 12;
    const mins = Math.max(0, Math.min(59, visual.minutes ?? 0));
    const minAngle = ((mins * 6 - 90) * Math.PI) / 180;
    const hrAngle = ((((hrs % 12) + mins / 60) * 30 - 90) * Math.PI) / 180;
    const numMode = visual.clockNumerals || 'arabic';

    return (
      <div className={wrapCls}>
        <svg
          width={fillContainer ? undefined : 116}
          height={fillContainer ? undefined : 116}
          viewBox="0 0 100 100"
          className={svgCls}
        >
          <circle cx="50" cy="50" r="46" fill="#ffffff" stroke="#000000" strokeWidth="2.2" />
          {/* 60 minute ticks */}
          {Array.from({ length: 60 }).map((_, m) => {
            const isHour = m % 5 === 0;
            const a = ((m * 6 - 90) * Math.PI) / 180;
            const r1 = isHour ? 40.5 : 43;
            return (
              <line
                key={m}
                x1={50 + Math.cos(a) * r1}
                y1={50 + Math.sin(a) * r1}
                x2={50 + Math.cos(a) * 45}
                y2={50 + Math.sin(a) * 45}
                stroke="#000000"
                strokeWidth={isHour ? 1.5 : 0.65}
              />
            );
          })}
          {numMode !== 'none' &&
            Array.from({ length: 12 }).map((_, i) => {
              const label = numMode === 'roman' ? ROMAN_CLOCK[i] : String(i === 0 ? 12 : i);
              const a = ((i * 30 - 90) * Math.PI) / 180;
              return (
                <text
                  key={i}
                  x={50 + Math.cos(a) * 32.5}
                  y={50 + Math.sin(a) * 32.5 + 3}
                  textAnchor="middle"
                  fontSize={numMode === 'roman' ? '7' : '8.5'}
                  fontWeight="700"
                  fill="#000000"
                >
                  {label}
                </text>
              );
            })}
          {!visual.blankClock && (
            <>
              <line
                x1="50"
                y1="50"
                x2={50 + Math.cos(hrAngle) * 21}
                y2={50 + Math.sin(hrAngle) * 21}
                stroke="#000000"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <line
                x1="50"
                y1="50"
                x2={50 + Math.cos(minAngle) * 32}
                y2={50 + Math.sin(minAngle) * 32}
                stroke="#000000"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </>
          )}
          <circle cx="50" cy="50" r="3" fill="#000000" />
        </svg>
      </div>
    );
  }

  // 2. ABACUS (2, 3, or 4 rods + Blank mode)
  if (visual.kind === 'abacus') {
    const rodCount = visual.abacusRods || 3;
    const allRods = [
      { label: 'Th', count: Math.max(0, Math.min(9, visual.thousands ?? 1)) },
      { label: 'H', count: Math.max(0, Math.min(9, visual.hundreds ?? 2)) },
      { label: 'T', count: Math.max(0, Math.min(9, visual.tens ?? 4)) },
      { label: 'O', count: Math.max(0, Math.min(9, visual.ones ?? 3)) },
    ];
    const rods = allRods.slice(4 - rodCount);
    const spacing = 48;
    const width = rodCount * spacing + 36;

    return (
      <div className={wrapCls}>
        <svg
          width={fillContainer ? undefined : width}
          height={fillContainer ? undefined : 118}
          viewBox={`0 0 ${width} 118`}
          className={svgCls}
        >
          <rect
            x="10"
            y="92"
            width={width - 20}
            height="20"
            rx="2"
            fill="#ffffff"
            stroke="#000000"
            strokeWidth="1.8"
          />
          {rods.map((rod, idx) => {
            const rx = 18 + spacing / 2 + idx * spacing;
            const beads = visual.blankAbacus ? 0 : rod.count;
            return (
              <g key={rod.label}>
                <line x1={rx} y1="10" x2={rx} y2="92" stroke="#000000" strokeWidth="2.2" />
                {Array.from({ length: beads }).map((_, bIdx) => (
                  <ellipse
                    key={bIdx}
                    cx={rx}
                    cy={85 - bIdx * 8.4}
                    rx="11"
                    ry="3.7"
                    fill="#000000"
                  />
                ))}
                <text
                  x={rx}
                  y="106"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill="#000000"
                >
                  {rod.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // 3. FRACTIONS (Circle, Bar, Grid + Hatch/Solid/Dots)
  if (visual.kind === 'fraction') {
    const total = Math.max(2, Math.min(12, visual.totalParts ?? 8));
    const shaded = Math.max(0, Math.min(total, visual.shadedParts ?? 3));
    const shape = visual.fractionShape || 'circle';
    const fillMode = visual.fractionFill || 'hatch';
    const fillPaint =
      fillMode === 'solid'
        ? '#000000'
        : fillMode === 'dots'
        ? `url(#dots-${uid})`
        : `url(#hatch-${uid})`;

    const defs = (
      <defs>
        <pattern
          id={`hatch-${uid}`}
          width="6"
          height="6"
          patternTransform="rotate(45 0 0)"
          patternUnits="userSpaceOnUse"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke="#000000" strokeWidth="1.6" />
        </pattern>
        <pattern id={`dots-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.35" fill="#000000" />
        </pattern>
      </defs>
    );

    if (shape === 'bar') {
      const cellW = 28;
      const width = total * cellW + 4;
      return (
        <div className={wrapCls}>
          <svg
            width={fillContainer ? undefined : width}
            height={fillContainer ? undefined : 38}
            viewBox={`0 0 ${width} 38`}
            className={svgCls}
          >
            {defs}
            {Array.from({ length: total }).map((_, idx) => (
              <rect
                key={idx}
                x={2 + idx * cellW}
                y={3}
                width={cellW}
                height={32}
                fill={idx < shaded ? fillPaint : '#ffffff'}
                stroke="#000000"
                strokeWidth="1.4"
              />
            ))}
          </svg>
        </div>
      );
    }

    if (shape === 'grid') {
      const cols = total <= 4 ? 2 : total <= 6 ? 3 : 4;
      const rows = Math.ceil(total / cols);
      const cell = 28;
      const w = cols * cell + 4;
      const h = rows * cell + 4;
      return (
        <div className={wrapCls}>
          <svg
            width={fillContainer ? undefined : w}
            height={fillContainer ? undefined : h}
            viewBox={`0 0 ${w} ${h}`}
            className={svgCls}
          >
            {defs}
            {Array.from({ length: total }).map((_, idx) => {
              const r = Math.floor(idx / cols);
              const c = idx % cols;
              return (
                <rect
                  key={idx}
                  x={2 + c * cell}
                  y={2 + r * cell}
                  width={cell}
                  height={cell}
                  fill={idx < shaded ? fillPaint : '#ffffff'}
                  stroke="#000000"
                  strokeWidth="1.4"
                />
              );
            })}
          </svg>
        </div>
      );
    }

    const r = 44;
    const cx = 50;
    const cy = 50;
    return (
      <div className={wrapCls}>
        <svg
          width={fillContainer ? undefined : 106}
          height={fillContainer ? undefined : 106}
          viewBox="0 0 100 100"
          className={svgCls}
        >
          {defs}
          {Array.from({ length: total }).map((_, idx) => {
            const startAngle = ((idx * 360) / total - 90) * (Math.PI / 180);
            const endAngle = (((idx + 1) * 360) / total - 90) * (Math.PI / 180);
            const x1 = cx + r * Math.cos(startAngle);
            const y1 = cy + r * Math.sin(startAngle);
            const x2 = cx + r * Math.cos(endAngle);
            const y2 = cy + r * Math.sin(endAngle);
            const largeArc = 360 / total > 180 ? 1 : 0;
            const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
            return (
              <path
                key={idx}
                d={d}
                fill={idx < shaded ? fillPaint : '#ffffff'}
                stroke="#000000"
                strokeWidth="1.5"
              />
            );
          })}
        </svg>
      </div>
    );
  }

  // 4. NUMBER LINE
  if (visual.kind === 'numberline') {
    const start = visual.nlStart ?? -4;
    const end = Math.max(start + 2, visual.nlEnd ?? 6);
    const step = Math.max(1, visual.nlStep ?? 1);
    const ticks: number[] = [];
    for (let v = start; v <= end && ticks.length < 22; v += step) {
      ticks.push(v);
    }
    const w = 320;
    const h = 76;
    const padX = 22;
    const lineY = 48;
    const toX = (val: number) => padX + ((val - start) / (end - start)) * (w - padX * 2);
    const showMark = visual.nlShowMark !== false;
    const markVal = visual.nlMark ?? Math.round((start + end) / 2);
    const jumpTo = visual.nlJumpTo;
    const hasJump =
      showMark &&
      typeof jumpTo === 'number' &&
      jumpTo !== markVal &&
      jumpTo >= start &&
      jumpTo <= end;

    return (
      <div className={wrapCls}>
        <svg width={fillContainer ? undefined : w} height={fillContainer ? undefined : h} viewBox={`0 0 ${w} ${h}`} className={svgCls}>
          {/* Main line with arrows */}
          <line x1="10" y1={lineY} x2={w - 10} y2={lineY} stroke="#000" strokeWidth="1.8" />
          <polygon points={`6,${lineY} 14,${lineY - 4} 14,${lineY + 4}`} fill="#000" />
          <polygon points={`${w - 6},${lineY} ${w - 14},${lineY - 4} ${w - 14},${lineY + 4}`} fill="#000" />

          {ticks.map((val) => {
            const x = toX(val);
            return (
              <g key={val}>
                <line x1={x} y1={lineY - 5} x2={x} y2={lineY + 5} stroke="#000" strokeWidth="1.4" />
                <text x={x} y={lineY + 19} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#000">
                  {val}
                </text>
              </g>
            );
          })}

          {showMark && markVal >= start && markVal <= end && (
            <circle cx={toX(markVal)} cy={lineY} r="4.2" fill="#000" />
          )}

          {hasJump && (
            <>
              <path
                d={`M ${toX(markVal)} ${lineY - 4} Q ${(toX(markVal) + toX(jumpTo!)) / 2} 8 ${toX(jumpTo!)} ${lineY - 4}`}
                fill="none"
                stroke="#000"
                strokeWidth="1.5"
                strokeDasharray="4 2"
              />
              <circle cx={toX(jumpTo!)} cy={lineY} r="4.2" fill="#fff" stroke="#000" strokeWidth="2" />
              <text
                x={(toX(markVal) + toX(jumpTo!)) / 2}
                y="14"
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="800"
                fill="#000"
              >
                {jumpTo! - markVal > 0 ? `+${jumpTo! - markVal}` : `${jumpTo! - markVal}`}
              </text>
            </>
          )}
        </svg>
      </div>
    );
  }

  // 5. 2D GEOMETRY SHAPES
  if (visual.kind === 'geometry') {
    const shape = visual.geoShape || 'triangle';
    const verts = (visual.geoVertices || 'A,B,C,D')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    const v = (i: number, fb: string) => verts[i] ?? fb;
    const l1 = visual.geoLabel1 ?? '5 cm';
    const l2 = visual.geoLabel2 ?? '4 cm';
    const l3 = visual.geoLabel3 ?? '';

    return (
      <div className={wrapCls}>
        <svg width={fillContainer ? undefined : 190} height={fillContainer ? undefined : 135} viewBox="0 0 190 135" className={svgCls}>
          {shape === 'triangle' && (
            <>
              <polygon points="95,18 32,110 158,110" fill="#fff" stroke="#000" strokeWidth="1.8" />
              <text x="95" y="13" textAnchor="middle" fontSize="11" fontWeight="800">{v(0, 'A')}</text>
              <text x="22" y="116" textAnchor="middle" fontSize="11" fontWeight="800">{v(1, 'B')}</text>
              <text x="168" y="116" textAnchor="middle" fontSize="11" fontWeight="800">{v(2, 'C')}</text>
              <text x="95" y="126" textAnchor="middle" fontSize="10" fontWeight="700">{l1}</text>
              <text x="50" y="62" textAnchor="end" fontSize="10" fontWeight="700">{l2}</text>
              <text x="140" y="62" textAnchor="start" fontSize="10" fontWeight="700">{l3}</text>
            </>
          )}

          {shape === 'right-triangle' && (
            <>
              <polygon points="44,20 44,108 156,108" fill="#fff" stroke="#000" strokeWidth="1.8" />
              <rect x="44" y="96" width="12" height="12" fill="none" stroke="#000" strokeWidth="1.2" />
              <text x="44" y="14" textAnchor="middle" fontSize="11" fontWeight="800">{v(0, 'A')}</text>
              <text x="34" y="114" textAnchor="middle" fontSize="11" fontWeight="800">{v(1, 'B')}</text>
              <text x="166" y="114" textAnchor="middle" fontSize="11" fontWeight="800">{v(2, 'C')}</text>
              <text x="100" y="124" textAnchor="middle" fontSize="10" fontWeight="700">{l1}</text>
              <text x="36" y="68" textAnchor="end" fontSize="10" fontWeight="700">{l2}</text>
              <text x="112" y="56" textAnchor="start" fontSize="10" fontWeight="700">{l3}</text>
            </>
          )}

          {shape === 'rectangle' && (
            <>
              <rect x="34" y="26" width="122" height="74" fill="#fff" stroke="#000" strokeWidth="1.8" />
              <text x="24" y="24" fontSize="11" fontWeight="800">{v(0, 'A')}</text>
              <text x="160" y="24" fontSize="11" fontWeight="800">{v(1, 'B')}</text>
              <text x="160" y="110" fontSize="11" fontWeight="800">{v(2, 'C')}</text>
              <text x="24" y="110" fontSize="11" fontWeight="800">{v(3, 'D')}</text>
              <text x="95" y="118" textAnchor="middle" fontSize="10" fontWeight="700">{l1}</text>
              <text x="164" y="66" textAnchor="start" fontSize="10" fontWeight="700">{l2}</text>
            </>
          )}

          {shape === 'square' && (
            <>
              <rect x="52" y="22" width="86" height="86" fill="#fff" stroke="#000" strokeWidth="1.8" />
              <text x="42" y="20" fontSize="11" fontWeight="800">{v(0, 'P')}</text>
              <text x="142" y="20" fontSize="11" fontWeight="800">{v(1, 'Q')}</text>
              <text x="142" y="116" fontSize="11" fontWeight="800">{v(2, 'R')}</text>
              <text x="42" y="116" fontSize="11" fontWeight="800">{v(3, 'S')}</text>
              <text x="95" y="124" textAnchor="middle" fontSize="10" fontWeight="700">{l1}</text>
            </>
          )}

          {shape === 'circle' && (
            <>
              <circle cx="95" cy="68" r="48" fill="#fff" stroke="#000" strokeWidth="1.8" />
              <circle cx="95" cy="68" r="2.6" fill="#000" />
              <line x1="95" y1="68" x2="143" y2="68" stroke="#000" strokeWidth="1.5" />
              <text x="87" y="72" textAnchor="end" fontSize="11" fontWeight="800">{v(0, 'O')}</text>
              <text x="150" y="72" textAnchor="start" fontSize="11" fontWeight="800">{v(1, 'A')}</text>
              <text x="119" y="62" textAnchor="middle" fontSize="10" fontWeight="700">{l1 || 'r = 7 cm'}</text>
            </>
          )}

          {shape === 'parallel' && (
            <>
              <line x1="18" y1="42" x2="172" y2="42" stroke="#000" strokeWidth="1.8" />
              <line x1="18" y1="96" x2="172" y2="96" stroke="#000" strokeWidth="1.8" />
              {/* Parallel arrows */}
              <polygon points="154,42 146,38 146,46" fill="#000" />
              <polygon points="154,96 146,92 146,100" fill="#000" />
              {/* Transversal */}
              <line x1="126" y1="12" x2="64" y2="124" stroke="#000" strokeWidth="1.7" />
              <text x="12" y="45" textAnchor="end" fontSize="10" fontWeight="800">{v(0, 'l')}</text>
              <text x="12" y="99" textAnchor="end" fontSize="10" fontWeight="800">{v(1, 'm')}</text>
              <text x="132" y="18" fontSize="10" fontWeight="800">{v(2, 't')}</text>
              <text x="118" y="36" fontSize="10" fontWeight="700">{l1 || '60°'}</text>
              <text x="90" y="90" fontSize="10" fontWeight="700">{l2 || 'x°'}</text>
            </>
          )}

          {shape === 'chord' && (
            <>
              <circle cx="95" cy="68" r="50" fill="none" stroke="#000" strokeWidth="1.8" />
              <circle cx="95" cy="68" r="2.2" fill="#000" />
              {/* Chord AB */}
              <line x1="56" y1="99" x2="134" y2="99" stroke="#000" strokeWidth="1.7" />
              {/* Perpendicular OM */}
              <line x1="95" y1="68" x2="95" y2="99" stroke="#000" strokeWidth="1.3" strokeDasharray="3,2" />
              <polyline points="95,92 102,92 102,99" fill="none" stroke="#000" strokeWidth="1.1" />
              {/* Radius OA */}
              <line x1="95" y1="68" x2="56" y2="99" stroke="#000" strokeWidth="1.4" />
              <text x="95" y="61" textAnchor="middle" fontSize="10" fontWeight="800">{v(0, 'O')}</text>
              <text x="46" y="106" textAnchor="end" fontSize="10" fontWeight="800">{v(1, 'A')}</text>
              <text x="142" y="106" textAnchor="start" fontSize="10" fontWeight="800">{v(2, 'B')}</text>
              <text x="95" y="112" textAnchor="middle" fontSize="10" fontWeight="800">{v(3, 'M')}</text>
              <text x="70" y="80" textAnchor="end" fontSize="9.5" fontWeight="700">{l1 || '5 cm'}</text>
              <text x="114" y="88" textAnchor="start" fontSize="9.5" fontWeight="700">{l2 || '3 cm'}</text>
            </>
          )}

          {shape === 'trapezium' && (
            <>
              <polygon points="55,30 135,30 165,104 25,104" fill="none" stroke="#000" strokeWidth="1.8" />
              <line x1="55" y1="30" x2="55" y2="104" stroke="#000" strokeWidth="1.2" strokeDasharray="3,2" />
              <polyline points="55,97 62,97 62,104" fill="none" stroke="#000" strokeWidth="1.1" />
              <text x="49" y="26" textAnchor="end" fontSize="10" fontWeight="800">{v(0, 'A')}</text>
              <text x="140" y="26" textAnchor="start" fontSize="10" fontWeight="800">{v(1, 'B')}</text>
              <text x="171" y="108" textAnchor="start" fontSize="10" fontWeight="800">{v(2, 'C')}</text>
              <text x="18" y="108" textAnchor="end" fontSize="10" fontWeight="800">{v(3, 'D')}</text>
              <text x="95" y="23" textAnchor="middle" fontSize="9.5" fontWeight="700">{l1 || '8 cm'}</text>
              <text x="95" y="118" textAnchor="middle" fontSize="9.5" fontWeight="700">{l2 || '14 cm'}</text>
              <text x="61" y="70" textAnchor="start" fontSize="9.5" fontWeight="700">{l3 || 'h = 6 cm'}</text>
            </>
          )}

          {shape === 'cylinder' && (
            <>
              <ellipse cx="95" cy="28" rx="38" ry="12" fill="none" stroke="#000" strokeWidth="1.7" />
              <line x1="57" y1="28" x2="57" y2="104" stroke="#000" strokeWidth="1.7" />
              <line x1="133" y1="28" x2="133" y2="104" stroke="#000" strokeWidth="1.7" />
              <path d="M 57 104 A 38 12 0 0 0 133 104" fill="none" stroke="#000" strokeWidth="1.7" />
              <path d="M 57 104 A 38 12 0 0 1 133 104" fill="none" stroke="#000" strokeWidth="1.2" strokeDasharray="3,2" />
              <line x1="95" y1="28" x2="133" y2="28" stroke="#000" strokeWidth="1.2" strokeDasharray="3,2" />
              <circle cx="95" cy="28" r="1.8" fill="#000" />
              <text x="114" y="23" textAnchor="middle" fontSize="9.5" fontWeight="700">{l1 || 'r = 7 cm'}</text>
              <text x="142" y="70" textAnchor="start" fontSize="9.5" fontWeight="700">{l2 || 'h = 10 cm'}</text>
            </>
          )}

          {shape === 'cone' && (
            <>
              <line x1="95" y1="18" x2="52" y2="104" stroke="#000" strokeWidth="1.8" />
              <line x1="95" y1="18" x2="138" y2="104" stroke="#000" strokeWidth="1.8" />
              <path d="M 52 104 A 43 12 0 0 0 138 104" fill="none" stroke="#000" strokeWidth="1.7" />
              <path d="M 52 104 A 43 12 0 0 1 138 104" fill="none" stroke="#000" strokeWidth="1.2" strokeDasharray="3,2" />
              <line x1="95" y1="18" x2="95" y2="104" stroke="#000" strokeWidth="1.2" strokeDasharray="3,2" />
              <line x1="95" y1="104" x2="138" y2="104" stroke="#000" strokeWidth="1.2" />
              <text x="95" y="13" textAnchor="middle" fontSize="10" fontWeight="800">{v(0, 'A')}</text>
              <text x="116" y="124" textAnchor="middle" fontSize="9.5" fontWeight="700">{l1 || 'r = 7 cm'}</text>
              <text x="89" y="70" textAnchor="end" fontSize="9.5" fontWeight="700">{l2 || 'h = 12 cm'}</text>
              <text x="128" y="60" textAnchor="start" fontSize="9.5" fontWeight="700">{l3 || 'l'}</text>
            </>
          )}

          {shape === 'cuboid' && (
            <>
              <rect x="38" y="48" width="90" height="58" fill="none" stroke="#000" strokeWidth="1.7" />
              <polyline points="38,48 64,26 154,26 154,84 128,106" fill="none" stroke="#000" strokeWidth="1.7" />
              <line x1="128" y1="48" x2="154" y2="26" stroke="#000" strokeWidth="1.7" />
              <polyline points="64,26 64,84 38,106" fill="none" stroke="#000" strokeWidth="1.1" strokeDasharray="3,2" />
              <line x1="64" y1="84" x2="154" y2="84" stroke="#000" strokeWidth="1.1" strokeDasharray="3,2" />
              <text x="83" y="120" textAnchor="middle" fontSize="9.5" fontWeight="700">{l1 || 'l = 8 cm'}</text>
              <text x="150" y="102" textAnchor="start" fontSize="9.5" fontWeight="700">{l2 || 'b = 5 cm'}</text>
              <text x="160" y="58" textAnchor="start" fontSize="9.5" fontWeight="700">{l3 || 'h = 4 cm'}</text>
            </>
          )}

          {shape === 'coordinate' && (
            <>
              <line x1="20" y1="70" x2="170" y2="70" stroke="#000" strokeWidth="1.5" />
              <line x1="95" y1="14" x2="95" y2="124" stroke="#000" strokeWidth="1.5" />
              <polygon points="170,70 163,67 163,73" fill="#000" />
              <polygon points="95,14 92,21 98,21" fill="#000" />
              {[-2, -1, 1, 2].map((t) => (
                <g key={t}>
                  <line x1={95 + t * 28} y1="67" x2={95 + t * 28} y2="73" stroke="#000" strokeWidth="1.2" />
                  <text x={95 + t * 28} y="83" textAnchor="middle" fontSize="8.5" fontWeight="700">{t}</text>
                  <line x1="92" y1={70 - t * 22} x2="98" y2={70 - t * 22} stroke="#000" strokeWidth="1.2" />
                  <text x="86" y={73 - t * 22} textAnchor="end" fontSize="8.5" fontWeight="700">{t}</text>
                </g>
              ))}
              <circle cx="151" cy="48" r="3" fill="#000" />
              <line x1="151" y1="48" x2="151" y2="70" stroke="#000" strokeWidth="1" strokeDasharray="2,2" />
              <line x1="95" y1="48" x2="151" y2="48" stroke="#000" strokeWidth="1" strokeDasharray="2,2" />
              <text x="155" y="43" textAnchor="start" fontSize="9.5" fontWeight="800">{l1 || 'P(2, 1)'}</text>
              <text x="174" y="73" fontSize="9" fontWeight="800">X</text>
              <text x="95" y="10" textAnchor="middle" fontSize="9" fontWeight="800">Y</text>
              <text x="89" y="80" textAnchor="end" fontSize="8.5" fontWeight="800">O</text>
            </>
          )}
        </svg>
      </div>
    );
  }

  // 6. ANGLE & PROTRACTOR
  if (visual.kind === 'angle') {
    const deg = Math.max(10, Math.min(180, visual.angleDeg ?? 60));
    const rad = (deg * Math.PI) / 180;
    const vx = 95;
    const vy = 98;
    const rayLen = 74;
    const x2 = vx + Math.cos(rad) * rayLen;
    const y2 = vy - Math.sin(rad) * rayLen;
    const arcR = 26;
    const ax2 = vx + Math.cos(rad) * arcR;
    const ay2 = vy - Math.sin(rad) * arcR;
    const midRad = rad / 2;
    const labelX = vx + Math.cos(midRad) * 40;
    const labelY = vy - Math.sin(midRad) * 40;
    const showLabel = visual.angleShowLabel !== false;

    return (
      <div className={wrapCls}>
        <svg width={fillContainer ? undefined : 196} height={fillContainer ? undefined : 116} viewBox="0 0 196 116" className={svgCls}>
          {visual.angleProtractor && (
            <g opacity="0.55">
              <path
                d={`M ${vx - 70} ${vy} A 70 70 0 0 1 ${vx + 70} ${vy} Z`}
                fill="none"
                stroke="#000"
                strokeWidth="1"
              />
              {Array.from({ length: 19 }).map((_, idx) => {
                const a = (idx * 10 * Math.PI) / 180;
                const isMajor = idx % 3 === 0;
                const rIn = isMajor ? 61 : 65;
                return (
                  <g key={idx}>
                    <line
                      x1={vx + Math.cos(a) * rIn}
                      y1={vy - Math.sin(a) * rIn}
                      x2={vx + Math.cos(a) * 70}
                      y2={vy - Math.sin(a) * 70}
                      stroke="#000"
                      strokeWidth={isMajor ? 1.1 : 0.6}
                    />
                    {isMajor && (
                      <text
                        x={vx + Math.cos(a) * 53}
                        y={vy - Math.sin(a) * 53 + 2.5}
                        textAnchor="middle"
                        fontSize="6.5"
                        fontWeight="700"
                      >
                        {idx * 10}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          )}
          {/* Base ray */}
          <line x1={vx} y1={vy} x2={vx + rayLen} y2={vy} stroke="#000" strokeWidth="2" />
          {/* Second ray */}
          <line x1={vx} y1={vy} x2={x2} y2={y2} stroke="#000" strokeWidth="2" />
          {/* Angle arc */}
          {deg === 90 ? (
            <rect x={vx} y={vy - 14} width="14" height="14" fill="none" stroke="#000" strokeWidth="1.3" />
          ) : (
            <path
              d={`M ${vx + arcR} ${vy} A ${arcR} ${arcR} 0 0 0 ${ax2} ${ay2}`}
              fill="none"
              stroke="#000"
              strokeWidth="1.4"
            />
          )}
          <circle cx={vx} cy={vy} r="2.5" fill="#000" />
          <text x={vx - 6} y={vy + 12} textAnchor="end" fontSize="10.5" fontWeight="800">
            {visual.angleVertex || 'O'}
          </text>
          {showLabel && (
            <text x={labelX} y={labelY + 3} textAnchor="middle" fontSize="10" fontWeight="800">
              {deg}°
            </text>
          )}
        </svg>
      </div>
    );
  }

  // 7. BASE-10 PLACE-VALUE BLOCKS
  if (visual.kind === 'base10') {
    const hCount = Math.max(0, Math.min(4, visual.b10Hundreds ?? 1));
    const tCount = Math.max(0, Math.min(9, visual.b10Tens ?? 3));
    const oCount = Math.max(0, Math.min(9, visual.b10Ones ?? 4));

    let curX = 8;
    const els: React.ReactNode[] = [];

    // Hundreds flats (50x50 with 5x5 visual grid lines)
    for (let i = 0; i < hCount; i++) {
      const bx = curX;
      els.push(
        <g key={`h-${i}`}>
          <rect x={bx} y={14} width={44} height={44} fill="#fff" stroke="#000" strokeWidth="1.3" />
          {[1, 2, 3, 4].map((g) => (
            <React.Fragment key={g}>
              <line x1={bx + g * 8.8} y1={14} x2={bx + g * 8.8} y2={58} stroke="#000" strokeWidth="0.55" />
              <line x1={bx} y1={14 + g * 8.8} x2={bx + 44} y2={14 + g * 8.8} stroke="#000" strokeWidth="0.55" />
            </React.Fragment>
          ))}
        </g>
      );
      curX += 50;
    }

    if (hCount > 0 && (tCount > 0 || oCount > 0)) curX += 8;

    // Tens rods (8x44 segmented)
    for (let i = 0; i < tCount; i++) {
      const bx = curX;
      els.push(
        <g key={`t-${i}`}>
          <rect x={bx} y={14} width={8} height={44} fill="#fff" stroke="#000" strokeWidth="1.2" />
          {[1, 2, 3, 4].map((g) => (
            <line key={g} x1={bx} y1={14 + g * 8.8} x2={bx + 8} y2={14 + g * 8.8} stroke="#000" strokeWidth="0.55" />
          ))}
        </g>
      );
      curX += 11.5;
    }

    if (tCount > 0 && oCount > 0) curX += 10;

    // Ones cubes (9x9 in columns of 5)
    for (let i = 0; i < oCount; i++) {
      const col = Math.floor(i / 4);
      const row = i % 4;
      els.push(
        <rect
          key={`o-${i}`}
          x={curX + col * 12}
          y={49 - row * 11.5}
          width={9}
          height={9}
          fill="#fff"
          stroke="#000"
          strokeWidth="1.2"
        />
      );
    }

    const totalW = Math.max(120, curX + Math.ceil(oCount / 4) * 14 + 8);

    return (
      <div className={wrapCls}>
        <svg width={fillContainer ? undefined : totalW} height={fillContainer ? undefined : 70} viewBox={`0 0 ${totalW} 70`} className={svgCls}>
          {els}
        </svg>
      </div>
    );
  }

  // 8. THERMOMETER
  if (visual.kind === 'thermometer') {
    const min = visual.tempMin ?? 0;
    const max = Math.max(min + 20, visual.tempMax ?? 100);
    const val = Math.max(min, Math.min(max, visual.tempValue ?? 37));
    const ratio = (val - min) / (max - min);
    const tubeTop = 14;
    const tubeBot = 114;
    const fillY = tubeBot - ratio * (tubeBot - tubeTop);

    return (
      <div className={wrapCls}>
        <svg width={fillContainer ? undefined : 96} height={fillContainer ? undefined : 148} viewBox="0 0 96 148" className={svgCls}>
          {/* Outer tube */}
          <rect x="28" y="8" width="16" height="114" rx="8" fill="#fff" stroke="#000" strokeWidth="1.8" />
          {/* Bulb */}
          <circle cx="36" cy="126" r="14" fill="#000" stroke="#000" strokeWidth="1.8" />
          {/* Mercury column */}
          <rect x="32" y={fillY} width="8" height={124 - fillY} fill="#000" />
          {/* Scale ticks */}
          {Array.from({ length: 11 }).map((_, idx) => {
            const ty = tubeBot - (idx / 10) * (tubeBot - tubeTop);
            const isMajor = idx % 2 === 0;
            const tVal = Math.round(min + (idx / 10) * (max - min));
            return (
              <g key={idx}>
                <line x1="46" y1={ty} x2={isMajor ? 56 : 52} y2={ty} stroke="#000" strokeWidth={isMajor ? 1.3 : 0.8} />
                {isMajor && (
                  <text x="60" y={ty + 3} fontSize="8.5" fontWeight="700" fill="#000">
                    {tVal}°
                  </text>
                )}
              </g>
            );
          })}
          {visual.tempShowLabel !== false && (
            <text x="12" y={fillY + 3} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#000">
              {val}°C
            </text>
          )}
        </svg>
      </div>
    );
  }

  // 9. BAR GRAPH
  if (visual.kind === 'bargraph') {
    const raw = visual.barData || 'Mon:4, Tue:7, Wed:5, Thu:9';
    const items = raw
      .split(',')
      .map((part) => {
        const [k, v] = part.split(':');
        return { label: (k || '').trim(), val: Math.max(0, Number((v || '').trim()) || 0) };
      })
      .filter((x) => x.label)
      .slice(0, 7);

    const safeItems = items.length > 0 ? items : [{ label: 'A', val: 5 }, { label: 'B', val: 8 }];
    const maxVal = Math.max(5, ...safeItems.map((x) => x.val));
    const ceilMax = Math.ceil(maxVal / 5) * 5;
    const w = 280;
    const h = 152;
    const left = 34;
    const right = w - 12;
    const top = 22;
    const bot = 126;
    const chartH = bot - top;
    const chartW = right - left;
    const slotW = chartW / safeItems.length;
    const barW = Math.min(30, slotW * 0.62);

    return (
      <div className={wrapCls}>
        <svg width={fillContainer ? undefined : w} height={fillContainer ? undefined : h} viewBox={`0 0 ${w} ${h}`} className={svgCls}>
          <defs>
            <pattern
              id={`barhatch-${uid}`}
              width="6"
              height="6"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="6" stroke="#000" strokeWidth="1.5" />
            </pattern>
          </defs>
          {visual.barTitle && (
            <text x={w / 2} y="13" textAnchor="middle" fontSize="10" fontWeight="800">
              {visual.barTitle}
            </text>
          )}
          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
            const y = bot - frac * chartH;
            const yVal = Math.round(frac * ceilMax);
            return (
              <g key={idx}>
                <line x1={left} y1={y} x2={right} y2={y} stroke="#000" strokeWidth="0.5" strokeDasharray={idx === 0 ? undefined : '2 2'} />
                <text x={left - 5} y={y + 3} textAnchor="end" fontSize="8" fontWeight="700">
                  {yVal}
                </text>
              </g>
            );
          })}
          {/* Axes */}
          <line x1={left} y1={top} x2={left} y2={bot} stroke="#000" strokeWidth="1.6" />
          <line x1={left} y1={bot} x2={right} y2={bot} stroke="#000" strokeWidth="1.6" />
          {/* Bars */}
          {safeItems.map((it, idx) => {
            const bh = (it.val / ceilMax) * chartH;
            const bx = left + idx * slotW + (slotW - barW) / 2;
            const by = bot - bh;
            return (
              <g key={idx}>
                <rect x={bx} y={by} width={barW} height={bh} fill={`url(#barhatch-${uid})`} stroke="#000" strokeWidth="1.3" />
                <text x={bx + barW / 2} y={bot + 14} textAnchor="middle" fontSize="8.5" fontWeight="700">
                  {it.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // 10. SCIENCE CIRCUIT & OPTICS
  const sciKind = visual.sciKind || 'circuit';
  const showLbl = visual.sciShowLabels !== false;

  return (
    <div className={wrapCls}>
      <svg width={fillContainer ? undefined : 240} height={fillContainer ? undefined : 124} viewBox="0 0 240 124" className={svgCls}>
        {sciKind === 'circuit' && (
          <>
            {/* Top wire with Bulb */}
            <line x1="36" y1="30" x2="104" y2="30" stroke="#000" strokeWidth="1.8" />
            <line x1="136" y1="30" x2="204" y2="30" stroke="#000" strokeWidth="1.8" />
            <circle cx="120" cy="30" r="16" fill="#fff" stroke="#000" strokeWidth="1.8" />
            <line x1="109" y1="19" x2="131" y2="41" stroke="#000" strokeWidth="1.4" />
            <line x1="131" y1="19" x2="109" y2="41" stroke="#000" strokeWidth="1.4" />
            {showLbl && <text x="120" y="10" textAnchor="middle" fontSize="9.5" fontWeight="800">Bulb</text>}

            {/* Side wires */}
            <line x1="36" y1="30" x2="36" y2="96" stroke="#000" strokeWidth="1.8" />
            <line x1="204" y1="30" x2="204" y2="96" stroke="#000" strokeWidth="1.8" />

            {/* Bottom wire: Cell (left) + Switch (right) */}
            <line x1="36" y1="96" x2="76" y2="96" stroke="#000" strokeWidth="1.8" />
            {/* Cell symbol: long thin (+), short thick (-) */}
            <line x1="76" y1="82" x2="76" y2="110" stroke="#000" strokeWidth="1.8" />
            <line x1="86" y1="88" x2="86" y2="104" stroke="#000" strokeWidth="3.2" />
            {showLbl && (
              <>
                <text x="68" y="84" fontSize="9" fontWeight="800">+</text>
                <text x="90" y="85" fontSize="10" fontWeight="800">−</text>
                <text x="81" y="120" textAnchor="middle" fontSize="9" fontWeight="800">Cell</text>
              </>
            )}

            <line x1="86" y1="96" x2="146" y2="96" stroke="#000" strokeWidth="1.8" />
            {/* Switch */}
            <circle cx="146" cy="96" r="3" fill="#000" />
            <circle cx="174" cy="96" r="3" fill="#000" />
            <line
              x1="146"
              y1="96"
              x2="174"
              y2={visual.sciSwitchClosed ? 96 : 80}
              stroke="#000"
              strokeWidth="2"
            />
            {showLbl && (
              <text x="160" y="120" textAnchor="middle" fontSize="9" fontWeight="800">
                {visual.sciSwitchClosed ? 'Switch (ON)' : 'Switch (OFF)'}
              </text>
            )}
            <line x1="174" y1="96" x2="204" y2="96" stroke="#000" strokeWidth="1.8" />
          </>
        )}

        {(sciKind === 'concave-mirror' || sciKind === 'convex-mirror') && (
          <>
            {/* Principal axis */}
            <line x1="12" y1="62" x2="228" y2="62" stroke="#000" strokeWidth="1.3" />
            {/* Mirror curve */}
            {sciKind === 'concave-mirror' ? (
              <path d="M 168 14 Q 186 62 168 110" fill="none" stroke="#000" strokeWidth="2.4" />
            ) : (
              <path d="M 184 14 Q 166 62 184 110" fill="none" stroke="#000" strokeWidth="2.4" />
            )}
            {/* P, F, C points */}
            <circle cx="176" cy="62" r="2.6" fill="#000" />
            <circle cx={sciKind === 'concave-mirror' ? 124 : 206} cy="62" r="2.6" fill="#000" />
            <circle cx={sciKind === 'concave-mirror' ? 72 : 226} cy="62" r="2.6" fill="#000" />
            {showLbl && (
              <>
                <text x="176" y="78" textAnchor="middle" fontSize="10" fontWeight="800">P</text>
                <text x={sciKind === 'concave-mirror' ? 124 : 206} y="78" textAnchor="middle" fontSize="10" fontWeight="800">F</text>
                {sciKind === 'concave-mirror' && (
                  <text x="72" y="78" textAnchor="middle" fontSize="10" fontWeight="800">C</text>
                )}
                <text x="120" y="16" textAnchor="middle" fontSize="9.5" fontWeight="800">
                  {sciKind === 'concave-mirror' ? 'Concave Mirror' : 'Convex Mirror'}
                </text>
              </>
            )}
          </>
        )}

        {sciKind === 'convex-lens' && (
          <>
            <line x1="12" y1="62" x2="228" y2="62" stroke="#000" strokeWidth="1.3" />
            <path d="M 120 14 Q 138 62 120 110 Q 102 62 120 14 Z" fill="#fff" stroke="#000" strokeWidth="2" />
            <line x1="120" y1="14" x2="120" y2="110" stroke="#000" strokeWidth="0.9" strokeDasharray="3 2" />
            {[
              { x: 40, lbl: '2F₁' },
              { x: 80, lbl: 'F₁' },
              { x: 120, lbl: 'O' },
              { x: 160, lbl: 'F₂' },
              { x: 200, lbl: '2F₂' },
            ].map((pt) => (
              <g key={pt.lbl}>
                <circle cx={pt.x} cy="62" r="2.5" fill="#000" />
                {showLbl && (
                  <text x={pt.x} y="78" textAnchor="middle" fontSize="9.5" fontWeight="800">
                    {pt.lbl}
                  </text>
                )}
              </g>
            ))}
            {showLbl && (
              <text x="120" y="10" textAnchor="middle" fontSize="9.5" fontWeight="800">
                Convex Lens
              </text>
            )}
          </>
        )}
      </svg>
    </div>
  );
};

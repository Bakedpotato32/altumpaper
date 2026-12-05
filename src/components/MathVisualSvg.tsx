import React, { useId } from 'react';
import { FigureBox, MathVisual } from '../lib/types';

export const FigureBoxView: React.FC<{ box: FigureBox }> = ({ box }) => {
  const widthPct = box.widthPct || 42;
  return (
    <div className="my-2 flex flex-col items-center">
      <div
        className="border-[1.2pt] border-black bg-white flex items-center justify-center"
        style={{
          width: `${widthPct}%`,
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

export const MathVisualSvg: React.FC<{ visual: MathVisual }> = ({ visual }) => {
  const hatchId = useId().replace(/:/g, '');

  if (visual.kind === 'clock') {
    const hrs = ((visual.hours ?? 3) % 12) || 12;
    const mins = Math.max(0, Math.min(59, visual.minutes ?? 0));
    const minAngle = ((mins * 6 - 90) * Math.PI) / 180;
    const hrAngle = ((((hrs % 12) + mins / 60) * 30 - 90) * Math.PI) / 180;

    return (
      <div className="my-2 flex justify-center">
        <svg width="112" height="112" viewBox="0 0 100 100" className="bg-white">
          <circle cx="50" cy="50" r="46" fill="#ffffff" stroke="#000000" strokeWidth="2.2" />
          {Array.from({ length: 12 }).map((_, i) => {
            const num = i === 0 ? 12 : i;
            const angle = ((i * 30 - 90) * Math.PI) / 180;
            const x1 = 50 + Math.cos(angle) * 41;
            const y1 = 50 + Math.sin(angle) * 41;
            const x2 = 50 + Math.cos(angle) * 45;
            const y2 = 50 + Math.sin(angle) * 45;
            const tx = 50 + Math.cos(angle) * 33;
            const ty = 50 + Math.sin(angle) * 33 + 3;
            return (
              <g key={num}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000000" strokeWidth="1.4" />
                <text
                  x={tx}
                  y={ty}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fill="#000000"
                >
                  {num}
                </text>
              </g>
            );
          })}
          {/* Hour hand */}
          <line
            x1="50"
            y1="50"
            x2={50 + Math.cos(hrAngle) * 22}
            y2={50 + Math.sin(hrAngle) * 22}
            stroke="#000000"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Minute hand */}
          <line
            x1="50"
            y1="50"
            x2={50 + Math.cos(minAngle) * 32}
            y2={50 + Math.sin(minAngle) * 32}
            stroke="#000000"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="50" cy="50" r="3" fill="#000000" />
        </svg>
      </div>
    );
  }

  if (visual.kind === 'abacus') {
    const rods = [
      { label: 'H', count: Math.max(0, Math.min(9, visual.hundreds ?? 2)), x: 38 },
      { label: 'T', count: Math.max(0, Math.min(9, visual.tens ?? 4)), x: 90 },
      { label: 'O', count: Math.max(0, Math.min(9, visual.ones ?? 3)), x: 142 },
    ];

    return (
      <div className="my-2 flex justify-center">
        <svg width="180" height="118" viewBox="0 0 180 118" className="bg-white">
          {/* Base bar */}
          <rect x="12" y="92" width="156" height="20" rx="2" fill="#ffffff" stroke="#000000" strokeWidth="1.8" />
          {rods.map((rod) => (
            <g key={rod.label}>
              {/* Vertical rod */}
              <line x1={rod.x} y1="10" x2={rod.x} y2="92" stroke="#000000" strokeWidth="2.2" />
              {/* Beads stacked from bottom */}
              {Array.from({ length: rod.count }).map((_, bIdx) => (
                <ellipse
                  key={bIdx}
                  cx={rod.x}
                  cy={85 - bIdx * 8.5}
                  rx="11"
                  ry="3.8"
                  fill="#000000"
                />
              ))}
              {/* Rod label */}
              <text
                x={rod.x}
                y="106"
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                fill="#000000"
              >
                {rod.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    );
  }

  // Fraction shape (Circle or Bar with monochrome diagonal hatch)
  const total = Math.max(2, Math.min(12, visual.totalParts ?? 8));
  const shaded = Math.max(0, Math.min(total, visual.shadedParts ?? 3));
  const shape = visual.fractionShape || 'circle';

  if (shape === 'bar') {
    const cellW = 28;
    const width = total * cellW + 4;
    return (
      <div className="my-2 flex justify-center">
        <svg width={width} height="38" viewBox={`0 0 ${width} 38`} className="max-w-full bg-white">
          <defs>
            <pattern
              id={`hatch-${hatchId}`}
              width="6"
              height="6"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="6" stroke="#000000" strokeWidth="1.6" />
            </pattern>
          </defs>
          {Array.from({ length: total }).map((_, idx) => (
            <rect
              key={idx}
              x={2 + idx * cellW}
              y={3}
              width={cellW}
              height={32}
              fill={idx < shaded ? `url(#hatch-${hatchId})` : '#ffffff'}
              stroke="#000000"
              strokeWidth="1.4"
            />
          ))}
        </svg>
      </div>
    );
  }

  // Circle pie slices
  const r = 44;
  const cx = 50;
  const cy = 50;
  return (
    <div className="my-2 flex justify-center">
      <svg width="104" height="104" viewBox="0 0 100 100" className="bg-white">
        <defs>
          <pattern
            id={`hatch-${hatchId}`}
            width="6"
            height="6"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line x1="0" y1="0" x2="0" y2="6" stroke="#000000" strokeWidth="1.6" />
          </pattern>
        </defs>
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
              fill={idx < shaded ? `url(#hatch-${hatchId})` : '#ffffff'}
              stroke="#000000"
              strokeWidth="1.5"
            />
          );
        })}
      </svg>
    </div>
  );
};

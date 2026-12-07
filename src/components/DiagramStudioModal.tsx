import React, { useEffect, useRef, useState } from 'react';
import type { FigureAlign } from '../lib/types';
import {
  Check,
  Crop,
  Image as ImageIcon,
  MapPin,
  RotateCw,
  Sliders,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';

interface DiagramStudioModalProps {
  isOpen: boolean;
  initialImage?: string;
  initialWidth?: number;
  initialAlign?: FigureAlign;
  onClose: () => void;
  onSave: (data: {
    diagram?: string;
    diagramWidth: number;
    diagramAlign: FigureAlign;
  }) => void;
}

type FilterMode = 'ink' | 'clean' | 'gray';
type PinStyle = 'alpha' | 'num';

interface DiagramPin {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
}

export const DiagramStudioModal: React.FC<DiagramStudioModalProps> = ({
  isOpen,
  initialImage,
  initialWidth = 45,
  initialAlign = 'center',
  onClose,
  onSave,
}) => {
  const [sourceUrl, setSourceUrl] = useState<string | null>(initialImage || null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(initialImage || null);
  const [rotation, setRotation] = useState(0);
  const [filterMode, setFilterMode] = useState<FilterMode>('ink');
  const [threshold, setThreshold] = useState(168);
  const [contrast, setContrast] = useState(145);

  const [cropTop, setCropTop] = useState(0);
  const [cropBottom, setCropBottom] = useState(0);
  const [cropLeft, setCropLeft] = useState(0);
  const [cropRight, setCropRight] = useState(0);

  const [pins, setPins] = useState<DiagramPin[]>([]);
  const [pinStyle, setPinStyle] = useState<PinStyle>('alpha');

  const [widthPct, setWidthPct] = useState(initialWidth);
  const [align, setAlign] = useState<FigureAlign>(initialAlign);
  const [activeTool, setActiveTool] = useState<'ink' | 'crop' | 'pins'>('ink');

  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSourceUrl(initialImage || null);
      setProcessedUrl(initialImage || null);
      setWidthPct(initialWidth || 45);
      setAlign(initialAlign || 'center');
      setRotation(0);
      setCropTop(0);
      setCropBottom(0);
      setCropLeft(0);
      setCropRight(0);
      setPins([]);
      setActiveTool('ink');
    }
  }, [isOpen, initialImage, initialWidth, initialAlign]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSourceUrl(String(reader.result));
      setRotation(0);
      setCropTop(0);
      setCropBottom(0);
      setCropLeft(0);
      setCropRight(0);
      setPins([]);
    };
    reader.readAsDataURL(file);
  };

  const handlePreviewTap = (e: React.MouseEvent<HTMLImageElement>) => {
    if (activeTool !== 'pins') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0.04, Math.min(0.96, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.04, Math.min(0.96, (e.clientY - rect.top) / rect.height));
    setPins((prev) => [...prev.slice(0, 11), { x, y }]);
  };

  // Re-process image whenever crop, rotation, B&W ink, or callout pins change
  useEffect(() => {
    if (!sourceUrl) {
      setProcessedUrl(null);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;

      const rotCanvas = document.createElement('canvas');
      const isSwapped = rotation === 90 || rotation === 270;
      const maxEdge = 900;
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const baseW = Math.round(img.width * scale);
      const baseH = Math.round(img.height * scale);

      rotCanvas.width = isSwapped ? baseH : baseW;
      rotCanvas.height = isSwapped ? baseW : baseH;
      const rCtx = rotCanvas.getContext('2d');
      if (!rCtx) return;

      rCtx.fillStyle = '#ffffff';
      rCtx.fillRect(0, 0, rotCanvas.width, rotCanvas.height);
      rCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
      rCtx.rotate((rotation * Math.PI) / 180);
      rCtx.drawImage(img, -baseW / 2, -baseH / 2, baseW, baseH);

      const sx = Math.round((cropLeft / 100) * rotCanvas.width);
      const sy = Math.round((cropTop / 100) * rotCanvas.height);
      const sw = Math.max(
        20,
        Math.round(rotCanvas.width * (1 - (cropLeft + cropRight) / 100))
      );
      const sh = Math.max(
        20,
        Math.round(rotCanvas.height * (1 - (cropTop + cropBottom) / 100))
      );

      const outCanvas = document.createElement('canvas');
      outCanvas.width = sw;
      outCanvas.height = sh;
      const oCtx = outCanvas.getContext('2d');
      if (!oCtx) return;

      oCtx.fillStyle = '#ffffff';
      oCtx.fillRect(0, 0, sw, sh);
      oCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

      // Monochrome B&W Ink filter
      const imgData = oCtx.getImageData(0, 0, sw, sh);
      const d = imgData.data;
      const contrastFactor =
        (259 * ((contrast - 100) * 2.2 + 255)) /
        (255 * (259 - (contrast - 100) * 2.2));

      for (let i = 0; i < d.length; i += 4) {
        let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

        if (filterMode === 'ink') {
          if (lum > threshold) {
            lum = 255;
          } else if (lum < threshold - 30) {
            lum = 0;
          } else {
            lum = ((lum - (threshold - 30)) / 30) * 255;
          }
        } else if (filterMode === 'clean') {
          lum = contrastFactor * (lum - 128) + 128;
          if (lum > threshold + 15) lum = 255;
          lum = Math.max(0, Math.min(255, lum));
        } else {
          lum = Math.max(0, Math.min(255, lum));
        }

        d[i] = lum;
        d[i + 1] = lum;
        d[i + 2] = lum;
        d[i + 3] = 255;
      }

      oCtx.putImageData(imgData, 0, 0);

      // Burn crisp monochrome Callout Pins onto the diagram
      if (pins.length > 0) {
        const radius = Math.max(14, Math.min(28, Math.round(Math.min(sw, sh) * 0.055)));
        const fontPx = Math.round(radius * 1.15);

        pins.forEach((pin, idx) => {
          const px = pin.x * sw;
          const py = pin.y * sh;
          const label =
            pinStyle === 'alpha' ? String.fromCharCode(65 + idx) : String(idx + 1);

          oCtx.beginPath();
          oCtx.arc(px, py, radius, 0, Math.PI * 2);
          oCtx.fillStyle = '#ffffff';
          oCtx.fill();
          oCtx.lineWidth = Math.max(2, Math.round(radius * 0.14));
          oCtx.strokeStyle = '#000000';
          oCtx.stroke();

          oCtx.fillStyle = '#000000';
          oCtx.font = `800 ${fontPx}px Arial, sans-serif`;
          oCtx.textAlign = 'center';
          oCtx.textBaseline = 'middle';
          oCtx.fillText(label, px, py + 1);
        });
      }

      setProcessedUrl(outCanvas.toDataURL('image/png'));
    };
    img.src = sourceUrl;
  }, [
    sourceUrl,
    rotation,
    cropTop,
    cropBottom,
    cropLeft,
    cropRight,
    filterMode,
    threshold,
    contrast,
    pins,
    pinStyle,
  ]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/40 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="glass-sheet w-full max-w-lg rounded-[30px] p-4 space-y-3 max-h-[92vh] overflow-y-auto animate-sheet-up">
        <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white flex items-center justify-center shadow-sm">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">B&amp;W Diagram Studio</h3>
              <p className="text-[11px] text-slate-500">
                Clean book ink, crop edges &amp; tap-to-pin labels
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Upload / Pick Photo */}
        <div className="flex gap-2">
          <label className="btn-bouncy flex-1 cursor-pointer py-2.5 px-3 rounded-2xl bg-gradient-to-r from-sky-500 to-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm">
            <Upload className="w-4 h-4" />
            {sourceUrl ? 'Pick Another Photo' : 'Pick / Capture Book Photo'}
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {sourceUrl && (
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="btn-bouncy px-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
            >
              <RotateCw className="w-3.5 h-3.5" /> 90°
            </button>
          )}
        </div>

        {/* Live Monochrome Preview Box (Tap to place pin when in Pins mode) */}
        <div
          className={`rounded-2xl bg-white border-2 p-2.5 min-h-[170px] flex flex-col items-center justify-center overflow-hidden ${
            activeTool === 'pins' ? 'border-amber-400' : 'border-dashed border-slate-300'
          }`}
        >
          {processedUrl ? (
            <>
              <img
                src={processedUrl}
                alt="Monochrome Diagram Preview"
                onClick={handlePreviewTap}
                className={`max-h-[220px] object-contain border border-slate-200 ${
                  activeTool === 'pins' ? 'cursor-crosshair' : ''
                }`}
              />
              {activeTool === 'pins' && (
                <span className="text-[10px] font-bold text-amber-700 mt-1.5">
                  Tap anywhere on the diagram above to drop label pin ({pins.length}/12)
                </span>
              )}
            </>
          ) : (
            <div className="text-center space-y-1 py-6">
              <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs text-slate-500 font-medium">
                Select a diagram photo from your phone
              </p>
              <p className="text-[10px] text-slate-400">
                Yellow/grey book pages automatically turn pure white
              </p>
            </div>
          )}
        </div>

        {sourceUrl && (
          <>
            {/* 3-Tool Switcher: Ink / Crop / Pins */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTool('ink')}
                className={`btn-bouncy py-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 border ${
                  activeTool === 'ink'
                    ? 'bg-sky-500 text-white border-sky-500'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" /> B&amp;W Ink
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('crop')}
                className={`btn-bouncy py-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 border ${
                  activeTool === 'crop'
                    ? 'bg-pink-500 text-white border-pink-500'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                <Crop className="w-3.5 h-3.5" /> Crop
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('pins')}
                className={`btn-bouncy py-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-1 border ${
                  activeTool === 'pins'
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" /> Pins{pins.length > 0 ? ` (${pins.length})` : ''}
              </button>
            </div>

            {activeTool === 'ink' && (
              <div className="space-y-3 p-3 rounded-2xl bg-white/90 border border-slate-200/70">
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'ink', label: 'Pure B&W Ink' },
                      { id: 'clean', label: 'Soft Clean' },
                      { id: 'gray', label: 'Grayscale' },
                    ] as { id: FilterMode; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFilterMode(m.id)}
                      className={`btn-bouncy py-1.5 rounded-xl text-[11px] font-bold border ${
                        filterMode === m.id
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {filterMode !== 'gray' && (
                  <div>
                    <div className="flex justify-between text-[11px] font-bold text-slate-600">
                      <span>Paper Whiteness / Ink Threshold</span>
                      <span>{threshold}</span>
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={235}
                      value={threshold}
                      onChange={(e) => setThreshold(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                )}

                {filterMode === 'clean' && (
                  <div>
                    <div className="flex justify-between text-[11px] font-bold text-slate-600">
                      <span>Line Darkness (Contrast)</span>
                      <span>{contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={210}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full accent-sky-500"
                    />
                  </div>
                )}

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-600">
                    <span>Width on A4 Paper</span>
                    <span>{widthPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={95}
                    value={widthPct}
                    onChange={(e) => setWidthPct(Number(e.target.value))}
                    className="w-full accent-pink-500"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600">Alignment</span>
                  <div className="flex gap-1.5">
                    {(['left', 'center', 'right'] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => setAlign(a)}
                        className={`btn-bouncy px-3 py-1 rounded-xl text-[11px] font-bold capitalize border ${
                          align === a
                            ? 'bg-sky-500 text-white border-sky-500'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 1-Tap Textbook Figure Presets */}
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setFilterMode('ink');
                  setThreshold(184);
                  setContrast(175);
                }}
                className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full bg-slate-900 text-white text-[10.5px] font-extrabold"
              >
                NCERT Sharp Ink
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilterMode('clean');
                  setThreshold(165);
                  setContrast(145);
                }}
                className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-extrabold"
              >
                Soft Textbook Clean
              </button>
              <button
                type="button"
                onClick={() => {
                  setCropTop(12);
                  setCropBottom(12);
                  setCropLeft(6);
                  setCropRight(6);
                  setActiveTool('crop');
                }}
                className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[10.5px] font-extrabold"
              >
                4:3 Focus Crop
              </button>
              <button
                type="button"
                onClick={() => {
                  setCropTop(0);
                  setCropBottom(0);
                  setCropLeft(0);
                  setCropRight(0);
                  setRotation(0);
                }}
                className="btn-bouncy shrink-0 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600 text-[10.5px] font-bold"
              >
                Reset Crop
              </button>
            </div>

            {activeTool === 'crop' && (
              <div className="space-y-2.5 p-3 rounded-2xl bg-white/90 border border-slate-200/70">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] font-bold text-slate-600">
                      <span>Trim Top</span>
                      <span>{cropTop}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={cropTop}
                      onChange={(e) => setCropTop(Number(e.target.value))}
                      className="w-full accent-pink-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold text-slate-600">
                      <span>Trim Bottom</span>
                      <span>{cropBottom}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={cropBottom}
                      onChange={(e) => setCropBottom(Number(e.target.value))}
                      className="w-full accent-pink-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold text-slate-600">
                      <span>Trim Left</span>
                      <span>{cropLeft}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={cropLeft}
                      onChange={(e) => setCropLeft(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold text-slate-600">
                      <span>Trim Right</span>
                      <span>{cropRight}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={cropRight}
                      onChange={(e) => setCropRight(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTool === 'pins' && (
              <div className="space-y-2.5 p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800">Label Style</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPinStyle('alpha')}
                      className={`btn-bouncy px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        pinStyle === 'alpha'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      A, B, C...
                    </button>
                    <button
                      type="button"
                      onClick={() => setPinStyle('num')}
                      className={`btn-bouncy px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        pinStyle === 'num'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      1, 2, 3...
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={pins.length === 0}
                    onClick={() => setPins((prev) => prev.slice(0, -1))}
                    className="btn-bouncy py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-40"
                  >
                    <Undo2 className="w-3.5 h-3.5" /> Undo Pin
                  </button>
                  <button
                    type="button"
                    disabled={pins.length === 0}
                    onClick={() => setPins([])}
                    className="btn-bouncy py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear All
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2 pt-1">
          {initialImage && (
            <button
              type="button"
              onClick={() => {
                onSave({ diagram: undefined, diagramWidth: 45, diagramAlign: 'center' });
                onClose();
              }}
              className="btn-bouncy px-3.5 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" /> Remove
            </button>
          )}
          <button
            type="button"
            disabled={!processedUrl}
            onClick={() => {
              onSave({
                diagram: processedUrl || undefined,
                diagramWidth: widthPct,
                diagramAlign: align,
              });
              onClose();
            }}
            className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 disabled:opacity-40 text-white font-extrabold text-xs shadow-md flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Attach B&amp;W Diagram
          </button>
        </div>
      </div>
    </div>
  );
};

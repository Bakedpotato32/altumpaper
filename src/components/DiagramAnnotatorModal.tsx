import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Eraser,
  Pencil,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { hapticSuccess, hapticTap } from '../lib/haptics';

interface DiagramAnnotatorModalProps {
  isOpen: boolean;
  initialDataUrl?: string;
  initialCaption?: string;
  onClose: () => void;
  onSaveDiagram: (dataUrl: string, caption: string) => void;
  onToast: (msg: string) => void;
}

type ToolMode = 'pen' | 'arrow' | 'whiteout' | 'label' | 'eraser';

const CANVAS_W = 640;
const CANVAS_H = 480; // 4:3 print-ready aspect ratio
const LABEL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const DiagramAnnotatorModal: React.FC<DiagramAnnotatorModalProps> = ({
  isOpen,
  initialDataUrl,
  initialCaption = '',
  onClose,
  onSaveDiagram,
  onToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotRef = useRef<ImageData | null>(null);

  const [tool, setTool] = useState<ToolMode>('pen');
  const [labelIdx, setLabelIdx] = useState(0);
  const [caption, setCaption] = useState(initialCaption);
  const [bwBoost, setBwBoost] = useState(true);
  const [canUndo, setCanUndo] = useState(false);

  const fillWhite = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  };

  const pushHistory = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    historyRef.current = [...historyRef.current.slice(-14), snap];
    setCanUndo(historyRef.current.length > 1);
  };

  useEffect(() => {
    if (!isOpen) return;
    setCaption(initialCaption || '');
    setLabelIdx(0);
    historyRef.current = [];
    setCanUndo(false);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    fillWhite(ctx);

    if (initialDataUrl) {
      const img = new Image();
      img.onload = () => {
        fillWhite(ctx);
        const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (CANVAS_W - w) / 2, (CANVAS_H - h) / 2, w, h);
        pushHistory();
      };
      img.src = initialDataUrl;
    } else {
      pushHistory();
    }
  }, [isOpen, initialDataUrl, initialCaption]);

  if (!isOpen) return null;

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const drawArrow = (
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ) => {
    const headLen = 14;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#000000';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const pt = getCoords(e);

    if (tool === 'label') {
      hapticTap();
      const letter = LABEL_LETTERS[labelIdx % LABEL_LETTERS.length];
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#000000';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letter, pt.x, pt.y + 1);
      ctx.restore();

      setLabelIdx((i) => (i + 1) % LABEL_LETTERS.length);
      pushHistory();
      return;
    }

    dragStartRef.current = pt;
    if (tool === 'arrow' || tool === 'whiteout') {
      snapshotRef.current = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      return;
    }

    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : '#000000';
    ctx.lineWidth = tool === 'eraser' ? 18 : 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pt = getCoords(e);

    if (tool === 'pen' || tool === 'eraser') {
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      return;
    }

    if ((tool === 'arrow' || tool === 'whiteout') && snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
      const st = dragStartRef.current;
      if (tool === 'arrow') {
        drawArrow(ctx, st.x, st.y, pt.x, pt.y);
      } else {
        const rx = Math.min(st.x, pt.x);
        const ry = Math.min(st.y, pt.y);
        const rw = Math.abs(pt.x - st.x);
        const rh = Math.abs(pt.y - st.y);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = '#94a3b8';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1;
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx && tool === 'whiteout' && snapshotRef.current) {
      const pt = getCoords(e);
      const st = dragStartRef.current;
      ctx.putImageData(snapshotRef.current, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(
        Math.min(st.x, pt.x),
        Math.min(st.y, pt.y),
        Math.abs(pt.x - st.x),
        Math.abs(pt.y - st.y)
      );
    }
    dragStartRef.current = null;
    snapshotRef.current = null;
    pushHistory();
  };

  const handleUndo = () => {
    if (historyRef.current.length <= 1) return;
    hapticTap();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    if (prev) ctx.putImageData(prev, 0, 0);
    setCanUndo(historyRef.current.length > 1);
  };

  const handleClear = () => {
    hapticTap();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    fillWhite(ctx);
    setLabelIdx(0);
    pushHistory();
  };

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ctx = canvasRef.current?.getContext('2d');
        if (!ctx) return;
        fillWhite(ctx);
        const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (CANVAS_W - w) / 2, (CANVAS_H - h) / 2, w, h);

        if (bwBoost) {
          const imgData = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            const boosted = lum > 175 ? 255 : lum < 95 ? 0 : Math.round((lum - 95) * 3.1);
            const val = Math.max(0, Math.min(255, boosted));
            d[i] = val;
            d[i + 1] = val;
            d[i + 2] = val;
          }
          ctx.putImageData(imgData, 0, 0);
        }
        pushHistory();
        hapticSuccess();
        onToast('Photo loaded! Use Whiteout to hide textbook labels, then stamp A, B, C.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    hapticSuccess();
    const dataUrl = canvas.toDataURL('image/png');
    onSaveDiagram(dataUrl, caption.trim());
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-[90] bg-slate-900/45 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-sheet w-full max-w-lg rounded-[32px] flex flex-col max-h-[94vh] overflow-hidden animate-sheet-up"
      >
        {/* Header */}
        <div className="p-3.5 pb-2.5 border-b border-slate-200/70 shrink-0 space-y-2">
          <div className="w-10 h-1.5 rounded-full bg-slate-300/80 mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">
                4:3 Monochrome Diagram &amp; Label Studio
              </h3>
              <p className="text-[10.5px] font-bold text-slate-500 truncate">
                Draw diagrams or whiteout textbook labels &amp; stamp A, B, C
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-bouncy w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3.5 space-y-3 overflow-y-auto flex-1">
          {/* Upload Photo + B&W Boost */}
          <div className="flex items-center justify-between gap-2">
            <label className="btn-bouncy cursor-pointer flex-1 py-2 px-3 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-extrabold flex items-center justify-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-sky-600" /> Load Book Photo
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadPhoto}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setBwBoost(!bwBoost);
              }}
              className={`btn-bouncy px-3 py-2 rounded-2xl text-[10.5px] font-extrabold border ${
                bwBoost
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              B&amp;W Print: {bwBoost ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* 4:3 Interactive Canvas */}
          <div className="rounded-2xl border-2 border-slate-900 bg-white overflow-hidden shadow-inner">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full aspect-[4/3] block touch-none cursor-crosshair bg-white"
            />
          </div>

          {/* Drawing Tools */}
          <div className="grid grid-cols-5 gap-1.5">
            {(
              [
                { id: 'pen', label: 'Pen', icon: Pencil },
                { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
                { id: 'whiteout', label: 'Whiteout', icon: Square },
                {
                  id: 'label',
                  label: `Stamp ${LABEL_LETTERS[labelIdx % LABEL_LETTERS.length]}`,
                  icon: Type,
                },
                { id: 'eraser', label: 'Eraser', icon: Eraser },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setTool(t.id);
                  }}
                  className={`btn-bouncy py-2 px-1 rounded-xl border text-[10px] font-extrabold flex flex-col items-center justify-center gap-0.5 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Caption & Undo/Clear */}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Optional caption (e.g. Fig. 1: Label parts A, B, C)"
              className="glass-input flex-1 rounded-xl px-3 py-2 text-xs font-bold"
            />
            <button
              type="button"
              disabled={!canUndo}
              onClick={handleUndo}
              className="btn-bouncy p-2 rounded-xl bg-white border border-slate-200 text-slate-700 disabled:opacity-35"
              title="Undo"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="btn-bouncy p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-600"
              title="Clear Canvas"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200/70 bg-white/85 shrink-0 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-bouncy px-4 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 text-xs font-extrabold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="btn-bouncy flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Attach 4:3 Diagram to Paper
          </button>
        </div>
      </div>
    </div>
  );
};

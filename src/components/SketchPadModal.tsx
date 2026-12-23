import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Circle,
  Copy,
  Download,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Grid3X3,
  ImagePlus,
  Minus,
  PaintBucket,
  PenTool,
  Pipette,
  Redo2,
  Sparkles,
  SprayCan,
  Square,
  Trash2,
  Triangle,
  Type,
  Undo2,
  X,
} from 'lucide-react';

type DrawTool =
  | 'brush'
  | 'glow'
  | 'spray'
  | 'eraser'
  | 'line'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'fill'
  | 'eyedropper'
  | 'text';

type SymmetryMode = 'none' | 'h' | 'v' | 'quad';
type GridMode = 'none' | 'grid' | 'dots';

const CANVAS_W = 960;
const CANVAS_H = 540;
const MAX_HISTORY = 30;
const STORAGE_KEY = 'web_sketch_pad_v2';

const BRUSH_COLORS = [
  '#F8FAFC',
  '#FF3B5C',
  '#F5BE6B',
  '#38BDF8',
  '#34D399',
  '#A78BFA',
  '#FB923C',
  '#F472B6',
  '#111827',
];

const BG_PRESETS = [
  { id: 'obsidian', label: 'Obsidian', color: '#090A0F' },
  { id: 'slate', label: 'Slate', color: '#161B26' },
  { id: 'blueprint', label: 'Blueprint', color: '#0B1F3A' },
  { id: 'crimson', label: 'Night', color: '#1C0B13' },
  { id: 'paper', label: 'Paper', color: '#F6F2E9' },
];

const TOOL_BUTTONS: { id: DrawTool; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'brush', label: 'Brush', icon: PenTool },
  { id: 'glow', label: 'Neon', icon: Sparkles },
  { id: 'spray', label: 'Spray', icon: SprayCan },
  { id: 'eraser', label: 'Erase', icon: Eraser },
  { id: 'fill', label: 'Fill', icon: PaintBucket },
  { id: 'eyedropper', label: 'Pick', icon: Pipette },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'rect', label: 'Rect', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'triangle', label: 'Triangle', icon: Triangle },
  { id: 'text', label: 'Text', icon: Type },
];

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 28
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const x0 = Math.max(0, Math.min(w - 1, Math.floor(startX)));
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(startY)));

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const startIdx = (y0 * w + x0) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb, fa] = hexToRgba(fillHex);
  if (Math.abs(sr - fr) < 4 && Math.abs(sg - fg) < 4 && Math.abs(sb - fb) < 4 && Math.abs(sa - fa) < 4) {
    return;
  }

  const visited = new Uint8Array(w * h);
  const stack: number[] = [x0, y0];
  visited[y0 * w + x0] = 1;

  while (stack.length > 0) {
    const cy = stack.pop()!;
    const cx = stack.pop()!;
    const idx = (cy * w + cx) * 4;
    data[idx] = fr;
    data[idx + 1] = fg;
    data[idx + 2] = fb;
    data[idx + 3] = fa;

    const neighbors = [
      [cx + 1, cy],
      [cx - 1, cy],
      [cx, cy + 1],
      [cx, cy - 1],
    ];
    for (let i = 0; i < 4; i++) {
      const nx = neighbors[i][0];
      const ny = neighbors[i][1];
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
      const flat = ny * w + nx;
      if (visited[flat]) continue;
      const ni = flat * 4;
      const dr = Math.abs(data[ni] - sr);
      const dg = Math.abs(data[ni + 1] - sg);
      const db = Math.abs(data[ni + 2] - sb);
      if (dr <= tolerance && dg <= tolerance && db <= tolerance) {
        visited[flat] = 1;
        stack.push(nx, ny);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function getSymmetryPoints(x: number, y: number, mode: SymmetryMode): { x: number; y: number }[] {
  const pts = [{ x, y }];
  if (mode === 'h' || mode === 'quad') pts.push({ x: CANVAS_W - x, y });
  if (mode === 'v' || mode === 'quad') pts.push({ x, y: CANVAS_H - y });
  if (mode === 'quad') pts.push({ x: CANVAS_W - x, y: CANVAS_H - y });
  return pts;
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  tool: 'line' | 'rect' | 'circle' | 'triangle',
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  size: number,
  opacity: number,
  filled: boolean
) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();

  if (tool === 'line') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else if (tool === 'rect') {
    const rx = Math.min(x1, x2);
    const ry = Math.min(y1, y2);
    const rw = Math.abs(x2 - x1);
    const rh = Math.abs(y2 - y1);
    if (filled) ctx.fillRect(rx, ry, rw, rh);
    else ctx.strokeRect(rx, ry, rw, rh);
  } else if (tool === 'circle') {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const rx = Math.abs(x2 - x1) / 2;
    const ry = Math.abs(y2 - y1) / 2;
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    if (filled) ctx.fill();
    else ctx.stroke();
  } else if (tool === 'triangle') {
    const midX = (x1 + x2) / 2;
    ctx.moveTo(midX, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x1, y2);
    ctx.closePath();
    if (filled) ctx.fill();
    else ctx.stroke();
  }
  ctx.restore();
}

export function SketchPadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const drawingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const redoRef = useRef<ImageData[]>([]);

  const [tool, setTool] = useState<DrawTool>('brush');
  const [color, setColor] = useState(BRUSH_COLORS[1]);
  const [brushSize, setBrushSize] = useState(6);
  const [opacity, setOpacity] = useState(1);
  const [filledShapes, setFilledShapes] = useState(false);
  const [symmetry, setSymmetry] = useState<SymmetryMode>('none');
  const [gridMode, setGridMode] = useState<GridMode>('none');
  const [bgColor, setBgColor] = useState(BG_PRESETS[0].color);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [copied, setCopied] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [textAnchor, setTextAnchor] = useState<{ x: number; y: number; px: number; py: number } | null>(null);
  const [cursorPos, setCursorPos] = useState<{ px: number; py: number } | null>(null);

  const syncHistoryFlags = () => {
    setCanUndo(historyRef.current.length > 0);
    setCanRedo(redoRef.current.length > 0);
  };

  const persistCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ dataUrl, bgColor }));
    } catch {
      // Ignore storage quota errors
    }
  }, [bgColor]);

  const pushSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    historyRef.current.push(ctx.getImageData(0, 0, CANVAS_W, CANVAS_H));
    if (historyRef.current.length > MAX_HISTORY) historyRef.current.shift();
    redoRef.current = [];
    syncHistoryFlags();
  };

  const clearPreview = () => {
    const pv = previewRef.current;
    if (!pv) return;
    pv.getContext('2d')?.clearRect(0, 0, CANVAS_W, CANVAS_H);
  };

  const fillBackground = (hex: string, clearHistory = false) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!clearHistory) pushSnapshot();
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
    setBgColor(hex);
    if (clearHistory) {
      historyRef.current = [];
      redoRef.current = [];
      syncHistoryFlags();
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ dataUrl: canvas.toDataURL('image/png'), bgColor: hex }));
    } catch {
      // Ignore quota errors
    }
  };

  // Load saved sketch when modal opens
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    historyRef.current = [];
    redoRef.current = [];
    syncHistoryFlags();
    setTextAnchor(null);
    setTextDraft('');

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { dataUrl?: string; bgColor?: string };
        if (parsed.bgColor) setBgColor(parsed.bgColor);
        if (parsed.dataUrl) {
          const img = new Image();
          img.onload = () => {
            ctx.fillStyle = parsed.bgColor || BG_PRESETS[0].color;
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
          };
          img.src = parsed.dataUrl;
          return;
        }
      }
    } catch {
      // Fallback to blank canvas
    }
    ctx.fillStyle = BG_PRESETS[0].color;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    setBgColor(BG_PRESETS[0].color);
  }, [open]);

  const handleUndo = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const prev = historyRef.current.pop();
    if (!ctx || !prev) return;
    redoRef.current.push(ctx.getImageData(0, 0, CANVAS_W, CANVAS_H));
    ctx.putImageData(prev, 0, 0);
    syncHistoryFlags();
    persistCanvas();
  }, [persistCanvas]);

  const handleRedo = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const next = redoRef.current.pop();
    if (!ctx || !next) return;
    historyRef.current.push(ctx.getImageData(0, 0, CANVAS_W, CANVAS_H));
    ctx.putImageData(next, 0, 0);
    syncHistoryFlags();
    persistCanvas();
  }, [persistCanvas]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (e.key === 'Escape') {
        if (textAnchor) {
          setTextAnchor(null);
          setTextDraft('');
        } else {
          onClose();
        }
        return;
      }
      if (inInput) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, handleUndo, handleRedo, textAnchor]);

  const getPoints = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
      px: e.clientX - rect.left,
      py: e.clientY - rect.top,
    };
  };

  const paintSpray = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const radius = Math.max(6, brushSize * 2.2);
    const density = Math.max(12, Math.floor(brushSize * 2.5));
    const syms = getSymmetryPoints(x, y, symmetry);
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = Math.max(0.08, opacity * 0.35);
    for (const sp of syms) {
      for (let i = 0; i < density; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * radius;
        const px = sp.x + Math.cos(angle) * dist;
        const py = sp.y + Math.sin(angle) * dist;
        ctx.fillRect(px, py, 1.8, 1.8);
      }
    }
    ctx.restore();
  };

  const paintStrokeDot = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const isEraser = tool === 'eraser';
    const isGlow = tool === 'glow';
    const drawSize = isEraser ? brushSize * 2.1 : brushSize;
    const drawColor = isEraser ? bgColor : color;
    const syms = getSymmetryPoints(x, y, symmetry);
    ctx.save();
    ctx.fillStyle = drawColor;
    ctx.globalAlpha = isEraser ? 1 : opacity;
    if (isGlow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(12, brushSize * 2.2);
    }
    for (const sp of syms) {
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, drawSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const paintStrokeSegment = (
    ctx: CanvasRenderingContext2D,
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) => {
    const isEraser = tool === 'eraser';
    const isGlow = tool === 'glow';
    const drawSize = isEraser ? brushSize * 2.1 : brushSize;
    const drawColor = isEraser ? bgColor : color;
    const fromSyms = getSymmetryPoints(from.x, from.y, symmetry);
    const toSyms = getSymmetryPoints(to.x, to.y, symmetry);

    ctx.save();
    ctx.strokeStyle = drawColor;
    ctx.lineWidth = drawSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = isEraser ? 1 : opacity;
    if (isGlow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = Math.max(12, brushSize * 2.2);
    }
    for (let i = 0; i < fromSyms.length; i++) {
      ctx.beginPath();
      ctx.moveTo(fromSyms[i].x, fromSyms[i].y);
      ctx.lineTo(toSyms[i].x, toSyms[i].y);
      ctx.stroke();
    }
    ctx.restore();
  };

  const stampText = () => {
    if (!textAnchor || !textDraft.trim()) {
      setTextAnchor(null);
      setTextDraft('');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    pushSnapshot();
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    const fontSize = Math.max(16, brushSize * 2.6 + 10);
    ctx.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(textDraft.trim(), textAnchor.x, textAnchor.y);
    ctx.restore();
    setTextAnchor(null);
    setTextDraft('');
    persistCanvas();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getPoints(e);

    if (tool === 'eyedropper') {
      const px = ctx.getImageData(
        Math.max(0, Math.min(CANVAS_W - 1, Math.floor(pt.x))),
        Math.max(0, Math.min(CANVAS_H - 1, Math.floor(pt.y))),
        1,
        1
      ).data;
      setColor(rgbToHex(px[0], px[1], px[2]));
      setTool('brush');
      return;
    }

    if (tool === 'fill') {
      pushSnapshot();
      floodFillCanvas(ctx, pt.x, pt.y, color);
      persistCanvas();
      return;
    }

    if (tool === 'text') {
      setTextAnchor({ x: pt.x, y: pt.y, px: pt.px, py: pt.py });
      setTextDraft('');
      return;
    }

    pushSnapshot();
    drawingRef.current = true;
    startPtRef.current = { x: pt.x, y: pt.y };
    lastPtRef.current = { x: pt.x, y: pt.y };
    canvas.setPointerCapture(e.pointerId);

    if (tool === 'spray') {
      paintSpray(ctx, pt.x, pt.y);
    } else if (tool === 'brush' || tool === 'glow' || tool === 'eraser') {
      paintStrokeDot(ctx, pt.x, pt.y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPoints(e);
    setCursorPos({ px: pt.px, py: pt.py });
    if (!drawingRef.current || !startPtRef.current || !lastPtRef.current) return;

    if (tool === 'line' || tool === 'rect' || tool === 'circle' || tool === 'triangle') {
      const pv = previewRef.current;
      if (!pv) return;
      const pctx = pv.getContext('2d');
      if (!pctx) return;
      pctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      drawShape(
        pctx,
        tool,
        startPtRef.current.x,
        startPtRef.current.y,
        pt.x,
        pt.y,
        color,
        brushSize,
        opacity,
        filledShapes
      );
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (tool === 'spray') {
      paintSpray(ctx, pt.x, pt.y);
    } else if (tool === 'brush' || tool === 'glow' || tool === 'eraser') {
      paintStrokeSegment(ctx, lastPtRef.current, { x: pt.x, y: pt.y });
    }
    lastPtRef.current = { x: pt.x, y: pt.y };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = getPoints(e);
    if (
      startPtRef.current &&
      (tool === 'line' || tool === 'rect' || tool === 'circle' || tool === 'triangle')
    ) {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        drawShape(
          ctx,
          tool,
          startPtRef.current.x,
          startPtRef.current.y,
          pt.x,
          pt.y,
          color,
          brushSize,
          opacity,
          filledShapes
        );
      }
      clearPreview();
    }
    drawingRef.current = false;
    startPtRef.current = null;
    lastPtRef.current = null;
    persistCanvas();
  };

  const handleFlip = (axis: 'h' | 'v') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const temp = document.createElement('canvas');
    temp.width = CANVAS_W;
    temp.height = CANVAS_H;
    temp.getContext('2d')?.drawImage(canvas, 0, 0);

    pushSnapshot();
    ctx.save();
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    if (axis === 'h') {
      ctx.translate(CANVAS_W, 0);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(0, CANVAS_H);
      ctx.scale(1, -1);
    }
    ctx.drawImage(temp, 0, 0);
    ctx.restore();
    persistCanvas();
  };

  const handleImportImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!ctx) return;
        pushSnapshot();
        const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (CANVAS_W - w) / 2, (CANVAS_H - h) / 2, w, h);
        persistCanvas();
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `web-sketch-${Date.now()}.png`;
    a.click();
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !navigator.clipboard || typeof ClipboardItem === 'undefined') return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        // Ignore clipboard permissions errors
      }
    }, 'image/png');
  };

  const cycleSymmetry = () => {
    setSymmetry((s) => (s === 'none' ? 'h' : s === 'h' ? 'v' : s === 'v' ? 'quad' : 'none'));
  };

  const cycleGrid = () => {
    setGridMode((g) => (g === 'none' ? 'grid' : g === 'grid' ? 'dots' : 'none'));
  };

  const isShapeTool = tool === 'rect' || tool === 'circle' || tool === 'triangle';
  const showBrushCursor =
    cursorPos && (tool === 'brush' || tool === 'glow' || tool === 'eraser' || tool === 'spray');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Sketch Pad"
    >
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="silk-weave-in relative z-10 flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0D0F17] shadow-[0_28px_80px_-20px_rgba(0,0,0,0.95)]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">Sketch Pad Studio</h2>
            <p className="text-[11px] text-[#98A2B3]">
              Auto-saved locally · Ctrl+Z undo · Symmetry, glow, fill, shapes &amp; image import
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImportImage}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import image onto canvas"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <button
              type="button"
              onClick={handleCopyImage}
              title="Copy image to clipboard"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#E8A33D] px-2.5 py-1.5 text-xs font-semibold text-[#090A0F] transition-colors hover:bg-[#F5BE6B]"
            >
              <Download className="h-3.5 w-3.5" />
              PNG
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Sketch Pad"
              className="ml-1 cursor-pointer rounded-lg p-1.5 text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div className="silk-scroll flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3 sm:p-4">
          {/* Toolbar Row 1: Tools + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141722] p-2">
            <div className="flex flex-wrap items-center gap-1">
              {TOOL_BUTTONS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTool(id);
                    if (id !== 'text') setTextAnchor(null);
                  }}
                  title={label}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                    tool === id
                      ? 'border-[#E8A33D] bg-[#E8A33D]/20 text-[#F5BE6B]'
                      : 'border-white/8 bg-white/[0.03] text-[#CBD5E1] hover:border-white/20 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{label}</span>
                </button>
              ))}
              {isShapeTool && (
                <button
                  type="button"
                  onClick={() => setFilledShapes((f) => !f)}
                  className={`ml-1 cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                    filledShapes
                      ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#7DD3FC]'
                      : 'border-white/12 bg-white/5 text-[#CBD5E1]'
                  }`}
                >
                  {filledShapes ? 'Filled' : 'Outline'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={cycleSymmetry}
                title="Mirror / Symmetry mode"
                className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                  symmetry !== 'none'
                    ? 'border-[#A78BFA] bg-[#A78BFA]/20 text-[#DDD6FE]'
                    : 'border-white/10 bg-white/[0.03] text-[#CBD5E1] hover:text-white'
                }`}
              >
                {symmetry === 'none'
                  ? 'Mirror: Off'
                  : symmetry === 'h'
                  ? 'Mirror: H'
                  : symmetry === 'v'
                  ? 'Mirror: V'
                  : 'Mirror: 4x'}
              </button>
              <button
                type="button"
                onClick={cycleGrid}
                title="Toggle guide grid"
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                  gridMode !== 'none'
                    ? 'border-[#34D399] bg-[#34D399]/20 text-[#A7F3D0]'
                    : 'border-white/10 bg-white/[0.03] text-[#CBD5E1] hover:text-white'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {gridMode === 'none' ? 'Grid' : gridMode === 'grid' ? 'Lines' : 'Dots'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleFlip('h')}
                title="Flip horizontally"
                className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-[#CBD5E1] hover:text-white"
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleFlip('v')}
                title="Flip vertically"
                className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-[#CBD5E1] hover:text-white"
              >
                <FlipVertical2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                title="Undo (Ctrl+Z)"
                className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-[#CBD5E1] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!canRedo}
                title="Redo (Ctrl+Shift+Z)"
                className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-[#CBD5E1] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => fillBackground(bgColor)}
                title="Clear canvas"
                className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-[#CBD5E1] hover:border-[#FF3B5C]/50 hover:text-[#FF859C]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Toolbar Row 2: Colors, Size, Opacity, Background */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141722]/80 px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {BRUSH_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setColor(c);
                    if (tool === 'eraser') setTool('brush');
                  }}
                  aria-label={`Color ${c}`}
                  className={`h-5.5 w-5.5 cursor-pointer rounded-full border-2 transition-transform ${
                    tool !== 'eraser' && color.toLowerCase() === c.toLowerCase()
                      ? 'scale-115 border-white shadow-[0_0_0_2px_rgba(232,163,61,0.45)]'
                      : 'border-white/20 opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <label
                title="Custom color"
                className="ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-white/25"
                style={{ backgroundColor: color }}
              >
                <input
                  type="color"
                  value={color}
                  onChange={(e) => {
                    setColor(e.target.value);
                    if (tool === 'eraser') setTool('brush');
                  }}
                  className="h-10 w-10 cursor-pointer border-0 bg-transparent p-0 opacity-0"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[#98A2B3]">Size</span>
                <input
                  type="range"
                  min={1}
                  max={64}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-20 cursor-pointer accent-[#E8A33D]"
                />
                <span className="w-8 font-mono text-[11px] text-[#E2E8F0]">{brushSize}px</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[#98A2B3]">Opacity</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(opacity * 100)}
                  onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                  className="w-16 cursor-pointer accent-[#38BDF8]"
                />
                <span className="w-8 font-mono text-[11px] text-[#E2E8F0]">{Math.round(opacity * 100)}%</span>
              </div>

              <div className="flex items-center gap-1">
                <span className="mr-1 font-mono text-[11px] text-[#98A2B3]">BG</span>
                {BG_PRESETS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    title={`Reset background to ${bg.label}`}
                    onClick={() => fillBackground(bg.color)}
                    className={`h-4.5 w-4.5 cursor-pointer rounded border transition-transform ${
                      bgColor === bg.color
                        ? 'scale-110 border-[#E8A33D]'
                        : 'border-white/25 hover:border-white/60'
                    }`}
                    style={{ backgroundColor: bg.color }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Canvas Stage */}
          <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#090A0F]">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={() => setCursorPos(null)}
              className="block h-auto w-full touch-none cursor-crosshair"
            />
            <canvas
              ref={previewRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {/* Non-destructive Grid / Dot Guide Overlay */}
            {gridMode === 'grid' && (
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)',
                  backgroundSize: '36px 36px',
                }}
              />
            )}
            {gridMode === 'dots' && (
              <div
                className="pointer-events-none absolute inset-0 opacity-35"
                style={{
                  backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)',
                  backgroundSize: '28px 28px',
                }}
              />
            )}

            {/* Symmetry Guide Lines */}
            {(symmetry === 'h' || symmetry === 'quad') && (
              <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[#A78BFA]/45" />
            )}
            {(symmetry === 'v' || symmetry === 'quad') && (
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[#A78BFA]/45" />
            )}

            {/* Brush Size Cursor Ring */}
            {showBrushCursor && (
              <div
                className="pointer-events-none absolute rounded-full border border-white/60"
                style={{
                  left: cursorPos.px,
                  top: cursorPos.py,
                  width: Math.max(8, (tool === 'eraser' ? brushSize * 2.1 : tool === 'spray' ? brushSize * 3 : brushSize) * 0.72),
                  height: Math.max(8, (tool === 'eraser' ? brushSize * 2.1 : tool === 'spray' ? brushSize * 3 : brushSize) * 0.72),
                  transform: 'translate(-50%, -50%)',
                }}
              />
            )}

            {/* Inline Text Stamp Input */}
            {textAnchor && (
              <div
                className="absolute z-20 flex items-center gap-1 rounded-lg border border-[#E8A33D] bg-[#0D0F17]/95 p-1 shadow-xl"
                style={{
                  left: Math.min(Math.max(8, textAnchor.px), 420),
                  top: Math.max(8, textAnchor.py - 20),
                }}
              >
                <input
                  type="text"
                  autoFocus
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') stampText();
                    if (e.key === 'Escape') {
                      setTextAnchor(null);
                      setTextDraft('');
                    }
                  }}
                  placeholder="Type text..."
                  className="w-40 rounded bg-white/5 px-2 py-1 text-xs text-white outline-none"
                />
                <button
                  type="button"
                  onClick={stampText}
                  className="cursor-pointer rounded bg-[#E8A33D] px-2 py-1 text-[11px] font-semibold text-[#090A0F]"
                >
                  Add
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

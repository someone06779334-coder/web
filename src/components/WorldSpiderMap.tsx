import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { geoNaturalEarth1, geoPath, geoCentroid, geoContains, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, Geometry } from 'geojson';
import countriesAtlas from 'world-atlas/countries-110m.json';
import {
  Compass,
  MapPin,
  Search,
  Sparkles,
  X,
  AlertCircle,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Thermometer,
  Phone,
} from 'lucide-react';
import { WebWeavingLoader } from './WebWeavingLoader.tsx';

interface PlaceInfo {
  name: string;
  region: string;
  lat: number;
  lon: number;
  temperatureC?: number;
  summary: string;
  population?: string;
  language?: string;
  currency?: string;
  bestTime?: string;
  highlights: string[];
  helplines?: Array<{ label: string; number: string }>;
  funFact?: string;
}

const MAP_W = 900;
const MAP_H = 440;
const CENTER_X = MAP_W / 2;
const CENTER_Y = MAP_H / 2;

const QUICK_PLACES = ['India', 'Tokyo', 'Paris', 'New York', 'Egypt', 'Sydney'];

function regionColorForCentroid(lon: number, lat: number): { fill: string; stroke: string } {
  // Antarctica
  if (lat < -60) {
    return { fill: 'rgba(148, 163, 184, 0.14)', stroke: 'rgba(203, 213, 225, 0.4)' };
  }
  // North & Central America (purple)
  if (lon < -30 && lat > 12) {
    return { fill: 'rgba(168, 85, 247, 0.28)', stroke: 'rgba(192, 132, 252, 0.85)' };
  }
  // South America (blue)
  if (lon < -30 && lat <= 12) {
    return { fill: 'rgba(56, 189, 248, 0.28)', stroke: 'rgba(125, 211, 252, 0.85)' };
  }
  // Europe (green)
  if (lon >= -25 && lon < 42 && lat >= 35) {
    return { fill: 'rgba(34, 197, 94, 0.28)', stroke: 'rgba(74, 222, 128, 0.85)' };
  }
  // Africa (yellow)
  if (lon >= -20 && lon < 53 && lat < 35 && lat > -38) {
    return { fill: 'rgba(250, 204, 21, 0.24)', stroke: 'rgba(253, 224, 71, 0.85)' };
  }
  // Oceania / Australia (red)
  if (lon >= 110 && lat < -10) {
    return { fill: 'rgba(244, 63, 94, 0.3)', stroke: 'rgba(251, 113, 133, 0.9)' };
  }
  // Asia / Middle East (pink)
  return { fill: 'rgba(244, 114, 182, 0.26)', stroke: 'rgba(249, 168, 212, 0.85)' };
}

function SpiderSprite({
  x,
  y,
  angleDeg,
  moving,
  scale = 1,
}: {
  x: number;
  y: number;
  angleDeg: number;
  moving: boolean;
  scale?: number;
}) {
  return (
    <g
      transform={`translate(${x}, ${y}) rotate(${angleDeg}) scale(${scale})`}
      className="pointer-events-none"
    >
      {/* Crimson glow aura */}
      <circle cx="0" cy="0" r="22" fill="rgba(255, 45, 85, 0.22)" />
      {/* Legs (8 articulated) */}
      <g
        stroke="#FF2D55"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        className={moving ? 'animate-pulse' : ''}
      >
        {/* Left legs */}
        <path d="M -3 -5 L -12 -14 L -18 -20" />
        <path d="M -4 -1 L -14 -4 L -22 -6" />
        <path d="M -4 3 L -14 7 L -21 12" />
        <path d="M -3 6 L -10 15 L -15 22" />
        {/* Right legs */}
        <path d="M 3 -5 L 12 -14 L 18 -20" />
        <path d="M 4 -1 L 14 -4 L 22 -6" />
        <path d="M 4 3 L 14 7 L 21 12" />
        <path d="M 3 6 L 10 15 L 15 22" />
      </g>
      {/* Abdomen */}
      <ellipse cx="0" cy="6" rx="7.5" ry="9" fill="#0B0C12" stroke="#FF3B5C" strokeWidth="1.4" />
      {/* Red hourglass */}
      <path d="M -3 3 L 3 3 L 0 6.5 L 3 10 L -3 10 L 0 6.5 Z" fill="#FF2D55" />
      {/* Cephalothorax (head) */}
      <circle cx="0" cy="-5" r="4.8" fill="#0B0C12" stroke="#FF3B5C" strokeWidth="1.4" />
      {/* Glowing eyes */}
      <circle cx="-1.8" cy="-7" r="1" fill="#FF99AD" />
      <circle cx="1.8" cy="-7" r="1" fill="#FF99AD" />
    </g>
  );
}

interface WorldSpiderMapProps {
  onClose: () => void;
}

export function WorldSpiderMap({ onClose }: WorldSpiderMapProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [place, setPlace] = useState<PlaceInfo | null>(null);
  const [phase, setPhase] = useState<'center' | 'shooting' | 'crawling' | 'arrived'>('center');

  const [spiderPos, setSpiderPos] = useState({ x: CENTER_X, y: CENTER_Y, angle: 0 });
  const [spiderScale, setSpiderScale] = useState(0.95);
  const [webProgress, setWebProgress] = useState(0);
  const [targetPx, setTargetPx] = useState<{ x: number; y: number } | null>(null);
  const [originPx, setOriginPx] = useState<{ x: number; y: number }>({ x: CENTER_X, y: CENTER_Y });

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const rafRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  }>({ active: false, pointerId: -1, startX: 0, startY: 0, startPanX: 0, startPanY: 0 });
  const viewRef = useRef({ zoom: 1, x: 0, y: 0 });
  viewRef.current = { zoom, x: pan.x, y: pan.y };

  // Build world map countries + projection once
  const { countries, projection } = useMemo(() => {
    const topo = countriesAtlas as unknown as Topology<{
      countries: GeometryCollection;
    }>;
    const fc = feature(topo, topo.objects.countries) as FeatureCollection<Geometry>;
    const proj = geoNaturalEarth1().fitExtent(
      [
        [14, 14],
        [MAP_W - 14, MAP_H - 14],
      ],
      fc
    );
    const pathGen = geoPath(proj);

    const rendered = fc.features
      .map((f, idx) => {
        const d = pathGen(f);
        if (!d) return null;
        const [lon, lat] = geoCentroid(f);
        const colors = regionColorForCentroid(lon, lat);
        const area = pathGen.area(f);
        return {
          key: String(f.id ?? idx),
          d,
          fill: colors.fill,
          stroke: colors.stroke,
          feature: f,
          centroid: [lon, lat] as [number, number],
          area: Number.isFinite(area) && area > 0 ? area : 0,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return { countries: rendered, projection: proj };
  }, []);

  const getSpiderScaleForCoords = (lon: number, lat: number): number => {
    const point: [number, number] = [lon, lat];
    let match = countries.find((c) => {
      try {
        return geoContains(c.feature, point);
      } catch {
        return false;
      }
    });

    // Coastal / simplified-border fallback to nearest country within ~6 degrees
    if (!match) {
      let bestDist = Infinity;
      for (const c of countries) {
        const dist = geoDistance(c.centroid, point);
        if (dist < bestDist && dist < 0.11) {
          bestDist = dist;
          match = c;
        }
      }
    }

    if (!match || match.area <= 0) return 0.28;
    const sqrtArea = Math.sqrt(match.area);
    return Math.max(0.26, Math.min(1.6, Math.pow(sqrtArea / 70, 0.72)));
  };

  // Radial grey web spokes emanating from the center of the world map (matching sketch)
  const centerSpokes = useMemo(() => {
    const count = 12;
    return Array.from({ length: count }).map((_, i) => {
      const a = (Math.PI * 2 * i) / count;
      return {
        x2: CENTER_X + Math.cos(a) * 430,
        y2: CENTER_Y + Math.sin(a) * 210,
      };
    });
  }, []);

  const stopAnim = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    inputRef.current?.focus();
    return () => {
      stopAnim();
      abortRef.current?.abort();
    };
  }, []);

  const animateSpiderTo = (
    destX: number,
    destY: number,
    fromX: number,
    fromY: number,
    fromScale: number,
    toScale: number,
    onArrive?: () => void
  ) => {
    stopAnim();
    setOriginPx({ x: fromX, y: fromY });
    setTargetPx({ x: destX, y: destY });
    setWebProgress(0);
    setPhase('shooting');

    const dx = destX - fromX;
    const dy = destY - fromY;
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;

    const shootMs = 360;
    const crawlMs = Math.max(680, Math.min(1300, Math.hypot(dx, dy) * 2.2));
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed < shootMs) {
        const t = Math.min(1, elapsed / shootMs);
        const eased = 1 - Math.pow(1 - t, 3);
        setWebProgress(eased);
        setSpiderPos({ x: fromX, y: fromY, angle: angleDeg });
        setSpiderScale(fromScale);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const crawlT = Math.min(1, (elapsed - shootMs) / crawlMs);
      const easedCrawl = crawlT < 0.5
        ? 2 * crawlT * crawlT
        : 1 - Math.pow(-2 * crawlT + 2, 2) / 2;

      setWebProgress(1);
      setPhase('crawling');
      setSpiderPos({
        x: fromX + dx * easedCrawl,
        y: fromY + dy * easedCrawl,
        angle: angleDeg,
      });
      setSpiderScale(fromScale + (toScale - fromScale) * easedCrawl);

      if (crawlT < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setSpiderScale(toScale);
        setPhase('arrived');
        onArrive?.();
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const searchPlace = async (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setPlace(null);

    try {
      const res = await fetch('/api/map-place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ place: trimmed }),
        signal: controller.signal,
      });

      const data = (await res.json()) as PlaceInfo & { error?: string };
      if (!res.ok) {
        setError(data?.error || `Lookup failed (${res.status}).`);
        return;
      }

      const projected = projection([data.lon, data.lat]);
      const destX = projected ? Math.max(24, Math.min(MAP_W - 24, projected[0])) : CENTER_X;
      const destY = projected ? Math.max(24, Math.min(MAP_H - 24, projected[1])) : CENTER_Y;

      const nextScale = getSpiderScaleForCoords(data.lon, data.lat);
      setLoading(false);
      // Animate spider from center along its silk web, resizing to match the destination country!
      animateSpiderTo(destX, destY, CENTER_X, CENTER_Y, 0.95, nextScale, () => {
        setPlace(data);
      });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Network error. Please try again.');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void searchPlace(query);
  };

  const handleReturnCenter = () => {
    setPlace(null);
    setError(null);
    animateSpiderTo(CENTER_X, CENTER_Y, spiderPos.x, spiderPos.y, spiderScale, 0.95, () => {
      setTargetPx(null);
      setWebProgress(0);
      setPhase('center');
      setSpiderPos({ x: CENTER_X, y: CENTER_Y, angle: 0 });
      setSpiderScale(0.95);
    });
  };

  const handleClearLocation = () => {
    abortRef.current?.abort();
    stopAnim();
    setQuery('');
    setPlace(null);
    setError(null);
    setLoading(false);
    setTargetPx(null);
    setWebProgress(0);
    setPhase('center');
    setSpiderPos({ x: CENTER_X, y: CENTER_Y, angle: 0 });
    setSpiderScale(0.95);
    inputRef.current?.focus();
  };

  const lineEndX = originPx.x + ((targetPx?.x ?? originPx.x) - originPx.x) * webProgress;
  const lineEndY = originPx.y + ((targetPx?.y ?? originPx.y) - originPx.y) * webProgress;

  const clampPan = (x: number, y: number, z: number) => {
    const vw = MAP_W / z;
    const vh = MAP_H / z;
    return {
      x: Math.max(0, Math.min(MAP_W - vw, x)),
      y: Math.max(0, Math.min(MAP_H - vh, y)),
    };
  };

  const applyZoomAt = (nextZoomRaw: number, fx: number, fy: number) => {
    const prev = viewRef.current;
    const nextZoom = Math.max(1, Math.min(8, nextZoomRaw));
    if (Math.abs(nextZoom - prev.zoom) < 0.001) return;

    const prevW = MAP_W / prev.zoom;
    const prevH = MAP_H / prev.zoom;
    const wx = prev.x + fx * prevW;
    const wy = prev.y + fy * prevH;

    const nextW = MAP_W / nextZoom;
    const nextH = MAP_H / nextZoom;
    const clamped = clampPan(wx - fx * nextW, wy - fy * nextH, nextZoom);

    setZoom(nextZoom);
    setPan(clamped);
  };

  // Non-passive mouse wheel listener for smooth cursor-anchored zoom without scrolling the page
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const fx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const fy = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const deltaFactor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      applyZoomAt(viewRef.current.zoom * deltaFactor, fx, fy);
    };

    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (viewRef.current.zoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: viewRef.current.x,
      startPanY: viewRef.current.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const vw = MAP_W / viewRef.current.zoom;
    const vh = MAP_H / viewRef.current.zoom;
    const dxWorld = ((e.clientX - drag.startX) / rect.width) * vw;
    const dyWorld = ((e.clientY - drag.startY) / rect.height) * vh;

    setPan(clampPan(drag.startPanX - dxWorld, drag.startPanY - dyWorld, viewRef.current.zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      setIsDragging(false);
    }
  };

  const viewW = MAP_W / zoom;
  const viewH = MAP_H / zoom;

  return (
    <section
      aria-label="Spider World Map"
      className="silk-weave-in relative mb-3 flex w-full flex-col overflow-hidden rounded-2xl border border-[#E8A33D]/40 bg-[#0B0D14]/96 shadow-[0_24px_64px_-22px_rgba(0,0,0,0.9),0_0_30px_-12px_rgba(232,163,61,0.3)] backdrop-blur-md"
    >
      {/* Header bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[#F5BE6B]" />
          <span className="font-display text-sm font-semibold tracking-tight text-[#F8FAFC]">
            Spider World Map
          </span>
        </div>

        <div className="flex items-center gap-2">
          {phase !== 'center' && (
            <button
              type="button"
              onClick={handleReturnCenter}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/14 bg-white/5 px-2 py-1 text-xs text-[#E8ECF2] transition-colors hover:border-[#E8A33D]/55 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Center</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
            aria-label="Close World Map"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Typing area RIGHT ON TOP of the world map */}
      <div className="flex flex-col gap-2 border-b border-white/10 bg-[#090B11]/85 px-4 py-2.5">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#F5BE6B]/80" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Write a place name (e.g., India, Tokyo, Paris, Egypt)…"
              aria-label="Place name to explore"
              className="silk-text-glow w-full rounded-xl border border-white/16 bg-[#131622] py-2 pr-3 pl-9 text-sm caret-[#FF2D55] transition-colors focus:border-[#E8A33D]/70 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={!query.trim() || loading}
            className={`whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              query.trim() && !loading
                ? 'cursor-pointer bg-[#E8A33D] text-[#090A0F] hover:bg-[#F5BE6B]'
                : 'cursor-not-allowed bg-white/8 text-[#636C7E]'
            }`}
          >
            {loading ? 'Finding…' : 'Send Spider'}
          </button>
        </form>

        <div className="silk-scroll flex items-center gap-2 overflow-x-auto pb-0.5 text-xs">
          <span className="shrink-0 text-[#7E8799]">Try:</span>
          {QUICK_PLACES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setQuery(p);
                void searchPlace(p);
              }}
              className="cursor-pointer whitespace-nowrap shrink-0 border-b border-transparent text-[#C5CEDB] transition-colors hover:border-[#E8A33D] hover:text-[#F5BE6B]"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* World Map SVG Canvas */}
      <div className="relative w-full overflow-hidden bg-[#07090F]">
        <svg
          ref={svgRef}
          viewBox={`${pan.x} ${pan.y} ${viewW} ${viewH}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const fx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            const fy = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
            applyZoomAt(zoom < 4 ? zoom * 1.6 : 1, fx, fy);
          }}
          className={`block h-auto max-h-[340px] w-full select-none touch-none ${
            zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
          }`}
          role="img"
          aria-label="Colorful world map with a spider at the center"
        >
          {/* Faint graticule ocean rings centered on the spider */}
          <g stroke="rgba(180, 194, 214, 0.14)" strokeWidth={0.9 / Math.sqrt(zoom)} fill="none">
            <ellipse cx={CENTER_X} cy={CENTER_Y} rx="115" ry="62" />
            <ellipse cx={CENTER_X} cy={CENTER_Y} rx="225" ry="120" />
            <ellipse cx={CENTER_X} cy={CENTER_Y} rx="340" ry="178" />
          </g>

          {/* Colorful world countries/regions matching the user's sketch */}
          <g strokeLinejoin="round">
            {countries.map((c) => (
              <path
                key={c.key}
                d={c.d}
                fill={c.fill}
                stroke={c.stroke}
                strokeWidth={0.9 / Math.sqrt(zoom)}
              />
            ))}
          </g>

          {/* Subtle grey orb-web radiating outward from the center spider */}
          <g stroke="rgba(210, 216, 226, 0.22)" strokeWidth="0.9">
            {centerSpokes.map((s, i) => (
              <line key={i} x1={CENTER_X} y1={CENTER_Y} x2={s.x2} y2={s.y2} />
            ))}
          </g>

          {/* Active silk web strand shot to the destination */}
          {targetPx && webProgress > 0 && (
            <g>
              <line
                x1={originPx.x}
                y1={originPx.y}
                x2={lineEndX}
                y2={lineEndY}
                stroke="rgba(235, 240, 248, 0.9)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Shimmering parallel silk guide */}
              <line
                x1={originPx.x}
                y1={originPx.y}
                x2={lineEndX}
                y2={lineEndY}
                stroke="rgba(255, 45, 85, 0.5)"
                strokeWidth="5"
                strokeLinecap="round"
                opacity="0.35"
              />
            </g>
          )}

          {/* Destination mini-web & pulsing marker once spider shoots web */}
          {targetPx && webProgress >= 0.95 && phase !== 'center' && (
            <g transform={`translate(${targetPx.x}, ${targetPx.y})`}>
              <circle
                r={phase === 'arrived' ? '20' : '12'}
                fill="rgba(255, 45, 85, 0.14)"
                stroke="rgba(255, 255, 255, 0.55)"
                strokeWidth="1"
              />
              <circle r="9" fill="none" stroke="rgba(245, 190, 107, 0.85)" strokeWidth="1.2" strokeDasharray="3 3" />
              <circle r="3.5" fill="#FFE4A3" />
            </g>
          )}

          {/* Center home anchor dot */}
          <circle cx={CENTER_X} cy={CENTER_Y} r="4" fill="rgba(255, 255, 255, 0.5)" />

          {/* Animated Red & Black Spider sized to the destination country */}
          <SpiderSprite
            x={spiderPos.x}
            y={spiderPos.y}
            angleDeg={spiderPos.angle}
            moving={phase === 'crawling'}
            scale={spiderScale / Math.pow(zoom, 0.35)}
          />
        </svg>

        {/* Compact corner zoom controls (scroll wheel + buttons) */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-lg border border-white/14 bg-[#0B0D14]/88 p-0.5 backdrop-blur-md">
          <button
            type="button"
            onClick={() => applyZoomAt(zoom / 1.35, 0.5, 0.5)}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            title="Reset zoom"
            className="cursor-pointer px-1 font-mono text-[10px] text-[#F5BE6B] tabular-nums hover:text-white"
          >
            {zoom.toFixed(1)}x
          </button>
          <button
            type="button"
            onClick={() => applyZoomAt(zoom * 1.35, 0.5, 0.5)}
            disabled={zoom >= 8}
            aria-label="Zoom in"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Loading status overlay while finding place */}
        {loading && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
            <div className="rounded-xl border border-[#E8A33D]/40 bg-[#0B0D14]/92 px-4 py-2 backdrop-blur-md">
              <WebWeavingLoader label={`Locating ${query.trim()}…`} />
            </div>
          </div>
        )}

        {/* Crawling banner */}
        {!loading && (phase === 'shooting' || phase === 'crawling') && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <span className="rounded-lg border border-white/15 bg-[#0B0D14]/88 px-3 py-1 text-xs text-[#F5BE6B] backdrop-blur-md">
              Spider spinning web to destination…
            </span>
          </div>
        )}

        {/* Error banner */}
        {error && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center px-4">
            <div className="flex items-center gap-2 rounded-xl border border-[#FF3B5C]/45 bg-[#1B0B11]/94 px-3.5 py-2 text-xs text-[#FCA5A5] backdrop-blur-md">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          </div>
        )}
      </div>

      {/* Place highlights card — reveals ONLY when the spider arrives! */}
      {place && phase === 'arrived' && (
        <div className="silk-weave-in border-t border-[#E8A33D]/30 bg-[#0E111A] px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#FF3B5C]" />
              <h3 className="silk-text-glow font-display text-base font-semibold">
                {place.name}
              </h3>
              {place.region && (
                <span className="text-xs text-[#98A2B3]">· {place.region}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleClearLocation}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-white/14 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#E8ECF2] transition-colors hover:border-[#FF3B5C]/60 hover:bg-[#FF2D55]/15 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C]"
              >
                <X className="h-3 w-3" />
                <span>Clear location</span>
              </button>

              {typeof place.temperatureC === 'number' && (
                <span
                  className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#F5BE6B] tabular-nums"
                  title="Current temperature"
                >
                  <Thermometer className="h-3.5 w-3.5" />
                  <span>{place.temperatureC}°C</span>
                  <span className="font-normal text-[#8D97A8]">
                    ({Math.round((place.temperatureC * 9) / 5 + 32)}°F)
                  </span>
                </span>
              )}

              <span className="font-mono text-[11px] text-[#7E8799] tabular-nums">
                {place.lat.toFixed(2)}°, {place.lon.toFixed(2)}°
              </span>
            </div>
          </div>

          {place.summary && (
            <p className="mt-1.5 text-sm leading-relaxed text-[#E2E8F0]">
              {place.summary}
            </p>
          )}

          {/* Quick stats row (unboxed clean inline metadata) */}
          {(place.population || place.language || place.currency || place.bestTime) && (
            <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 border-t border-white/8 pt-2 text-xs text-[#98A2B3]">
              {place.population && (
                <span>
                  <strong className="text-[#CBD5E1]">Pop:</strong> {place.population}
                </span>
              )}
              {place.language && (
                <span>
                  <strong className="text-[#CBD5E1]">Language:</strong> {place.language}
                </span>
              )}
              {place.currency && (
                <span>
                  <strong className="text-[#CBD5E1]">Currency:</strong> {place.currency}
                </span>
              )}
              {place.bestTime && (
                <span>
                  <strong className="text-[#CBD5E1]">Best time:</strong> {place.bestTime}
                </span>
              )}
            </div>
          )}

          {/* Most important things / landmarks */}
          {place.highlights.length > 0 && (
            <ul className="mt-2.5 grid grid-cols-1 gap-x-5 gap-y-1 text-xs leading-relaxed text-[#D6DCE5] sm:grid-cols-2">
              {place.highlights.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF3B5C]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Country emergency & helpline numbers */}
          {place.helplines && place.helplines.length > 0 && (
            <div className="mt-2.5 border-t border-white/8 pt-2.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#FF99AD]">
                <Phone className="h-3.5 w-3.5 text-[#FF3B5C]" />
                <span>Emergency &amp; Helpline Numbers</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {place.helplines.map((entry, idx) => (
                  <a
                    key={`${entry.label}-${idx}`}
                    href={`tel:${entry.number.replace(/[^\d+]/g, '')}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF3B5C]/30 bg-[#1B0D14]/80 px-2.5 py-1 text-xs transition-colors hover:border-[#FF3B5C]/70 hover:bg-[#2A101C]"
                  >
                    <span className="text-[#CBD5E1]">{entry.label}:</span>
                    <span className="font-mono font-semibold text-[#F5BE6B] tabular-nums">
                      {entry.number}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {place.funFact && (
            <p className="mt-2.5 flex items-start gap-1.5 border-t border-white/8 pt-2 text-xs text-[#F5BE6B]">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{place.funFact}</span>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

import { useEffect, type CSSProperties } from 'react';
import { playSpiderJumpscare } from '../lib/clockAudio.ts';

interface SpiderJumpscareProps {
  active: boolean;
  origin?: { x: number; y: number } | null;
  onDone: () => void;
}

function NightmareSpiderSvg({ ghostMode = false }: { ghostMode?: boolean }) {
  const strokeMain = ghostMode ? '#00F0FF' : '#FF1F4B';
  const bodyFill = ghostMode ? 'none' : 'url(#scareBody)';
  const legFill = ghostMode ? '#00F0FF' : '#050608';

  return (
    <svg
      viewBox="0 0 400 400"
      className={
        ghostMode
          ? 'h-full w-full opacity-75 mix-blend-screen'
          : 'h-full w-full drop-shadow-[0_0_65px_rgba(255,20,62,0.98)]'
      }
      aria-hidden={ghostMode || undefined}
    >
      {!ghostMode && (
        <defs>
          <radialGradient id="scareBody" cx="50%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#1E202B" />
            <stop offset="48%" stopColor="#050507" />
            <stop offset="86%" stopColor="#420411" />
            <stop offset="100%" stopColor="#8A0822" />
          </radialGradient>
          <radialGradient id="scareEye" cx="38%" cy="38%" r="68%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="22%" stopColor="#FFE0E6" />
            <stop offset="48%" stopColor="#FF1F4B" />
            <stop offset="100%" stopColor="#4A0211" />
          </radialGradient>
          <radialGradient id="scareMaw" cx="50%" cy="55%" r="55%">
            <stop offset="0%" stopColor="#FF1F4B" />
            <stop offset="45%" stopColor="#4A0211" />
            <stop offset="100%" stopColor="#050305" />
          </radialGradient>
        </defs>
      )}

      {/* 8 razor-barbed legs slashing past the viewport edges */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g className="spider-leg-twitch-a">
          {/* Upper left */}
          <path d="M168 184 L106 102 L48 24 L-12 -18" stroke={strokeMain} strokeWidth="20" />
          <path d="M168 184 L106 102 L48 24 L-12 -18" stroke={legFill} strokeWidth="12" />
          <path d="M98 92 L78 106 M74 60 L54 74 M118 118 L102 132" stroke={strokeMain} strokeWidth="4" />
          <circle cx="106" cy="102" r="8" fill={strokeMain} />

          {/* Upper right */}
          <path d="M232 184 L294 102 L352 24 L412 -18" stroke={strokeMain} strokeWidth="20" />
          <path d="M232 184 L294 102 L352 24 L412 -18" stroke={legFill} strokeWidth="12" />
          <path d="M302 92 L322 106 M326 60 L346 74 M282 118 L298 132" stroke={strokeMain} strokeWidth="4" />
          <circle cx="294" cy="102" r="8" fill={strokeMain} />

          {/* Lower-mid left */}
          <path d="M156 218 L66 258 L6 322 L-18 358" stroke={strokeMain} strokeWidth="18" />
          <path d="M156 218 L66 258 L6 322 L-18 358" stroke={legFill} strokeWidth="10.5" />
          <path d="M88 248 L80 272 M42 282 L36 306" stroke={strokeMain} strokeWidth="4" />
          <circle cx="66" cy="258" r="7.5" fill={strokeMain} />

          {/* Lower-mid right */}
          <path d="M244 218 L334 258 L394 322 L418 358" stroke={strokeMain} strokeWidth="18" />
          <path d="M244 218 L334 258 L394 322 L418 358" stroke={legFill} strokeWidth="10.5" />
          <path d="M312 248 L320 272 M358 282 L364 306" stroke={strokeMain} strokeWidth="4" />
          <circle cx="334" cy="258" r="7.5" fill={strokeMain} />
        </g>

        <g className="spider-leg-twitch-b">
          {/* Mid-upper left */}
          <path d="M158 198 L60 158 L-14 128" stroke={strokeMain} strokeWidth="19" />
          <path d="M158 198 L60 158 L-14 128" stroke={legFill} strokeWidth="11" />
          <path d="M88 170 L76 190 M36 148 L26 168" stroke={strokeMain} strokeWidth="4" />
          <circle cx="60" cy="158" r="7.5" fill={strokeMain} />

          {/* Mid-upper right */}
          <path d="M242 198 L340 158 L414 128" stroke={strokeMain} strokeWidth="19" />
          <path d="M242 198 L340 158 L414 128" stroke={legFill} strokeWidth="11" />
          <path d="M312 170 L324 190 M364 148 L374 168" stroke={strokeMain} strokeWidth="4" />
          <circle cx="340" cy="158" r="7.5" fill={strokeMain} />

          {/* Bottom left */}
          <path d="M166 228 L98 316 L46 410" stroke={strokeMain} strokeWidth="18" />
          <path d="M166 228 L98 316 L46 410" stroke={legFill} strokeWidth="10.5" />
          <path d="M118 292 L134 308 M76 350 L92 364" stroke={strokeMain} strokeWidth="4" />
          <circle cx="98" cy="316" r="7.5" fill={strokeMain} />

          {/* Bottom right */}
          <path d="M234 228 L302 316 L354 410" stroke={strokeMain} strokeWidth="18" />
          <path d="M234 228 L302 316 L354 410" stroke={legFill} strokeWidth="10.5" />
          <path d="M282 292 L266 308 M324 350 L308 364" stroke={strokeMain} strokeWidth="4" />
          <circle cx="302" cy="316" r="7.5" fill={strokeMain} />
        </g>
      </g>

      {/* Towering scarred widow abdomen with glowing crimson hourglass */}
      <ellipse cx="200" cy="112" rx="82" ry="70" fill={bodyFill} stroke={strokeMain} strokeWidth="5.5" />
      {!ghostMode && (
        <>
          <path
            d="M142 82 Q164 108 148 134 M258 82 Q236 108 252 134 M160 62 Q180 86 174 106 M240 62 Q220 86 226 106"
            stroke="#FF1F4B"
            strokeWidth="2.5"
            opacity="0.55"
            fill="none"
          />
          <path
            d="M168 70 L200 112 L232 70 L232 152 L200 112 L168 152 Z"
            fill="#FF1F4B"
            opacity="0.96"
          />
          <ellipse cx="200" cy="112" rx="13" ry="8" fill="#FFD1DC" />
        </>
      )}

      {/* Armored cephalothorax head */}
      <ellipse cx="200" cy="196" rx="62" ry="50" fill={bodyFill} stroke={strokeMain} strokeWidth="5" />
      {!ghostMode && (
        <path
          d="M152 178 Q200 160 248 178 M160 218 Q200 202 240 218"
          stroke="#FF3B5C"
          strokeWidth="2.4"
          opacity="0.45"
          fill="none"
        />
      )}

      {/* Wide gaping crimson maw with inner serrated jaws */}
      {!ghostMode && (
        <g>
          <path d="M168 214 Q200 258 232 214 Q200 228 168 214 Z" fill="url(#scareMaw)" />
          <path
            d="M178 219 L183 230 L190 221 L196 234 L204 234 L210 221 L217 230 L222 219"
            fill="#FFE6EB"
            opacity="0.92"
          />
        </g>
      )}

      {/* Snapping razor-long venom-dripping fangs */}
      <g className="spider-fang-snap-l">
        <path
          d="M174 214 Q152 258 174 294 Q188 264 196 226 Z"
          fill={ghostMode ? 'none' : '#08090D'}
          stroke={strokeMain}
          strokeWidth="4"
        />
        {!ghostMode && (
          <>
            <path d="M174 294 Q169 276 179 252" stroke="#FFF1F4" strokeWidth="2.8" fill="none" />
            <path d="M172 294 Q168 310 174 316 Q179 310 175 294 Z" fill="#FF1F4B" />
          </>
        )}
      </g>
      <g className="spider-fang-snap-r">
        <path
          d="M226 214 Q248 258 226 294 Q212 264 204 226 Z"
          fill={ghostMode ? 'none' : '#08090D'}
          stroke={strokeMain}
          strokeWidth="4"
        />
        {!ghostMode && (
          <>
            <path d="M226 294 Q231 276 221 252" stroke="#FFF1F4" strokeWidth="2.8" fill="none" />
            <path d="M228 294 Q232 310 226 316 Q221 310 225 294 Z" fill="#FF1F4B" />
          </>
        )}
      </g>

      {/* 8 twitching bloodshot eyes with slit pupils */}
      <g className={ghostMode ? undefined : 'spider-eye-jitter'}>
        {/* Giant center eyes */}
        <circle cx="179" cy="193" r="17" fill={ghostMode ? strokeMain : 'url(#scareEye)'} />
        <circle cx="221" cy="193" r="17" fill={ghostMode ? strokeMain : 'url(#scareEye)'} />
        {/* Upper menacing pair */}
        <circle cx="158" cy="175" r="9.5" fill={ghostMode ? strokeMain : 'url(#scareEye)'} />
        <circle cx="242" cy="175" r="9.5" fill={ghostMode ? strokeMain : 'url(#scareEye)'} />
        {/* Outer wide eyes */}
        <circle cx="151" cy="198" r="7.5" fill={ghostMode ? strokeMain : 'url(#scareEye)'} />
        <circle cx="249" cy="198" r="7.5" fill={ghostMode ? strokeMain : 'url(#scareEye)'} />
        {/* Inner tiny brow eyes */}
        <circle cx="187" cy="169" r="6" fill={ghostMode ? strokeMain : 'url(#scareEye)'} />
        <circle cx="213" cy="169" r="6" fill={ghostMode ? strokeMain : 'url(#scareEye)'} />

        {!ghostMode && (
          <>
            {/* Narrow predator vertical slit pupils */}
            <ellipse cx="179" cy="193" rx="3.4" ry="12.5" fill="#090205" />
            <ellipse cx="221" cy="193" rx="3.4" ry="12.5" fill="#090205" />
            <ellipse cx="158" cy="175" rx="2" ry="6.5" fill="#090205" />
            <ellipse cx="242" cy="175" rx="2" ry="6.5" fill="#090205" />
            {/* Razor white glints */}
            <circle cx="172" cy="186" r="3.8" fill="#FFFFFF" />
            <circle cx="214" cy="186" r="3.8" fill="#FFFFFF" />
            <circle cx="154" cy="171" r="2.2" fill="#FFFFFF" />
            <circle cx="238" cy="171" r="2.2" fill="#FFFFFF" />
          </>
        )}
      </g>
    </svg>
  );
}

export function SpiderJumpscare({ active, origin, onDone }: SpiderJumpscareProps) {
  useEffect(() => {
    if (!active) return;
    playSpiderJumpscare();
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([90, 35, 160, 40, 120]);
      }
    } catch {
      // Ignore vibration errors
    }
    const timer = window.setTimeout(() => {
      onDone();
    }, 1480);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [active, onDone]);

  if (!active) return null;

  const ox =
    origin && typeof window !== 'undefined' ? `${origin.x - window.innerWidth / 2}px` : '0px';
  const oy =
    origin && typeof window !== 'undefined' ? `${origin.y - window.innerHeight / 2}px` : '0px';

  const lungeStyle = {
    ['--scare-ox' as string]: ox,
    ['--scare-oy' as string]: oy,
  } as CSSProperties;

  return (
    <div
      onClick={onDone}
      role="alert"
      aria-live="assertive"
      aria-label="Spider jumpscare"
      className="spider-scare-bg fixed inset-0 z-[95] flex cursor-pointer items-center justify-center overflow-hidden bg-black select-none"
    >
      {/* Rapid horror strobe flash background */}
      <div className="spider-scare-strobe pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Camera-shake wrapper holding glass cracks, creeping legs, and spider */}
      <div className="spider-scare-shake relative flex h-full w-full items-center justify-center">
        {/* Violent crimson blast flash */}
        <div
          className="spider-scare-flash pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,31,75,0.95)_0%,rgba(140,4,28,0.68)_42%,rgba(0,0,0,0.92)_85%)]"
          aria-hidden="true"
        />

        {/* Creeping peripheral swarm legs clawing inward from every corner */}
        <svg
          viewBox="0 0 800 600"
          preserveAspectRatio="none"
          className="spider-swarm-creep pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <g fill="none" stroke="#080305" strokeWidth="18" strokeLinecap="round">
            <path d="M-20 40 L120 140 L190 95" />
            <path d="M-20 190 L130 230 L170 300" />
            <path d="M820 35 L670 135 L600 80" />
            <path d="M820 210 L660 250 L620 320" />
            <path d="M-20 520 L130 430 L210 490" />
            <path d="M820 540 L660 440 L580 510" />
            <path d="M180 -20 L260 110 L320 70" />
            <path d="M620 -20 L540 100 L470 65" />
          </g>
          <g fill="none" stroke="#990826" strokeWidth="4" strokeLinecap="round" opacity="0.65">
            <path d="M-20 40 L120 140 L190 95" />
            <path d="M820 35 L670 135 L600 80" />
            <path d="M-20 520 L130 430 L210 490" />
            <path d="M820 540 L660 440 L580 510" />
          </g>
        </svg>

        {/* Full-screen violently shattered glass & dark crimson splatter */}
        <svg
          viewBox="0 0 800 600"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
          aria-hidden="true"
        >
          <g stroke="#FFD6DE" strokeWidth="2.4" fill="none" strokeLinecap="round">
            <path d="M400 300 L260 190 L140 165 L12 65" />
            <path d="M400 300 L545 185 L685 130 L795 35" />
            <path d="M400 300 L535 415 L700 495 L798 585" />
            <path d="M400 300 L250 405 L125 480 L4 580" />
            <path d="M400 300 L380 120 L430 8" />
            <path d="M400 300 L430 480 L385 598" />
            <path d="M260 190 L315 105 L405 140" />
            <path d="M545 185 L590 295 L535 415" />
            <path d="M250 405 L195 305 L260 190" />
            <path d="M315 105 L235 40" />
            <path d="M590 295 L760 275" />
            <path d="M195 305 L28 335" />
          </g>
          {/* Edge blood/ink droplets */}
          <g fill="#7A041B" opacity="0.68">
            <circle cx="88" cy="96" r="14" />
            <circle cx="106" cy="128" r="6" />
            <circle cx="718" cy="110" r="18" />
            <circle cx="690" cy="154" r="7" />
            <circle cx="115" cy="510" r="16" />
            <circle cx="688" cy="500" r="15" />
            <circle cx="48" cy="300" r="11" />
            <circle cx="760" cy="335" r="12" />
          </g>
        </svg>

        {/* Deep blood-black vignette closing in around edges */}
        <div
          className="pointer-events-none absolute inset-0 shadow-[inset_0_0_160px_55px_rgba(0,0,0,0.96),inset_0_0_90px_18px_rgba(180,0,36,0.72)]"
          aria-hidden="true"
        />

        {/* Lunging giant nightmare widow spider */}
        <div
          style={lungeStyle}
          className="spider-scare-lunge relative flex h-[118vmin] w-[118vmin] max-h-[1040px] max-w-[1040px] items-center justify-center"
        >
          {/* Chromatic horror glitch ghost duplicate */}
          <div className="spider-scare-ghost pointer-events-none absolute inset-0">
            <NightmareSpiderSvg ghostMode />
          </div>
          {/* Main nightmare spider */}
          <NightmareSpiderSvg />
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Shield, Swords, Zap } from 'lucide-react';
import type { FighterInput } from '../game/combatEngine';

interface RoundRemoteProps {
  ultraPercent: number;
  specialMoveName: string;
  disabled?: boolean;
  onInputChange: (partial: Partial<FighterInput>) => void;
  onAction: (action: 'jump' | 'punch' | 'kick' | 'grapple' | 'ultra') => void;
}

/**
 * Exact glossy obsidian-black & glowing red circular puck remote matching the user's reference image:
 * - Outer glossy black bezel rim with curved glowing red JUMP (top), BACK (left), FORWARD (right), KICK (bottom)
 * - Giant glossy black center dome with glowing neon-red PUNCH
 * - Glowing crimson LED underglow ring
 * - Supports both direct zone taps/holds AND thumb drag from center outward, plus sleek matching Slam/Guard/Ultra micro-bar
 */
export const RoundRemote: React.FC<RoundRemoteProps> = ({
  ultraPercent,
  specialMoveName,
  disabled = false,
  onInputChange,
  onAction,
}) => {
  const [activeZone, setActiveZone] = useState<string | null>(null);
  const puckRef = useRef<HTMLDivElement | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const ultraReady = ultraPercent >= 100;

  // Desktop keyboard bindings synced with the exact same remote actions
  useEffect(() => {
    if (disabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') {
        onInputChange({ left: true });
        setActiveZone('back');
      } else if (k === 'd' || k === 'arrowright') {
        onInputChange({ right: true });
        setActiveZone('forward');
      } else if (k === 'l' || k === 'shift') {
        onInputChange({ block: true });
        setActiveZone('guard');
      } else if (k === 'w' || k === 'arrowup') {
        onAction('jump');
        setActiveZone('jump');
      } else if (k === 'j' || k === ' ') {
        e.preventDefault();
        onAction('punch');
        setActiveZone('punch');
      } else if (k === 's' || k === 'arrowdown') {
        onAction('kick');
        setActiveZone('kick');
      } else if (k === 'k') {
        onAction('grapple');
        setActiveZone('slam');
      } else if (k === 'u' || k === 'enter') {
        onAction('ultra');
        setActiveZone('ultra');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') onInputChange({ left: false });
      else if (k === 'd' || k === 'arrowright') onInputChange({ right: false });
      else if (k === 'l' || k === 'shift') onInputChange({ block: false });
      setActiveZone(null);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [disabled, onInputChange, onAction]);

  const classifyPoint = (clientX: number, clientY: number): 'punch' | 'jump' | 'kick' | 'back' | 'forward' => {
    const el = puckRef.current;
    if (!el) return 'punch';
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const radius = rect.width / 2;

    // Inner 62% disc = PUNCH center button
    if (dist < radius * 0.62) {
      return 'punch';
    }
    // Outer ring quadrants = JUMP (top), KICK (bottom), BACK (left), FORWARD (right)
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx < 0 ? 'back' : 'forward';
    }
    return dy < 0 ? 'jump' : 'kick';
  };

  const handlePuckPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };

    const zone = classifyPoint(e.clientX, e.clientY);
    setActiveZone(zone);

    if (zone === 'back') {
      onInputChange({ left: true, right: false });
    } else if (zone === 'forward') {
      onInputChange({ right: true, left: false });
    } else if (zone === 'jump') {
      onAction('jump');
    } else if (zone === 'kick') {
      onAction('kick');
    } else {
      onAction('punch');
    }
  };

  const handlePuckPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !pointerDownPosRef.current) return;
    const zone = classifyPoint(e.clientX, e.clientY);
    if (zone === 'back') {
      setActiveZone('back');
      onInputChange({ left: true, right: false });
    } else if (zone === 'forward') {
      setActiveZone('forward');
      onInputChange({ right: true, left: false });
    } else if (zone === 'jump' && activeZone !== 'jump') {
      setActiveZone('jump');
      onInputChange({ left: false, right: false });
      onAction('jump');
    } else if (zone === 'kick' && activeZone !== 'kick') {
      setActiveZone('kick');
      onInputChange({ left: false, right: false });
      onAction('kick');
    }
  };

  const handlePuckPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    pointerDownPosRef.current = null;
    onInputChange({ left: false, right: false });
    setActiveZone(null);
  };

  return (
    <div className="no-select-touch pointer-events-auto flex flex-col items-center">
      {/* EXACT GLOSSY PIANO-BLACK & GLOWING RED CIRCULAR PUCK REMOTE (Image 2) */}
      <div
        ref={puckRef}
        onPointerDown={handlePuckPointerDown}
        onPointerMove={handlePuckPointerMove}
        onPointerUp={handlePuckPointerUp}
        onPointerCancel={handlePuckPointerUp}
        role="group"
        aria-label="Round Combat Remote"
        className="relative flex h-[206px] w-[206px] cursor-pointer items-center justify-center rounded-full transition-transform duration-100 sm:h-[224px] sm:w-[224px]"
        style={{
          background:
            'radial-gradient(circle at 50% 30%, #26262a 0%, #0d0d10 54%, #030305 100%)',
          boxShadow:
            activeZone
              ? '0 10px 30px rgba(255, 28, 28, 0.85), 0 0 0 3px rgba(255, 52, 52, 0.9), inset 0 2px 6px rgba(255, 255, 255, 0.25)'
              : '0 10px 26px rgba(255, 22, 22, 0.65), 0 4px 0 3px rgba(255, 42, 42, 0.85), inset 0 2px 6px rgba(255, 255, 255, 0.2)',
          transform: activeZone === 'punch' ? 'scale(0.97)' : 'scale(1)',
        }}
      >
        {/* Bottom Crescent Neon-Red LED Underglow Lip (Exact Image 2 Detail!) */}
        <div
          className="pointer-events-none absolute -inset-[2px] rounded-full"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.02) 48%, rgba(255,48,48,0.85) 88%, #ff3b3b 100%)',
            WebkitMask:
              'radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px))',
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px))',
          }}
        />

        {/* Curved Outer Rim Labels SVG (JUMP / BACK / FORWARD / KICK in crisp glowing red) */}
        <svg
          viewBox="0 0 240 240"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <path id="topArc" d="M 48,120 A 72,72 0 0,1 192,120" />
            <path id="bottomArc" d="M 22,120 A 98,98 0 0,0 218,120" />
            <path id="leftArc" d="M 120,26 A 94,94 0 0,0 120,214" />
            <path id="rightArc" d="M 120,26 A 94,94 0 0,1 120,214" />
            <filter id="redGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="1.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle Glossy Inner Bevel Circle */}
          <circle
            cx="120"
            cy="120"
            r="83"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.5"
          />

          {/* TOP: JUMP */}
          <text
            x="120"
            y="24"
            textAnchor="middle"
            fill={activeZone === 'jump' ? '#ffffff' : '#ff2e2e'}
            filter="url(#redGlow)"
            style={{
              fontFamily: 'Chakra Petch, sans-serif',
              fontSize: '15px',
              fontWeight: 700,
              letterSpacing: '0.09em',
            }}
          >
            JUMP
          </text>

          {/* BOTTOM: KICK */}
          <text
            x="120"
            y="224"
            textAnchor="middle"
            fill={activeZone === 'kick' ? '#ffffff' : '#ff2e2e'}
            filter="url(#redGlow)"
            style={{
              fontFamily: 'Chakra Petch, sans-serif',
              fontSize: '15px',
              fontWeight: 700,
              letterSpacing: '0.09em',
            }}
          >
            KICK
          </text>

          {/* LEFT: BACK (Vertical Curved Along Rim) */}
          <text
            fill={activeZone === 'back' ? '#ffffff' : '#ff2e2e'}
            filter="url(#redGlow)"
            style={{
              fontFamily: 'Chakra Petch, sans-serif',
              fontSize: '14px',
              fontWeight: 700,
              letterSpacing: '0.1em',
            }}
          >
            <textPath href="#leftArc" startOffset="50%" textAnchor="middle">
              BACK
            </textPath>
          </text>

          {/* RIGHT: FORWARD (Vertical Curved Along Rim) */}
          <text
            fill={activeZone === 'forward' ? '#ffffff' : '#ff2e2e'}
            filter="url(#redGlow)"
            style={{
              fontFamily: 'Chakra Petch, sans-serif',
              fontSize: '13.5px',
              fontWeight: 700,
              letterSpacing: '0.08em',
            }}
          >
            <textPath href="#rightArc" startOffset="50%" textAnchor="middle">
              FORWARD
            </textPath>
          </text>
        </svg>

        {/* GIANT GLOSSY BLACK CENTER PUNCH DOME */}
        <div
          className="pointer-events-none relative flex h-[134px] w-[134px] items-center justify-center rounded-full border border-white/15 sm:h-[146px] sm:w-[146px]"
          style={{
            background:
              activeZone === 'punch'
                ? 'radial-gradient(circle at 50% 35%, #2b0b0b 0%, #120404 60%, #050202 100%)'
                : 'radial-gradient(circle at 50% 24%, #202024 0%, #09090b 58%, #020203 100%)',
            boxShadow:
              'inset 0 2px 10px rgba(255,255,255,0.16), inset 0 -6px 12px rgba(0,0,0,0.9)',
          }}
        >
          {/* Specular Top Reflection Arc */}
          <div
            className="absolute inset-x-5 top-2 h-8 rounded-full opacity-25"
            style={{
              background: 'linear-gradient(180deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 100%)',
            }}
          />
          <span
            className="font-display select-none text-2xl font-bold tracking-[0.08em] sm:text-3xl"
            style={{
              color: activeZone === 'punch' ? '#ff6b6b' : '#ff2323',
              textShadow:
                activeZone === 'punch'
                  ? '0 0 18px rgba(255, 60, 60, 1), 0 0 8px rgba(255,255,255,0.4)'
                  : '0 0 12px rgba(255, 30, 30, 0.85)',
            }}
          >
            PUNCH
          </span>
        </div>
      </div>

      {/* Matching Glossy Black + Red-Glow Secondary Action Strip (SLAM / GUARD / ULTRA) */}
      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            if (disabled) return;
            setActiveZone('slam');
            onAction('grapple');
            window.setTimeout(() => setActiveZone(null), 130);
          }}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold tracking-wider uppercase transition active:scale-95 ${
            activeZone === 'slam'
              ? 'border-red-400 bg-red-600 text-white shadow-[0_0_14px_rgba(239,68,68,0.8)]'
              : 'border-red-500/50 bg-[#08080b]/95 text-red-400 hover:border-red-400'
          }`}
        >
          <Swords className="h-3.5 w-3.5" />
          <span className="font-display">SLAM</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            if (disabled) return;
            setActiveZone('guard');
            onInputChange({ block: true });
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            onInputChange({ block: false });
            setActiveZone(null);
          }}
          onPointerLeave={() => {
            onInputChange({ block: false });
            setActiveZone(null);
          }}
          onPointerCancel={() => {
            onInputChange({ block: false });
            setActiveZone(null);
          }}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold tracking-wider uppercase transition active:scale-95 ${
            activeZone === 'guard'
              ? 'border-cyan-300 bg-cyan-600 text-white shadow-[0_0_14px_rgba(34,211,238,0.8)]'
              : 'border-red-500/50 bg-[#08080b]/95 text-slate-200 hover:border-red-400'
          }`}
        >
          <Shield className="h-3.5 w-3.5 text-red-400" />
          <span className="font-display">GUARD</span>
        </button>

        <button
          type="button"
          disabled={!ultraReady}
          title={specialMoveName}
          onPointerDown={(e) => {
            e.preventDefault();
            if (disabled || !ultraReady) return;
            setActiveZone('ultra');
            onAction('ultra');
            window.setTimeout(() => setActiveZone(null), 150);
          }}
          className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[10px] font-bold tracking-wider uppercase transition active:scale-95 ${
            ultraReady
              ? 'border-red-300 bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 text-white shadow-[0_0_18px_rgba(255,40,40,0.9)]'
              : 'border-red-900/60 bg-[#08080b]/95 text-red-400/70'
          }`}
        >
          <Zap className="h-3.5 w-3.5" />
          <span className="font-display">
            {ultraReady ? 'ULTRA!' : `ULTRA ${ultraPercent}%`}
          </span>
        </button>
      </div>
    </div>
  );
};

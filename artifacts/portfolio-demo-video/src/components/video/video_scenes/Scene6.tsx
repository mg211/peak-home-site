import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions } from '../../../lib/video/animations';
import { TechCallout } from '../TechCallout';

const STAGE_W = 980;
const STAGE_H = 620;
// Scale the 980x620 diagram down so it leaves an even gutter inside
// the 1080x1080 viewport and reserves room for the headline + badge.
const STAGE_SCALE = 0.86;

type Rect = { x: number; y: number; w: number; h: number };

const edge = (r: Rect, side: 'top' | 'bottom' | 'left' | 'right', t = 0.5) => {
  switch (side) {
    case 'top':
      return { x: r.x + r.w * t, y: r.y };
    case 'bottom':
      return { x: r.x + r.w * t, y: r.y + r.h };
    case 'left':
      return { x: r.x, y: r.y + r.h * t };
    case 'right':
      return { x: r.x + r.w, y: r.y + r.h * t };
  }
};

// Composition is centered in the 980px stage: leftmost element
// (channel bubbles at x=55) and rightmost edge (businesses card at
// x=735+190=925) leave equal ~55px gutters on both sides. The form &
// call inbound bubbles below the leads card stay symmetric around
// stage center (490): form spans 335–475 (center 405), call spans
// 645–785 (center 715), averaging exactly 560 — adjusted around the
// leads-card center.
const cards = {
  tracking: { x: 245, y: 210, w: 190, h: 96 } as Rect,
  leads: { x: 465, y: 410, w: 190, h: 96 } as Rect,
  businesses: { x: 735, y: 210, w: 190, h: 96 } as Rect,
};

const channels = [
  { id: 'paid', label: 'Paid Social', rect: { x: 55, y: 140, w: 140, h: 44 } as Rect, dim: false },
  { id: 'organic', label: 'Organic', rect: { x: 55, y: 218, w: 140, h: 44 } as Rect, dim: false },
  { id: 'more', label: '+ More', rect: { x: 55, y: 296, w: 140, h: 44 } as Rect, dim: true },
];

// Inbound source bubbles are placed symmetrically around stage center
// (490): form spans 310–450 (center 380), call spans 530–670 (center
// 600). Midpoint of the two centers = (380+600)/2 = 490 — exact stage
// center. Each bubble sits 110px from the centerline with an 80px gap
// between them.
const inboundSources = [
  { id: 'form', label: 'Form submit', color: '#1D4ED8', rect: { x: 310, y: 540, w: 140, h: 44 } as Rect, tAnchor: 0.25 },
  { id: 'call', label: 'Call click', color: '#DC2626', rect: { x: 530, y: 540, w: 140, h: 44 } as Rect, tAnchor: 0.75 },
];

const quadPath = (
  a: { x: number; y: number },
  b: { x: number; y: number },
  bend = 0.4,
) => {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  // Perpendicular offset for control point
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  return `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
};

export function Scene6() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 700),   // joins
      setTimeout(() => setPhase(2), 1700),  // channel bubbles + curves
      setTimeout(() => setPhase(3), 2700),  // inbound source bubbles (form/call)
      setTimeout(() => setPhase(4), 3700),  // headline
      setTimeout(() => setPhase(5), 4400),  // MVP badge
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  // Derived join endpoints (anchored to card edges)
  const joinA = {
    from: edge(cards.tracking, 'bottom', 0.7),
    to: edge(cards.leads, 'top', 0.2),
  };
  const joinB = {
    from: edge(cards.leads, 'top', 0.8),
    to: edge(cards.businesses, 'bottom', 0.3),
  };

  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center gap-8 bg-white px-16 py-20"
      {...sceneTransitions.fadeBlur}
    >
      <div
        className="relative shrink-0"
        style={{ width: STAGE_W * STAGE_SCALE, height: STAGE_H * STAGE_SCALE }}
      >
        <div
          className="absolute top-0 left-0"
          style={{
            width: STAGE_W,
            height: STAGE_H,
            transform: `scale(${STAGE_SCALE})`,
            transformOrigin: 'top left',
          }}
        >
        {/* SVG layer for all curves */}
        <svg
          className="absolute inset-0 pointer-events-none"
          width={STAGE_W}
          height={STAGE_H}
          viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
        >
          {phase >= 1 && (
            <>
              <motion.path
                d={quadPath(joinA.from, joinA.to, 0.25)}
                fill="none"
                stroke="#3B82F6"
                strokeWidth={4}
                strokeDasharray="10 10"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.9, ease: 'easeInOut' }}
              />
              <motion.path
                d={quadPath(joinB.from, joinB.to, 0.25)}
                fill="none"
                stroke="#F59E0B"
                strokeWidth={4}
                strokeDasharray="10 10"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.9, ease: 'easeInOut', delay: 0.35 }}
              />
            </>
          )}

          {phase >= 3 &&
            inboundSources.map((src, i) => {
              const from = edge(src.rect, 'top');
              const to = edge(cards.leads, 'bottom', src.tAnchor);
              return (
                <motion.path
                  key={src.id}
                  d={quadPath(from, to, src.id === 'form' ? -0.25 : 0.25)}
                  fill="none"
                  stroke={src.color}
                  strokeWidth={3.5}
                  strokeDasharray="8 8"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.6, ease: 'easeOut', delay: i * 0.2 }}
                />
              );
            })}

          {phase >= 2 &&
            channels.map((ch, i) => {
              const from = edge(ch.rect, 'right');
              // Anchor each channel curve to a distinct point on tracking_sessions left edge
              const tFactor = 0.25 + i * 0.25;
              const to = edge(cards.tracking, 'left', tFactor);
              return (
                <motion.path
                  key={ch.id}
                  d={quadPath(from, to, 0.15)}
                  fill="none"
                  stroke={ch.dim ? '#9CA3AF' : '#6366F1'}
                  strokeWidth={ch.dim ? 2.5 : 3}
                  strokeDasharray={ch.dim ? '4 6' : '8 8'}
                  strokeLinecap="round"
                  opacity={ch.dim ? 0.55 : 1}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{
                    pathLength: 1,
                    opacity: ch.dim ? 0.55 : 1,
                  }}
                  transition={{ duration: 0.55, ease: 'easeOut', delay: i * 0.18 }}
                />
              );
            })}
        </svg>

        {/* Inbound source bubbles (form + call) */}
        {inboundSources.map((src, i) => (
          <motion.div
            key={src.id}
            className="absolute font-mono text-xs font-bold flex items-center justify-center rounded-full shadow-sm bg-white border-2"
            style={{
              left: src.rect.x,
              top: src.rect.y,
              width: src.rect.w,
              height: src.rect.h,
              borderColor: src.color,
              color: src.color,
            }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={phase >= 3 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.45, ease: 'backOut', delay: i * 0.18 }}
          >
            {src.id === 'call' ? '☎ ' : ''}
            {src.label}
          </motion.div>
        ))}

        {/* Channel bubbles */}
        {channels.map((ch, i) => (
          <motion.div
            key={ch.id}
            className={`absolute font-mono text-xs font-semibold flex items-center justify-center rounded-full shadow-sm ${
              ch.dim
                ? 'bg-white border-2 border-dashed border-gray-300 text-gray-400'
                : 'bg-indigo-50 border-2 border-indigo-400 text-indigo-700'
            }`}
            style={{
              left: ch.rect.x,
              top: ch.rect.y,
              width: ch.rect.w,
              height: ch.rect.h,
            }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={
              phase >= 2
                ? { opacity: ch.dim ? 0.65 : 1, scale: 1 }
                : { opacity: 0, scale: 0.7 }
            }
            transition={{ duration: 0.45, ease: 'backOut', delay: i * 0.15 }}
          >
            {ch.label}
          </motion.div>
        ))}

        {/* Table cards */}
        <motion.div
          className="absolute bg-white border-2 border-primary rounded-lg shadow-xl p-3 text-center"
          style={{
            left: cards.tracking.x,
            top: cards.tracking.y,
            width: cards.tracking.w,
            height: cards.tracking.h,
          }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55 }}
        >
          <div className="font-mono font-bold text-primary text-sm mb-1 border-b border-primary/20 pb-1">
            tracking_sessions
          </div>
          <div className="text-[11px] text-gray-500">visitor_id</div>
          <div className="text-[11px] text-gray-500">session_id</div>
        </motion.div>

        <motion.div
          className="absolute bg-white border-2 border-accent rounded-lg shadow-xl p-3 text-center z-10"
          style={{
            left: cards.leads.x,
            top: cards.leads.y,
            width: cards.leads.w,
            height: cards.leads.h,
          }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.2 }}
        >
          <div className="font-mono font-bold text-accent text-sm mb-1 border-b border-accent/20 pb-1">
            leads
          </div>
          <div className="text-[11px] text-gray-500">visitor_id</div>
          <div className="text-[11px] text-gray-500">session_id</div>
        </motion.div>

        <motion.div
          className="absolute bg-white border-2 border-gray-400 rounded-lg shadow-xl p-3 text-center"
          style={{
            left: cards.businesses.x,
            top: cards.businesses.y,
            width: cards.businesses.w,
            height: cards.businesses.h,
          }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.4 }}
        >
          <div className="font-mono font-bold text-gray-600 text-sm mb-1 border-b border-gray-200 pb-1">
            businesses
          </div>
          <div className="text-[11px] text-gray-500">id</div>
        </motion.div>
        </div>
      </div>

      <div className="w-full max-w-[940px] text-center relative z-20">
        {phase >= 4 && (
          <motion.h2
            className="font-display font-black text-[28px] leading-tight uppercase tracking-tight text-text-primary"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
          >
            Form <span className="text-gray-300 mx-1">·</span>{' '}
            <span className="text-red-600">Call</span>{' '}
            <span className="text-gray-300 mx-2">→</span> Event{' '}
            <span className="text-gray-300 mx-2">→</span> Attribution{' '}
            <span className="text-gray-300 mx-2">→</span> Database
          </motion.h2>
        )}
        {phase >= 5 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mt-4 flex flex-col items-center gap-2"
          >
            <motion.div
              className="inline-block bg-success text-white font-bold px-6 py-2 rounded-full shadow-lg"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            >
              MVP Verified
            </motion.div>
            <p className="text-sm text-gray-500 font-mono tracking-tight">
              Built by Maurice Gibson · Paid Media Analyst
            </p>
          </motion.div>
        )}
      </div>
      <TechCallout
        position="top-right"
        tech="Drizzle ORM + Postgres joins"
        why="Typed joins keep form, call, and attribution honest at the row level."
      />
    </motion.div>
  );
}

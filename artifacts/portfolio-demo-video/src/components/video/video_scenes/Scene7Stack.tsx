import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions } from '../../../lib/video/animations';
import { TechCallout } from '../TechCallout';

type StackBlock = {
  id: string;
  name: string;
  glyph: string;
  caption: string;
  bg: string;
  fg: string;
  ring: string;
};

const BLOCKS: StackBlock[] = [
  {
    id: 'replit',
    name: 'Replit',
    glyph: '▶',
    caption: 'Site & API live in one place — no DevOps team required.',
    bg: '#FFF4ED',
    fg: '#F26207',
    ring: '#F26207',
  },
  {
    id: 'postgres',
    name: 'Postgres',
    glyph: '🐘',
    caption: 'One row store for every lead, call, and pageview.',
    bg: '#EAF3FA',
    fg: '#336791',
    ring: '#336791',
  },
  {
    id: 'sql',
    name: 'SQL',
    glyph: '{ }',
    caption: 'Joins ad → click → call → job into one honest number.',
    bg: '#F1F5F9',
    fg: '#0F172A',
    ring: '#475569',
  },
  {
    id: 'notion',
    name: 'Notion',
    glyph: 'N',
    caption: 'Where marketing ops reads the answer and acts on it.',
    bg: '#F7F6F3',
    fg: '#191919',
    ring: '#191919',
  },
];

export function Scene7Stack() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 300),   // blocks reveal (staggered L-to-R)
      setTimeout(() => setPhase(2), 1800),  // captions fade in under each block
      setTimeout(() => setPhase(3), 2700),  // arrows fill between blocks
      setTimeout(() => setPhase(4), 3700),  // headline settles in
      setTimeout(() => setPhase(5), 4300),  // subhead + footnote
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center gap-10 bg-white px-16 py-20"
      {...sceneTransitions.fadeBlur}
    >
      {/* Headline + subhead (settles in last) */}
      <div className="w-full max-w-[920px] text-center relative z-20 min-h-[100px]">
        {phase >= 4 && (
          <motion.h2
            className="font-display font-black text-[34px] leading-tight uppercase tracking-tight text-text-primary"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            The attribution stack,{' '}
            <span className="text-primary">end to end</span>
          </motion.h2>
        )}
        {phase >= 5 && (
          <motion.p
            className="mt-3 text-gray-500 text-base font-mono tracking-tight"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            Built for tracking ROI &mdash; not for shipping code.
          </motion.p>
        )}
      </div>

      {/* Stack row — sized to fit inside px-16 (952px usable):
          4*180 blocks + 3*48 arrows + 3*8 gaps = 888px */}
      <div className="flex items-stretch justify-center gap-2 relative z-10">
        {BLOCKS.map((b, i) => (
          <div key={b.id} className="flex items-stretch">
            {/* Block + caption */}
            <div className="flex flex-col items-center w-[180px]">
              <motion.div
                className="w-[180px] h-[150px] rounded-2xl border-2 shadow-md flex flex-col items-center justify-center"
                style={{ backgroundColor: b.bg, borderColor: b.ring }}
                initial={{ opacity: 0, scale: 0.7, y: 20 }}
                animate={
                  phase >= 1
                    ? { opacity: 1, scale: 1, y: 0 }
                    : { opacity: 0, scale: 0.7, y: 20 }
                }
                transition={{
                  type: 'spring',
                  stiffness: 320,
                  damping: 22,
                  delay: i * 0.32,
                }}
              >
                <div
                  className="font-display font-black text-[40px] leading-none"
                  style={{ color: b.fg }}
                >
                  {b.glyph}
                </div>
                <div
                  className="mt-2 font-display font-black text-[20px] uppercase tracking-tight"
                  style={{ color: b.fg }}
                >
                  {b.name}
                </div>
              </motion.div>

              <motion.p
                className="mt-3 text-[13px] leading-snug text-gray-600 text-center px-1 max-w-[180px]"
                initial={{ opacity: 0, y: 6 }}
                animate={phase >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
                transition={{ duration: 0.4, delay: i * 0.12 }}
              >
                {b.caption}
              </motion.p>
            </div>

            {/* Arrow between blocks (not after the last one) */}
            {i < BLOCKS.length - 1 && (
              <div className="flex items-start justify-center w-[48px] pt-[65px]">
                <svg width="48" height="24" viewBox="0 0 48 24">
                  <motion.line
                    x1="2"
                    y1="12"
                    x2="34"
                    y2="12"
                    stroke="#94A3B8"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="6 6"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={
                      phase >= 3
                        ? { pathLength: 1, opacity: 1 }
                        : { pathLength: 0, opacity: 0 }
                    }
                    transition={{ duration: 0.45, delay: i * 0.18, ease: 'easeOut' }}
                  />
                  <motion.polygon
                    points="34,4 46,12 34,20"
                    fill="#94A3B8"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={
                      phase >= 3
                        ? { opacity: 1, scale: 1 }
                        : { opacity: 0, scale: 0.6 }
                    }
                    transition={{ duration: 0.3, delay: i * 0.18 + 0.4 }}
                    style={{ transformOrigin: '40px 12px' }}
                  />
                </svg>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Bottom footnote — appears with subhead */}
      <div className="text-center min-h-[20px]">
        {phase >= 5 && (
          <motion.p
            className="font-mono text-[12px] uppercase tracking-[0.18em] text-gray-400"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.5 }}
          >
            From visitor to revenue &mdash; one source of truth
          </motion.p>
        )}
      </div>

      <TechCallout
        position="bottom-right"
        tech="Marketing-ops attribution"
        why="Four pieces. Every lead traceable from first click to closed job."
      />
    </motion.div>
  );
}

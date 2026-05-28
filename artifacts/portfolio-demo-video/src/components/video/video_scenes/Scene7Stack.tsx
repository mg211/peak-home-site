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
      className="absolute inset-0 flex flex-col items-center justify-center gap-12 bg-white px-16 py-24"
      {...sceneTransitions.fadeBlur}
    >
      {/* Headline + subhead (settles in last) */}
      <div className="w-full max-w-[940px] text-center relative z-20 min-h-[180px]">
        {phase >= 4 && (
          <motion.h2
            className="font-display font-black text-[56px] leading-[1.05] uppercase tracking-tight text-text-primary"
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
            className="mt-5 text-gray-500 text-[22px] font-mono tracking-tight"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            Built for tracking ROI &mdash; not for shipping code.
          </motion.p>
        )}
      </div>

      {/* Vertical stack column (portrait): each block is a wide horizontal
          card, arrows point down between them. Fits 952px usable width. */}
      <div className="flex flex-col items-center justify-center gap-2 relative z-10">
        {BLOCKS.map((b, i) => (
          <div key={b.id} className="flex flex-col items-center">
            {/* Block (icon left, name + caption right) */}
            <motion.div
              className="w-[800px] h-[170px] rounded-2xl border-2 shadow-md flex items-center px-8 gap-8"
              style={{ backgroundColor: b.bg, borderColor: b.ring }}
              initial={{ opacity: 0, scale: 0.85, x: -40 }}
              animate={
                phase >= 1
                  ? { opacity: 1, scale: 1, x: 0 }
                  : { opacity: 0, scale: 0.85, x: -40 }
              }
              transition={{
                type: 'spring',
                stiffness: 320,
                damping: 24,
                delay: i * 0.35,
              }}
            >
              <div
                className="w-[120px] h-[120px] rounded-2xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: '#ffffff', border: `2px solid ${b.ring}` }}
              >
                <div
                  className="font-display font-black text-[56px] leading-none"
                  style={{ color: b.fg }}
                >
                  {b.glyph}
                </div>
              </div>
              <div className="flex flex-col items-start justify-center flex-1 min-w-0">
                <div
                  className="font-display font-black text-[36px] uppercase tracking-tight leading-none"
                  style={{ color: b.fg }}
                >
                  {b.name}
                </div>
                <motion.p
                  className="mt-3 text-[20px] leading-snug text-gray-600 text-left"
                  initial={{ opacity: 0, y: 6 }}
                  animate={phase >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
                  transition={{ duration: 0.4, delay: i * 0.12 }}
                >
                  {b.caption}
                </motion.p>
              </div>
            </motion.div>

            {/* Down arrow between blocks (not after the last one) */}
            {i < BLOCKS.length - 1 && (
              <div className="flex items-center justify-center w-full h-[56px]">
                <svg width="24" height="56" viewBox="0 0 24 56">
                  <motion.line
                    x1="12"
                    y1="2"
                    x2="12"
                    y2="40"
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
                    points="4,40 20,40 12,54"
                    fill="#94A3B8"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={
                      phase >= 3
                        ? { opacity: 1, scale: 1 }
                        : { opacity: 0, scale: 0.6 }
                    }
                    transition={{ duration: 0.3, delay: i * 0.18 + 0.4 }}
                    style={{ transformOrigin: '12px 47px' }}
                  />
                </svg>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Bottom footnote — appears with subhead */}
      <div className="text-center min-h-[40px]">
        {phase >= 5 && (
          <motion.p
            className="font-mono text-[18px] uppercase tracking-[0.22em] text-gray-400"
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

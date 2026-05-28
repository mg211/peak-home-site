import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions, elementAnimations } from '../../../lib/video/animations';
import { TechCallout } from '../TechCallout';

export function Scene1() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),
      setTimeout(() => setPhase(2), 1600),
      setTimeout(() => setPhase(3), 2800),
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-white"
      {...sceneTransitions.fadeBlur}
    >
      <div className="text-center">
        {phase >= 1 && (
          <motion.div
            className="text-primary font-bold text-2xl tracking-widest uppercase mb-4 font-body"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          >
            MVP Demo
          </motion.div>
        )}
        <motion.h1
          className="text-[6.5vw] leading-[0.95] font-display font-black text-text-primary uppercase tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {phase >= 2 && (
            <motion.span
              initial={{ opacity: 0, y: 40, rotateX: -40 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              className="block"
            >
              Home Services
            </motion.span>
          )}
          {phase >= 3 && (
            <motion.span
              initial={{ opacity: 0, y: 40, rotateX: -40 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25, delay: 0.2 }}
              className="block text-primary"
            >
              Attribution Sandbox
            </motion.span>
          )}
        </motion.h1>
      </div>
      <TechCallout
        tech="React + Framer Motion"
        why="Animated portfolio runs in any browser — no special player needed."
      />
    </motion.div>
  );
}

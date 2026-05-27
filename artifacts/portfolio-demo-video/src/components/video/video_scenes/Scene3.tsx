import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions } from '../../../lib/video/animations';
import { TechCallout } from '../TechCallout';

export function Scene3() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),
      setTimeout(() => setPhase(2), 1200),
      setTimeout(() => setPhase(3), 1900),
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50"
      {...sceneTransitions.scaleFade}
    >
      <div className="text-center mb-12 relative z-10">
        <h2 className="font-display font-black text-5xl uppercase tracking-tight text-text-primary bg-white px-6 py-2 shadow-sm rounded-lg border border-gray-100 inline-block">
          Every action is a tracked event.
        </h2>
      </div>

      <div className="relative w-full h-[400px] flex items-center justify-center">
        {/* Central hub */}
        <motion.div
          className="w-32 h-32 bg-primary rounded-full shadow-lg shadow-primary/30 flex items-center justify-center text-white font-bold text-2xl z-0"
          animate={{ scale: [1, 1.1, 1], boxShadow: ['0 0 20px rgba(29,78,216,0.3)', '0 0 40px rgba(29,78,216,0.6)', '0 0 20px rgba(29,78,216,0.3)'] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          GTM
        </motion.div>

        {/* Floating chips */}
        {phase >= 1 && (
          <motion.div
            className="absolute bg-white px-4 py-2 rounded-full shadow-md border border-gray-200 font-mono text-sm font-bold text-text-primary"
            initial={{ opacity: 0, scale: 0.5, y: 100, x: -150 }}
            animate={{ opacity: 1, scale: 1, y: -80, x: -150 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            form_submit
          </motion.div>
        )}
        {phase >= 2 && (
          <motion.div
            className="absolute bg-white px-4 py-2 rounded-full shadow-md border border-gray-200 font-mono text-sm font-bold text-success"
            initial={{ opacity: 0, scale: 0.5, y: 100, x: 0 }}
            animate={{ opacity: 1, scale: 1, y: -120, x: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            generate_lead
          </motion.div>
        )}
        {phase >= 3 && (
          <motion.div
            className="absolute bg-white px-4 py-2 rounded-full shadow-md border border-gray-200 font-mono text-sm font-bold text-accent"
            initial={{ opacity: 0, scale: 0.5, y: 100, x: 150 }}
            animate={{ opacity: 1, scale: 1, y: -60, x: 150 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            phone_click
          </motion.div>
        )}
      </div>
      <TechCallout
        tech="dataLayer + GTM container"
        why="One event feeds Google Ads, GA4, and Meta — no per-platform code."
      />
    </motion.div>
  );
}

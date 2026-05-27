import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions } from '../../../lib/video/animations';
import { TechCallout } from '../TechCallout';

export function Scene4() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),
      setTimeout(() => setPhase(2), 1500),
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  const attrs = [
    { key: 'utm_source', val: 'google', delay: 0 },
    { key: 'utm_medium', val: 'cpc', delay: 0.1 },
    { key: 'gclid', val: 'Cj0KCQj...', delay: 0.2 },
    { key: 'visitor_id', val: 'v_8f92bd...', delay: 0.3 },
    { key: 'session_id', val: 's_4fa1cc...', delay: 0.4 },
    { key: 'device_type', val: 'mobile', delay: 0.5 },
    { key: 'browser', val: 'Chrome', delay: 0.6 },
  ];

  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center bg-text-primary text-white p-12"
      {...sceneTransitions.clipPolygon}
    >
      <div className="text-center mb-10 w-full">
        <h2 className="font-display font-bold text-4xl uppercase tracking-tight text-white/90">
          UTMs + click IDs → <span className="text-primary bg-white px-2 rounded">normalized source</span>
        </h2>
      </div>

      <div className="w-full max-w-2xl bg-black/40 rounded-xl p-8 font-mono text-sm border border-white/10 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary to-accent" />
        
        <div className="space-y-4">
          {phase >= 1 && attrs.map((attr, i) => (
            <motion.div
              key={attr.key}
              className="flex border-b border-white/5 pb-2"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: attr.delay, duration: 0.4 }}
            >
              <span className="w-1/3 text-white/50">{attr.key}</span>
              <span className="w-2/3 text-accent">{attr.val}</span>
            </motion.div>
          ))}
          {phase >= 2 && (
            <motion.div
              className="flex pt-4 mt-4 border-t border-primary/30"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, type: 'spring' }}
            >
              <span className="w-1/3 text-white font-bold">normalized_source</span>
              <span className="w-2/3 text-primary font-bold text-lg bg-white/10 px-2 rounded">google_cpc</span>
            </motion.div>
          )}
        </div>
      </div>
      <TechCallout
        variant="dark"
        tech="Express + Postgres on Replit"
        why="Your data lives in your database — not a third-party CRM you rent."
      />
    </motion.div>
  );
}

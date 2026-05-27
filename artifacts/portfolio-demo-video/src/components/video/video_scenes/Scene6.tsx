import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions } from '../../../lib/video/animations';

export function Scene6() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),
      setTimeout(() => setPhase(2), 1500),
      setTimeout(() => setPhase(3), 2500),
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center bg-white p-12"
      {...sceneTransitions.fadeBlur}
    >
      <div className="flex-1 w-full flex items-center justify-center relative mb-12">
        {/* Tables */}
        <motion.div
          className="absolute left-[10%] top-[30%] bg-white border-2 border-primary rounded-lg shadow-xl p-4 w-48 text-center"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
        >
          <div className="font-mono font-bold text-primary mb-2 border-b border-primary/20 pb-2">tracking_sessions</div>
          <div className="text-xs text-gray-500">visitor_id</div>
          <div className="text-xs text-gray-500">session_id</div>
        </motion.div>

        <motion.div
          className="absolute left-[40%] top-[50%] bg-white border-2 border-accent rounded-lg shadow-xl p-4 w-48 text-center z-10"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <div className="font-mono font-bold text-accent mb-2 border-b border-accent/20 pb-2">leads</div>
          <div className="text-xs text-gray-500">visitor_id</div>
          <div className="text-xs text-gray-500">session_id</div>
        </motion.div>

        <motion.div
          className="absolute right-[10%] top-[30%] bg-white border-2 border-gray-400 rounded-lg shadow-xl p-4 w-48 text-center"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <div className="font-mono font-bold text-gray-600 mb-2 border-b border-gray-200 pb-2">businesses</div>
          <div className="text-xs text-gray-500">id</div>
        </motion.div>

        {/* Join arrows */}
        {phase >= 1 && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-0" style={{ zIndex: 0 }}>
            <motion.path
              d="M 300 450 Q 400 450 450 550"
              fill="none"
              stroke="#3B82F6"
              strokeWidth="4"
              strokeDasharray="10 10"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1 }}
            />
            <motion.path
              d="M 650 550 Q 700 450 800 450"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="4"
              strokeDasharray="10 10"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1, delay: 0.5 }}
            />
          </svg>
        )}
      </div>

      <div className="w-full text-center relative z-20">
        {phase >= 2 && (
          <motion.h2
            className="font-display font-black text-4xl uppercase tracking-tight text-text-primary"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            Form <span className="text-gray-300 mx-2">→</span> Event <span className="text-gray-300 mx-2">→</span> Attribution <span className="text-gray-300 mx-2">→</span> Database
          </motion.h2>
        )}
        {phase >= 3 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mt-6 flex flex-col items-center gap-3"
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
              Built by @your_handle · Paid Media Analyst
            </p>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions } from '../../../lib/video/animations';
import { TechCallout } from '../TechCallout';

export function SceneLiveSite() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 300),  // banner + header
      setTimeout(() => setPhase(2), 900),  // hero copy
      setTimeout(() => setPhase(3), 1600), // CTAs
      setTimeout(() => setPhase(4), 2700), // zoom toward form
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-gray-100 p-8"
      {...sceneTransitions.fadeBlur}
    >
      {/* Browser chrome frame */}
      <motion.div
        className="w-[960px] h-[860px] bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col"
        initial={{ scale: 1, y: 0 }}
        animate={
          phase >= 4
            ? { scale: 1.25, y: 120 }
            : { scale: 1, y: 0 }
        }
        transition={{ duration: 0.9, ease: 'easeInOut' }}
      >
        {/* Browser top bar */}
        <div className="bg-gray-100 border-b border-gray-200 px-3 py-2 flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-400" />
            <div className="w-3 h-3 rounded-full bg-yellow-400" />
            <div className="w-3 h-3 rounded-full bg-green-400" />
          </div>
          <div className="flex-1 mx-3 bg-white border border-gray-200 rounded-md px-3 py-1 text-[11px] font-mono text-gray-500 truncate">
            https://www.rapidresponseatl.com
          </div>
          <div className="text-[10px] text-gray-400 font-mono">LIVE</div>
        </div>

        {/* Emergency banner */}
        {phase >= 1 && (
          <motion.div
            className="bg-red-600 text-white text-center py-1.5 text-[11px] font-bold uppercase tracking-wide"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            24/7 Emergency Service — Call Now: (404) 580-3535
          </motion.div>
        )}

        {/* Site header */}
        {phase >= 1 && (
          <motion.div
            className="bg-zinc-900 text-white px-6 py-3 flex items-center justify-between"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.1 }}
          >
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded bg-red-600 flex items-center justify-center font-black text-xs">RR</div>
              <div
                className="font-black text-base uppercase tracking-tight"
                style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
              >
                Rapid Response<br />
                <span className="text-[10px] text-red-400 font-semibold tracking-widest">HVAC & ELECTRICAL</span>
              </div>
            </div>
            <div className="flex items-center gap-5 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
              <span>HVAC</span>
              <span>Electrical</span>
              <span>Emergency</span>
              <span>About</span>
              <span className="bg-red-600 text-white px-3 py-1.5 rounded-md normal-case tracking-normal text-xs">
                ☎ (404) 580-3535
              </span>
            </div>
          </motion.div>
        )}

        {/* Hero */}
        <div className="flex-1 relative bg-gradient-to-br from-zinc-900 via-zinc-800 to-black flex flex-col items-center justify-center px-10 text-center overflow-hidden">
          {/* faint grid */}
          <div className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.07) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />

          {phase >= 2 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="relative z-10"
            >
              <p className="text-red-500 font-bold text-xs tracking-[0.25em] uppercase mb-3">
                Metro Atlanta's #1 Service Company
              </p>
              <h1
                className="text-white font-black uppercase leading-[0.95] text-[68px] tracking-tight"
                style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
              >
                HVAC & Electrical<br />
                <span className="text-red-500">Done Right.</span>
              </h1>
              <p className="text-zinc-300 text-lg mt-4 font-medium">
                Licensed. Insured. Available 24/7.
              </p>
            </motion.div>
          )}

          {phase >= 3 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="relative z-10 mt-8 flex gap-4"
            >
              <div className="bg-red-600 text-white font-bold px-7 py-3.5 rounded-md shadow-lg shadow-red-600/40 flex items-center gap-2 text-base">
                ☎ Call (404) 580-3535
              </div>
              <div className="bg-white text-zinc-900 font-bold px-7 py-3.5 rounded-md shadow-lg flex items-center gap-2 text-base">
                Get Free Estimate →
              </div>
            </motion.div>
          )}

          {phase >= 3 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.3 }}
              className="relative z-10 mt-6 flex items-center gap-4 text-zinc-400 text-xs font-semibold uppercase tracking-widest"
            >
              <span>★ 4.9 · 1,200+ reviews</span>
              <span className="text-zinc-600">·</span>
              <span>15+ years</span>
              <span className="text-zinc-600">·</span>
              <span>Same-Day Dispatch</span>
            </motion.div>
          )}
        </div>
      </motion.div>
      <TechCallout
        tech="Vite + Tailwind + React"
        why="Fast-loading site you can host for pennies — no WordPress plugin tax."
      />
    </motion.div>
  );
}

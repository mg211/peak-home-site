import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions } from '../../../lib/video/animations';
import { TechCallout } from '../TechCallout';

export function Scene5() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 500),
      setTimeout(() => setPhase(2), 1500),
      setTimeout(() => setPhase(3), 2500),
      setTimeout(() => setPhase(4), 4000), // call row slides in
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div
      className="absolute inset-0 bg-gray-100 p-6 flex flex-col"
      {...sceneTransitions.slideLeft}
    >
      <div className="mb-4">
        <h1 className="font-display text-3xl font-black uppercase tracking-tight text-text-primary">
          Leads Dashboard
        </h1>
        <p className="text-gray-500 text-sm">Every form &amp; call lead — with full marketing attribution.</p>
      </div>

      <div className="flex-1 bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden flex flex-col relative text-[11px]">
        {/* Header row */}
        <div className="bg-gray-50 border-b border-gray-200 px-3 py-3 flex text-gray-500 font-medium gap-2">
          <div className="w-5"></div>
          <div className="flex-1">Date</div>
          <div className="w-14">Type</div>
          <div className="flex-1">Name</div>
          <div className="flex-1">Phone</div>
          <div className="flex-1">Service</div>
          <div className="flex-1">UTM Source</div>
          <div className="flex-1">UTM Medium</div>
          <div className="flex-1">UTM Campaign</div>
          <div className="flex-1">Visitor ID</div>
        </div>

        {/* Existing row */}
        <div className="border-b border-gray-100 px-3 py-3 flex items-center text-text-primary opacity-60 gap-2">
          <div className="w-5"></div>
          <div className="flex-1">Oct 24, 2023</div>
          <div className="w-14">
            <span className="bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded text-[10px] font-mono">form</span>
          </div>
          <div className="flex-1">Alice Smith</div>
          <div className="flex-1">(404) 555-0102</div>
          <div className="flex-1">Electrical</div>
          <div className="flex-1">direct</div>
          <div className="flex-1">(none)</div>
          <div className="flex-1">(none)</div>
          <div className="flex-1 font-mono text-gray-400">v_2b8...</div>
        </div>

        {/* New animated row */}
        {phase >= 1 && (
          <motion.div
            className="border-b border-primary/20 bg-primary/5 px-3 py-3 flex items-center text-text-primary relative z-10 gap-2"
            initial={{ opacity: 0, x: -50, backgroundColor: '#eff6ff' }}
            animate={{ opacity: 1, x: 0, backgroundColor: phase >= 2 ? '#ffffff' : '#eff6ff' }}
            transition={{ duration: 0.6 }}
          >
            <div className="w-5 text-primary font-bold">{phase >= 2 ? '▼' : '▶'}</div>
            <div className="flex-1 font-medium">Oct 25, 2023</div>
            <div className="w-14">
              <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[10px] font-mono">form</span>
            </div>
            <div className="flex-1 font-bold">John Doe</div>
            <div className="flex-1">(404) 555-5555</div>
            <div className="flex-1">
              <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded">HVAC</span>
            </div>
            <div className="flex-1 text-accent font-bold">google</div>
            <div className="flex-1 text-accent">cpc</div>
            <div className="flex-1 text-accent">summer_promo</div>
            <div className="flex-1 font-mono text-gray-500">v_8f9...</div>
          </motion.div>
        )}

        {/* Call-source row */}
        {phase >= 4 && (
          <motion.div
            className="border-b border-red-200 bg-red-50/50 px-3 py-3 flex items-center text-text-primary relative z-10 gap-2"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55 }}
          >
            <div className="w-5 text-red-500 font-bold">▶</div>
            <div className="flex-1 font-medium">Oct 25, 2023</div>
            <div className="w-14">
              <motion.span
                className="bg-red-100 text-red-600 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold inline-flex items-center gap-1"
                initial={{ scale: 0.7 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 20, delay: 0.2 }}
              >
                ☎ call
              </motion.span>
            </div>
            <div className="flex-1 font-bold">Maria Lopez</div>
            <div className="flex-1 font-bold text-red-600">(404) 580-3535</div>
            <div className="flex-1">
              <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded">HVAC</span>
            </div>
            <div className="flex-1 text-accent font-bold">google</div>
            <div className="flex-1 text-accent">cpc</div>
            <div className="flex-1 text-accent">summer_promo</div>
            <div className="flex-1 font-mono text-gray-500">v_c41...</div>
          </motion.div>
        )}

        {/* Expanded session panel */}
        {phase >= 3 && (
          <motion.div
            className="bg-gray-50 border-b border-gray-200 px-8 py-3 shadow-inner text-[11px]"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          >
            <p className="font-bold text-gray-500 uppercase tracking-wider mb-2 text-[10px]">
              Session History
            </p>
            <div className="bg-white border border-gray-200 rounded p-3 grid grid-cols-2 gap-y-1.5 gap-x-4">
              <div><span className="text-gray-400">Page URL:</span> /contact</div>
              <div><span className="text-gray-400">Source:</span> google</div>
              <div><span className="text-gray-400">Medium:</span> cpc</div>
              <div><span className="text-gray-400">Campaign:</span> summer_promo</div>
              <div><span className="text-gray-400">Device:</span> mobile</div>
              <div><span className="text-gray-400">Browser:</span> Chrome</div>
              <div className="col-span-2">
                <span className="text-gray-400">Referrer:</span> google.com
              </div>
              <div className="col-span-2 pt-2 border-t border-gray-100 mt-1">
                <span className="text-gray-400">Events:</span>{' '}
                <span className="text-primary font-mono">form_submit</span>
                <span className="text-gray-300 mx-1">·</span>
                <span className="text-red-600 font-mono">phone_click</span>
              </div>
            </div>
          </motion.div>
        )}
      </div>
      <TechCallout
        position="top-right"
        tech="React + TanStack Query"
        why="Operators see every lead live — no spreadsheet exports."
      />
    </motion.div>
  );
}

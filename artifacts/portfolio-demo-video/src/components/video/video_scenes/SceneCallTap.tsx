import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions } from '../../../lib/video/animations';
import { TechCallout } from '../TechCallout';

export function SceneCallTap() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 400),   // phone frame
      setTimeout(() => setPhase(2), 1100),  // finger approaches
      setTimeout(() => setPhase(3), 1900),  // tap pulse on Call Now
      setTimeout(() => setPhase(4), 2600),  // dialer overlay
      setTimeout(() => setPhase(5), 3800),  // ringing label
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-gray-100 p-8"
      {...sceneTransitions.slideUp}
    >
      <div className="relative flex items-center justify-center gap-10">
        {/* Phone device frame */}
        <motion.div
          className="relative w-[360px] h-[740px] bg-zinc-900 rounded-[44px] shadow-2xl border-[10px] border-zinc-800 overflow-hidden"
          initial={{ opacity: 0, scale: 0.85, y: 40 }}
          animate={phase >= 1 ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.85, y: 40 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        >
          {/* Notch */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-zinc-900 rounded-b-2xl z-30" />

          {/* Screen */}
          <div className="w-full h-full bg-white flex flex-col">
            {/* Status bar */}
            <div className="h-9 bg-zinc-900 text-white flex items-center justify-between px-6 text-[10px] font-semibold">
              <span>9:41</span>
              <span>●●● 5G ▰▰▰</span>
            </div>

            {/* Mini site header */}
            <div className="bg-zinc-900 text-white px-3 py-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <div className="w-5 h-5 rounded bg-red-600 flex items-center justify-center font-black text-[9px]">RR</div>
                <div
                  className="font-black text-[11px] uppercase leading-none"
                  style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
                >
                  Rapid Response
                </div>
              </div>
              <div className="text-zinc-400 text-base">≡</div>
            </div>

            {/* Hero compressed */}
            <div className="bg-gradient-to-b from-zinc-900 to-black text-center px-4 py-5 flex-1">
              <p className="text-red-500 font-bold text-[9px] tracking-[0.2em] uppercase mb-1.5">
                #1 in Metro Atlanta
              </p>
              <h2
                className="text-white font-black uppercase leading-[0.95] text-2xl"
                style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
              >
                HVAC &amp; Electrical<br />
                <span className="text-red-500">Done Right.</span>
              </h2>
              <p className="text-zinc-400 text-[10px] mt-2 font-medium">
                Licensed. Insured. 24/7.
              </p>

              {/* Get estimate button (de-emphasized) */}
              <div className="mt-5 mx-auto w-full max-w-[240px] bg-white text-zinc-900 font-bold py-2.5 rounded-md text-xs">
                Get Free Estimate →
              </div>

              {/* CALL NOW - highlighted target */}
              <motion.div
                className="mt-3 mx-auto w-full max-w-[240px] bg-red-600 text-white font-bold py-3.5 rounded-md text-sm flex items-center justify-center gap-2 relative"
                animate={
                  phase === 3
                    ? { scale: [1, 0.95, 1.05, 1], boxShadow: ['0 0 0 0 rgba(220,38,38,0.7)', '0 0 0 16px rgba(220,38,38,0)'] }
                    : {}
                }
                transition={{ duration: 0.6 }}
              >
                ☎ Call (404) 580-3535
                {phase >= 3 && (
                  <motion.span
                    className="absolute -inset-1 rounded-md border-2 border-red-400"
                    initial={{ opacity: 0.8, scale: 1 }}
                    animate={{ opacity: 0, scale: 1.25 }}
                    transition={{ duration: 0.7 }}
                  />
                )}
              </motion.div>

              <p className="text-zinc-500 text-[9px] mt-2 font-mono">
                tel:+14045803535 · phone_click
              </p>
            </div>
          </div>

          {/* Dialer overlay (slides up from bottom) */}
          {phase >= 4 && (
            <motion.div
              className="absolute inset-x-0 bottom-0 bg-zinc-950/95 backdrop-blur-sm text-white px-6 pt-6 pb-10 rounded-t-3xl z-20 border-t border-zinc-700"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              style={{ height: 320 }}
            >
              <div className="text-center">
                <p className="text-zinc-400 text-[10px] uppercase tracking-widest mb-1">
                  {phase >= 5 ? 'Calling…' : 'Outgoing call'}
                </p>
                <p className="font-black text-2xl tracking-tight">
                  (404) 580-3535
                </p>
                <p className="text-zinc-500 text-xs mt-1">Rapid Response HVAC</p>

                <motion.div
                  className="mx-auto mt-4 w-16 h-16 rounded-full bg-green-500 flex items-center justify-center text-2xl shadow-lg shadow-green-500/40"
                  animate={
                    phase >= 5
                      ? { scale: [1, 1.08, 1], boxShadow: ['0 0 0 0 rgba(34,197,94,0.6)', '0 0 0 18px rgba(34,197,94,0)'] }
                      : {}
                  }
                  transition={{ duration: 1.4, repeat: phase >= 5 ? Infinity : 0 }}
                >
                  ☎
                </motion.div>

                {phase >= 5 && (
                  <motion.p
                    className="text-zinc-400 text-[11px] mt-3 font-mono"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    Ringing… · 0:02
                  </motion.p>
                )}
              </div>
            </motion.div>
          )}

          {/* Finger / tap indicator */}
          {phase >= 2 && phase < 4 && (
            <motion.div
              className="absolute z-40 pointer-events-none"
              initial={{ left: '70%', top: '90%', opacity: 0 }}
              animate={{ left: '50%', top: '64%', opacity: 1 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              style={{ translateX: '-50%', translateY: '-50%' }}
            >
              <div className="w-14 h-14 rounded-full bg-white/30 border-2 border-white shadow-lg backdrop-blur-sm" />
            </motion.div>
          )}
        </motion.div>

        {/* Side annotation */}
        {phase >= 3 && (
          <motion.div
            className="flex flex-col gap-3 max-w-[280px]"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="bg-white border-l-4 border-red-600 rounded-md shadow-md px-4 py-3">
              <p
                className="font-black uppercase text-zinc-900 text-lg leading-tight"
                style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
              >
                Click-to-Call
              </p>
              <p className="text-zinc-600 text-xs mt-1">
                Tap on the "Call Now" button fires a tracked
                <span className="font-mono text-red-600"> phone_click </span>
                event before the dialer opens.
              </p>
            </div>

            {phase >= 5 && (
              <motion.div
                className="bg-zinc-900 text-green-400 font-mono text-[11px] rounded-md p-3 shadow-md"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <div className="text-zinc-500 mb-1">dataLayer.push:</div>
                <div>{'{ event: "phone_click",'}</div>
                <div className="pl-3">{'cta_id: "hero-call-btn",'}</div>
                <div className="pl-3">{'visitor_id: "v_8f92bd…",'}</div>
                <div className="pl-3">{'utm_source: "google",'}</div>
                <div className="pl-3">{'gclid: "Cj0KCQj…" }'}</div>
              </motion.div>
            )}
          </motion.div>
        )}
      </div>
      <TechCallout
        tech="tel: link + GTM custom event"
        why="Phone taps become trackable conversions, not mystery calls."
      />
    </motion.div>
  );
}

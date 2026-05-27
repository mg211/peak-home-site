import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { sceneTransitions } from '../../../lib/video/animations';
import { TechCallout } from '../TechCallout';

export function Scene2() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 350),   // Name
      setTimeout(() => setPhase(2), 900),   // Phone
      setTimeout(() => setPhase(3), 1450),  // Email
      setTimeout(() => setPhase(4), 2000),  // Service Type
      setTimeout(() => setPhase(5), 2550),  // Contact Method
      setTimeout(() => setPhase(6), 3100),  // Message
      setTimeout(() => setPhase(7), 4100),  // Submit pulse
      setTimeout(() => setPhase(8), 5000),  // Success
    ];
    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  const fieldClass = "h-10 rounded-md border border-gray-200 bg-gray-50 px-3 flex items-center relative overflow-hidden";

  return (
    <motion.div
      className="absolute inset-0 flex items-center justify-center bg-gray-50 p-12"
      {...sceneTransitions.slideUp}
    >
      <div className="w-[640px] bg-white rounded-xl shadow-xl border border-gray-100 p-8 relative">
        <h2 className="font-display font-bold text-4xl uppercase tracking-tight text-text-primary mb-6">
          Request an Estimate
        </h2>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-text-primary">Full Name *</label>
              <div className={fieldClass}>
                {phase >= 1 && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-text-primary text-sm">
                    John Doe
                  </motion.span>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-text-primary">Phone Number *</label>
              <div className={fieldClass}>
                {phase >= 2 && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-text-primary text-sm">
                    (404) 555-5555
                  </motion.span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-text-primary">Email *</label>
            <div className={fieldClass}>
              {phase >= 3 && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-text-primary text-sm">
                  john.doe@example.com
                </motion.span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-text-primary">Service Type *</label>
              <div className={fieldClass}>
                {phase >= 4 && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-text-primary text-sm">
                    HVAC / Climate
                  </motion.span>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-text-primary">Contact Method *</label>
              <div className={fieldClass}>
                {phase >= 5 && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-text-primary text-sm">
                    Phone Call
                  </motion.span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-text-primary">Message</label>
            <div className="min-h-[64px] rounded-md border border-gray-200 bg-gray-50 px-3 py-2 relative overflow-hidden">
              {phase >= 6 && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-text-primary text-sm leading-snug block">
                  AC not cooling — needs a same-day diagnostic. Thanks!
                </motion.span>
              )}
            </div>
          </div>

          <motion.button
            className="w-full h-12 bg-primary text-white font-bold text-base rounded-md mt-4 shadow-md relative overflow-hidden flex items-center justify-center"
            animate={
              phase === 7
                ? { scale: [1, 0.95, 1.05, 1] }
                : phase >= 8
                ? { backgroundColor: '#10b981' }
                : {}
            }
            transition={{ duration: 0.5 }}
          >
            {phase >= 8 ? (
              <motion.span initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }}>
                ✓ Request Sent
              </motion.span>
            ) : (
              <span>Submit Request</span>
            )}
          </motion.button>
        </div>
      </div>
      <TechCallout
        tech="React Hook Form + visitor cookie"
        why="UTMs and visitor ID stick to the lead — even on refresh."
      />
    </motion.div>
  );
}

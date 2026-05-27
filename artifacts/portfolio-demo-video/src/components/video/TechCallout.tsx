import { motion } from 'framer-motion';

type TechCalloutProps = {
  tech: string;
  why: string;
  position?: 'bottom-left' | 'top-left' | 'bottom-right' | 'top-right';
  variant?: 'light' | 'dark';
};

const POSITION_CLASSES: Record<NonNullable<TechCalloutProps['position']>, string> = {
  'bottom-left': 'bottom-6 left-6',
  'top-left': 'top-6 left-6',
  'bottom-right': 'bottom-6 right-6',
  'top-right': 'top-6 right-6',
};

export function TechCallout({
  tech,
  why,
  position = 'bottom-left',
  variant = 'light',
}: TechCalloutProps) {
  const isDark = variant === 'dark';
  return (
    <motion.div
      className={`absolute ${POSITION_CLASSES[position]} z-40 max-w-[300px] rounded-lg shadow-lg border ${
        isDark
          ? 'bg-zinc-900/95 border-zinc-700 text-zinc-100'
          : 'bg-white/95 border-gray-200 text-zinc-900'
      } backdrop-blur-sm px-3 py-2`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.4, ease: 'easeOut' }}
    >
      <div
        className={`font-mono font-bold text-[11px] uppercase tracking-wide leading-tight ${
          isDark ? 'text-emerald-400' : 'text-primary'
        }`}
      >
        {tech}
      </div>
      <div
        className={`text-[11px] leading-snug mt-0.5 ${
          isDark ? 'text-zinc-300' : 'text-gray-600'
        }`}
      >
        {why}
      </div>
    </motion.div>
  );
}

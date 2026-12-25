import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { ExpressiveShapeSpec } from '../../utils/expressiveShape';

interface ExpressiveShapeBadgeProps {
  shape: ExpressiveShapeSpec;
  active?: boolean;
  rotateWhenActive?: boolean;
  ringPulse?: boolean;
  size?: 'xs' | 'sm' | 'md';
  children: ReactNode;
}

const SIZE_CLASSES = {
  xs: 'w-[22px] h-[22px]',
  sm: 'w-6 h-6',
  md: 'w-7 h-7',
} as const;

export default function ExpressiveShapeBadge({
  shape,
  active = false,
  rotateWhenActive = true,
  ringPulse = false,
  size = 'md',
  children,
}: ExpressiveShapeBadgeProps) {
  const boxClass = SIZE_CLASSES[size];

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${boxClass}`}
      title={`Daily icon shape: ${shape.label}`}
    >
      {active && ringPulse && (
        <motion.span
          aria-hidden="true"
          animate={{ scale: [0.95, 1.45], opacity: [0.55, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
          className="pointer-events-none absolute inset-0 rounded-full border-[1.5px] border-[#DC0914]"
        />
      )}
      <motion.svg
        viewBox="0 0 40 40"
        aria-hidden="true"
        animate={active && rotateWhenActive ? { rotate: 360 } : { rotate: 0 }}
        transition={
          active && rotateWhenActive
            ? { duration: 10, repeat: Infinity, ease: 'linear' }
            : { duration: 0.3, ease: 'easeOut' }
        }
        className={`absolute inset-0 w-full h-full ${
          active ? 'drop-shadow-[0_3px_8px_rgba(220,9,20,0.28)]' : ''
        }`}
      >
        <path
          d={shape.path}
          fill={active ? '#E10914' : '#FEE4E6'}
          className="transition-colors duration-200"
        />
      </motion.svg>
      <span
        className={`relative z-10 inline-flex items-center justify-center transition-colors duration-200 ${
          active ? 'text-white' : 'text-[#DC0914]'
        }`}
      >
        {children}
      </span>
    </span>
  );
}

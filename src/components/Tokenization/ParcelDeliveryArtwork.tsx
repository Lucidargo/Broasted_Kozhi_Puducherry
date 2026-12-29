import { motion } from 'motion/react';

export function TakeawayBagIllustration() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full h-full flex items-end justify-center select-none pointer-events-none"
    >
      {/* Curved Crimson Wave Corner Backdrop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 180 180"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="bkWaveRed1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F02331" />
            <stop offset="100%" stopColor="#B80712" />
          </linearGradient>
        </defs>
        <path
          d="M0,108 C36,96 72,118 110,148 C130,164 152,172 180,180 L0,180 Z"
          fill="url(#bkWaveRed1)"
        />
        <path
          d="M0,136 C42,126 78,148 118,180 L0,180 Z"
          fill="#FFFFFF"
          fillOpacity="0.16"
        />
      </svg>

      {/* Kraft Paper Take Away Bag */}
      <motion.svg
        viewBox="0 0 150 155"
        className="relative z-10 w-[124px] sm:w-[136px] h-auto drop-shadow-[0_12px_18px_rgba(88,24,10,0.22)] mb-1"
        animate={{ y: [0, -3.5, 0] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <defs>
          <linearGradient id="kraftFront" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F0C792" />
            <stop offset="55%" stopColor="#DDA66A" />
            <stop offset="100%" stopColor="#C18448" />
          </linearGradient>
          <linearGradient id="kraftSide" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#BD7E43" />
            <stop offset="100%" stopColor="#8F5929" />
          </linearGradient>
          <linearGradient id="kraftTop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B87A40" />
            <stop offset="100%" stopColor="#DFAB71" />
          </linearGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse cx="76" cy="144" rx="46" ry="7" fill="#4A090D" fillOpacity="0.28" />

        {/* Sparkle lines top-right */}
        <path d="M120 34 L132 28" stroke="#DC0914" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M124 44 L138 42" stroke="#DC0914" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M114 25 L122 15" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />

        {/* Back Handle */}
        <path
          d="M52 44 C52 22 72 20 74 44"
          fill="none"
          stroke="#9E622C"
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* Side gusset */}
        <polygon points="24,48 44,42 44,136 22,126" fill="url(#kraftSide)" />
        <polygon points="24,48 34,54 32,126 22,126" fill="#7C4A20" fillOpacity="0.25" />

        {/* Top Fold Edge */}
        <polygon points="44,42 116,42 122,48 44,48" fill="url(#kraftTop)" />

        {/* Bag Front */}
        <polygon points="44,46 122,46 126,138 42,140" rx="6" fill="url(#kraftFront)" />
        <polygon
          points="44,46 122,46 122,52 44,52"
          fill="#FFFFFF"
          fillOpacity="0.22"
        />

        {/* Front Rope Handle */}
        <path
          d="M62 49 C62 24 98 24 98 49"
          fill="none"
          stroke="#E5B178"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M62 49 C62 24 98 24 98 49"
          fill="none"
          stroke="#B5753B"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* Crimson Circular Brand Emblem */}
        <circle cx="84" cy="84" r="18" fill="#DC0914" />
        <circle cx="84" cy="84" r="15.5" fill="none" stroke="#FFE4E6" strokeWidth="1" strokeOpacity="0.6" />
        {/* Stylized Chicken Flame/Drumstick Emblem */}
        <path
          d="M84 72 C79 72 76 76 77 81 C78 85 81 87 82 91 L86 91 C87 87 91 84 91 79 C91 75 88 72 84 72 Z"
          fill="#FFFFFF"
        />
        <circle cx="84" cy="93.5" r="2.2" fill="#FDE68A" />

        {/* Printed 'Take Away' Label */}
        <text
          x="84"
          y="120"
          textAnchor="middle"
          fontSize="14"
          fontWeight="900"
          fill="#B90813"
          letterSpacing="-0.3"
          style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
        >
          Take Away
        </text>
      </motion.svg>
    </motion.div>
  );
}

export function DeliveryScooterIllustration() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full h-full flex items-end justify-center select-none pointer-events-none"
    >
      {/* Curved Crimson Wave Corner Backdrop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 180 180"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="bkWaveRed2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F02331" />
            <stop offset="100%" stopColor="#B80712" />
          </linearGradient>
        </defs>
        <path
          d="M0,108 C36,96 72,118 110,148 C130,164 152,172 180,180 L0,180 Z"
          fill="url(#bkWaveRed2)"
        />
        <path
          d="M0,136 C42,126 78,148 118,180 L0,180 Z"
          fill="#FFFFFF"
          fillOpacity="0.16"
        />
      </svg>

      {/* Glossy Red Delivery Scooter & Rider */}
      <motion.svg
        viewBox="0 0 175 155"
        className="relative z-10 w-[136px] sm:w-[148px] h-auto drop-shadow-[0_12px_18px_rgba(88,12,16,0.24)] mb-1"
        animate={{ y: [0, -2.8, 0] }}
        transition={{ duration: 3.1, repeat: Infinity, ease: 'easeInOut' }}
      >
        <defs>
          <linearGradient id="scooterRed" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF3B47" />
            <stop offset="55%" stopColor="#D90B16" />
            <stop offset="100%" stopColor="#94040D" />
          </linearGradient>
          <linearGradient id="boxRed" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F02331" />
            <stop offset="100%" stopColor="#9E050E" />
          </linearGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse cx="90" cy="142" rx="58" ry="7.5" fill="#3B0609" fillOpacity="0.32" />

        {/* Speed Motion Lines */}
        <line x1="12" y1="84" x2="26" y2="84" stroke="#DC0914" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.6" />
        <line x1="8" y1="94" x2="22" y2="94" stroke="#DC0914" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.4" />

        {/* Rear Wheel */}
        <circle cx="54" cy="122" r="17" fill="#1F1919" />
        <circle cx="54" cy="122" r="9" fill="#CBD5E1" />
        <circle cx="54" cy="122" r="4" fill="#64748B" />

        {/* Front Wheel */}
        <circle cx="128" cy="124" r="16" fill="#1F1919" />
        <circle cx="128" cy="124" r="8.5" fill="#CBD5E1" />
        <circle cx="128" cy="124" r="3.8" fill="#64748B" />

        {/* Delivery Box on Back */}
        <rect x="26" y="64" width="38" height="32" rx="6" fill="url(#boxRed)" />
        <rect x="26" y="64" width="38" height="8" rx="4" fill="#FF5A65" fillOpacity="0.45" />
        <rect x="33" y="75" width="24" height="12" rx="4" fill="#FFFFFF" fillOpacity="0.92" />
        <text
          x="45"
          y="83.8"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="900"
          fill="#DC0914"
          style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
        >
          BK FAST
        </text>

        {/* Scooter Rear Body & Floorboard */}
        <path
          d="M42 98 C46 88 68 88 76 100 L108 102 C110 86 114 66 122 58 L134 62 C130 78 134 102 138 116 L112 118 L72 120 L40 118 Z"
          fill="url(#scooterRed)"
        />
        {/* Foot Deck Trim */}
        <rect x="74" y="114" width="36" height="5" rx="2.5" fill="#1E293B" />

        {/* Rider Legs & Shoes */}
        <path d="M84 78 L98 94 L94 114 L84 114 L86 96 L74 84 Z" fill="#1F2937" />
        <ellipse cx="92" cy="115" rx="7" ry="4" fill="#0F172A" />

        {/* Rider Jacket & Arms */}
        <path d="M72 48 C72 40 94 38 96 52 L96 80 L70 80 Z" fill="#E11D2A" />
        <path d="M86 52 L114 58 L112 65 L84 62 Z" fill="#BE0B16" />
        {/* Handlebar & Mirror */}
        <rect x="112" y="54" width="14" height="5" rx="2.5" fill="#334155" />
        <circle cx="133" cy="70" r="6" fill="#FEF08A" stroke="#E2E8F0" strokeWidth="2" />

        {/* Rider Head & Red Helmet */}
        <circle cx="88" cy="30" r="12" fill="#FDBA74" />
        <path
          d="M74 30 C74 16 98 14 102 28 C102 32 95 34 88 32 L74 32 Z"
          fill="#DC0914"
        />
        <path
          d="M90 23 L102 26 L98 32 L89 31 Z"
          fill="#E0F2FE"
          fillOpacity="0.9"
        />
      </motion.svg>
    </motion.div>
  );
}


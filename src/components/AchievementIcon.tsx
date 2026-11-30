import React from 'react';
import { AchievementIconId } from '../types/game';

interface AchievementIconProps {
  iconId: AchievementIconId;
  className?: string;
  color?: string;
}

/**
 * Custom automotive & speed-themed vector icons for achievements.
 */
export const AchievementIcon: React.FC<AchievementIconProps> = ({
  iconId,
  className = 'h-7 w-7',
  color,
}) => {
  const props = {
    viewBox: '0 0 24 24',
    fill: 'none',
    className,
    style: color ? { color } : undefined,
    'aria-hidden': true as const,
  };

  switch (iconId) {
    case 'gauge':
      // Racing Tachometer with redline & needle at max RPM
      return (
        <svg {...props}>
          <path
            d="M4.5 17.5A9 9 0 1 1 19.5 17.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M16.5 6.5A7 7 0 0 1 19.5 15"
            stroke="#fb7185"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M12 14L17.2 8.2"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="12" cy="14" r="2" fill="currentColor" />
          <path
            d="M7 19.5H17"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.65"
          />
        </svg>
      );

    case 'zap':
    case 'bolt':
      // NOS Nitrous Oxide Bottle + High-Voltage Spark
      return (
        <svg {...props}>
          <rect
            x="7"
            y="7"
            width="7.5"
            height="13.5"
            rx="3.2"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M9.5 7V4.5H12V7M8.5 3.5H13"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M18.5 6.5L15 12H18.5L15.5 18"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'flame':
      // Twin Exhaust Backfire Flame
      return (
        <svg {...props}>
          <path
            d="M12.5 2.5C13.5 6.2 17.5 8.3 17.5 13C17.5 16.9 14.8 19.8 11.5 20.5C8.2 19.8 5.5 16.9 5.5 13C5.5 10.2 7.2 7.8 9 6.2C9.2 8.4 10.6 9.6 11.4 9.6C11.1 7.2 11.6 4.7 12.5 2.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M11.5 11.5C13.2 13 13.8 14.5 13.5 16.3C13.2 17.6 12.4 18.4 11.5 18.8C10.4 18.3 9.7 17.4 9.5 16.1C9.3 14.5 10.1 13 11.5 11.5Z"
            fill="currentColor"
          />
          <path
            d="M19 6L21 4.5M19.5 10.5H22"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      );

    case 'route':
      // Winding Asphalt Highway with Dashed Centerline
      return (
        <svg {...props}>
          <path
            d="M4 20L9 4H15L20 20"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 6V9M12 12V15M12 18V20"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M7 20L10.2 5M17 20L13.8 5"
            stroke="currentColor"
            strokeWidth="1.1"
            opacity="0.35"
          />
        </svg>
      );

    case 'globe':
      // World Circuit / Speed Ring Globe
      return (
        <svg {...props}>
          <circle
            cx="12"
            cy="12"
            r="7.5"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <ellipse
            cx="12"
            cy="12"
            rx="3.5"
            ry="7.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M3 15.5C6.5 12 17.5 12 21 8.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'sparkles':
      // Chrome Finish / Supercharged Speed Spark
      return (
        <svg {...props}>
          <path
            d="M12 2.5L14.2 9.8L21.5 12L14.2 14.2L12 21.5L9.8 14.2L2.5 12L9.8 9.8L12 2.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M18.5 4.5L19.2 6.5L21 7.2L19.2 7.9L18.5 9.8L17.8 7.9L16 7.2L17.8 6.5L18.5 4.5Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'target':
      // Apex Racing Crosshair
      return (
        <svg {...props}>
          <circle
            cx="12"
            cy="12"
            r="8"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <circle
            cx="12"
            cy="12"
            r="4"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" />
          <path
            d="M12 2V5.5M12 18.5V22M2 12H5.5M18.5 12H22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'ghost':
      // Night Phantom Racer Headlights + Hood Silhouette
      return (
        <svg {...props}>
          <path
            d="M4 15.5L6.5 9.5C7.2 7.8 8.9 7 12 7C15.1 7 16.8 7.8 17.5 9.5L20 15.5V18.5H17V17H7V18.5H4V15.5Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 13L9.5 13.8M17.5 13L14.5 13.8"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M3 11L5.5 11.5M21 11L18.5 11.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.65"
          />
        </svg>
      );

    case 'trophy':
      // Grand Prix Racing Cup with Wing Accents
      return (
        <svg {...props}>
          <path
            d="M7 4H17V10.5C17 13.3 14.8 15.5 12 15.5C9.2 15.5 7 13.3 7 10.5V4Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M7 6H4.2C4.2 9.5 5.4 11 7 11.5M17 6H19.8C19.8 9.5 18.6 11 17 11.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M12 15.5V19M8.5 19.5H15.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'crown':
      // Street King Winged Crown
      return (
        <svg {...props}>
          <path
            d="M3.5 17.5L5.5 7.5L9.5 11.5L12 5.5L14.5 11.5L18.5 7.5L20.5 17.5H3.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M5 20H19"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'wind':
      // Aerodynamic Downforce / Speed Slipstream Lines
      return (
        <svg {...props}>
          <path
            d="M3 8H15.5C17.4 8 18.8 6.8 18.8 5.2C18.8 3.8 17.6 3 16.2 3C14.9 3 14 3.8 13.8 5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M3 12.5H18.5C20.2 12.5 21.5 13.7 21.5 15.2C21.5 16.8 20.2 18 18.5 18C17.1 18 16.1 17.1 15.9 15.9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M5 17H12.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.75"
          />
        </svg>
      );

    case 'wrench':
      // Pit-Stop Wrench & Turbo Gear
      return (
        <svg {...props}>
          <path
            d="M14.8 4.2A4.5 4.5 0 0 0 9.6 10.6L4.5 15.7A2.1 2.1 0 0 0 7.5 18.7L12.6 13.6A4.5 4.5 0 0 0 19 8.4L16.2 11.2L13.8 8.8L16.6 6Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="6.2" cy="17.2" r="0.9" fill="currentColor" />
        </svg>
      );

    case 'magnet':
      // High-Speed Slipstream Magnet
      return (
        <svg {...props}>
          <path
            d="M6 5V12.5A6 6 0 0 0 18 12.5V5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M4.5 5H7.5M16.5 5H19.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M10 4L12 2.5L14 4"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'rocket':
      // Drag Booster / Hypercar Launch
      return (
        <svg {...props}>
          <path
            d="M14.5 3.5C17.8 3.8 20.2 6.2 20.5 9.5L13.5 16.5L7.5 10.5L14.5 3.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 10.5L4 11.5L6.5 14.5M13.5 16.5L12.5 20L9.5 17.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="15.2" cy="8.8" r="1.4" fill="currentColor" />
        </svg>
      );

    case 'shield':
      // Carbon Roll-Cage Chassis Shield
      return (
        <svg {...props}>
          <path
            d="M12 3L19.5 6V11.8C19.5 16.4 16.3 19.8 12 21.2C7.7 19.8 4.5 16.4 4.5 11.8V6L12 3Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M9 12L11.2 14.2L15.5 9.8"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'coins':
      // Racing Gold Tokens
      return (
        <svg {...props}>
          <ellipse
            cx="10"
            cy="8"
            rx="5.5"
            ry="2.8"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M4.5 8V12.2C4.5 13.7 7 15 10 15C13 15 15.5 13.7 15.5 12.2V8"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M8.5 17.5C9.5 18.4 11.4 19 13.5 19C16.8 19 19.5 17.7 19.5 16.2V12.2"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'car':
      // Aggressive Supercar Front/Side Profile
      return (
        <svg {...props}>
          <path
            d="M3.5 14.5L5.8 8.8C6.3 7.6 7.4 7 8.8 7H15.2C16.6 7 17.7 7.6 18.2 8.8L20.5 14.5V17.5H18V16H6V17.5H3.5V14.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 12.5H9M15 12.5H17.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M7.5 10.5H16.5"
            stroke="currentColor"
            strokeWidth="1.4"
            opacity="0.65"
          />
        </svg>
      );

    case 'star':
      // Pole Position Racing Star with Speed Trails
      return (
        <svg {...props}>
          <path
            d="M12.5 3.5L15 8.8L20.8 9.6L16.6 13.6L17.6 19.4L12.5 16.6L7.4 19.4L8.4 13.6L4.2 9.6L10 8.8L12.5 3.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'skull':
      // Blacklist Outlaw Skull
      return (
        <svg {...props}>
          <path
            d="M12 3.5C7.8 3.5 5 6.4 5 10.2C5 12.6 6.2 14.5 8 15.6V18.5H16V15.6C17.8 14.5 19 12.6 19 10.2C19 6.4 16.2 3.5 12 3.5Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="9.2" cy="10.5" r="1.4" fill="currentColor" />
          <circle cx="14.8" cy="10.5" r="1.4" fill="currentColor" />
          <path
            d="M10.5 18.5V16.2M13.5 18.5V16.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'eye':
      // Focused Racer Helmet Visor
      return (
        <svg {...props}>
          <path
            d="M2.5 12C4.8 7.8 8.2 6 12 6C15.8 6 19.2 7.8 21.5 12C19.2 16.2 15.8 18 12 18C8.2 18 4.8 16.2 2.5 12Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.8" fill="currentColor" />
        </svg>
      );

    default:
      // Checkered Racing Flag Emblem
      return (
        <svg {...props}>
          <path
            d="M6 4V20"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M6 5C9.5 3.5 13 6.5 18 5V13.5C13 15 9.5 12 6 13.5V5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M10 5.2V12.8M14 5.5V13.2M6 9.2C9.5 7.8 13 10.8 18 9.2"
            stroke="currentColor"
            strokeWidth="1.4"
            opacity="0.75"
          />
        </svg>
      );
  }
};

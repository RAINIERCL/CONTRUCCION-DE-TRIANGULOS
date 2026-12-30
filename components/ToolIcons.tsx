import React from 'react';
import { Tool } from '../types';

export type IconTone = 'light' | 'active' | 'dark';

interface ToolIconProps {
  tool: Tool | 'UNDO' | 'CLEAR';
  tone?: IconTone;
  className?: string;
}

const getPalette = (tone: IconTone) => {
  if (tone === 'active') {
    return {
      primary: '#ffffff',
      secondary: '#bfdbfe',
      accent: '#fde047',
      accentFill: 'rgba(253, 224, 71, 0.28)',
      softFill: 'rgba(255, 255, 255, 0.22)',
      dotStroke: '#1d4ed8',
    };
  }
  if (tone === 'dark') {
    return {
      primary: '#f8fafc',
      secondary: '#94a3b8',
      accent: '#60a5fa',
      accentFill: 'rgba(96, 165, 250, 0.28)',
      softFill: 'rgba(96, 165, 250, 0.2)',
      dotStroke: '#0f172a',
    };
  }
  return {
    primary: '#1e293b',
    secondary: '#64748b',
    accent: '#2563eb',
    accentFill: 'rgba(37, 99, 235, 0.18)',
    softFill: 'rgba(37, 99, 235, 0.14)',
    dotStroke: '#ffffff',
  };
};

export const ToolIcon: React.FC<ToolIconProps> = ({ tool, tone = 'light', className = 'w-6 h-6' }) => {
  const c = getPalette(tone);
  const highlight = tone === 'light' ? '#ea580c' : c.accent;
  const highlightFill = tone === 'light' ? 'rgba(234, 88, 12, 0.18)' : c.accentFill;

  const renderPaths = () => {
    switch (tool) {
      case 'MOVE':
        return (
          <>
            <path
              d="M6.5 3.5L18.5 11.2L12.7 12.6L15.8 18.6L13.1 20L10.1 13.9L6.5 17.6V3.5Z"
              fill={c.primary}
              stroke={c.primary}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </>
        );

      case 'SELECT':
        return (
          <>
            <rect
              x="3.8"
              y="3.8"
              width="14.2"
              height="14.2"
              rx="1.8"
              fill={c.softFill}
              stroke={c.accent}
              strokeWidth="1.8"
              strokeDasharray="3 2.2"
            />
            <rect x="2.4" y="2.4" width="2.8" height="2.8" rx="0.6" fill={c.accent} stroke={c.dotStroke} strokeWidth="0.8" />
            <rect x="16.6" y="2.4" width="2.8" height="2.8" rx="0.6" fill={c.accent} stroke={c.dotStroke} strokeWidth="0.8" />
            <rect x="2.4" y="16.6" width="2.8" height="2.8" rx="0.6" fill={c.accent} stroke={c.dotStroke} strokeWidth="0.8" />
            <path
              d="M14.2 13.5L21.5 17.6L18.2 18.4L19.8 21.6L18.2 22.3L16.6 19.1L14.2 21V13.5Z"
              fill={c.primary}
              stroke={c.dotStroke}
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
          </>
        );

      case 'POINT':
        return (
          <>
            <circle cx="12" cy="12" r="7.5" fill={c.softFill} stroke={c.accent} strokeWidth="1.2" strokeDasharray="2.5 2" />
            <circle cx="12" cy="12" r="3.6" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.4" />
          </>
        );

      case 'MIDPOINT':
        return (
          <>
            <line x1="4.5" y1="19.5" x2="19.5" y2="4.5" stroke={c.primary} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="4.5" cy="19.5" r="2.6" fill={c.primary} stroke={c.dotStroke} strokeWidth="1.1" />
            <circle cx="19.5" cy="4.5" r="2.6" fill={c.primary} stroke={c.dotStroke} strokeWidth="1.1" />
            <circle cx="12" cy="12" r="3.4" fill={highlight} stroke={c.dotStroke} strokeWidth="1.3" />
          </>
        );

      case 'INTERSECT':
        return (
          <>
            <line x1="4" y1="19.5" x2="20" y2="4.5" stroke={c.primary} strokeWidth="2" strokeLinecap="round" />
            <line x1="4" y1="5" x2="20" y2="19" stroke={c.secondary} strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="12" r="3.5" fill={highlight} stroke={c.dotStroke} strokeWidth="1.3" />
          </>
        );

      case 'SEGMENT':
        return (
          <>
            <line x1="5" y1="18.5" x2="19" y2="5.5" stroke={c.primary} strokeWidth="2.3" strokeLinecap="round" />
            <circle cx="5" cy="18.5" r="2.9" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.2" />
            <circle cx="19" cy="5.5" r="2.9" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.2" />
          </>
        );

      case 'LINE':
        return (
          <>
            <line x1="2.8" y1="21.2" x2="21.2" y2="2.8" stroke={c.primary} strokeWidth="2" strokeLinecap="round" />
            <polyline points="2.5,17 2.5,21.5 7,21.5" fill="none" stroke={c.primary} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="17,2.5 21.5,2.5 21.5,7" fill="none" stroke={c.primary} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="8" cy="16" r="2.4" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.1" />
            <circle cx="16" cy="8" r="2.4" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.1" />
          </>
        );

      case 'RAY':
        return (
          <>
            <line x1="5" y1="19" x2="20.8" y2="3.2" stroke={c.primary} strokeWidth="2.2" strokeLinecap="round" />
            <polyline points="16.2,3 21.2,2.8 21,7.8" fill="none" stroke={c.primary} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="5" cy="19" r="2.9" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.2" />
            <circle cx="12.5" cy="11.5" r="2.3" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.1" />
          </>
        );

      case 'PARALLEL':
        return (
          <>
            <line x1="3" y1="15" x2="15" y2="3" stroke={c.secondary} strokeWidth="2" strokeLinecap="round" strokeDasharray="3 2.2" />
            <line x1="8" y1="21" x2="21" y2="8" stroke={c.primary} strokeWidth="2.3" strokeLinecap="round" />
            <circle cx="14.5" cy="14.5" r="2.8" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.2" />
          </>
        );

      case 'PERPENDICULAR':
        return (
          <>
            <line x1="2.5" y1="18.5" x2="21.5" y2="18.5" stroke={c.secondary} strokeWidth="2.1" strokeLinecap="round" />
            <line x1="12" y1="3.5" x2="12" y2="18.5" stroke={c.primary} strokeWidth="2.3" strokeLinecap="round" />
            <path d="M12 13.5H17V18.5" fill={highlightFill} stroke={highlight} strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="12" cy="7" r="2.7" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.2" />
          </>
        );

      case 'SEGMENT_FIXED':
        return (
          <>
            {/* Measurement dimension bar above segment */}
            <line x1="4.5" y1="8.5" x2="19.5" y2="8.5" stroke={c.accent} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="4.5" y1="6" x2="4.5" y2="11" stroke={c.accent} strokeWidth="1.7" strokeLinecap="round" />
            <line x1="19.5" y1="6" x2="19.5" y2="11" stroke={c.accent} strokeWidth="1.7" strokeLinecap="round" />
            <polyline points="7,6.7 4.5,8.5 7,10.3" fill="none" stroke={c.accent} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="17,6.7 19.5,8.5 17,10.3" fill="none" stroke={c.accent} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            {/* Fixed segment */}
            <line x1="4.5" y1="16.5" x2="19.5" y2="16.5" stroke={c.primary} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="4.5" cy="16.5" r="2.8" fill={c.primary} stroke={c.dotStroke} strokeWidth="1.1" />
            <circle cx="19.5" cy="16.5" r="2.8" fill={c.primary} stroke={c.dotStroke} strokeWidth="1.1" />
          </>
        );

      case 'CIRCLE_TWO_POINTS':
        return (
          <>
            <circle cx="11.5" cy="12" r="8.2" fill={c.softFill} stroke={c.primary} strokeWidth="2" />
            <circle cx="11.5" cy="12" r="2.6" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.1" />
            <circle cx="17.8" cy="6.8" r="2.6" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.1" />
          </>
        );

      case 'CIRCLE_FIXED_RADIUS':
        return (
          <>
            <circle cx="12" cy="12" r="8.5" fill={c.softFill} stroke={c.primary} strokeWidth="2" />
            <line x1="12" y1="12" x2="20.2" y2="12" stroke={highlight} strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="12" cy="12" r="2.6" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.1" />
            <text
              x="16.1"
              y="9.7"
              textAnchor="middle"
              fill={highlight}
              fontSize="8.5"
              fontWeight="900"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
            >
              r
            </text>
          </>
        );

      case 'POLYGON':
        return (
          <>
            <polygon
              points="12,3.5 20.5,9.8 17.2,19.8 6.8,19.8 3.5,9.8"
              fill={c.softFill}
              stroke={c.primary}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="3.5" r="2.1" fill={c.accent} stroke={c.dotStroke} strokeWidth="0.9" />
            <circle cx="20.5" cy="9.8" r="2.1" fill={c.accent} stroke={c.dotStroke} strokeWidth="0.9" />
            <circle cx="17.2" cy="19.8" r="2.1" fill={c.accent} stroke={c.dotStroke} strokeWidth="0.9" />
            <circle cx="6.8" cy="19.8" r="2.1" fill={c.accent} stroke={c.dotStroke} strokeWidth="0.9" />
            <circle cx="3.5" cy="9.8" r="2.1" fill={c.accent} stroke={c.dotStroke} strokeWidth="0.9" />
          </>
        );

      case 'DISTANCE':
        return (
          <>
            <line x1="4.5" y1="18.5" x2="19.5" y2="5.5" stroke={c.accent} strokeWidth="1.9" strokeLinecap="round" strokeDasharray="2.2 2" />
            <polyline points="4.5,14 4.5,18.5 9,18.5" fill="none" stroke={c.accent} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="15,5.5 19.5,5.5 19.5,10" fill="none" stroke={c.accent} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <text
              x="9.5"
              y="10.2"
              textAnchor="middle"
              fill={c.primary}
              fontSize="8.5"
              fontWeight="900"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
            >
              d
            </text>
          </>
        );

      case 'ANGLE':
        return (
          <>
            {/* Shaded angle sector */}
            <path
              d="M5 18.5 L14.5 18.5 A9.5 9.5 0 0 0 11.4 11.5 Z"
              fill={highlightFill}
              stroke="none"
            />
            <path
              d="M14.5 18.5 A9.5 9.5 0 0 0 11.4 11.5"
              fill="none"
              stroke={highlight}
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Two rays forming the angle */}
            <line x1="5" y1="18.5" x2="20.5" y2="18.5" stroke={c.primary} strokeWidth="2.1" strokeLinecap="round" />
            <line x1="5" y1="18.5" x2="17" y2="5.5" stroke={c.primary} strokeWidth="2.1" strokeLinecap="round" />
            {/* Three defining points */}
            <circle cx="5" cy="18.5" r="2.5" fill={c.accent} stroke={c.dotStroke} strokeWidth="1" />
            <circle cx="19" cy="18.5" r="2.2" fill={c.accent} stroke={c.dotStroke} strokeWidth="1" />
            <circle cx="15.8" cy="6.8" r="2.2" fill={c.accent} stroke={c.dotStroke} strokeWidth="1" />
          </>
        );

      case 'ANGLE_FIXED':
        return (
          <>
            {/* Shaded amplitude sector */}
            <path
              d="M4.5 19 L14 19 A9.5 9.5 0 0 0 9.8 11.1 Z"
              fill={highlightFill}
              stroke="none"
            />
            {/* Base ray */}
            <line x1="4.5" y1="19" x2="20" y2="19" stroke={c.primary} strokeWidth="2.1" strokeLinecap="round" />
            {/* Rotated target ray */}
            <line x1="4.5" y1="19" x2="14.2" y2="5.8" stroke={highlight} strokeWidth="2.1" strokeLinecap="round" strokeDasharray="2.8 1.8" />
            {/* Arc with CCW direction arrowhead showing fixed amplitude */}
            <path
              d="M14 19 A9.5 9.5 0 0 0 10.2 11.3"
              fill="none"
              stroke={highlight}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <polyline
              points="13.2,11.1 9.8,11.1 10.6,14.4"
              fill="none"
              stroke={highlight}
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Crisp degree symbol ° */}
            <circle cx="19.2" cy="7.2" r="2.4" fill="none" stroke={c.primary} strokeWidth="1.9" />
            {/* Vertex & base point */}
            <circle cx="4.5" cy="19" r="2.5" fill={c.accent} stroke={c.dotStroke} strokeWidth="1" />
            <circle cx="19" cy="19" r="2.1" fill={c.accent} stroke={c.dotStroke} strokeWidth="1" />
          </>
        );

      case 'VISIBILITY':
        return (
          <>
            <path
              d="M2.5 12C4.8 7.5 8.1 5.5 12 5.5C15.9 5.5 19.2 7.5 21.5 12C19.2 16.5 15.9 18.5 12 18.5C8.1 18.5 4.8 16.5 2.5 12Z"
              fill={c.softFill}
              stroke={c.primary}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="3.4" fill={c.accent} stroke={c.dotStroke} strokeWidth="1.1" />
            <circle cx="13.2" cy="10.8" r="1" fill="#ffffff" />
          </>
        );

      case 'DELETE':
        return (
          <>
            <path d="M4.5 7H19.5" stroke={c.primary} strokeWidth="2" strokeLinecap="round" />
            <path d="M9 7V4.8C9 4.2 9.4 3.8 10 3.8H14C14.6 3.8 15 4.2 15 4.8V7" fill="none" stroke={c.primary} strokeWidth="1.9" strokeLinecap="round" />
            <path
              d="M6.8 7L7.8 19C7.9 19.8 8.6 20.5 9.5 20.5H14.5C15.4 20.5 16.1 19.8 16.2 19L17.2 7"
              fill={tone === 'active' ? 'rgba(255,255,255,0.2)' : 'rgba(239,68,68,0.12)'}
              stroke={tone === 'active' ? '#ffffff' : '#dc2626'}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <line x1="10.2" y1="11" x2="10.5" y2="16.8" stroke={tone === 'active' ? '#ffffff' : '#dc2626'} strokeWidth="1.7" strokeLinecap="round" />
            <line x1="13.8" y1="11" x2="13.5" y2="16.8" stroke={tone === 'active' ? '#ffffff' : '#dc2626'} strokeWidth="1.7" strokeLinecap="round" />
          </>
        );

      case 'UNDO':
        return (
          <>
            <polyline points="8.5,6.5 4,11 8.5,15.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4.5 11H14.5C17.8 11 20 13.2 20 16.5C20 18.2 19.2 19.5 18 20.2" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </>
        );

      case 'CLEAR':
        return (
          <>
            <path d="M5 19L10.5 13.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M13 4.5L19.5 11L12 18.5L5.5 12L13 4.5Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
            <line x1="9.2" y1="8.3" x2="15.7" y2="14.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <line x1="4" y1="20.2" x2="19.5" y2="20.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </>
        );

      default:
        return null;
    }
  };

  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {renderPaths()}
    </svg>
  );
};

export default ToolIcon;

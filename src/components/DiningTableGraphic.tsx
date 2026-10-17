import React from 'react';

interface DiningTableGraphicProps {
  tableNumber?: string;
  guestCount: number;
  capacity?: number;
  status?: 'available' | 'occupied' | 'reserved' | 'alert';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Custom SVG Icon of a real top-down Dining Table with 4 chairs around it
 * (Replaces generic sofa/armchair icons on buttons & navigation tabs)
 */
export const RealTableIcon: React.FC<{ className?: string }> = ({
  className = 'h-4 w-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {/* Top Chair */}
    <path d="M9 3h6" />
    <rect x="8.5" y="4.5" width="7" height="2" rx="1" />
    {/* Bottom Chair */}
    <rect x="8.5" y="17.5" width="7" height="2" rx="1" />
    <path d="M9 21h6" />
    {/* Left Chair */}
    <path d="M3 9v6" />
    <rect x="4.5" y="8.5" width="2" height="7" rx="1" />
    {/* Right Chair */}
    <rect x="17.5" y="8.5" width="2" height="7" rx="1" />
    <path d="M21 9v6" />
    {/* Center Tabletop */}
    <rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor" fillOpacity="0.18" />
  </svg>
);

/**
 * Interactive Architectural Dining Table & Dynamic Chairs Visual Component.
 * Dynamically arranges and lights up chairs around the table as guestCount increases or decreases.
 */
export const DiningTableGraphic: React.FC<DiningTableGraphicProps> = ({
  tableNumber = 'T1',
  guestCount,
  capacity = 4,
  status = 'available',
  size = 'md',
  className = '',
}) => {
  const safeGuests = Math.max(1, Math.min(12, guestCount));
  // Total chairs rendered around the table grows dynamically with guestCount!
  const totalChairsToRender = Math.max(safeGuests, Math.min(12, Math.max(2, capacity)));

  // Distribute chairs around Top, Bottom, Left, Right sides of the table
  // For <= 2 chairs: Left & Right (or Top & Bottom)
  // For 3-4 chairs: 1 Top, 1 Bottom, 1 Left, 1 Right
  // For 5-6 chairs: 2 Top, 2 Bottom, 1 Left, 1 Right
  // For 7-8 chairs: 3 Top, 3 Bottom, 1 Left, 1 Right
  // For 9-12 chairs: 4 Top, 4 Bottom, 2 Left, 2 Right
  const getChairPositions = (total: number) => {
    const positions: {
      x: number;
      y: number;
      rotation: number;
      plateX: number;
      plateY: number;
    }[] = [];

    if (total <= 2) {
      // 2-seater bistro table (Top & Bottom)
      positions.push({ x: 80, y: 14, rotation: 0, plateX: 80, plateY: 38 });
      positions.push({ x: 80, y: 106, rotation: 180, plateX: 80, plateY: 82 });
      return positions;
    }

    if (total <= 4) {
      // 4-seater square/round table (Top, Bottom, Left, Right)
      positions.push({ x: 80, y: 13, rotation: 0, plateX: 80, plateY: 37 });
      positions.push({ x: 80, y: 107, rotation: 180, plateX: 80, plateY: 83 });
      positions.push({ x: 25, y: 60, rotation: -90, plateX: 50, plateY: 60 });
      if (total >= 4) {
        positions.push({ x: 135, y: 60, rotation: 90, plateX: 110, plateY: 60 });
      }
      return positions;
    }

    if (total <= 6) {
      // 6-seater rectangular table (2 Top, 2 Bottom, 1 Left, 1 Right)
      positions.push({ x: 62, y: 13, rotation: 0, plateX: 62, plateY: 37 });
      positions.push({ x: 98, y: 13, rotation: 0, plateX: 98, plateY: 37 });
      positions.push({ x: 62, y: 107, rotation: 180, plateX: 62, plateY: 83 });
      positions.push({ x: 98, y: 107, rotation: 180, plateX: 98, plateY: 83 });
      positions.push({ x: 20, y: 60, rotation: -90, plateX: 44, plateY: 60 });
      if (total >= 6) {
        positions.push({ x: 140, y: 60, rotation: 90, plateX: 116, plateY: 60 });
      }
      return positions;
    }

    if (total <= 8) {
      // 8-seater banquet table (3 Top, 3 Bottom, 1 Left, 1 Right)
      positions.push({ x: 52, y: 13, rotation: 0, plateX: 52, plateY: 37 });
      positions.push({ x: 80, y: 13, rotation: 0, plateX: 80, plateY: 37 });
      positions.push({ x: 108, y: 13, rotation: 0, plateX: 108, plateY: 37 });
      positions.push({ x: 52, y: 107, rotation: 180, plateX: 52, plateY: 83 });
      positions.push({ x: 80, y: 107, rotation: 180, plateX: 80, plateY: 83 });
      positions.push({ x: 108, y: 107, rotation: 180, plateX: 108, plateY: 83 });
      positions.push({ x: 18, y: 60, rotation: -90, plateX: 39, plateY: 60 });
      if (total >= 8) {
        positions.push({ x: 142, y: 60, rotation: 90, plateX: 121, plateY: 60 });
      }
      return positions;
    }

    // 9 to 12 seater VIP family table (4 Top, 4 Bottom, 2 Left, 2 Right)
    const topXs = [46, 69, 91, 114];
    for (const tx of topXs) {
      positions.push({ x: tx, y: 12, rotation: 0, plateX: tx, plateY: 36 });
    }
    for (const bx of topXs) {
      positions.push({ x: bx, y: 108, rotation: 180, plateX: bx, plateY: 84 });
    }
    positions.push({ x: 16, y: 47, rotation: -90, plateX: 37, plateY: 47 });
    positions.push({ x: 144, y: 47, rotation: 90, plateX: 123, plateY: 47 });
    positions.push({ x: 16, y: 73, rotation: -90, plateX: 37, plateY: 73 });
    positions.push({ x: 144, y: 73, rotation: 90, plateX: 123, plateY: 73 });
    return positions.slice(0, total);
  };

  const chairs = getChairPositions(totalChairsToRender);
  const isWideTable = totalChairsToRender >= 5;

  // Color palette based on table status
  const palette =
    status === 'alert'
      ? {
          tableFill: '#FFF1F2',
          tableStroke: '#E11D48',
          tableInner: '#FFE4E6',
          activeChairFill: '#E11D48',
          activeChairStroke: '#9F1239',
          textPrimary: '#881337',
          badgeBg: '#E11D48',
          badgeText: '#FFFFFF',
        }
      : status === 'occupied'
      ? {
          tableFill: '#FFFBEB',
          tableStroke: '#D97706',
          tableInner: '#FEF3C7',
          activeChairFill: '#F59E0B',
          activeChairStroke: '#B45309',
          textPrimary: '#78350F',
          badgeBg: '#D97706',
          badgeText: '#FFFFFF',
        }
      : status === 'reserved'
      ? {
          tableFill: '#F0F9FF',
          tableStroke: '#0284C7',
          tableInner: '#E0F2FE',
          activeChairFill: '#0284C7',
          activeChairStroke: '#0369A1',
          textPrimary: '#0C4A6E',
          badgeBg: '#0284C7',
          badgeText: '#FFFFFF',
        }
      : {
          tableFill: '#F0FDFA',
          tableStroke: '#0F4C5C',
          tableInner: '#CCFBF1',
          activeChairFill: '#0F4C5C',
          activeChairStroke: '#0B3946',
          textPrimary: '#0F4C5C',
          badgeBg: '#0F4C5C',
          badgeText: '#FFFFFF',
        };

  const dimensionsClass =
    size === 'sm'
      ? 'w-28 h-20'
      : size === 'lg'
      ? 'w-44 h-32'
      : 'w-36 h-26';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${dimensionsClass} ${className}`}
    >
      <svg
        viewBox="0 0 160 120"
        className="w-full h-full drop-shadow-xs overflow-visible"
      >
        {/* 1. Render Chairs Around the Table */}
        {chairs.map((chair, index) => {
          const isSeatOccupied = index < safeGuests;
          return (
            <g
              key={index}
              transform={`translate(${chair.x}, ${chair.y}) rotate(${chair.rotation})`}
              className="transition-all duration-300"
            >
              {/* Chair Backrest Curve */}
              <rect
                x="-10"
                y="-6"
                width="20"
                height="4"
                rx="2"
                fill={isSeatOccupied ? palette.activeChairStroke : '#CBD5E1'}
              />
              {/* Chair Seat Cushion */}
              <rect
                x="-9"
                y="-1"
                width="18"
                height="8"
                rx="3"
                fill={isSeatOccupied ? palette.activeChairFill : '#F1F5F9'}
                stroke={isSeatOccupied ? palette.activeChairStroke : '#94A3B8'}
                strokeWidth="1.5"
              />
              {/* Active Guest Head/Shoulder Indicator Dot */}
              {isSeatOccupied && (
                <circle
                  cx="0"
                  cy="3"
                  r="2.2"
                  fill="#FFFFFF"
                  fillOpacity="0.9"
                />
              )}
            </g>
          );
        })}

        {/* 2. Render Realistic Tabletop */}
        {totalChairsToRender <= 2 ? (
          /* Round Bistro Tabletop for 1-2 guests */
          <g className="transition-all duration-300">
            <circle
              cx="80"
              cy="60"
              r="34"
              fill={palette.tableFill}
              stroke={palette.tableStroke}
              strokeWidth="3"
            />
            <circle
              cx="80"
              cy="60"
              r="27"
              fill={palette.tableInner}
              stroke={palette.tableStroke}
              strokeWidth="1"
              strokeDasharray="3 2"
              opacity="0.65"
            />
          </g>
        ) : (
          /* Rounded Architectural Rectangular / Square Tabletop */
          <g className="transition-all duration-300">
            <rect
              x={isWideTable ? 30 : 40}
              y="26"
              width={isWideTable ? 100 : 80}
              height="68"
              rx="16"
              fill={palette.tableFill}
              stroke={palette.tableStroke}
              strokeWidth="3"
            />
            <rect
              x={isWideTable ? 36 : 46}
              y="32"
              width={isWideTable ? 88 : 68}
              height="56"
              rx="12"
              fill={palette.tableInner}
              stroke={palette.tableStroke}
              strokeWidth="1"
              strokeDasharray="3 2"
              opacity="0.6"
            />
          </g>
        )}

        {/* 3. Render Place Settings (Plates) on the Tabletop for Active Guests */}
        {chairs.slice(0, safeGuests).map((chair, idx) => (
          <circle
            key={`plate-${idx}`}
            cx={chair.plateX}
            cy={chair.plateY}
            r="4.2"
            fill="#FFFFFF"
            stroke={palette.tableStroke}
            strokeWidth="1.3"
            className="transition-all duration-300"
          />
        ))}

        {/* 4. Center Table Emblem & Table Number */}
        <rect
          x="60"
          y="47"
          width="40"
          height="26"
          rx="8"
          fill={palette.badgeBg}
        />
        <text
          x="80"
          y="64"
          textAnchor="middle"
          fill={palette.badgeText}
          fontSize="12"
          fontWeight="900"
          fontFamily="monospace"
        >
          {tableNumber}
        </text>
      </svg>
    </div>
  );
};

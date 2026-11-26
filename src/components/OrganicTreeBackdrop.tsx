import React from 'react';
import { OrganicTreeGeometry } from '../lib/layout';
import { ThemePalette } from '../lib/themes';

interface OrganicTreeBackdropProps {
  organic: OrganicTreeGeometry;
  theme: ThemePalette;
  familyTitle: string;
  familySubtitle: string;
  canvasWidth: number;
  canvasHeight: number;
  spotlightBranchIds?: Set<string> | null;
}

export const OrganicTreeBackdrop: React.FC<OrganicTreeBackdropProps> = ({
  organic,
  theme,
  familyTitle,
  familySubtitle,
  canvasWidth,
  canvasHeight,
  spotlightBranchIds = null,
}) => {
  const uid = `org-${theme.id}-${canvasWidth}`;
  const isBotanical = theme.id === 'botanical';
  const skyTop = isBotanical ? '#B8E4F7' : theme.canvasBg;
  const skyMid = isBotanical ? '#E0F4FC' : theme.canvasBg;
  const skyBot = isBotanical ? '#F4FBFE' : theme.canvasBg;

  const archText = familySubtitle.trim()
    ? `${familyTitle}  •  ${familySubtitle}`
    : familyTitle;

  const renderCornerFiligree = (x: number, y: number, sx: number, sy: number, key: string) => (
    <g key={key} transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}>
      <path
        d="M 0 0 L 115 0 M 0 0 L 0 115"
        stroke="#D4AE3A"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M 10 10 L 82 10 M 10 10 L 10 82"
        stroke="#E4C662"
        strokeWidth="1.6"
        fill="none"
      />
      <path
        d="M 8 8 Q 28 8 28 28 Q 8 28 8 8 Z"
        fill="#D4AE3A"
        opacity="0.88"
      />
      <circle cx="44" cy="10" r="3.2" fill="#D4AE3A" />
      <circle cx="10" cy="44" r="3.2" fill="#D4AE3A" />
      <path
        d="M 28 28 Q 48 16 64 24 Q 44 36 28 28 Z"
        fill="#DFBF55"
        opacity="0.7"
      />
      <path
        d="M 28 28 Q 16 48 24 64 Q 36 44 28 28 Z"
        fill="#DFBF55"
        opacity="0.7"
      />
    </g>
  );

  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="52%" stopColor={skyMid} />
          <stop offset="85%" stopColor={skyBot} />
          <stop offset="100%" stopColor={skyBot} />
        </linearGradient>

        <linearGradient id={`${uid}-meadow-back`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9ED64F" />
          <stop offset="100%" stopColor="#5FA629" />
        </linearGradient>

        <linearGradient id={`${uid}-meadow-front`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#88C93E" />
          <stop offset="55%" stopColor="#5CA226" />
          <stop offset="100%" stopColor="#3B7E1A" />
        </linearGradient>

        <linearGradient id={`${uid}-trunk`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#5E2311" />
          <stop offset="32%" stopColor={theme.trunkColor} />
          <stop offset="68%" stopColor={theme.trunkHighlight} />
          <stop offset="100%" stopColor="#5A2110" />
        </linearGradient>

        <path id={`${uid}-arch`} d={organic.archTextPath} fill="none" />
      </defs>

      {/* 1. Sunlit Sky Backdrop */}
      <rect x="0" y="0" width={canvasWidth} height={canvasHeight} fill={`url(#${uid}-sky)`} />

      {/* Subtle soft radiant glow behind tree crown */}
      <circle
        cx={organic.canopyCenterX}
        cy={organic.canopyCenterY}
        r={organic.canopyRadius * 1.02}
        fill="rgba(255, 255, 255, 0.34)"
      />

      {/* 2. Top Golden Ornamental Corner Filigree */}
      {renderCornerFiligree(18, 18, 1, 1, 'tl')}
      {renderCornerFiligree(canvasWidth - 18, 18, -1, 1, 'tr')}

      {/* 3. Top Calligraphic Header (Basmala + Arched Family Title) */}
      <text
        x={canvasWidth / 2}
        y="76"
        textAnchor="middle"
        fill="#4A2E1B"
        style={{
          fontFamily: '"Amiri", "Traditional Arabic", serif',
          fontSize: '36px',
          fontWeight: 700,
        }}
      >
        بسم الله الرحمن الرحيم
      </text>

      <text
        fill="#5A331C"
        style={{
          fontFamily: '"Amiri", "Traditional Arabic", serif',
          fontSize: '32px',
          fontWeight: 700,
        }}
      >
        <textPath
          href={`#${uid}-arch`}
          startOffset="50%"
          textAnchor="middle"
        >
          {archText}
        </textPath>
      </text>

      {/* 4. Distant Horizon Trees & Rolling Lush Green Meadow */}
      {organic.horizonTrees.map((ht, i) => (
        <g
          key={`ht-${i}`}
          transform={`translate(${ht.x}, ${ht.y}) scale(${ht.scale})`}
        >
          <rect x="-4" y="6" width="8" height="28" fill="#5C321C" rx="2" />
          <circle cx="-18" cy="4" r="19" fill="#3C8728" />
          <circle cx="16" cy="6" r="17" fill="#357A22" />
          <circle cx="0" cy="-10" r="23" fill="#4BA030" />
          <circle cx="-6" cy="-14" r="13" fill="#68BC3E" opacity="0.7" />
        </g>
      ))}

      <path d={organic.meadowHillBackPath} fill={`url(#${uid}-meadow-back)`} />
      <path d={organic.meadowHillFrontPath} fill={`url(#${uid}-meadow-front)`} />

      {/* Subtle sunlit grass texture strokes along lower meadow */}
      <g stroke="rgba(210, 245, 130, 0.28)" strokeWidth="2" strokeLinecap="round">
        {Array.from({ length: 34 }, (_, idx) => {
          const gx = 24 + (idx / 33) * (canvasWidth - 48);
          const gy = organic.meadowTopY + 62 + (idx % 4) * 28;
          return (
            <path
              key={`grass-${idx}`}
              d={`M ${gx} ${gy + 26} Q ${gx + (idx % 2 ? 6 : -6)} ${gy + 10}, ${gx + (idx % 2 ? 10 : -10)} ${gy}`}
              fill="none"
            />
          );
        })}
      </g>

      {/* 5. Tapered Sculpted Mahogany Boughs & Forking Twigs */}
      <g>
        {organic.taperedBranches.map((br) => {
          const isLit =
            !spotlightBranchIds ||
            (br.childId
              ? spotlightBranchIds.has(`e-${br.parentId}-${br.childId}`)
              : false);
          return (
            <path
              key={br.id}
              d={br.path}
              fill={
                spotlightBranchIds && isLit ? '#D49A2A' : theme.trunkColor
              }
              opacity={spotlightBranchIds && !isLit ? 0.24 : 0.96}
            />
          );
        })}
      </g>

      {/* 6. Thick Sculpted Mahogany Main Trunk */}
      <path d={organic.trunkPath} fill={`url(#${uid}-trunk)`} />
      <path
        d={organic.trunkHighlightPath}
        fill={theme.trunkHighlight}
        opacity="0.28"
      />

      {/* Bottom Golden Ornamental Corner Filigree (above meadow) */}
      {renderCornerFiligree(18, canvasHeight - 18, 1, -1, 'bl')}
      {renderCornerFiligree(canvasWidth - 18, canvasHeight - 18, -1, -1, 'br')}

      {/* 7. Classic Botanical Color Legend (Bottom-Right above Meadow) */}
      <g
        transform={`translate(${canvasWidth - 52}, ${organic.meadowTopY - 120})`}
        direction="rtl"
        style={{
          fontFamily: '"IBM Plex Sans Arabic", sans-serif',
          fontSize: '14px',
          fontWeight: 600,
        }}
      >
        <g transform="translate(0, 0)">
          <polygon points="-24,0 -15,-9 15,-9 24,0 15,9 -15,9" fill="#ECAD2D" stroke="#B97814" strokeWidth="1.2" transform="translate(-14, 0) scale(0.75)" />
          <text x="-42" y="5" fill="#2E3D22" textAnchor="start">الأجداد / الزوجات</text>
        </g>
        <g transform="translate(0, 28)">
          <ellipse cx="-14" cy="0" rx="18" ry="8" fill="#DCE02C" stroke="#8E9C18" strokeWidth="1.2" />
          <text x="-42" y="5" fill="#2E3D22" textAnchor="start">الأبناء</text>
        </g>
        <g transform="translate(0, 56)">
          <path d="M -32 0 Q -20 -11 -4 -8 Q 4 0 -4 8 Q -20 11 -32 0 Z" fill="#72B92A" stroke="#448215" strokeWidth="1.2" />
          <text x="-42" y="5" fill="#2E3D22" textAnchor="start">الأحفاد</text>
        </g>
        <g transform="translate(0, 84)">
          <path d="M -32 0 Q -20 -11 -4 -8 Q 4 0 -4 8 Q -20 11 -32 0 Z" fill="#DFC580" stroke="#AE8D3E" strokeWidth="1.2" />
          <text x="-42" y="5" fill="#2E3D22" textAnchor="start">أبناء الأحفاد</text>
        </g>
      </g>
    </g>
  );
};

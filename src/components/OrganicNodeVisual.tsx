import React from 'react';
import { OrganicNodeShape } from '../lib/layout';

interface OrganicNodeVisualProps {
  shape: OrganicNodeShape;
  width: number;
  height: number;
  isFemale: boolean;
  angle?: number;
  isSelected?: boolean;
}

/**
 * Renders the authentic hand-shaded botanical leaf or golden-lime oval SVG backdrop
 * behind a node's horizontal Arabic text in 'organic' real-tree mode.
 */
export const OrganicNodeVisual: React.FC<OrganicNodeVisualProps> = ({
  shape,
  width,
  height,
  isFemale,
  angle = 0,
  isSelected = false,
}) => {
  if (shape === 'trunk') return null;

  if (shape === 'oval') {
    const fillTop = isFemale ? '#EAE94C' : '#DCE02C';
    const fillBot = isFemale ? '#D6D428' : '#C8CE1C';
    const stroke = isSelected ? '#7A331C' : '#8A9816';
    return (
      <svg
        className="organic-node-svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
      >
        <ellipse
          cx={width / 2}
          cy={height / 2}
          rx={width / 2 - 2}
          ry={height / 2 - 2}
          fill={fillTop}
          stroke={stroke}
          strokeWidth={isSelected ? 2.6 : 1.6}
        />
        <path
          d={`M ${width * 0.14} ${height * 0.56} Q ${width * 0.5} ${height * 0.94}, ${width * 0.86} ${height * 0.56} Q ${width * 0.5} ${height * 0.78}, ${width * 0.14} ${height * 0.56} Z`}
          fill={fillBot}
          opacity="0.55"
        />
      </svg>
    );
  }

  // Pointed almond/olive botanical leaf (two-tone shaded upper/lower half + delicate midrib!)
  const isGold = shape === 'gold-leaf';
  const topColor = isGold ? '#ECDA9C' : isFemale ? '#95D242' : '#7BC42C';
  const botColor = isGold ? '#D2B160' : isFemale ? '#70B026' : '#589D1B';
  const stroke = isSelected
    ? '#7A331C'
    : isGold
    ? '#A68536'
    : '#437F14';

  const w = width;
  const h = height;
  const midY = h / 2;

  const fullLeaf = `M 3 ${midY} Q ${w * 0.25} 2, ${w * 0.58} 4 Q ${w * 0.87} 8, ${w - 3} ${midY} Q ${w * 0.87} ${h - 8}, ${w * 0.58} ${h - 4} Q ${w * 0.25} ${h - 2}, 3 ${midY} Z`;
  const lowerHalf = `M 4 ${midY} Q ${w * 0.5} ${midY + 2}, ${w - 4} ${midY} Q ${w * 0.87} ${h - 8}, ${w * 0.58} ${h - 4} Q ${w * 0.25} ${h - 2}, 4 ${midY} Z`;

  return (
    <svg
      className="organic-node-svg"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      style={{ transform: `rotate(${angle.toFixed(1)}deg)` }}
    >
      <path
        d={fullLeaf}
        fill={topColor}
        stroke={stroke}
        strokeWidth={isSelected ? 2.6 : 1.5}
      />
      <path d={lowerHalf} fill={botColor} opacity="0.72" />
      <path
        d={`M 10 ${midY} Q ${w * 0.5} ${midY + 1.5}, ${w - 10} ${midY}`}
        fill="none"
        stroke="rgba(255, 255, 255, 0.34)"
        strokeWidth="1.2"
      />
    </svg>
  );
};

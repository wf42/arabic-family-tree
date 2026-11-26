import { FamilyTreeState } from '../types/family';
import {
  computeTreeLayout,
  getDisplayName,
  LayoutCrossArc,
  LayoutNode,
  LayoutSpouse,
  OrganicTreeGeometry,
} from './layout';
import { getGenerationStyle, THEMES, ThemePalette } from './themes';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCornerMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  theme: ThemePalette
) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(14, 0);
  ctx.lineTo(0, 14);
  ctx.lineTo(-14, 0);
  ctx.closePath();
  ctx.fillStyle = theme.canvasBg;
  ctx.fill();
  ctx.strokeStyle = theme.frameOuter;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(8, 0);
  ctx.lineTo(0, 8);
  ctx.lineTo(-8, 0);
  ctx.closePath();
  ctx.fillStyle = theme.frameInner;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = theme.canvasBg;
  ctx.fill();

  ctx.restore();
}

function drawSubtlePattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: ThemePalette
) {
  ctx.save();
  ctx.strokeStyle = theme.canvasPattern;
  ctx.lineWidth = 1;
  const step = 48;
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 5, y);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawOrnamentalFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  m: number,
  theme: ThemePalette
) {
  ctx.save();
  roundRectPath(ctx, m, m, w - m * 2, h - m * 2, 16);
  ctx.strokeStyle = theme.frameOuter;
  ctx.lineWidth = 3;
  ctx.stroke();

  const m2 = m + 10;
  roundRectPath(ctx, m2, m2, w - m2 * 2, h - m2 * 2, 11);
  ctx.strokeStyle = theme.frameInner;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  drawCornerMedallion(ctx, m + 5, m + 5, theme);
  drawCornerMedallion(ctx, w - m - 5, m + 5, theme);
  drawCornerMedallion(ctx, m + 5, h - m - 5, theme);
  drawCornerMedallion(ctx, w - m - 5, h - m - 5, theme);
  ctx.restore();
}

function drawHeaderCrest(
  ctx: CanvasRenderingContext2D,
  w: number,
  frameMargin: number,
  title: string,
  subtitle: string,
  theme: ThemePalette
) {
  const centerX = w / 2;
  const bannerW = Math.min(w - frameMargin * 2 - 120, Math.max(440, title.length * 20 + 160));
  const bannerH = subtitle.trim() ? 98 : 74;
  const bannerX = centerX - bannerW / 2;
  const bannerY = frameMargin + 28;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 25, 20, 0.14)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, bannerX, bannerY, bannerW, bannerH, 16);
  ctx.fillStyle = theme.crestBg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, bannerX, bannerY, bannerW, bannerH, 16);
  ctx.strokeStyle = theme.crestBorder;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  roundRectPath(ctx, bannerX + 6, bannerY + 6, bannerW - 12, bannerH - 12, 11);
  ctx.strokeStyle = theme.frameAccent;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  const midY = bannerY + bannerH / 2;
  for (const dx of [bannerX + 24, bannerX + bannerW - 24]) {
    ctx.beginPath();
    ctx.moveTo(dx, midY - 6);
    ctx.lineTo(dx + 6, midY);
    ctx.lineTo(dx, midY + 6);
    ctx.lineTo(dx - 6, midY);
    ctx.closePath();
    ctx.fillStyle = theme.crestBorder;
    ctx.fill();
  }

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.crestTitle;
  ctx.font = '700 32px "Amiri", "Traditional Arabic", serif';
  ctx.fillText(title, centerX, subtitle.trim() ? bannerY + 38 : bannerY + bannerH / 2 + 2, bannerW - 76);

  if (subtitle.trim()) {
    ctx.fillStyle = theme.crestSubtitle;
    ctx.font = '500 15px "IBM Plex Sans Arabic", "Tahoma", sans-serif';
    ctx.fillText(subtitle, centerX, bannerY + 73, bannerW - 84);
  }
  ctx.restore();
}

function drawGoldFiligreeCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sx: number,
  sy: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = '#D4AE3A';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(115, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 115);
  ctx.stroke();

  ctx.strokeStyle = '#E4C662';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(10, 10);
  ctx.lineTo(82, 10);
  ctx.moveTo(10, 10);
  ctx.lineTo(10, 82);
  ctx.stroke();

  ctx.fillStyle = '#D4AE3A';
  ctx.fill(new Path2D('M 8 8 Q 28 8 28 28 Q 8 28 8 8 Z'));
  ctx.beginPath();
  ctx.arc(44, 10, 3.2, 0, Math.PI * 2);
  ctx.arc(10, 44, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOrganicPosterBackdrop(
  ctx: CanvasRenderingContext2D,
  organic: OrganicTreeGeometry,
  theme: ThemePalette,
  title: string,
  subtitle: string,
  w: number,
  h: number
) {
  const isBotanical = theme.id === 'botanical';
  // 1. Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (isBotanical) {
    skyGrad.addColorStop(0, '#B8E4F7');
    skyGrad.addColorStop(0.52, '#E0F4FC');
    skyGrad.addColorStop(0.85, '#F4FBFE');
    skyGrad.addColorStop(1, '#F4FBFE');
  } else {
    skyGrad.addColorStop(0, theme.canvasBg);
    skyGrad.addColorStop(1, theme.canvasBg);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle sunlit halo behind crown
  ctx.save();
  ctx.beginPath();
  ctx.arc(organic.canopyCenterX, organic.canopyCenterY, organic.canopyRadius * 1.02, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fill();
  ctx.restore();

  // 2. Top Gold corner filigree
  drawGoldFiligreeCorner(ctx, 18, 18, 1, 1);
  drawGoldFiligreeCorner(ctx, w - 18, 18, -1, 1);

  // 3. Top Basmala & Title
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#4A2E1B';
  ctx.font = '700 36px "Amiri", "Traditional Arabic", serif';
  ctx.fillText('بسم الله الرحمن الرحيم', w / 2, 68);

  const archText = subtitle.trim() ? `${title}  •  ${subtitle}` : title;
  ctx.fillStyle = '#5A331C';
  ctx.font = '700 32px "Amiri", "Traditional Arabic", serif';
  ctx.fillText(archText, w / 2, 128, w - 140);
  ctx.restore();

  // 4. Horizon trees
  for (const ht of organic.horizonTrees) {
    ctx.save();
    ctx.translate(ht.x, ht.y);
    ctx.scale(ht.scale, ht.scale);
    ctx.fillStyle = '#5C321C';
    ctx.fillRect(-4, 6, 8, 28);
    ctx.fillStyle = '#3C8728';
    ctx.beginPath();
    ctx.arc(-18, 4, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#357A22';
    ctx.beginPath();
    ctx.arc(16, 6, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4BA030';
    ctx.beginPath();
    ctx.arc(0, -10, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Rolling green meadow hills
  const backGrad = ctx.createLinearGradient(0, organic.meadowTopY - 20, 0, h);
  backGrad.addColorStop(0, '#9ED64F');
  backGrad.addColorStop(1, '#5FA629');
  ctx.fillStyle = backGrad;
  ctx.fill(new Path2D(organic.meadowHillBackPath));

  const frontGrad = ctx.createLinearGradient(0, organic.meadowTopY + 10, 0, h);
  frontGrad.addColorStop(0, '#88C93E');
  frontGrad.addColorStop(0.55, '#5CA226');
  frontGrad.addColorStop(1, '#3B7E1A');
  ctx.fillStyle = frontGrad;
  ctx.fill(new Path2D(organic.meadowHillFrontPath));

  // 5. Tapered wooden branches
  ctx.save();
  ctx.fillStyle = theme.trunkColor;
  for (const br of organic.taperedBranches) {
    ctx.fill(new Path2D(br.path));
  }
  ctx.restore();

  // 6. Sculpted mahogany trunk
  const trunkGrad = ctx.createLinearGradient(
    organic.canopyCenterX - 130,
    0,
    organic.canopyCenterX + 130,
    0
  );
  trunkGrad.addColorStop(0, '#5E2311');
  trunkGrad.addColorStop(0.32, theme.trunkColor);
  trunkGrad.addColorStop(0.68, theme.trunkHighlight);
  trunkGrad.addColorStop(1, '#5A2110');
  ctx.fillStyle = trunkGrad;
  ctx.fill(new Path2D(organic.trunkPath));

  ctx.save();
  ctx.fillStyle = theme.trunkHighlight;
  ctx.globalAlpha = 0.28;
  ctx.fill(new Path2D(organic.trunkHighlightPath));
  ctx.restore();

  // Bottom gold corner filigree (above meadow)
  drawGoldFiligreeCorner(ctx, 18, h - 18, 1, -1);
  drawGoldFiligreeCorner(ctx, w - 18, h - 18, -1, -1);

  // 7. Botanical color legend (bottom-right above meadow)
  ctx.save();
  const lx = w - 52;
  const ly = organic.meadowTopY - 120;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '600 14px "IBM Plex Sans Arabic", "Tahoma", sans-serif';
  const legendItems = [
    { label: 'الأجداد / الزوجات', fill: '#ECAD2D', stroke: '#B97814' },
    { label: 'الأبناء', fill: '#DCE02C', stroke: '#8E9C18' },
    { label: 'الأحفاد', fill: '#72B92A', stroke: '#448215' },
    { label: 'أبناء الأحفاد', fill: '#DFC580', stroke: '#AE8D3E' },
  ];
  legendItems.forEach((item, i) => {
    const iy = ly + i * 28;
    ctx.beginPath();
    ctx.ellipse(lx - 14, iy, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = item.fill;
    ctx.fill();
    ctx.strokeStyle = item.stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#2E3D22';
    ctx.fillText(item.label, lx - 38, iy + 1);
  });
  ctx.restore();
}

function drawOrganicNode(
  ctx: CanvasRenderingContext2D,
  node: LayoutNode,
  displayName: string
) {
  const { x, y, width: w, height: h, person, organicShape, leafAngle = 0, crossMarriageBadges } = node;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const isFemale = person.gender === 'female';

  if (organicShape === 'trunk') {
    // Bold stacked white Arabic words directly on the mahogany trunk!
    const words = displayName.split(/\s+/).filter(Boolean);
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(35, 10, 4, 0.55)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.font = '700 36px "Amiri", "IBM Plex Sans Arabic", serif';
    const lineH = 44;
    const startY = cy - ((words.length - 1) * lineH) / 2;
    words.forEach((word, i) => {
      ctx.fillText(word, cx, startY + i * lineH, w + 40);
    });
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.shadowColor = 'rgba(25, 45, 12, 0.22)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  if (organicShape === 'oval') {
    ctx.beginPath();
    ctx.ellipse(cx, cy, w / 2 - 2, h / 2 - 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = isFemale ? '#EAE94C' : '#DCE02C';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#8A9816';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    // Pointed two-tone shaded leaf rotated gently while text remains horizontal!
    const isGold = organicShape === 'gold-leaf';
    const topColor = isGold ? '#ECDA9C' : isFemale ? '#95D242' : '#7BC42C';
    const botColor = isGold ? '#D2B160' : isFemale ? '#70B026' : '#589D1B';
    const stroke = isGold ? '#A68536' : '#437F14';

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((leafAngle * Math.PI) / 180);
    ctx.translate(-w / 2, -h / 2);

    const midY = h / 2;
    const fullLeaf = new Path2D(
      `M 3 ${midY} Q ${w * 0.25} 2, ${w * 0.58} 4 Q ${w * 0.87} 8, ${w - 3} ${midY} Q ${w * 0.87} ${h - 8}, ${w * 0.58} ${h - 4} Q ${w * 0.25} ${h - 2}, 3 ${midY} Z`
    );
    const lowerHalf = new Path2D(
      `M 4 ${midY} Q ${w * 0.5} ${midY + 2}, ${w - 4} ${midY} Q ${w * 0.87} ${h - 8}, ${w * 0.58} ${h - 4} Q ${w * 0.25} ${h - 2}, 4 ${midY} Z`
    );

    ctx.fillStyle = topColor;
    ctx.fill(fullLeaf);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = botColor;
    ctx.globalAlpha = 0.72;
    ctx.fill(lowerHalf);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke(fullLeaf);
    ctx.restore();
  }
  ctx.restore();

  // Horizontal legible Arabic text centered inside leaf/oval
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hasSub =
    person.isDeceased || Boolean(person.note) || crossMarriageBadges.length > 0;
  ctx.fillStyle = '#172909';
  ctx.font = '700 15px "IBM Plex Sans Arabic", "Tahoma", sans-serif';
  ctx.fillText(displayName, cx, hasSub ? cy - 6 : cy + 1, w - 18);

  if (hasSub) {
    const subText = [
      person.note,
      ...crossMarriageBadges,
      person.isDeceased ? (isFemale ? 'رحمها الله' : 'رحمه الله') : null,
    ]
      .filter(Boolean)
      .join(' • ');
    ctx.fillStyle = '#2B4212';
    ctx.font = '600 9.5px "IBM Plex Sans Arabic", "Tahoma", sans-serif';
    ctx.fillText(subText, cx, cy + 11, w - 16);
  }
  ctx.restore();
}

function drawCrossArc(ctx: CanvasRenderingContext2D, arc: LayoutCrossArc, theme: ThemePalette) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(arc.x1, arc.y1);
  ctx.bezierCurveTo(arc.cx1, arc.cy1, arc.cx2, arc.cy2, arc.x2, arc.y2);
  ctx.strokeStyle = theme.marriageColor;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([7, 4]);
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.canvasBg;
  ctx.beginPath();
  ctx.arc(arc.midX, arc.midY, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = theme.marriageColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(arc.midX - 3.5, arc.midY, 4.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(arc.midX + 3.5, arc.midY, 4.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPersonCard(
  ctx: CanvasRenderingContext2D,
  node: LayoutNode,
  displayName: string,
  theme: ThemePalette
) {
  if (node.organicShape) {
    drawOrganicNode(ctx, node, displayName);
    return;
  }

  const gen = getGenerationStyle(theme, node.depth);
  const { x, y, width, height, person, depth, crossMarriageBadges, motherLabel } = node;
  const isRoot = depth === 0;
  const isFemale = person.gender === 'female';
  const fillBg = !isRoot && isFemale ? theme.femaleCardTint : gen.bg;
  const barColor = isRoot ? gen.accentBar : isFemale ? theme.femaleAccent : theme.maleAccent;

  ctx.save();
  ctx.shadowColor = isRoot ? 'rgba(10, 30, 22, 0.24)' : 'rgba(15, 25, 20, 0.09)';
  ctx.shadowBlur = isRoot ? 14 : 8;
  ctx.shadowOffsetY = isRoot ? 5 : 3;
  roundRectPath(ctx, x, y, width, height, isRoot ? 14 : 10);
  ctx.fillStyle = fillBg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, width, height, isRoot ? 14 : 10);
  ctx.strokeStyle = isRoot ? gen.border : isFemale ? theme.femaleAccent : gen.border;
  ctx.lineWidth = isRoot ? 2.4 : 1.5;
  ctx.stroke();

  ctx.save();
  roundRectPath(ctx, x, y, width, height, isRoot ? 14 : 10);
  ctx.clip();
  ctx.fillStyle = barColor;
  ctx.fillRect(x + width - (isRoot ? 7 : 5), y, isRoot ? 7 : 5, height);
  ctx.restore();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const subParts: string[] = [];
  if (person.note) subParts.push(person.note);
  if (motherLabel) subParts.push(motherLabel);
  if (person.isDeceased) subParts.push(isFemale ? 'رحمها الله' : 'رحمه الله');
  const hasSub = subParts.length > 0;
  const hasCross = crossMarriageBadges.length > 0;

  const centerX = x + (width - 4) / 2;
  let nameY = y + height / 2 + 1;
  if (hasSub && hasCross) {
    nameY = y + height * 0.26;
  } else if (hasSub || hasCross) {
    nameY = y + height * 0.34;
  }

  ctx.fillStyle = gen.text;
  ctx.font = isRoot
    ? '700 20px "Amiri", "IBM Plex Sans Arabic", serif'
    : '600 14.5px "IBM Plex Sans Arabic", "Tahoma", sans-serif';
  ctx.fillText(displayName, centerX, nameY, width - 22);

  if (hasSub) {
    ctx.fillStyle = gen.subtext;
    ctx.font = '500 10.5px "IBM Plex Sans Arabic", "Tahoma", sans-serif';
    ctx.fillText(
      subParts.join(' • '),
      centerX,
      hasCross ? y + height * 0.53 : y + height * 0.72,
      width - 20
    );
  }

  if (hasCross) {
    const pillText = crossMarriageBadges.join(' • ');
    const pillW = Math.min(width - 18, Math.max(66, pillText.length * 6.4 + 20));
    const pillH = 18;
    const pillX = centerX - pillW / 2;
    const pillY = y + height - pillH - 6;

    roundRectPath(ctx, pillX, pillY, pillW, pillH, 9);
    ctx.fillStyle = isRoot ? 'rgba(201, 158, 76, 0.25)' : theme.spouseBg;
    ctx.fill();
    ctx.strokeStyle = theme.marriageColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = isRoot ? theme.crestSubtitle : theme.marriageColor;
    ctx.font = '600 10px "IBM Plex Sans Arabic", "Tahoma", sans-serif';
    ctx.fillText(pillText, centerX, pillY + pillH / 2 + 0.5, pillW - 8);
  }

  ctx.restore();
}

function drawSpouseCard(
  ctx: CanvasRenderingContext2D,
  sp: LayoutSpouse,
  displayName: string,
  theme: ThemePalette
) {
  const { x, y, width, height, spouse } = sp;
  const isFemale = spouse.gender === 'female';

  ctx.save();
  ctx.shadowColor = 'rgba(15, 25, 20, 0.08)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 2;
  roundRectPath(ctx, x, y, width, height, sp.isOrganicCollar ? 14 : 10);
  ctx.fillStyle = theme.spouseBg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, width, height, sp.isOrganicCollar ? 14 : 10);
  if (!sp.isOrganicCollar) ctx.setLineDash([5, 3]);
  ctx.strokeStyle = theme.spouseBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const hasSub = spouse.isDeceased || Boolean(spouse.note);
  ctx.fillStyle = theme.spouseText;
  ctx.font = '600 12.5px "IBM Plex Sans Arabic", "Tahoma", sans-serif';
  ctx.fillText(displayName, x + width / 2, hasSub ? y + height * 0.38 : y + height / 2 + 1, width - 12);

  if (hasSub) {
    const parts: string[] = [];
    if (spouse.note) parts.push(spouse.note);
    if (spouse.isDeceased) parts.push(isFemale ? 'رحمها الله' : 'رحمه الله');
    ctx.fillStyle = theme.deceasedText;
    ctx.font = '500 10px "IBM Plex Sans Arabic", "Tahoma", sans-serif';
    ctx.fillText(parts.join(' • '), x + width / 2, y + height * 0.74, width - 12);
  }
  ctx.restore();
}

function drawFooterLegend(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frameMargin: number,
  totalMembers: number,
  hasCrossMarriages: boolean,
  theme: ThemePalette
) {
  const y = h - frameMargin - 28;
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  ctx.font = '500 13.5px "IBM Plex Sans Arabic", "Tahoma", sans-serif';

  ctx.textAlign = 'left';
  ctx.fillStyle = theme.generations[1].subtext;
  ctx.fillText(`إجمالي الأفراد: ${totalMembers}`, frameMargin + 32, y);

  const items = [
    { label: 'ذكور', color: theme.maleAccent },
    { label: 'إناث', color: theme.femaleAccent },
    { label: 'الأزواج', color: theme.spouseBorder },
    ...(hasCrossMarriages ? [{ label: 'زواج أقارب', color: theme.marriageColor }] : []),
  ];
  let cursorX = w - frameMargin - 32;
  ctx.textAlign = 'right';
  for (const item of items) {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(cursorX - 6, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    cursorX -= 18;

    ctx.fillStyle = theme.generations[1].subtext;
    ctx.fillText(item.label, cursorX, y);
    cursorX -= ctx.measureText(item.label).width + 26;
  }
  ctx.restore();
}

export async function exportTreeToPng(state: FamilyTreeState): Promise<string> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const theme = THEMES[state.theme];
  const layout = computeTreeLayout(
    state.root,
    state.layoutMode,
    state.nameMode,
    state.crossMarriages
  );

  const maxDim = 10000;
  const maxArea = 42_000_000;
  let scale = 2.5;
  if (layout.width * scale > maxDim) scale = maxDim / layout.width;
  if (layout.height * scale > maxDim) scale = Math.min(scale, maxDim / layout.height);
  if (layout.width * layout.height * scale * scale > maxArea) {
    scale = Math.min(scale, Math.sqrt(maxArea / (layout.width * layout.height)));
  }
  scale = Math.max(1.25, Math.min(3, scale));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(layout.width * scale);
  canvas.height = Math.round(layout.height * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر تهيئة محرك رسم الصورة');

  ctx.scale(scale, scale);

  if (layout.organicTree) {
    // Classic Radial Organic Tree Poster export
    drawOrganicPosterBackdrop(
      ctx,
      layout.organicTree,
      theme,
      state.familyTitle || 'شجرة العائلة',
      state.familySubtitle || '',
      layout.width,
      layout.height
    );
  } else {
    // Manuscript Heritage Diagram export
    ctx.fillStyle = theme.canvasBg;
    ctx.fillRect(0, 0, layout.width, layout.height);
    drawSubtlePattern(ctx, layout.width, layout.height, theme);
    drawOrnamentalFrame(ctx, layout.width, layout.height, layout.frameMargin, theme);
    drawHeaderCrest(
      ctx,
      layout.width,
      layout.frameMargin,
      state.familyTitle || 'شجرة العائلة',
      state.familySubtitle || '',
      theme
    );

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const edge of layout.edges) {
      ctx.beginPath();
      ctx.moveTo(edge.x1, edge.y1);
      if (edge.kind === 'spine') {
        ctx.lineTo(edge.x2, edge.y2);
      } else {
        ctx.bezierCurveTo(edge.cx1, edge.cy1, edge.cx2, edge.cy2, edge.x2, edge.y2);
      }
      if (edge.kind === 'marriage') {
        ctx.strokeStyle = theme.marriageColor;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        const mx = (edge.x1 + edge.x2) / 2;
        const my = (edge.y1 + edge.y2) / 2;
        ctx.beginPath();
        ctx.arc(mx, my, 4, 0, Math.PI * 2);
        ctx.fillStyle = theme.marriageColor;
        ctx.fill();
      } else {
        ctx.strokeStyle = theme.edgeColor;
        ctx.lineWidth = edge.strokeWidth ?? (edge.kind === 'twig' ? 1.8 : 2.1);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Cards / Leaves / Trunk Founder text
  for (const node of layout.nodes) {
    drawPersonCard(ctx, node, getDisplayName(node.person, state.nameMode), theme);
    for (const sp of node.spouses) {
      drawSpouseCard(ctx, sp, getDisplayName(sp.spouse, state.nameMode), theme);
    }
  }

  // Cross-marriage golden arcs
  if (state.showCrossMarriageLines) {
    for (const arc of layout.crossArcs) {
      drawCrossArc(ctx, arc, theme);
    }
  }

  if (!layout.organicTree) {
    drawFooterLegend(
      ctx,
      layout.width,
      layout.height,
      layout.frameMargin,
      layout.totalMembers,
      layout.crossArcs.length > 0,
      theme
    );
  }

  const safeName = (state.familyTitle || 'شجرة-العائلة')
    .replace(/[\\/:*?"<>|]+/g, '')
    .trim()
    .replace(/\s+/g, '-');
  const filename = `${safeName || 'family-tree'}.png`;

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return filename;
}

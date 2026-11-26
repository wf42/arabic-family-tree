import { FamilyTreeState } from '../types/family';
import { computeTreeLayout, getDisplayName } from './layout';
import { getGenerationStyle, THEMES } from './themes';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function makeSafeFilename(title: string, ext: string): string {
  const clean = (title || 'شجرة-العائلة')
    .replace(/[\\/:*?"<>|]+/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return `${clean || 'family-tree'}.${ext}`;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Generates a pure scalable vector SVG string of the entire family tree
 * (supports both Classic Manuscript Diagrams and Radial Organic Tree Poster!)
 */
export function buildTreeSvgString(state: FamilyTreeState): string {
  const theme = THEMES[state.theme];
  const layout = computeTreeLayout(
    state.root,
    state.layoutMode,
    state.nameMode,
    state.crossMarriages
  );
  const fm = layout.frameMargin;
  const title = state.familyTitle || 'شجرة العائلة';
  const subtitle = state.familySubtitle || '';

  const cardsSvg = layout.nodes
    .map((node) => {
      const displayName = escapeXml(getDisplayName(node.person, state.nameMode));
      const isFemale = node.person.gender === 'female';
      const cx = node.x + node.width / 2;
      const cy = node.y + node.height / 2;

      if (node.organicShape === 'trunk') {
        const words = getDisplayName(node.person, state.nameMode).split(/\s+/).filter(Boolean);
        const lineH = 34;
        const startY = cy - ((words.length - 1) * lineH) / 2;
        return `<g data-person-id="${escapeXml(node.person.id)}">
          ${words
            .map(
              (word, i) =>
                `<text x="${cx}" y="${startY + i * lineH}" text-anchor="middle" direction="rtl" fill="#FFFFFF" font-family="Amiri, Traditional Arabic, serif" font-size="27" font-weight="700">${escapeXml(word)}</text>`
            )
            .join('')}
        </g>`;
      }

      if (node.organicShape) {
        const w = node.width;
        const h = node.height;
        const hasSub =
          node.person.isDeceased ||
          Boolean(node.person.note) ||
          node.crossMarriageBadges.length > 0;
        const subText = [
          node.person.note,
          ...node.crossMarriageBadges,
          node.person.isDeceased ? (isFemale ? 'رحمها الله' : 'رحمه الله') : null,
        ]
          .filter(Boolean)
          .join(' • ');

        let shapeSvg = '';
        if (node.organicShape === 'oval') {
          shapeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 - 2}" ry="${h / 2 - 2}" fill="${
            isFemale ? '#EAE94C' : '#DCE02C'
          }" stroke="#8A9816" stroke-width="1.6" />`;
        } else {
          const isGold = node.organicShape === 'gold-leaf';
          const topColor = isGold ? '#ECDA9C' : isFemale ? '#95D242' : '#7BC42C';
          const botColor = isGold ? '#D2B160' : isFemale ? '#70B026' : '#589D1B';
          const stroke = isGold ? '#A68536' : '#437F14';
          const midY = h / 2;
          const fullLeaf = `M 3 ${midY} Q ${w * 0.25} 2, ${w * 0.58} 4 Q ${w * 0.87} 8, ${w - 3} ${midY} Q ${w * 0.87} ${h - 8}, ${w * 0.58} ${h - 4} Q ${w * 0.25} ${h - 2}, 3 ${midY} Z`;
          const lowerHalf = `M 4 ${midY} Q ${w * 0.5} ${midY + 2}, ${w - 4} ${midY} Q ${w * 0.87} ${h - 8}, ${w * 0.58} ${h - 4} Q ${w * 0.25} ${h - 2}, 4 ${midY} Z`;
          shapeSvg = `<g transform="translate(${cx}, ${cy}) rotate(${(node.leafAngle ?? 0).toFixed(1)}) translate(${-w / 2}, ${-h / 2})">
            <path d="${fullLeaf}" fill="${topColor}" stroke="${stroke}" stroke-width="1.5" />
            <path d="${lowerHalf}" fill="${botColor}" opacity="0.72" />
          </g>`;
        }

        const spousesSvg = node.spouses
          .map(
            (sp) =>
              `<rect x="${sp.x}" y="${sp.y}" width="${sp.width}" height="${sp.height}" rx="12" fill="${theme.spouseBg}" stroke="${theme.spouseBorder}" stroke-width="1.4" />
              <text x="${sp.x + sp.width / 2}" y="${sp.y + sp.height / 2 + 4}" text-anchor="middle" direction="rtl" fill="${theme.spouseText}" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="11.5" font-weight="600">${escapeXml(getDisplayName(sp.spouse, state.nameMode))}</text>`
          )
          .join('');

        return `<g data-person-id="${escapeXml(node.person.id)}">
          ${shapeSvg}
          <text x="${cx}" y="${hasSub ? cy - 2 : cy + 4}" text-anchor="middle" direction="rtl" fill="#172909" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="13.5" font-weight="700">${displayName}</text>
          ${hasSub ? `<text x="${cx}" y="${cy + 14}" text-anchor="middle" direction="rtl" fill="#2B4212" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="9.5" font-weight="600">${escapeXml(subText)}</text>` : ''}
        </g>${spousesSvg}`;
      }

      // Standard Heritage Card SVG
      const gen = getGenerationStyle(theme, node.depth);
      const isRoot = node.depth === 0;
      const bg = !isRoot && isFemale ? theme.femaleCardTint : gen.bg;
      const borderCol = isRoot ? gen.border : isFemale ? theme.femaleAccent : gen.border;
      const barCol = isRoot ? gen.accentBar : isFemale ? theme.femaleAccent : theme.maleAccent;
      const r = isRoot ? 14 : 10;
      const barW = isRoot ? 7 : 5;

      const subParts = [
        node.person.note,
        node.motherLabel,
        node.person.isDeceased ? (isFemale ? 'رحمها الله' : 'رحمه الله') : null,
      ].filter(Boolean) as string[];
      const hasSub = subParts.length > 0;
      const hasCross = node.crossMarriageBadges.length > 0;
      const textCx = node.x + (node.width - 4) / 2;
      let nameY = node.y + node.height / 2 + 5;
      if (hasSub && hasCross) nameY = node.y + node.height * 0.28 + 4;
      else if (hasSub || hasCross) nameY = node.y + node.height * 0.36 + 4;

      const clipId = `clip-${node.person.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
      let svg = `
        <g data-person-id="${escapeXml(node.person.id)}">
          <defs><clipPath id="${clipId}"><rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="${r}" /></clipPath></defs>
          <rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="${r}" fill="${bg}" stroke="${borderCol}" stroke-width="${isRoot ? 2.4 : 1.5}" />
          <rect x="${node.x + node.width - barW}" y="${node.y}" width="${barW}" height="${node.height}" fill="${barCol}" clip-path="url(#${clipId})" />
          <text x="${textCx}" y="${nameY}" text-anchor="middle" direction="rtl" fill="${gen.text}" font-family="${isRoot ? 'Amiri, serif' : 'IBM Plex Sans Arabic, Tahoma, sans-serif'}" font-size="${isRoot ? 20 : 14.5}" font-weight="${isRoot ? 700 : 600}">${displayName}</text>`;

      if (hasSub) {
        const subY = hasCross ? node.y + node.height * 0.54 + 3 : node.y + node.height * 0.74 + 3;
        svg += `<text x="${textCx}" y="${subY}" text-anchor="middle" direction="rtl" fill="${gen.subtext}" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="10.5" font-weight="500">${escapeXml(subParts.join(' • '))}</text>`;
      }

      if (hasCross) {
        const pillText = escapeXml(node.crossMarriageBadges.join(' • '));
        const pillW = Math.min(node.width - 18, Math.max(66, pillText.length * 6.4 + 20));
        const pillH = 18;
        const pillX = textCx - pillW / 2;
        const pillY = node.y + node.height - pillH - 6;
        svg += `
          <rect x="${pillX}" y="${pillY}" width="${pillW}" height="${pillH}" rx="9" fill="${isRoot ? 'rgba(201,158,76,0.25)' : theme.spouseBg}" stroke="${theme.marriageColor}" stroke-width="1" />
          <text x="${textCx}" y="${pillY + 12.5}" text-anchor="middle" direction="rtl" fill="${isRoot ? theme.crestSubtitle : theme.marriageColor}" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="10" font-weight="600">${pillText}</text>`;
      }

      svg += `</g>`;

      const spousesSvg = node.spouses
        .map((sp) => {
          const spName = escapeXml(getDisplayName(sp.spouse, state.nameMode));
          const spCx = sp.x + sp.width / 2;
          return `<g>
            <rect x="${sp.x}" y="${sp.y}" width="${sp.width}" height="${sp.height}" rx="10" fill="${theme.spouseBg}" stroke="${theme.spouseBorder}" stroke-width="1.5" stroke-dasharray="5 3" />
            <text x="${spCx}" y="${sp.y + sp.height / 2 + 5}" text-anchor="middle" direction="rtl" fill="${theme.spouseText}" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="13.5" font-weight="600">${spName}</text>
          </g>`;
        })
        .join('\n');

      return svg + spousesSvg;
    })
    .join('\n');

  const arcsSvg =
    state.showCrossMarriageLines && layout.crossArcs.length > 0
      ? layout.crossArcs
          .map((arc) => {
            const d = `M ${arc.x1} ${arc.y1} C ${arc.cx1} ${arc.cy1}, ${arc.cx2} ${arc.cy2}, ${arc.x2} ${arc.y2}`;
            return `<g opacity="0.9">
              <path d="${d}" fill="none" stroke="${theme.marriageColor}" stroke-width="2.1" stroke-dasharray="7 4" stroke-linecap="round" />
              <circle cx="${arc.midX}" cy="${arc.midY}" r="10" fill="${theme.canvasBg}" />
              <circle cx="${arc.midX - 3.5}" cy="${arc.midY}" r="4.5" fill="none" stroke="${theme.marriageColor}" stroke-width="1.8" />
              <circle cx="${arc.midX + 3.5}" cy="${arc.midY}" r="4.5" fill="none" stroke="${theme.marriageColor}" stroke-width="1.8" />
            </g>`;
          })
          .join('\n')
      : '';

  if (layout.organicTree) {
    const org = layout.organicTree;
    const isBotanical = theme.id === 'botanical';
    const archText = subtitle.trim() ? `${title}  •  ${subtitle}` : title;
    const corner = (x: number, y: number, sx: number, sy: number) => `
      <g transform="translate(${x},${y}) scale(${sx},${sy})">
        <path d="M 0 0 L 115 0 M 0 0 L 0 115" stroke="#D4AE3A" stroke-width="3.5" stroke-linecap="round" fill="none" />
        <path d="M 10 10 L 82 10 M 10 10 L 10 82" stroke="#E4C662" stroke-width="1.6" fill="none" />
        <path d="M 8 8 Q 28 8 28 28 Q 8 28 8 8 Z" fill="#D4AE3A" opacity="0.88" />
      </g>`;

    const rootSpousesSvg = layout.nodes[0]?.spouses
      .map(
        (sp) =>
          `<rect x="${sp.x}" y="${sp.y}" width="${sp.width}" height="${sp.height}" rx="14" fill="${theme.spouseBg}" stroke="${theme.spouseBorder}" stroke-width="1.6" />
          <text x="${sp.x + sp.width / 2}" y="${sp.y + sp.height / 2 + 5}" text-anchor="middle" direction="rtl" fill="${theme.spouseText}" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="13" font-weight="700">${escapeXml(getDisplayName(sp.spouse, state.nameMode))}</text>`
      )
      .join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}" direction="rtl">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${isBotanical ? '#B8E4F7' : theme.canvasBg}" />
      <stop offset="52%" stop-color="${isBotanical ? '#E0F4FC' : theme.canvasBg}" />
      <stop offset="100%" stop-color="${isBotanical ? '#F4FBFE' : theme.canvasBg}" />
    </linearGradient>
    <linearGradient id="mb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9ED64F" /><stop offset="100%" stop-color="#5FA629" /></linearGradient>
    <linearGradient id="mf" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#88C93E" /><stop offset="100%" stop-color="#3B7E1A" /></linearGradient>
    <path id="arch" d="${org.archTextPath}" fill="none" />
  </defs>
  <rect width="${layout.width}" height="${layout.height}" fill="url(#sky)" />
  <circle cx="${org.canopyCenterX}" cy="${org.canopyCenterY}" r="${org.canopyRadius * 1.02}" fill="rgba(255,255,255,0.34)" />
  ${corner(18, 18, 1, 1)}
  ${corner(layout.width - 18, 18, -1, 1)}
  ${corner(18, layout.height - 18, 1, -1)}
  ${corner(layout.width - 18, layout.height - 18, -1, -1)}
  <text x="${layout.width / 2}" y="76" text-anchor="middle" direction="rtl" fill="#4A2E1B" font-family="Amiri, Traditional Arabic, serif" font-size="36" font-weight="700">بسم الله الرحمن الرحيم</text>
  <text fill="#5A331C" font-family="Amiri, Traditional Arabic, serif" font-size="32" font-weight="700"><textPath href="#arch" startOffset="50%" text-anchor="middle">${escapeXml(archText)}</textPath></text>
  ${org.horizonTrees
    .map(
      (ht) =>
        `<g transform="translate(${ht.x},${ht.y}) scale(${ht.scale})"><rect x="-4" y="6" width="8" height="28" fill="#5C321C" /><circle cx="-18" cy="4" r="19" fill="#3C8728" /><circle cx="16" cy="6" r="17" fill="#357A22" /><circle cx="0" cy="-10" r="23" fill="#4BA030" /></g>`
    )
    .join('')}
  <path d="${org.meadowHillBackPath}" fill="url(#mb)" />
  <path d="${org.meadowHillFrontPath}" fill="url(#mf)" />
  <g>${org.taperedBranches.map((b) => `<path d="${b.path}" fill="${theme.trunkColor}" />`).join('')}</g>
  <path d="${org.trunkPath}" fill="${theme.trunkColor}" />
  <path d="${org.trunkHighlightPath}" fill="${theme.trunkHighlight}" opacity="0.28" />
  <g>${cardsSvg}</g>
  <g>${rootSpousesSvg}</g>
  <g>${arcsSvg}</g>
</svg>`;
  }

  // Standard Manuscript Heritage SVG
  const bannerW = Math.min(
    layout.width - fm * 2 - 120,
    Math.max(440, title.length * 20 + 160)
  );
  const bannerH = subtitle.trim() ? 98 : 74;
  const bannerX = (layout.width - bannerW) / 2;
  const bannerY = fm + 28;

  const corner = (cx: number, cy: number) => `
    <g transform="translate(${cx}, ${cy})">
      <polygon points="0,-14 14,0 0,14 -14,0" fill="${theme.canvasBg}" stroke="${theme.frameOuter}" stroke-width="2" />
      <polygon points="0,-8 8,0 0,8 -8,0" fill="${theme.frameInner}" />
      <circle cx="0" cy="0" r="2.5" fill="${theme.canvasBg}" />
    </g>`;

  const edgesSvg = layout.edges
    .map((edge) => {
      if (edge.kind === 'marriage') {
        const mx = (edge.x1 + edge.x2) / 2;
        const my = (edge.y1 + edge.y2) / 2;
        return `<line x1="${edge.x1}" y1="${edge.y1}" x2="${edge.x2}" y2="${edge.y2}" stroke="${theme.marriageColor}" stroke-width="2" stroke-dasharray="4 3" />
        <circle cx="${mx}" cy="${my}" r="4" fill="${theme.marriageColor}" />`;
      }
      if (edge.kind === 'spine') {
        return `<line x1="${edge.x1}" y1="${edge.y1}" x2="${edge.x2}" y2="${edge.y2}" stroke="${theme.edgeColor}" stroke-width="2.1" stroke-linecap="round" />`;
      }
      const d = `M ${edge.x1} ${edge.y1} C ${edge.cx1} ${edge.cy1}, ${edge.cx2} ${edge.cy2}, ${edge.x2} ${edge.y2}`;
      return `<path d="${d}" fill="none" stroke="${theme.edgeColor}" stroke-width="${edge.kind === 'twig' ? 1.8 : 2.1}" stroke-linecap="round" />`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}" direction="rtl">
  <defs>
    <pattern id="pat" width="48" height="48" patternUnits="userSpaceOnUse">
      <polygon points="24,19 29,24 24,29 19,24" fill="none" stroke="${theme.canvasPattern}" stroke-width="1" />
    </pattern>
  </defs>
  <rect width="${layout.width}" height="${layout.height}" fill="${theme.canvasBg}" />
  <rect width="${layout.width}" height="${layout.height}" fill="url(#pat)" />
  <rect x="${fm}" y="${fm}" width="${layout.width - fm * 2}" height="${layout.height - fm * 2}" rx="16" fill="none" stroke="${theme.frameOuter}" stroke-width="3" />
  <rect x="${fm + 10}" y="${fm + 10}" width="${layout.width - (fm + 10) * 2}" height="${layout.height - (fm + 10) * 2}" rx="11" fill="none" stroke="${theme.frameInner}" stroke-width="1.5" />
  ${corner(fm + 5, fm + 5)}
  ${corner(layout.width - fm - 5, fm + 5)}
  ${corner(fm + 5, layout.height - fm - 5)}
  ${corner(layout.width - fm - 5, layout.height - fm - 5)}
  <g>
    <rect x="${bannerX}" y="${bannerY}" width="${bannerW}" height="${bannerH}" rx="16" fill="${theme.crestBg}" stroke="${theme.crestBorder}" stroke-width="2.2" />
    <rect x="${bannerX + 6}" y="${bannerY + 6}" width="${bannerW - 12}" height="${bannerH - 12}" rx="11" fill="none" stroke="${theme.frameAccent}" stroke-opacity="0.5" stroke-width="1" />
    <text x="${layout.width / 2}" y="${subtitle.trim() ? bannerY + 42 : bannerY + bannerH / 2 + 8}" text-anchor="middle" direction="rtl" fill="${theme.crestTitle}" font-family="Amiri, Traditional Arabic, serif" font-size="32" font-weight="700">${escapeXml(title)}</text>
    ${subtitle.trim() ? `<text x="${layout.width / 2}" y="${bannerY + 76}" text-anchor="middle" direction="rtl" fill="${theme.crestSubtitle}" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="15" font-weight="500">${escapeXml(subtitle)}</text>` : ''}
  </g>
  <g>${edgesSvg}</g>
  <g>${cardsSvg}</g>
  <g>${arcsSvg}</g>
  <g transform="translate(0, ${layout.height - fm - 28})" direction="rtl" font-family="IBM Plex Sans Arabic, Tahoma, sans-serif" font-size="13.5" font-weight="500">
    <text x="${fm + 32}" y="4" fill="${theme.generations[1].subtext}" text-anchor="end">إجمالي الأفراد: ${layout.totalMembers}</text>
    <g transform="translate(${layout.width - fm - 32}, 0)">
      <circle cx="-6" cy="0" r="5.5" fill="${theme.maleAccent}" />
      <text x="-18" y="4" fill="${theme.generations[1].subtext}" text-anchor="start">ذكور</text>
      <circle cx="-84" cy="0" r="5.5" fill="${theme.femaleAccent}" />
      <text x="-96" y="4" fill="${theme.generations[1].subtext}" text-anchor="start">إناث</text>
      <circle cx="-164" cy="0" r="5.5" fill="${theme.spouseBorder}" />
      <text x="-176" y="4" fill="${theme.generations[1].subtext}" text-anchor="start">الأزواج</text>
      ${layout.crossArcs.length > 0 ? `<circle cx="-254" cy="0" r="5.5" fill="${theme.marriageColor}" /><text x="-266" y="4" fill="${theme.generations[1].subtext}" text-anchor="start">زواج أقارب</text>` : ''}
    </g>
  </g>
</svg>`;
}

export function exportTreeToSvg(state: FamilyTreeState): string {
  const svgStr = buildTreeSvgString(state);
  const filename = makeSafeFilename(state.familyTitle, 'svg');
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, filename);
  return filename;
}

export function exportTreeToJson(state: FamilyTreeState): string {
  const filename = makeSafeFilename(state.familyTitle, 'json');
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, filename);
  return filename;
}

export function exportInteractiveHtml(state: FamilyTreeState): string {
  const theme = THEMES[state.theme];
  const svgMarkup = buildTreeSvgString(state).replace(/^<\?xml[^>]*\?>\s*/, '');
  const layout = computeTreeLayout(
    state.root,
    state.layoutMode,
    state.nameMode,
    state.crossMarriages
  );

  const memberInfo: Record<
    string,
    {
      name: string;
      fullName: string;
      gender: string;
      isDeceased: boolean;
      note?: string;
      depth: number;
      lineage: string[];
      children: string[];
      spouses: string[];
      x: number;
      y: number;
      w: number;
      h: number;
    }
  > = {};

  function buildLineage(
    node: FamilyTreeState['root'],
    chain: string[],
    depth: number
  ) {
    const nextChain = [...chain, node.name];
    const layoutNode = layout.nodes.find((n) => n.person.id === node.id);
    const spouseNames = [
      ...node.spouses.map((s) => s.name),
      ...(layoutNode?.crossMarriageBadges ?? []),
    ];
    if (layoutNode) {
      memberInfo[node.id] = {
        name: node.name,
        fullName: node.fullName || node.name,
        gender: node.gender,
        isDeceased: node.isDeceased,
        note: node.note,
        depth,
        lineage: nextChain,
        children: node.children.map((c) => c.name),
        spouses: spouseNames,
        x: layoutNode.x + layoutNode.width / 2,
        y: layoutNode.y + layoutNode.height / 2,
        w: layoutNode.width,
        h: layoutNode.height,
      };
    }
    for (const c of node.children) buildLineage(c, nextChain, depth + 1);
  }
  buildLineage(state.root, [], 0);

  const safeDataJson = JSON.stringify({
    width: layout.width,
    height: layout.height,
    members: memberInfo,
  }).replace(/</g, '\\u003c');

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeXml(state.familyTitle)} — عرض تفاعلي</title>
<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif;background:${theme.canvasBg};color:#16241f}
  .bar{position:fixed;top:14px;left:16px;right:16px;z-index:20;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 16px;border-radius:14px;background:${theme.toolbarBg};color:${theme.toolbarText};border:1px solid ${theme.toolbarBorder};box-shadow:0 10px 30px rgba(0,0,0,.2)}
  .bar h1{margin:0;font-family:'Amiri',serif;font-size:22px}
  .bar input{padding:7px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.12);color:#fff;font-size:13px;width:210px;outline:none}
  .bar input::placeholder{color:rgba(255,255,255,.7)}
  .bar button{padding:7px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.1);color:#fff;cursor:pointer;font-family:inherit;font-size:12.5px}
  .bar button:hover{background:rgba(255,255,255,.2)}
  #vp{width:100vw;height:100vh;cursor:grab;overflow:hidden;position:relative}
  #vp.pan{cursor:grabbing}
  #stage{position:absolute;top:0;left:0;transform-origin:0 0;transition:transform .12s ease-out}
  #stage.instant{transition:none}
  g[data-person-id]{cursor:pointer}
  #card{position:fixed;bottom:18px;right:18px;z-index:30;width:320px;max-width:calc(100vw - 36px);background:rgba(255,255,255,.97);border:1.5px solid ${theme.frameInner};border-radius:14px;padding:14px 16px;box-shadow:0 16px 40px rgba(0,0,0,.18);display:none}
  #card h3{margin:0 0 6px;font-family:'Amiri',serif;font-size:20px;color:${theme.frameOuter}}
  .meta{font-size:12.5px;color:#4f5f58;line-height:1.6}
  .close{position:absolute;top:10px;left:10px;border:none;background:#f3efe6;border-radius:7px;width:26px;height:26px;cursor:pointer;font-weight:700}
</style>
</head>
<body>
<div class="bar">
  <h1>${escapeXml(state.familyTitle)}</h1>
  <div style="display:flex;gap:8px;align-items:center">
    <input id="q" type="text" placeholder="ابحث عن اسم..." />
    <button onclick="zoom(1.18)">+</button>
    <button onclick="zoom(0.84)">-</button>
    <button onclick="fit()">احتواء</button>
  </div>
</div>
<div id="vp"><div id="stage">${svgMarkup}</div></div>
<div id="card"><button class="close" onclick="document.getElementById('card').style.display='none'">×</button><div id="cardBody"></div></div>
<script>
const DATA=${safeDataJson};
const vp=document.getElementById('vp'),stage=document.getElementById('stage'),card=document.getElementById('card'),cardBody=document.getElementById('cardBody');
let sc=0.5,ox=0,oy=0,pan=false,sx=0,sy=0,sox=0,soy=0;
function apply(instant){stage.classList.toggle('instant',!!instant);stage.style.transform='translate('+ox+'px,'+oy+'px) scale('+sc+')'}
function fit(){const vw=vp.clientWidth,vh=vp.clientHeight;sc=Math.min(1.05,Math.max(0.2,Math.min((vw-48)/DATA.width,(vh-110)/DATA.height)));ox=(vw-DATA.width*sc)/2;oy=Math.max(74,(vh-DATA.height*sc)/2+20);apply(false)}
function zoom(f){const cx=vp.clientWidth/2,cy=vp.clientHeight/2;const ns=Math.min(2.2,Math.max(0.2,sc*f));const r=ns/sc;ox=cx-(cx-ox)*r;oy=cy-(cy-oy)*r;sc=ns;apply(false)}
vp.addEventListener('wheel',e=>{e.preventDefault();const f=e.deltaY<0?1.1:0.9;const ns=Math.min(2.2,Math.max(0.2,sc*f));const r=ns/sc;ox=e.clientX-(e.clientX-ox)*r;oy=e.clientY-(e.clientY-oy)*r;sc=ns;apply(true)},{passive:false});
vp.addEventListener('mousedown',e=>{if(e.target.closest('g[data-person-id]'))return;pan=true;vp.classList.add('pan');sx=e.clientX;sy=e.clientY;sox=ox;soy=oy});
window.addEventListener('mousemove',e=>{if(!pan)return;ox=sox+(e.clientX-sx);oy=soy+(e.clientY-sy);apply(true)});
window.addEventListener('mouseup',()=>{pan=false;vp.classList.remove('pan')});
function showPerson(id){const m=DATA.members[id];if(!m)return;sc=Math.max(sc,0.9);ox=vp.clientWidth/2-m.x*sc;oy=vp.clientHeight/2-m.y*sc;apply(false);let h='<h3>'+m.fullName+'</h3><div class="meta">';h+='<div><strong>سلسلة النسب:</strong> '+m.lineage.join(' ← ')+'</div>';if(m.spouses.length)h+='<div><strong>الزوج/الزوجة:</strong> '+m.spouses.join('، ')+'</div>';if(m.children.length)h+='<div><strong>الأبناء ('+m.children.length+'):</strong> '+m.children.join('، ')+'</div>';if(m.note)h+='<div><strong>ملاحظة:</strong> '+m.note+'</div>';if(m.isDeceased)h+='<div>'+(m.gender==='female'?'رحمها الله':'رحمه الله')+'</div>';h+='</div>';cardBody.innerHTML=h;card.style.display='block'}
document.querySelectorAll('g[data-person-id]').forEach(g=>g.addEventListener('click',()=>showPerson(g.getAttribute('data-person-id'))));
document.getElementById('q').addEventListener('keydown',e=>{if(e.key!=='Enter')return;const v=e.target.value.trim();if(!v)return;const hit=Object.entries(DATA.members).find(([,m])=>(m.name+' '+m.fullName).includes(v));if(hit)showPerson(hit[0])});
window.addEventListener('resize',fit);fit();
</script>
</body>
</html>`;

  const filename = makeSafeFilename(`${state.familyTitle}-تفاعلي`, 'html');
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, filename);
  return filename;
}

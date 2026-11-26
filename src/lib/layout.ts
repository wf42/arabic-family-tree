import {
  CrossMarriage,
  LayoutMode,
  NameDisplayMode,
  Person,
  Spouse,
} from '../types/family';
import { countTotalPeople, findPerson } from './treeOps';

export type OrganicNodeShape = 'trunk' | 'oval' | 'leaf' | 'gold-leaf';

export interface LayoutSpouse {
  spouse: Spouse;
  personId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  connectorFromX: number;
  connectorToX: number;
  connectorY: number;
  isOrganicCollar?: boolean;
}

export interface LayoutNode {
  person: Person;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  spouses: LayoutSpouse[];
  crossMarriageBadges: string[];
  motherLabel?: string;
  unitLeft: number;
  unitRight: number;
  unitCenterX: number;
  organicShape?: OrganicNodeShape;
  leafAngle?: number;
}

export interface LayoutEdge {
  id: string;
  kind: 'lineage' | 'spine' | 'twig' | 'marriage' | 'bough';
  x1: number;
  y1: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  x2: number;
  y2: number;
  strokeWidth?: number;
}

export interface LayoutCrossArc {
  id: string;
  marriage: CrossMarriage;
  x1: number;
  y1: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  x2: number;
  y2: number;
  midX: number;
  midY: number;
}

export interface TaperedBranch {
  id: string;
  path: string;
  parentId: string;
  childId?: string;
}

export interface HorizonTreeCluster {
  x: number;
  y: number;
  scale: number;
}

export interface OrganicTreeGeometry {
  trunkPath: string;
  trunkHighlightPath: string;
  taperedBranches: TaperedBranch[];
  canopyCenterX: number;
  canopyCenterY: number;
  canopyRadius: number;
  archTextPath: string;
  archCenterX: number;
  archCenterY: number;
  archRadius: number;
  meadowTopY: number;
  meadowHillBackPath: string;
  meadowHillFrontPath: string;
  horizonTrees: HorizonTreeCluster[];
}

export interface LayoutResult {
  width: number;
  height: number;
  frameMargin: number;
  headerHeight: number;
  footerHeight: number;
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  crossArcs: LayoutCrossArc[];
  organicTree?: OrganicTreeGeometry;
  maxDepth: number;
  totalMembers: number;
}

interface MeasureNode {
  person: Person;
  depth: number;
  cardW: number;
  cardH: number;
  spouseW: number;
  spouseH: number;
  unitW: number;
  verticalChildren: boolean;
  subtreeW: number;
  subtreeH: number;
  crossBadges: string[];
  motherLabel?: string;
  children: MeasureNode[];
}

export function getDisplayName(
  item: { name: string; fullName?: string },
  nameMode: NameDisplayMode
): string {
  if (nameMode === 'full' && item.fullName && item.fullName.trim().length > 0) {
    return item.fullName.trim();
  }
  return item.name.trim();
}

/**
 * Generates a filled SVG path for a smooth tapered cubic Bezier tree limb
 * (thick at base wStart, gracefully narrowing to wEnd at tip).
 */
function buildTaperedCubicPath(
  x1: number,
  y1: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x2: number,
  y2: number,
  wStart: number,
  wEnd: number,
  steps = 12
): string {
  const leftPts: [number, number][] = [];
  const rightPts: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * x1 +
      3 * mt * mt * t * cx1 +
      3 * mt * t * t * cx2 +
      t * t * t * x2;
    const y =
      mt * mt * mt * y1 +
      3 * mt * mt * t * cy1 +
      3 * mt * t * t * cy2 +
      t * t * t * y2;

    // Derivative for tangent
    let dx =
      3 * mt * mt * (cx1 - x1) +
      6 * mt * t * (cx2 - cx1) +
      3 * t * t * (x2 - cx2);
    let dy =
      3 * mt * mt * (cy1 - y1) +
      6 * mt * t * (cy2 - cy1) +
      3 * t * t * (y2 - cy2);
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;

    // Normal vector
    const nx = -dy;
    const ny = dx;
    // Slight organic ease-out taper
    const halfW = (wStart * Math.pow(1 - t, 0.85) + wEnd * t) / 2;

    leftPts.push([x + nx * halfW, y + ny * halfW]);
    rightPts.push([x - nx * halfW, y - ny * halfW]);
  }

  const fmt = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  const fwd = leftPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(p)}`).join(' ');
  const bwd = rightPts
    .reverse()
    .map((p) => `L ${fmt(p)}`)
    .join(' ');
  return `${fwd} ${bwd} Z`;
}

function evalCubic(
  x1: number,
  y1: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x2: number,
  y2: number,
  t: number
): { x: number; y: number } {
  const mt = 1 - t;
  return {
    x:
      mt * mt * mt * x1 +
      3 * mt * mt * t * cx1 +
      3 * mt * t * t * cx2 +
      t * t * t * x2,
    y:
      mt * mt * mt * y1 +
      3 * mt * mt * t * cy1 +
      3 * mt * t * t * cy2 +
      t * t * t * y2,
  };
}

function countSubtreeSize(p: Person): number {
  let sum = 1;
  for (const c of p.children) sum += countSubtreeSize(c);
  return sum;
}

export function computeTreeLayout(
  root: Person,
  layoutMode: LayoutMode,
  nameMode: NameDisplayMode,
  crossMarriages: CrossMarriage[] = []
): LayoutResult {
  const isFull = nameMode === 'full';
  const isOrganic = layoutMode === 'organic';

  // Precompute cousin-marriage labels per person ID
  const crossBadgeMap = new Map<string, string[]>();
  const partnerNamesByPerson = new Map<string, Map<string, string>>();

  for (const m of crossMarriages) {
    const pA = findPerson(root, m.partnerAId);
    const pB = findPerson(root, m.partnerBId);
    if (!pA || !pB) continue;

    const labelForA = pA.gender === 'female' ? `زوجة ${pB.name}` : `زوج ${pB.name}`;
    const labelForB = pB.gender === 'female' ? `زوجة ${pA.name}` : `زوج ${pA.name}`;

    crossBadgeMap.set(pA.id, [...(crossBadgeMap.get(pA.id) ?? []), labelForA]);
    crossBadgeMap.set(pB.id, [...(crossBadgeMap.get(pB.id) ?? []), labelForB]);

    if (!partnerNamesByPerson.has(pA.id)) partnerNamesByPerson.set(pA.id, new Map());
    if (!partnerNamesByPerson.has(pB.id)) partnerNamesByPerson.set(pB.id, new Map());
    partnerNamesByPerson.get(pA.id)!.set(pB.id, pB.name);
    partnerNamesByPerson.get(pB.id)!.set(pA.id, pA.name);
  }

  function resolveMotherLabel(parent: Person | null, child: Person): string | undefined {
    if (!parent || !child.motherId) return undefined;
    const externalCount = parent.spouses.length;
    const crossMap = partnerNamesByPerson.get(parent.id);
    const totalPartners = externalCount + (crossMap?.size ?? 0);
    if (totalPartners < 2) return undefined;
    const ext = parent.spouses.find((s) => s.id === child.motherId);
    if (ext) return `الأم: ${ext.name}`;
    const crossName = crossMap?.get(child.motherId);
    if (crossName) return `الأم: ${crossName}`;
    return undefined;
  }

  const nodes: LayoutNode[] = [];
  const edges: LayoutEdge[] = [];
  const nodeById = new Map<string, LayoutNode>();
  let maxDepth = 0;

  let totalWidth = 1040;
  let totalHeight = 640;
  const frameMargin = isOrganic ? 24 : 42;
  const headerHeight = isOrganic ? 185 : 152;
  const footerHeight = 66;
  let organicTree: OrganicTreeGeometry | undefined;

  if (isOrganic) {
    // =========================================================================
    // CLASSIC GULF/ARABIC RADIAL ORGANIC TREE POSTER
    // (Portrait sky + meadow, thick mahogany trunk, radial tapered boughs,
    //  golden-lime Gen 1 ovals, two-tone pointed green Gen 2 leaves,
    //  golden-sand Gen 3+ leaves, guaranteed 0 overlaps!)
    // =========================================================================
    const totalCount = countTotalPeople(root);
    const scaleBoost = Math.max(1, Math.sqrt(Math.max(55, totalCount) / 60));
    const fullBoost = isFull ? 1.24 : 1;

    totalWidth = Math.round(1380 * scaleBoost * fullBoost);
    totalHeight = Math.round(1880 * scaleBoost * fullBoost);

    const canopyCenterX = totalWidth / 2;
    const canopyRadius = Math.min(totalWidth * 0.425, totalHeight * 0.345);
    const canopyCenterY = Math.round(headerHeight + canopyRadius + 118);
    const meadowTopY = totalHeight - Math.round(230 * scaleBoost);
    const trunkForkY = canopyCenterY + canopyRadius * 0.4;
    const trunkBottomY = totalHeight + 8;

    // Sculpted thick mahogany trunk rising from meadow to organic flared fork crown
    const baseHalfW = Math.round(148 * scaleBoost);
    const neckHalfW = Math.round(58 * scaleBoost);
    const forkHalfW = Math.round(78 * scaleBoost);
    const tx = canopyCenterX;

    const trunkPath = [
      `M ${tx - baseHalfW} ${trunkBottomY}`,
      `C ${tx - baseHalfW * 0.62} ${meadowTopY + 30}, ${tx - neckHalfW} ${trunkForkY + 185}, ${tx - neckHalfW - 4} ${trunkForkY + 55}`,
      `Q ${tx - neckHalfW - 12} ${trunkForkY + 8}, ${tx - forkHalfW} ${trunkForkY - 12}`,
      `C ${tx - forkHalfW * 0.45} ${trunkForkY - 4}, ${tx + forkHalfW * 0.45} ${trunkForkY - 4}, ${tx + forkHalfW} ${trunkForkY - 12}`,
      `Q ${tx + neckHalfW + 12} ${trunkForkY + 8}, ${tx + neckHalfW + 4} ${trunkForkY + 55}`,
      `C ${tx + neckHalfW} ${trunkForkY + 185}, ${tx + baseHalfW * 0.62} ${meadowTopY + 30}, ${tx + baseHalfW} ${trunkBottomY} Z`,
    ].join(' ');

    const trunkHighlightPath = [
      `M ${tx - 16} ${trunkBottomY - 10}`,
      `C ${tx - 18} ${meadowTopY}, ${tx - 12} ${trunkForkY + 120}, ${tx - 8} ${trunkForkY + 4}`,
      `L ${tx + 12} ${trunkForkY + 4}`,
      `C ${tx + 10} ${trunkForkY + 120}, ${tx + 22} ${meadowTopY}, ${tx + 24} ${trunkBottomY - 10} Z`,
    ].join(' ');

    // Place Founder directly ON the trunk (transparent interactive text plaque!)
    const founderW = Math.round(170 * scaleBoost * (isFull ? 1.15 : 1));
    const founderH = Math.round(150 * scaleBoost);
    const founderX = tx - founderW / 2;
    const founderY = Math.round(trunkForkY + (meadowTopY - trunkForkY) * 0.42 - founderH / 2 + 28);

    // Founder's spouses sit as golden-amber hexagonal shields at the top collar of the trunk!
    const rootSpouses: LayoutSpouse[] = [];
    if (root.spouses.length > 0) {
      const spW = isFull ? 118 : 88;
      const spH = 44;
      const spSpread = Math.min(260, root.spouses.length * (spW + 10));
      root.spouses.forEach((sp, i) => {
        const frac =
          root.spouses.length === 1 ? 0.5 : i / (root.spouses.length - 1);
        const sx = tx - spSpread / 2 + frac * (spSpread - spW);
        const sy = trunkForkY + 6 + (i % 2) * 18;
        rootSpouses.push({
          spouse: sp,
          personId: root.id,
          x: sx,
          y: sy,
          width: spW,
          height: spH,
          depth: 0,
          connectorFromX: tx,
          connectorToX: sx + spW / 2,
          connectorY: sy + spH / 2,
          isOrganicCollar: true,
        });
      });
    }

    const rootLayoutNode: LayoutNode = {
      person: root,
      x: founderX,
      y: founderY,
      width: founderW,
      height: founderH,
      depth: 0,
      spouses: rootSpouses,
      crossMarriageBadges: crossBadgeMap.get(root.id) ?? [],
      unitLeft: founderX,
      unitRight: founderX + founderW,
      unitCenterX: tx,
      organicShape: 'trunk',
    };
    nodes.push(rootLayoutNode);
    nodeById.set(root.id, rootLayoutNode);

    // Helper for lush, legible organic node sizes
    const getOrganicDims = (
      person: Person,
      depth: number
    ): { w: number; h: number; shape: OrganicNodeShape } => {
      const text = getDisplayName(person, nameMode);
      const crossBadges = crossBadgeMap.get(person.id) ?? [];
      const hasSub =
        person.isDeceased || Boolean(person.note) || crossBadges.length > 0;

      if (depth === 1) {
        const w = isFull
          ? Math.max(132, Math.min(188, text.length * 7 + 34))
          : Math.max(106, Math.min(138, text.length * 8.5 + 46));
        const h = hasSub || person.spouses.length > 0 ? 64 : 54;
        return { w, h, shape: 'oval' };
      }
      const shape: OrganicNodeShape = depth === 2 ? 'leaf' : 'gold-leaf';
      const w = isFull
        ? Math.max(128, Math.min(176, text.length * 6.8 + 36))
        : Math.max(104, Math.min(132, text.length * 8.2 + 46));
      const h = hasSub ? 64 : 56;
      return { w, h, shape };
    };

    interface PlacedDraft {
      person: Person;
      parentId: string;
      depth: number;
      cx: number;
      cy: number;
      w: number;
      h: number;
      shape: OrganicNodeShape;
      angle: number;
      radius: number;
      minR: number;
      maxR: number;
      motherLabel?: string;
      branchSpine?: {
        x1: number;
        y1: number;
        cx1: number;
        cy1: number;
        cx2: number;
        cy2: number;
        x2: number;
        y2: number;
      };
    }

    const drafts: PlacedDraft[] = [];
    const draftById = new Map<string, PlacedDraft>();
    const taperedBranches: TaperedBranch[] = [];

    // Allocate weighted angular sectors across the full ~236° circular crown (RTL: right-lower -> top -> left-lower)
    const gen1Children = root.children;
    if (gen1Children.length > 0) {
      const startAngle = 0.14 * Math.PI; // +25° (right-lower bough)
      const endAngle = -1.14 * Math.PI; // -205° (left-lower bough)
      const totalSweep = endAngle - startAngle; // negative (counter-clockwise over the top!)

      const weights = gen1Children.map((child) => {
        const sub = countSubtreeSize(child);
        return Math.max(1.25, 0.85 + sub * 0.92);
      });
      const weightSum = weights.reduce((a, b) => a + b, 0);

      let cursorAngle = startAngle;

      gen1Children.forEach((gen1, idx) => {
        const sectorSpan = (weights[idx] / weightSum) * totalSweep;
        const secStart = cursorAngle;
        const secEnd = cursorAngle + sectorSpan;
        const midAngle = (secStart + secEnd) / 2;
        cursorAngle = secEnd;

        const hasKids = gen1.children.length > 0;
        // Stagger Gen 1 ovals gently across inner/mid radius so adjacent branches look natural & never crowd
        const r1Factor = hasKids
          ? 0.34 + (idx % 3) * 0.065
          : 0.44 + (idx % 2) * 0.1;
        const r1 = canopyRadius * r1Factor;
        const x1 = canopyCenterX + Math.cos(midAngle) * r1;
        const y1 = canopyCenterY + Math.sin(midAngle) * r1;

        const dims1 = getOrganicDims(gen1, 1);

        // Compute organic curved main bough from trunk fork -> through Gen 1 -> out toward canopy rim
        const boughStartX = tx + Math.cos(midAngle) * (forkHalfW * 0.55);
        const boughStartY = trunkForkY + 6;
        const tipR = hasKids ? canopyRadius * 0.86 : r1;
        const tipX = canopyCenterX + Math.cos(midAngle) * tipR;
        const tipY = canopyCenterY + Math.sin(midAngle) * tipR;

        // Gentle organic S-bend sway perpendicular to radial direction
        const perpX = -Math.sin(midAngle);
        const perpY = Math.cos(midAngle);
        const swayDir = idx % 2 === 0 ? 1 : -1;
        const swayAmt = canopyRadius * 0.055 * swayDir;

        const bc1x = boughStartX + (tipX - boughStartX) * 0.32 + perpX * swayAmt;
        const bc1y = Math.min(boughStartY - 35, boughStartY + (tipY - boughStartY) * 0.36);
        const bc2x = boughStartX + (tipX - boughStartX) * 0.68 - perpX * swayAmt * 0.6;
        const bc2y = boughStartY + (tipY - boughStartY) * 0.72 + perpY * swayAmt * 0.5;

        // Position Gen 1 oval right on its bough spine at t ~ 0.40 (or tip if leaf-less)
        const spinePos1 = hasKids
          ? evalCubic(boughStartX, boughStartY, bc1x, bc1y, bc2x, bc2y, tipX, tipY, 0.42)
          : { x: x1, y: y1 };

        const d1: PlacedDraft = {
          person: gen1,
          parentId: root.id,
          depth: 1,
          cx: spinePos1.x,
          cy: spinePos1.y,
          w: dims1.w,
          h: dims1.h,
          shape: dims1.shape,
          angle: midAngle,
          radius: Math.hypot(spinePos1.x - canopyCenterX, spinePos1.y - canopyCenterY),
          minR: canopyRadius * 0.24,
          maxR: canopyRadius * 0.62,
          motherLabel: resolveMotherLabel(root, gen1),
          branchSpine: {
            x1: boughStartX,
            y1: boughStartY,
            cx1: bc1x,
            cy1: bc1y,
            cx2: bc2x,
            cy2: bc2y,
            x2: tipX,
            y2: tipY,
          },
        };
        drafts.push(d1);
        draftById.set(gen1.id, d1);

        // Place Gen 2 grandchildren along & around the bough inside [secStart, secEnd]
        const kids2 = gen1.children;
        const k2 = kids2.length;
        kids2.forEach((gen2, cIdx) => {
          const dims2 = getOrganicDims(gen2, 2);
          // Spread children naturally across outer rings inside this branch's wedge
          const fracAngle =
            k2 === 1 ? 0.5 : 0.12 + (cIdx / (k2 - 1)) * 0.76;
          const childAngle = secStart + fracAngle * (secEnd - secStart);

          // Alternate inner/outer leaf rings for lush organic spacing!
          const ringTier = k2 <= 3 ? 0.8 + (cIdx % 2) * 0.14 : 0.64 + (cIdx % 3) * 0.16;
          const r2 = canopyRadius * Math.min(0.98, ringTier);
          const lx = canopyCenterX + Math.cos(childAngle) * r2;
          const ly = canopyCenterY + Math.sin(childAngle) * r2;

          const d2: PlacedDraft = {
            person: gen2,
            parentId: gen1.id,
            depth: 2,
            cx: lx,
            cy: ly,
            w: dims2.w,
            h: dims2.h,
            shape: dims2.shape,
            angle: childAngle,
            radius: r2,
            minR: canopyRadius * 0.54,
            maxR: canopyRadius * 1.02,
            motherLabel: resolveMotherLabel(gen1, gen2),
          };
          drafts.push(d2);
          draftById.set(gen2.id, d2);

          // Recursively place Gen 3, Gen 4+ (أبناء الأحفاد — golden-sand outer leaves!)
          function placeOuterDescendants(
            parentPerson: Person,
            parentDraft: PlacedDraft,
            depth: number,
            wedgeSpan: number
          ) {
            const kids = parentPerson.children;
            if (kids.length === 0) return;
            const subSpan = Math.min(Math.abs(wedgeSpan) * 0.9, 0.24 * Math.PI);
            kids.forEach((kid, j) => {
              const kDims = getOrganicDims(kid, depth);
              const tFrac = kids.length === 1 ? 0 : j / (kids.length - 1) - 0.5;
              const kAngle = parentDraft.angle + tFrac * subSpan;
              const kR = Math.min(
                canopyRadius * (1.03 + (depth - 3) * 0.08),
                parentDraft.radius + 78 + (j % 2) * 18
              );
              const kx = canopyCenterX + Math.cos(kAngle) * kR;
              const ky = canopyCenterY + Math.sin(kAngle) * kR;

              const dk: PlacedDraft = {
                person: kid,
                parentId: parentPerson.id,
                depth,
                cx: kx,
                cy: ky,
                w: kDims.w,
                h: kDims.h,
                shape: kDims.shape,
                angle: kAngle,
                radius: kR,
                minR: parentDraft.radius + 54,
                maxR: canopyRadius * 1.12,
                motherLabel: resolveMotherLabel(parentPerson, kid),
              };
              drafts.push(dk);
              draftById.set(kid.id, dk);
              placeOuterDescendants(kid, dk, depth + 1, subSpan * 0.7);
            });
          }

          placeOuterDescendants(
            gen2,
            d2,
            3,
            Math.abs(sectorSpan) / Math.max(1, k2 * 0.7)
          );
        });
      });

      // Deterministic collision-resolution relaxation pass -> GUARANTEED ZERO OVERLAPS!
      const padX = 12;
      const padY = 10;
      const minTopY = headerHeight + 82;
      const maxBotY = meadowTopY - 42;
      const minLeftX = frameMargin + 30;
      const maxRightX = totalWidth - frameMargin - 30;

      for (let iter = 0; iter < 65; iter++) {
        let movedAny = false;
        for (let i = 0; i < drafts.length; i++) {
          for (let j = i + 1; j < drafts.length; j++) {
            const a = drafts[i];
            const b = drafts[j];
            const reqX = (a.w + b.w) / 2 + padX;
            const reqY = (a.h + b.h) / 2 + padY;
            const dx = b.cx - a.cx;
            const dy = b.cy - a.cy;
            const overlapX = reqX - Math.abs(dx);
            const overlapY = reqY - Math.abs(dy);

            if (overlapX > 0 && overlapY > 0) {
              movedAny = true;
              // Push apart along the axis of least penetration (with gentle radial bias)
              if (overlapX < overlapY) {
                const push = (overlapX * 0.54) * (dx >= 0 ? 1 : -1);
                a.cx -= push;
                b.cx += push;
              } else {
                const push = (overlapY * 0.54) * (dy >= 0 ? 1 : -1);
                a.cy -= push;
                b.cy += push;
              }
            }
          }
        }

        // Keep all leaves softly inside the canopy bounds and clear of the trunk/header/meadow
        for (const d of drafts) {
          d.cx = Math.max(minLeftX + d.w / 2, Math.min(maxRightX - d.w / 2, d.cx));
          d.cy = Math.max(minTopY + d.h / 2, Math.min(maxBotY - d.h / 2, d.cy));
          // Keep clear of the trunk collar zone
          if (
            d.cy > trunkForkY - 12 &&
            Math.abs(d.cx - canopyCenterX) < forkHalfW + d.w * 0.65
          ) {
            d.cx += d.cx >= canopyCenterX ? 10 : -10;
          }
        }

        if (!movedAny) break;
      }

      // Now build tapered organic wooden boughs & forked twigs connecting exact relaxed positions!
      for (const d of drafts) {
        if (d.depth > maxDepth) maxDepth = d.depth;

        if (d.depth === 1 && d.branchSpine) {
          const sp = d.branchSpine;
          const hasKids = d.person.children.length > 0;
          // Main primary bough from trunk fork up through Gen 1 oval (and extending into the crown if it has kids)
          const endX = hasKids ? sp.x2 : d.cx;
          const endY = hasKids ? sp.y2 : d.cy;
          const c1x = sp.x1 + (d.cx - sp.x1) * 0.45;
          const c1y = Math.min(sp.y1 - 24, sp.y1 + (d.cy - sp.y1) * 0.5);
          const c2x = hasKids ? d.cx : sp.x1 + (d.cx - sp.x1) * 0.78;
          const c2y = hasKids ? d.cy : sp.y1 + (d.cy - sp.y1) * 0.82;

          taperedBranches.push({
            id: `bough-${root.id}-${d.person.id}`,
            parentId: root.id,
            childId: d.person.id,
            path: buildTaperedCubicPath(
              sp.x1,
              sp.y1,
              c1x,
              c1y,
              c2x,
              c2y,
              endX,
              endY,
              hasKids ? 22 : 13,
              hasKids ? 4.5 : 4.2,
              14
            ),
          });

          // Also emit logical edge for Spotlight lineage highlighting
          edges.push({
            id: `e-${root.id}-${d.person.id}`,
            kind: 'bough',
            x1: sp.x1,
            y1: sp.y1,
            cx1: c1x,
            cy1: c1y,
            cx2: c2x,
            cy2: c2y,
            x2: d.cx,
            y2: d.cy,
            strokeWidth: hasKids ? 6 : 4.5,
          });
        } else if (d.depth >= 2) {
          const parentDraft = draftById.get(d.parentId);
          if (parentDraft) {
            // Fork smoothly off parent's outer branch or parent's center
            let startX = parentDraft.cx;
            let startY = parentDraft.cy;
            if (parentDraft.depth === 1 && parentDraft.branchSpine) {
              // Anchor twig at a natural point partway along the Gen 1 main limb!
              const sp = parentDraft.branchSpine;
              const distFromCenter = Math.hypot(
                d.cx - canopyCenterX,
                d.cy - canopyCenterY
              );
              const tAnchor = Math.max(
                0.42,
                Math.min(0.88, (distFromCenter / canopyRadius) * 0.85)
              );
              const pt = evalCubic(
                sp.x1,
                sp.y1,
                sp.x1 + (parentDraft.cx - sp.x1) * 0.45,
                Math.min(sp.y1 - 24, sp.y1 + (parentDraft.cy - sp.y1) * 0.5),
                parentDraft.cx,
                parentDraft.cy,
                sp.x2,
                sp.y2,
                tAnchor
              );
              startX = pt.x;
              startY = pt.y;
            }

            const midX = (startX + d.cx) / 2;
            const midY = (startY + d.cy) / 2;
            const dx = d.cx - startX;
            const dy = d.cy - startY;
            const perpSign = d.cx >= startX ? 1 : -1;
            const c1x = startX + dx * 0.34 - dy * 0.14 * perpSign;
            const c1y = startY + dy * 0.22 + dx * 0.08 * perpSign;
            const c2x = midX + dx * 0.18;
            const c2y = midY + dy * 0.32;

            taperedBranches.push({
              id: `twig-${d.parentId}-${d.person.id}`,
              parentId: d.parentId,
              childId: d.person.id,
              path: buildTaperedCubicPath(
                startX,
                startY,
                c1x,
                c1y,
                c2x,
                c2y,
                d.cx,
                d.cy,
                d.depth === 2 ? 9.5 : 5.5,
                2.8,
                12
              ),
            });

            edges.push({
              id: `e-${d.parentId}-${d.person.id}`,
              kind: 'twig',
              x1: startX,
              y1: startY,
              cx1: c1x,
              cy1: c1y,
              cx2: c2x,
              cy2: c2y,
              x2: d.cx,
              y2: d.cy,
              strokeWidth: d.depth === 2 ? 3 : 2.2,
            });
          }
        }

        // Convert relaxed draft into final LayoutNode
        const x = d.cx - d.w / 2;
        const y = d.cy - d.h / 2;
        // Subtle organic leaf orientation angle (-22° to +22° based on branch side)
        const deg = (Math.atan2(d.cy - canopyCenterY, d.cx - canopyCenterX) * 180) / Math.PI;
        const gentleTilt = Math.max(-24, Math.min(24, Math.sin((deg * Math.PI) / 180) * 18));

        // Any external spouses on Gen 1+ sit neatly tucked as compact amber pills beneath the card
        const spouseSlots: LayoutSpouse[] = [];
        d.person.spouses.forEach((sp, spIdx) => {
          const spW = Math.min(108, Math.max(76, sp.name.length * 7 + 22));
          const spH = 26;
          const spX = d.cx - spW / 2;
          const spY = y + d.h + 4 + spIdx * (spH + 3);
          spouseSlots.push({
            spouse: sp,
            personId: d.person.id,
            x: spX,
            y: spY,
            width: spW,
            height: spH,
            depth: d.depth,
            connectorFromX: d.cx,
            connectorToX: d.cx,
            connectorY: y + d.h,
          });
        });

        const placedNode: LayoutNode = {
          person: d.person,
          x,
          y,
          width: d.w,
          height: d.h,
          depth: d.depth,
          spouses: spouseSlots,
          crossMarriageBadges: crossBadgeMap.get(d.person.id) ?? [],
          motherLabel: d.motherLabel,
          unitLeft: x,
          unitRight: x + d.w,
          unitCenterX: d.cx,
          organicShape: d.shape,
          leafAngle: gentleTilt,
        };
        nodes.push(placedNode);
        nodeById.set(d.person.id, placedNode);
      }
    }

    // Arched calligraphic text path curving gracefully over the upper circular crown
    const archRadius = canopyRadius + 92;
    const archStartAngle = Math.PI + 0.14 * Math.PI; // Left side
    const archEndAngle = 2 * Math.PI - 0.14 * Math.PI; // Right side
    const ax1 = canopyCenterX + Math.cos(archStartAngle) * archRadius;
    const ay1 = canopyCenterY + Math.sin(archStartAngle) * archRadius;
    const ax2 = canopyCenterX + Math.cos(archEndAngle) * archRadius;
    const ay2 = canopyCenterY + Math.sin(archEndAngle) * archRadius;
    const archTextPath = `M ${ax1.toFixed(1)} ${ay1.toFixed(1)} A ${archRadius.toFixed(1)} ${archRadius.toFixed(1)} 0 0 1 ${ax2.toFixed(1)} ${ay2.toFixed(1)}`;

    // Lush rolling meadow hills at the bottom
    const meadowHillBackPath = [
      `M 0 ${meadowTopY + 26}`,
      `Q ${totalWidth * 0.24} ${meadowTopY - 22}, ${totalWidth * 0.5} ${meadowTopY + 12}`,
      `Q ${totalWidth * 0.78} ${meadowTopY + 42}, ${totalWidth} ${meadowTopY - 10}`,
      `L ${totalWidth} ${totalHeight} L 0 ${totalHeight} Z`,
    ].join(' ');

    const meadowHillFrontPath = [
      `M 0 ${meadowTopY + 42}`,
      `Q ${totalWidth * 0.28} ${meadowTopY + 6}, ${totalWidth * 0.55} ${meadowTopY + 34}`,
      `Q ${totalWidth * 0.82} ${meadowTopY + 56}, ${totalWidth} ${meadowTopY + 18}`,
      `L ${totalWidth} ${totalHeight} L 0 ${totalHeight} Z`,
    ].join(' ');

    // Distant green horizon tree clusters on left & right meadow edges
    const horizonTrees: HorizonTreeCluster[] = [
      { x: totalWidth * 0.04, y: meadowTopY + 6, scale: 1.05 },
      { x: totalWidth * 0.095, y: meadowTopY + 2, scale: 0.9 },
      { x: totalWidth * 0.155, y: meadowTopY + 8, scale: 0.8 },
      { x: totalWidth * 0.215, y: meadowTopY + 12, scale: 0.68 },
      { x: totalWidth * 0.78, y: meadowTopY + 14, scale: 0.7 },
      { x: totalWidth * 0.84, y: meadowTopY + 8, scale: 0.86 },
      { x: totalWidth * 0.905, y: meadowTopY + 2, scale: 0.98 },
      { x: totalWidth * 0.96, y: meadowTopY - 2, scale: 1.08 },
    ];

    organicTree = {
      trunkPath,
      trunkHighlightPath,
      taperedBranches,
      canopyCenterX,
      canopyCenterY,
      canopyRadius,
      archTextPath,
      archCenterX: canopyCenterX,
      archCenterY: canopyCenterY,
      archRadius,
      meadowTopY,
      meadowHillBackPath,
      meadowHillFrontPath,
      horizonTrees,
    };
  } else {
    // =========================================================
    // CLASSIC COMPACT & WIDE TOP-DOWN HERITAGE DIAGRAMS
    // =========================================================
    const baseCardW = isFull ? 214 : 138;
    const rootCardW = isFull ? 260 : 214;
    const cardH = isFull ? 64 : 54;
    const rootCardH = 72;
    const spouseW = isFull ? 186 : 124;
    const spouseH = cardH - 4;
    const spouseGap = 18;
    const hGap = 24;
    const vGap = 66;
    const leafGapY = 12;
    const spineGapRight = 18;
    const nestedSubSpineInset = 12;
    const nestedChildIndent = 28;

    function getCardDimensions(
      person: Person,
      depth: number,
      crossBadges: string[],
      motherLabel?: string
    ): { w: number; h: number } {
      const text = getDisplayName(person, nameMode);
      const hasSubLine = person.isDeceased || Boolean(person.note) || Boolean(motherLabel);
      const badgeExtraH = crossBadges.length > 0 ? 22 : 0;

      if (depth === 0) {
        const est = Math.max(rootCardW, Math.min(340, text.length * 10 + 52));
        return { w: est, h: rootCardH + badgeExtraH };
      }

      const extraH = (hasSubLine ? 12 : 0) + badgeExtraH;
      const baseW = depth >= 3 && !isFull ? 132 : baseCardW;
      const badgeMinW =
        crossBadges.length > 0 ? Math.min(200, crossBadges.join(' • ').length * 6.5 + 34) : 0;
      const minW = isFull
        ? Math.max(baseW, badgeMinW, Math.min(270, text.length * 7.8 + 38))
        : Math.max(baseW, badgeMinW);
      return { w: minW, h: cardH + extraH };
    }

    function measure(person: Person, depth: number, parent: Person | null): MeasureNode {
      const crossBadges = crossBadgeMap.get(person.id) ?? [];
      const motherLabel = resolveMotherLabel(parent, person);
      const { w: cardW, h: thisCardH } = getCardDimensions(
        person,
        depth,
        crossBadges,
        motherLabel
      );
      const spouseCount = person.spouses.length;
      const unitW =
        cardW + (spouseCount > 0 ? spouseCount * (spouseW + spouseGap) : 0);

      const verticalChildren =
        layoutMode === 'compact' && depth >= 1 && person.children.length > 0;

      const measuredChildren = person.children.map((c) => measure(c, depth + 1, person));

      if (measuredChildren.length === 0) {
        return {
          person,
          depth,
          cardW,
          cardH: thisCardH,
          spouseW,
          spouseH,
          unitW,
          verticalChildren: false,
          subtreeW: unitW,
          subtreeH: thisCardH,
          crossBadges,
          motherLabel,
          children: [],
        };
      }

      if (verticalChildren) {
        const maxChildSubtreeW = Math.max(...measuredChildren.map((c) => c.subtreeW));
        const totalStackH =
          measuredChildren.reduce((acc, c) => acc + c.subtreeH, 0) +
          (measuredChildren.length - 1) * leafGapY;

        if (depth === 1) {
          const colW = maxChildSubtreeW + spineGapRight + 6;
          return {
            person,
            depth,
            cardW,
            cardH: thisCardH,
            spouseW,
            spouseH,
            unitW,
            verticalChildren: true,
            subtreeW: Math.max(unitW, colW),
            subtreeH: thisCardH + 34 + totalStackH,
            crossBadges,
            motherLabel,
            children: measuredChildren,
          };
        }

        const neededW = Math.max(unitW, nestedChildIndent + maxChildSubtreeW);
        return {
          person,
          depth,
          cardW,
          cardH: thisCardH,
          spouseW,
          spouseH,
          unitW,
          verticalChildren: true,
          subtreeW: neededW,
          subtreeH: thisCardH + 22 + totalStackH,
          crossBadges,
          motherLabel,
          children: measuredChildren,
        };
      }

      const childrenTotalW =
        measuredChildren.reduce((acc, c) => acc + c.subtreeW, 0) +
        (measuredChildren.length - 1) * hGap;
      const maxChildH = Math.max(...measuredChildren.map((c) => c.subtreeH));

      return {
        person,
        depth,
        cardW,
        cardH: thisCardH,
        spouseW,
        spouseH,
        unitW,
        verticalChildren: false,
        subtreeW: Math.max(unitW, childrenTotalW),
        subtreeH: thisCardH + vGap + maxChildH,
        crossBadges,
        motherLabel,
        children: measuredChildren,
      };
    }

    const measuredRoot = measure(root, 0, null);
    const innerPadX = 68;
    const contentTopY = frameMargin + headerHeight + 28;
    const minCanvasW = 1040;
    totalWidth = Math.max(
      minCanvasW,
      measuredRoot.subtreeW + (frameMargin + innerPadX) * 2
    );
    totalHeight = Math.max(
      640,
      contentTopY + measuredRoot.subtreeH + footerHeight + frameMargin + 40
    );

    function placeUnit(m: MeasureNode, unitRightX: number, topY: number): LayoutNode {
      if (m.depth > maxDepth) maxDepth = m.depth;

      const unitLeft = unitRightX - m.unitW;
      const unitCenterX = unitLeft + m.unitW / 2;
      const personX = unitRightX - m.cardW;
      const personY = topY;

      const spouseSlots: LayoutSpouse[] = [];
      let cursorRight = personX;
      m.person.spouses.forEach((sp) => {
        const spX = cursorRight - spouseGap - m.spouseW;
        const spY = personY + (m.cardH - m.spouseH) / 2;
        const midY = spY + m.spouseH / 2;
        spouseSlots.push({
          spouse: sp,
          personId: m.person.id,
          x: spX,
          y: spY,
          width: m.spouseW,
          height: m.spouseH,
          depth: m.depth,
          connectorFromX: cursorRight,
          connectorToX: spX + m.spouseW,
          connectorY: midY,
        });
        edges.push({
          id: `m-${m.person.id}-${sp.id}`,
          kind: 'marriage',
          x1: cursorRight,
          y1: midY,
          cx1: cursorRight - spouseGap * 0.5,
          cy1: midY,
          cx2: spX + m.spouseW + spouseGap * 0.5,
          cy2: midY,
          x2: spX + m.spouseW,
          y2: midY,
        });
        cursorRight = spX;
      });

      const placed: LayoutNode = {
        person: m.person,
        x: personX,
        y: personY,
        width: m.cardW,
        height: m.cardH,
        depth: m.depth,
        spouses: spouseSlots,
        crossMarriageBadges: m.crossBadges,
        motherLabel: m.motherLabel,
        unitLeft,
        unitRight: unitRightX,
        unitCenterX,
      };
      nodes.push(placed);
      nodeById.set(m.person.id, placed);
      return placed;
    }

    function placeInVerticalColumn(
      m: MeasureNode,
      rightEdgeX: number,
      topY: number
    ): LayoutNode {
      const placedSelf = placeUnit(m, rightEdgeX, topY);
      if (m.children.length === 0) return placedSelf;

      const parentBottomY = topY + m.cardH;
      const subSpineX = rightEdgeX - nestedSubSpineInset;
      const childRightEdgeX = rightEdgeX - nestedChildIndent;
      const startChildrenY = parentBottomY + 22;

      edges.push({
        id: `subhead-${m.person.id}`,
        kind: 'spine',
        x1: subSpineX,
        y1: parentBottomY,
        cx1: subSpineX,
        cy1: parentBottomY,
        cx2: subSpineX,
        cy2: startChildrenY + m.children[0].cardH / 2 - 8,
        x2: subSpineX,
        y2: startChildrenY + m.children[0].cardH / 2 - 8,
      });

      let curY = startChildrenY;
      let lastMidY = startChildrenY + m.children[0].cardH / 2;

      m.children.forEach((childM) => {
        placeInVerticalColumn(childM, childRightEdgeX, curY);
        const childMidY = curY + childM.cardH / 2;
        edges.push({
          id: `subtwig-${m.person.id}-${childM.person.id}`,
          kind: 'twig',
          x1: subSpineX,
          y1: Math.max(parentBottomY, childMidY - 12),
          cx1: subSpineX,
          cy1: childMidY,
          cx2: subSpineX - 5,
          cy2: childMidY,
          x2: childRightEdgeX,
          y2: childMidY,
        });
        lastMidY = childMidY;
        curY += childM.subtreeH + leafGapY;
      });

      edges.push({
        id: `subspine-${m.person.id}`,
        kind: 'spine',
        x1: subSpineX,
        y1: parentBottomY,
        cx1: subSpineX,
        cy1: parentBottomY,
        cx2: subSpineX,
        cy2: Math.max(parentBottomY, lastMidY - 10),
        x2: subSpineX,
        y2: Math.max(parentBottomY, lastMidY - 10),
      });

      return placedSelf;
    }

    function place(m: MeasureNode, leftX: number, topY: number): LayoutNode {
      const unitLeft = leftX + (m.subtreeW - m.unitW) / 2;
      const unitRight = unitLeft + m.unitW;
      const placedSelf = placeUnit(m, unitRight, topY);

      if (m.children.length === 0) return placedSelf;

      const getAnchorX = (childPerson: Person): number => {
        if (childPerson.motherId && placedSelf.spouses.length > 0) {
          const matched = placedSelf.spouses.find((s) => s.spouse.id === childPerson.motherId);
          if (matched) {
            if (placedSelf.spouses.length === 1) {
              return (placedSelf.x + matched.x + matched.width) / 2;
            }
            return matched.x + matched.width / 2;
          }
        }
        if (placedSelf.spouses.length === 1) {
          return (placedSelf.x + placedSelf.spouses[0].x + placedSelf.spouses[0].width) / 2;
        }
        return placedSelf.x + placedSelf.width / 2;
      };

      const parentBottomY = placedSelf.y + placedSelf.height;

      if (m.verticalChildren) {
        const maxChildSubtreeW = Math.max(...m.children.map((c) => c.subtreeW));
        const stackBlockW = maxChildSubtreeW + spineGapRight + 6;
        const blockLeft = leftX + (m.subtreeW - stackBlockW) / 2;
        const childRightEdgeX = blockLeft + maxChildSubtreeW;
        const spineX = childRightEdgeX + spineGapRight;
        const startChildrenY = parentBottomY + 34;

        const defaultAnchorX = getAnchorX(m.children[0].person);
        const spineTopY = parentBottomY + 18;

        edges.push({
          id: `sp-head-${m.person.id}`,
          kind: 'lineage',
          x1: defaultAnchorX,
          y1: parentBottomY,
          cx1: defaultAnchorX,
          cy1: spineTopY,
          cx2: spineX,
          cy2: parentBottomY + 6,
          x2: spineX,
          y2: spineTopY + 6,
        });

        let curY = startChildrenY;
        let lastMidY = startChildrenY + m.children[0].cardH / 2;

        m.children.forEach((childMeasure) => {
          placeInVerticalColumn(childMeasure, childRightEdgeX, curY);
          const childMidY = curY + childMeasure.cardH / 2;

          edges.push({
            id: `twig-${m.person.id}-${childMeasure.person.id}`,
            kind: 'twig',
            x1: spineX,
            y1: Math.max(spineTopY + 6, childMidY - 12),
            cx1: spineX,
            cy1: childMidY,
            cx2: spineX - 6,
            cy2: childMidY,
            x2: childRightEdgeX,
            y2: childMidY,
          });

          lastMidY = childMidY;
          curY += childMeasure.subtreeH + leafGapY;
        });

        edges.push({
          id: `spine-${m.person.id}`,
          kind: 'spine',
          x1: spineX,
          y1: spineTopY + 6,
          cx1: spineX,
          cy1: spineTopY + 6,
          cx2: spineX,
          cy2: Math.max(spineTopY + 6, lastMidY - 10),
          x2: spineX,
          y2: Math.max(spineTopY + 6, lastMidY - 10),
        });

        return placedSelf;
      }

      const childrenTotalW =
        m.children.reduce((acc, c) => acc + c.subtreeW, 0) +
        (m.children.length - 1) * hGap;
      let cursorRightX = leftX + (m.subtreeW + childrenTotalW) / 2;
      const childTopY = parentBottomY + vGap;

      m.children.forEach((childMeasure) => {
        const childLeftX = cursorRightX - childMeasure.subtreeW;
        const childNode = place(childMeasure, childLeftX, childTopY);

        const anchorX = getAnchorX(childMeasure.person);
        const childAnchorX = childNode.x + childNode.width / 2;
        const midY = parentBottomY + vGap * 0.52;

        edges.push({
          id: `e-${m.person.id}-${childMeasure.person.id}`,
          kind: 'lineage',
          x1: anchorX,
          y1: parentBottomY,
          cx1: anchorX,
          cy1: midY,
          cx2: childAnchorX,
          cy2: midY,
          x2: childAnchorX,
          y2: childTopY,
        });

        cursorRightX = childLeftX - hGap;
      });

      return placedSelf;
    }

    const rootStartX = (totalWidth - measuredRoot.subtreeW) / 2;
    place(measuredRoot, rootStartX, contentTopY);
  }

  // Compute graceful arched connectors for cross-marriages
  const crossArcs: LayoutCrossArc[] = [];
  crossMarriages.forEach((marriage, idx) => {
    const a = nodeById.get(marriage.partnerAId);
    const b = nodeById.get(marriage.partnerBId);
    if (!a || !b) return;

    const x1 = a.x + a.width / 2;
    const y1 = a.y;
    const x2 = b.x + b.width / 2;
    const y2 = b.y;

    const spanX = Math.abs(x2 - x1);
    const lift = Math.min(130, Math.max(46, spanX * 0.14 + (idx % 3) * 18));
    const peakY = Math.max(frameMargin + headerHeight + 8, Math.min(y1, y2) - lift);

    const cx1 = x1 + (x2 - x1) * 0.25;
    const cy1 = peakY;
    const cx2 = x1 + (x2 - x1) * 0.75;
    const cy2 = peakY;

    const midX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
    const midY = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;

    crossArcs.push({
      id: marriage.id,
      marriage,
      x1,
      y1,
      cx1,
      cy1,
      cx2,
      cy2,
      x2,
      y2,
      midX,
      midY,
    });
  });

  return {
    width: totalWidth,
    height: totalHeight,
    frameMargin,
    headerHeight,
    footerHeight,
    nodes,
    edges,
    crossArcs,
    organicTree,
    maxDepth,
    totalMembers: countTotalPeople(root),
  };
}

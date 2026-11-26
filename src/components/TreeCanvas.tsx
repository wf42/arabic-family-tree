import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Search,
  UserPlus,
  Heart,
  Pencil,
  Trash2,
  ArrowRight,
  ArrowLeft,
  ArrowUpCircle,
  Inbox,
  X,
} from 'lucide-react';
import {
  CrossMarriage,
  DragPayload,
  NameDisplayMode,
  Person,
  Spouse,
  UnlinkedPerson,
} from '../types/family';
import { getDisplayName, LayoutNode, LayoutResult } from '../lib/layout';
import { getGenerationStyle, ThemePalette } from '../lib/themes';
import { findParent, getCrossPartnersForPerson, searchPeopleInTree } from '../lib/treeOps';
import { OrganicTreeBackdrop } from './OrganicTreeBackdrop';
import { OrganicNodeVisual } from './OrganicNodeVisual';

interface TreeCanvasProps {
  layout: LayoutResult;
  root: Person;
  crossMarriages: CrossMarriage[];
  showCrossMarriageLines: boolean;
  familyTitle: string;
  familySubtitle: string;
  theme: ThemePalette;
  nameMode: NameDisplayMode;
  selectedId: string | null;
  linkingPerson: UnlinkedPerson | null;
  onSelectPerson: (id: string | null) => void;
  onAddChild: (person: Person) => void;
  onAddSpouse: (person: Person) => void;
  onEditPerson: (person: Person) => void;
  onDeletePerson: (person: Person) => void;
  onMoveChildOrder: (parentId: string, childId: string, dir: 'earlier' | 'later') => void;
  onDetachToBox: (person: Person) => void;
  onPrependFather: () => void;
  onEditSpouse: (personId: string, spouse: Spouse) => void;
  onDeleteSpouse: (personId: string, spouse: Spouse) => void;
  onRemoveCrossMarriage: (marriageId: string, partnerName: string) => void;
  onDropOnPerson: (payload: DragPayload, targetPerson: Person) => void;
  onQuickLinkOnPerson: (targetPerson: Person) => void;
}

export const TreeCanvas: React.FC<TreeCanvasProps> = ({
  layout,
  root,
  crossMarriages,
  showCrossMarriageLines,
  familyTitle,
  familySubtitle,
  theme,
  nameMode,
  selectedId,
  linkingPerson,
  onSelectPerson,
  onAddChild,
  onAddSpouse,
  onEditPerson,
  onDeletePerson,
  onMoveChildOrder,
  onDetachToBox,
  onPrependFather,
  onEditSpouse,
  onDeleteSpouse,
  onRemoveCrossMarriage,
  onDropOnPerson,
  onQuickLinkOnPerson,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.72);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSpouseMenu, setActiveSpouseMenu] = useState<{
    personId: string;
    spouse: Spouse;
  } | null>(null);

  const fitToView = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw <= 0 || vh <= 0) return;

    const pad = 28;
    const fitScale = Math.min(
      1.05,
      Math.max(0.24, Math.min((vw - pad * 2) / layout.width, (vh - pad * 2) / layout.height))
    );
    const nx = (vw - layout.width * fitScale) / 2;
    const ny = (vh - layout.height * fitScale) / 2;
    setScale(fitScale);
    setOffset({ x: nx, y: Math.max(12, ny) });
  }, [layout.width, layout.height]);

  // Fit cleanly on mount and whenever layout dimensions change (StrictMode-safe)
  const layoutSizeKey = `${Math.round(layout.width / 80)}-${Math.round(layout.height / 80)}`;
  useEffect(() => {
    const timer = requestAnimationFrame(() => fitToView());
    return () => cancelAnimationFrame(timer);
  }, [layoutSizeKey, fitToView]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextScale = Math.min(2.2, Math.max(0.2, scale * factor));
    const ratio = nextScale / scale;

    setOffset({
      x: mouseX - (mouseX - offset.x) * ratio,
      y: mouseY - (mouseY - offset.y) * ratio,
    });
    setScale(nextScale);
  };

  const handlePointerDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-interactive="true"]')) return;

    setIsPanning(true);
    panStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    onSelectPerson(null);
    setActiveSpouseMenu(null);
  };

  const handlePointerMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setOffset({
      x: panStart.current.ox + (e.clientX - panStart.current.x),
      y: panStart.current.oy + (e.clientY - panStart.current.y),
    });
  };

  const handlePointerUp = () => {
    setIsPanning(false);
  };

  const zoomBy = (delta: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const cx = vp.clientWidth / 2;
    const cy = vp.clientHeight / 2;
    const nextScale = Math.min(2.2, Math.max(0.2, scale * delta));
    const ratio = nextScale / scale;
    setOffset({
      x: cx - (cx - offset.x) * ratio,
      y: cy - (cy - offset.y) * ratio,
    });
    setScale(nextScale);
  };

  const searchMatches = useMemo(
    () => searchPeopleInTree(root, searchQuery),
    [root, searchQuery]
  );

  const matchedIds = useMemo(
    () => new Set(searchMatches.map((p) => p.id)),
    [searchMatches]
  );

  const focusOnNode = (nodeId: string) => {
    const vp = viewportRef.current;
    const node = layout.nodes.find((n) => n.person.id === nodeId);
    if (!vp || !node) return;
    const targetScale = Math.max(scale, 0.9);
    const cx = node.x + node.width / 2;
    const cy = node.y + node.height / 2;
    setScale(targetScale);
    setOffset({
      x: vp.clientWidth / 2 - cx * targetScale,
      y: vp.clientHeight / 2 - cy * targetScale,
    });
    onSelectPerson(nodeId);
  };

  const selectedNode: LayoutNode | null = useMemo(
    () => layout.nodes.find((n) => n.person.id === selectedId) ?? null,
    [layout.nodes, selectedId]
  );

  const selectedParent = useMemo(
    () => (selectedNode && selectedNode.depth > 0 ? findParent(root, selectedNode.person.id) : null),
    [root, selectedNode]
  );

  const selectedSiblingIndex = useMemo(() => {
    if (!selectedParent || !selectedNode) return -1;
    return selectedParent.children.findIndex((c) => c.id === selectedNode.person.id);
  }, [selectedParent, selectedNode]);

  const selectedCrossPartners = useMemo(
    () =>
      selectedNode
        ? getCrossPartnersForPerson(root, crossMarriages, selectedNode.person.id)
        : [],
    [root, crossMarriages, selectedNode]
  );

  const highlightedPartnerIds = useMemo(
    () => new Set(selectedCrossPartners.map((cp) => cp.partner.id)),
    [selectedCrossPartners]
  );

  // Ornamental frame banner dimensions (mirrors exportImage.ts)
  const fm = layout.frameMargin;
  const bannerW = Math.min(
    layout.width - fm * 2 - 120,
    Math.max(440, (familyTitle || 'شجرة العائلة').length * 20 + 160)
  );
  const bannerH = familySubtitle.trim() ? 98 : 74;
  const bannerX = (layout.width - bannerW) / 2;
  const bannerY = fm + 28;

  const renderCornerMedallion = (cx: number, cy: number, key: string) => (
    <g key={key} transform={`translate(${cx}, ${cy})`}>
      <polygon
        points="0,-14 14,0 0,14 -14,0"
        fill={theme.canvasBg}
        stroke={theme.frameOuter}
        strokeWidth="2"
      />
      <polygon points="0,-8 8,0 0,8 -8,0" fill={theme.frameInner} />
      <circle cx="0" cy="0" r="2.5" fill={theme.canvasBg} />
    </g>
  );

  const handleNodeDragStart = (e: React.DragEvent, person: Person) => {
    if (person.id === root.id) {
      e.preventDefault();
      return;
    }
    const payload: DragPayload = {
      source: 'tree',
      personId: person.id,
      name: person.name,
    };
    e.dataTransfer.setData('application/json', JSON.stringify(payload));
    e.dataTransfer.setData('text/plain', person.name);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleNodeDragOver = (e: React.DragEvent, personId: string) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverId !== personId) setDragOverId(personId);
  };

  const handleNodeDrop = (e: React.DragEvent, targetPerson: Person) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverId(null);
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return;
      const payload = JSON.parse(raw) as DragPayload;
      if (payload.personId === targetPerson.id) return;
      onDropOnPerson(payload, targetPerson);
    } catch {
      // ignore invalid drag
    }
  };

  return (
    <div
      ref={viewportRef}
      className={`canvas-viewport ${isPanning ? 'panning' : ''}`}
      style={{ backgroundColor: theme.canvasBg }}
      onWheel={handleWheel}
      onMouseDown={handlePointerDown}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onMouseLeave={handlePointerUp}
    >
      {/* Floating top-left Search inside tree */}
      <div className="canvas-search-box" data-interactive="true">
        <Search size={15} />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث عن اسم في الشجرة..."
        />
        {searchQuery && (
          <button type="button" onClick={() => setSearchQuery('')} aria-label="مسح">
            <X size={13} />
          </button>
        )}
        {searchQuery.trim() && (
          <div className="canvas-search-results">
            {searchMatches.length === 0 ? (
              <div className="search-empty">لا يوجد فرد مطابق</div>
            ) : (
              searchMatches.slice(0, 8).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    focusOnNode(p.id);
                    setSearchQuery('');
                  }}
                >
                  <span>{p.name}</span>
                  {p.fullName && p.fullName !== p.name && <small>{p.fullName}</small>}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Floating bottom-left Zoom Controls */}
      <div className="zoom-dock" data-interactive="true">
        <button type="button" onClick={() => zoomBy(1.18)} title="تكبير">
          <ZoomIn size={16} />
        </button>
        <span className="zoom-pct">{Math.round(scale * 100)}%</span>
        <button type="button" onClick={() => zoomBy(0.84)} title="تصغير">
          <ZoomOut size={16} />
        </button>
        <div className="zoom-sep" />
        <button type="button" onClick={fitToView} title="احتواء الشجرة بالكامل">
          <Maximize2 size={15} />
          <span>احتواء</span>
        </button>
      </div>

      {/* Floating Inspector Bar for Selected Node */}
      {selectedNode && (
        <div
          className="inspector-bar"
          data-interactive="true"
          style={{ borderColor: theme.frameInner }}
        >
          <div className="inspector-info">
            <strong style={{ color: theme.frameOuter }}>
              {selectedNode.person.fullName || selectedNode.person.name}
            </strong>
            {selectedNode.person.note && (
              <span className="inspector-tag">{selectedNode.person.note}</span>
            )}
            {selectedNode.person.isDeceased && (
              <span className="inspector-tag">
                {selectedNode.person.gender === 'female' ? 'رحمها الله' : 'رحمه الله'}
              </span>
            )}
            {selectedCrossPartners.map(({ marriage, partner }) => (
              <span key={marriage.id} className="inspector-cross-pill">
                <button
                  type="button"
                  className="inspector-cross-jump"
                  onClick={() => focusOnNode(partner.id)}
                  title={`الانتقال إلى ${partner.name}`}
                >
                  {selectedNode.person.gender === 'female' ? 'زوجة' : 'زوج'} {partner.name}
                </button>
                <button
                  type="button"
                  className="inspector-cross-unlink"
                  onClick={() => onRemoveCrossMarriage(marriage.id, partner.name)}
                  title="فك رابط زواج الأقارب"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>

          <div className="inspector-actions">
            <button
              type="button"
              className="insp-btn primary"
              style={{ backgroundColor: theme.frameOuter, color: '#fff' }}
              onClick={() => onAddChild(selectedNode.person)}
            >
              <UserPlus size={14} />
              <span>ابن / ابنة</span>
            </button>

            <button
              type="button"
              className="insp-btn"
              onClick={() => onAddSpouse(selectedNode.person)}
            >
              <Heart size={14} />
              <span>زوج / زوجة</span>
            </button>

            {selectedNode.depth === 0 && (
              <button type="button" className="insp-btn" onClick={onPrependFather}>
                <ArrowUpCircle size={14} />
                <span>أب للجد</span>
              </button>
            )}

            <button
              type="button"
              className="insp-btn"
              onClick={() => onEditPerson(selectedNode.person)}
            >
              <Pencil size={14} />
              <span>تعديل</span>
            </button>

            {selectedParent && selectedParent.children.length > 1 && (
              <>
                <button
                  type="button"
                  className="insp-btn icon-only"
                  disabled={selectedSiblingIndex <= 0}
                  onClick={() =>
                    onMoveChildOrder(selectedParent.id, selectedNode.person.id, 'earlier')
                  }
                  title="تحريك لليمين (أكبر سناً)"
                >
                  <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  className="insp-btn icon-only"
                  disabled={selectedSiblingIndex >= selectedParent.children.length - 1}
                  onClick={() =>
                    onMoveChildOrder(selectedParent.id, selectedNode.person.id, 'later')
                  }
                  title="تحريك لليسار (أصغر سناً)"
                >
                  <ArrowLeft size={14} />
                </button>
              </>
            )}

            {selectedNode.depth > 0 && (
              <>
                <button
                  type="button"
                  className="insp-btn"
                  onClick={() => onDetachToBox(selectedNode.person)}
                  title="نقل إلى صندوق السحب والإفلات"
                >
                  <Inbox size={14} />
                  <span>للصندوق</span>
                </button>

                <button
                  type="button"
                  className="insp-btn danger"
                  onClick={() => onDeletePerson(selectedNode.person)}
                  title="حذف الفرد"
                >
                  <Trash2 size={14} />
                </button>
              </>
            )}

            <button
              type="button"
              className="insp-btn icon-only"
              onClick={() => onSelectPerson(null)}
              title="إغلاق"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Floating Inspector Bar for Selected Spouse */}
      {activeSpouseMenu && !selectedNode && (
        <div
          className="inspector-bar"
          data-interactive="true"
          style={{ borderColor: theme.spouseBorder }}
        >
          <div className="inspector-info">
            <strong style={{ color: theme.frameOuter }}>
              {activeSpouseMenu.spouse.fullName || activeSpouseMenu.spouse.name}
            </strong>
            <span className="inspector-tag">زوج / زوجة</span>
          </div>
          <div className="inspector-actions">
            <button
              type="button"
              className="insp-btn"
              onClick={() => {
                onEditSpouse(activeSpouseMenu.personId, activeSpouseMenu.spouse);
                setActiveSpouseMenu(null);
              }}
            >
              <Pencil size={14} />
              <span>تعديل</span>
            </button>
            <button
              type="button"
              className="insp-btn danger"
              onClick={() => {
                onDeleteSpouse(activeSpouseMenu.personId, activeSpouseMenu.spouse);
                setActiveSpouseMenu(null);
              }}
            >
              <Trash2 size={14} />
              <span>حذف</span>
            </button>
            <button
              type="button"
              className="insp-btn icon-only"
              onClick={() => setActiveSpouseMenu(null)}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Transformed Stage */}
      <div
        className="tree-stage"
        style={{
          width: layout.width,
          height: layout.height,
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
          transformOrigin: '0 0',
          backgroundColor: theme.canvasBg,
        }}
      >
        {/* SVG Backdrop: Organic Radial Tree Poster OR Manuscript Heritage Frame */}
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="tree-svg-layer"
        >
          {layout.organicTree ? (
            <OrganicTreeBackdrop
              organic={layout.organicTree}
              theme={theme}
              familyTitle={familyTitle || 'شجرة العائلة'}
              familySubtitle={familySubtitle || ''}
              canvasWidth={layout.width}
              canvasHeight={layout.height}
            />
          ) : (
            <>
              <defs>
                <pattern
                  id={`arabesque-pat-${theme.id}`}
                  width="48"
                  height="48"
                  patternUnits="userSpaceOnUse"
                >
                  <polygon
                    points="24,19 29,24 24,29 19,24"
                    fill="none"
                    stroke={theme.canvasPattern}
                    strokeWidth="1"
                  />
                </pattern>
              </defs>

              <rect
                x="0"
                y="0"
                width={layout.width}
                height={layout.height}
                fill={`url(#arabesque-pat-${theme.id})`}
              />

              {/* Ornamental Outer & Inner Frames */}
              <rect
                x={fm}
                y={fm}
                width={layout.width - fm * 2}
                height={layout.height - fm * 2}
                rx="16"
                fill="none"
                stroke={theme.frameOuter}
                strokeWidth="3"
              />
              <rect
                x={fm + 10}
                y={fm + 10}
                width={layout.width - (fm + 10) * 2}
                height={layout.height - (fm + 10) * 2}
                rx="11"
                fill="none"
                stroke={theme.frameInner}
                strokeWidth="1.5"
              />

              {renderCornerMedallion(fm + 5, fm + 5, 'tl')}
              {renderCornerMedallion(layout.width - fm - 5, fm + 5, 'tr')}
              {renderCornerMedallion(fm + 5, layout.height - fm - 5, 'bl')}
              {renderCornerMedallion(layout.width - fm - 5, layout.height - fm - 5, 'br')}

              {/* Family Title Crest Banner */}
              <g>
                <rect
                  x={bannerX}
                  y={bannerY}
                  width={bannerW}
                  height={bannerH}
                  rx="16"
                  fill={theme.crestBg}
                  stroke={theme.crestBorder}
                  strokeWidth="2.2"
                />
                <rect
                  x={bannerX + 6}
                  y={bannerY + 6}
                  width={bannerW - 12}
                  height={bannerH - 12}
                  rx="11"
                  fill="none"
                  stroke={theme.frameAccent}
                  strokeOpacity="0.5"
                  strokeWidth="1"
                />
                {[bannerX + 24, bannerX + bannerW - 24].map((dx, i) => (
                  <polygon
                    key={i}
                    points={`${dx},${bannerY + bannerH / 2 - 6} ${dx + 6},${bannerY + bannerH / 2} ${dx},${bannerY + bannerH / 2 + 6} ${dx - 6},${bannerY + bannerH / 2}`}
                    fill={theme.crestBorder}
                  />
                ))}
                <text
                  x={layout.width / 2}
                  y={familySubtitle.trim() ? bannerY + 41 : bannerY + bannerH / 2 + 6}
                  textAnchor="middle"
                  fill={theme.crestTitle}
                  style={{
                    fontFamily: '"Amiri", "Traditional Arabic", serif',
                    fontSize: '32px',
                    fontWeight: 700,
                  }}
                >
                  {familyTitle || 'شجرة العائلة'}
                </text>
                {familySubtitle.trim() && (
                  <text
                    x={layout.width / 2}
                    y={bannerY + 76}
                    textAnchor="middle"
                    fill={theme.crestSubtitle}
                    style={{
                      fontFamily: '"IBM Plex Sans Arabic", sans-serif',
                      fontSize: '15px',
                      fontWeight: 500,
                    }}
                  >
                    {familySubtitle}
                  </text>
                )}
              </g>

              {/* Lineage & Marriage Edges */}
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                {layout.edges.map((edge) => {
                  if (edge.kind === 'marriage') {
                    const mx = (edge.x1 + edge.x2) / 2;
                    const my = (edge.y1 + edge.y2) / 2;
                    return (
                      <g key={edge.id}>
                        <line
                          x1={edge.x1}
                          y1={edge.y1}
                          x2={edge.x2}
                          y2={edge.y2}
                          stroke={theme.marriageColor}
                          strokeWidth="2"
                          strokeDasharray="4 3"
                        />
                        <circle cx={mx} cy={my} r="4" fill={theme.marriageColor} />
                      </g>
                    );
                  }
                  if (edge.kind === 'spine') {
                    return (
                      <line
                        key={edge.id}
                        x1={edge.x1}
                        y1={edge.y1}
                        x2={edge.x2}
                        y2={edge.y2}
                        stroke={theme.edgeColor}
                        strokeWidth={edge.strokeWidth ?? 2.1}
                      />
                    );
                  }
                  const d = `M ${edge.x1} ${edge.y1} C ${edge.cx1} ${edge.cy1}, ${edge.cx2} ${edge.cy2}, ${edge.x2} ${edge.y2}`;
                  return (
                    <path
                      key={edge.id}
                      d={d}
                      stroke={theme.edgeColor}
                      strokeWidth={edge.strokeWidth ?? (edge.kind === 'twig' ? 1.8 : 2.1)}
                    />
                  );
                })}
              </g>

              {/* Footer Legend inside SVG */}
              <g
                transform={`translate(0, ${layout.height - fm - 28})`}
                direction="rtl"
                style={{
                  fontFamily: '"IBM Plex Sans Arabic", sans-serif',
                  fontSize: '13.5px',
                  fontWeight: 500,
                }}
              >
                <text x={fm + 32} y="4" fill={theme.generations[1].subtext} textAnchor="end">
                  إجمالي الأفراد: {layout.totalMembers}
                </text>
                <g transform={`translate(${layout.width - fm - 32}, 0)`}>
                  <circle cx="-6" cy="0" r="5.5" fill={theme.maleAccent} />
                  <text x="-18" y="4" fill={theme.generations[1].subtext} textAnchor="start">
                    ذكور
                  </text>
                  <circle cx="-84" cy="0" r="5.5" fill={theme.femaleAccent} />
                  <text x="-96" y="4" fill={theme.generations[1].subtext} textAnchor="start">
                    إناث
                  </text>
                  <circle cx="-164" cy="0" r="5.5" fill={theme.spouseBorder} />
                  <text x="-176" y="4" fill={theme.generations[1].subtext} textAnchor="start">
                    الأزواج
                  </text>
                  {layout.crossArcs.length > 0 && (
                    <>
                      <circle cx="-254" cy="0" r="5.5" fill={theme.marriageColor} />
                      <text x="-266" y="4" fill={theme.generations[1].subtext} textAnchor="start">
                        زواج أقارب
                      </text>
                    </>
                  )}
                </g>
              </g>
            </>
          )}
        </svg>

        {/* Interactive Person & Spouse Cards Layer */}
        <div className="tree-cards-layer">
          {layout.nodes.map((node) => {
            const gen = getGenerationStyle(theme, node.depth);
            const isRoot = node.depth === 0;
            const isFemale = node.person.gender === 'female';
            const isSelected = selectedId === node.person.id;
            const isPartnerHighlighted = highlightedPartnerIds.has(node.person.id);
            const isDragTarget = dragOverId === node.person.id;
            const isSearchHit = matchedIds.has(node.person.id);
            const displayName = getDisplayName(node.person, nameMode);

            const bg = !isRoot && isFemale ? theme.femaleCardTint : gen.bg;
            const borderCol = isRoot ? gen.border : isFemale ? theme.femaleAccent : gen.border;
            const barCol = isRoot ? gen.accentBar : isFemale ? theme.femaleAccent : theme.maleAccent;

            const subParts = [
              node.person.note,
              node.motherLabel,
              node.person.isDeceased ? (isFemale ? 'رحمها الله' : 'رحمه الله') : null,
            ].filter(Boolean);

            const isOrganicShape = Boolean(node.organicShape);
            const isTrunkFounder = node.organicShape === 'trunk';

            return (
              <React.Fragment key={node.person.id}>
                <div
                  data-interactive="true"
                  draggable={!isRoot}
                  onDragStart={(e) => handleNodeDragStart(e, node.person)}
                  onDragOver={(e) => handleNodeDragOver(e, node.person.id)}
                  onDragLeave={() => {
                    if (dragOverId === node.person.id) setDragOverId(null);
                  }}
                  onDrop={(e) => handleNodeDrop(e, node.person)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveSpouseMenu(null);
                    if (linkingPerson) {
                      onQuickLinkOnPerson(node.person);
                    } else {
                      onSelectPerson(isSelected ? null : node.person.id);
                    }
                  }}
                  className={`tree-node-card ${isRoot && !isOrganicShape ? 'is-root' : ''} ${
                    isOrganicShape ? 'is-organic-node' : ''
                  } ${isTrunkFounder ? 'is-organic-trunk' : ''} ${
                    node.organicShape === 'leaf' || node.organicShape === 'gold-leaf'
                      ? 'is-organic-leaf'
                      : ''
                  } ${node.organicShape === 'oval' ? 'is-organic-bough' : ''} ${
                    isSelected ? 'is-selected' : ''
                  } ${isPartnerHighlighted ? 'is-partner-highlight' : ''} ${
                    isDragTarget ? 'is-drop-target' : ''
                  } ${linkingPerson ? 'is-link-candidate' : ''} ${
                    isSearchHit ? 'is-search-hit' : ''
                  }`}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: node.width,
                    height: node.height,
                    backgroundColor: isOrganicShape ? 'transparent' : bg,
                    borderColor: isOrganicShape
                      ? 'transparent'
                      : isDragTarget || isPartnerHighlighted
                      ? theme.frameInner
                      : borderCol,
                    color: isTrunkFounder
                      ? '#FFFFFF'
                      : isOrganicShape
                      ? '#172909'
                      : gen.text,
                  }}
                  title={node.person.fullName || node.person.name}
                >
                  {node.organicShape ? (
                    <OrganicNodeVisual
                      shape={node.organicShape}
                      width={node.width}
                      height={node.height}
                      isFemale={isFemale}
                      angle={node.leafAngle}
                      isSelected={isSelected || isDragTarget || isPartnerHighlighted}
                    />
                  ) : (
                    <span
                      className="node-accent-bar"
                      style={{ backgroundColor: barCol, width: isRoot ? 7 : 5 }}
                    />
                  )}
                  <div className="node-content">
                    <div
                      className={`node-name ${
                        isTrunkFounder
                          ? 'trunk-founder-name'
                          : isRoot
                          ? 'root-name'
                          : isOrganicShape
                          ? 'organic-leaf-name'
                          : ''
                      }`}
                    >
                      {displayName}
                    </div>
                    {subParts.length > 0 && !isTrunkFounder && (
                      <div
                        className="node-sub"
                        style={{ color: isOrganicShape ? '#2B4212' : gen.subtext }}
                      >
                        {subParts.join(' • ')}
                      </div>
                    )}
                    {node.crossMarriageBadges.length > 0 && (
                      <div
                        className="node-cross-badge"
                        style={{
                          backgroundColor: isRoot ? 'rgba(201, 158, 76, 0.25)' : theme.spouseBg,
                          borderColor: theme.marriageColor,
                          color: isRoot ? theme.crestSubtitle : theme.marriageColor,
                        }}
                      >
                        {node.crossMarriageBadges.join(' • ')}
                      </div>
                    )}
                  </div>

                  {isDragTarget && (
                    <div
                      className="drop-pill-badge"
                      style={{ backgroundColor: theme.frameOuter, color: '#fff' }}
                    >
                      أفلت للربط
                    </div>
                  )}
                </div>

                {/* Spouse Cards */}
                {node.spouses.map((sp) => (
                  <div
                    key={sp.spouse.id}
                    data-interactive="true"
                    className={`tree-spouse-card ${
                      activeSpouseMenu?.spouse.id === sp.spouse.id ? 'is-selected' : ''
                    }`}
                    style={{
                      left: sp.x,
                      top: sp.y,
                      width: sp.width,
                      height: sp.height,
                      backgroundColor: theme.spouseBg,
                      borderColor: theme.spouseBorder,
                      color: theme.spouseText,
                    }}
                    title={sp.spouse.fullName || sp.spouse.name}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectPerson(null);
                      setActiveSpouseMenu({ personId: node.person.id, spouse: sp.spouse });
                    }}
                  >
                    <div className="node-content">
                      <div className="spouse-name">
                        {getDisplayName(sp.spouse, nameMode)}
                      </div>
                      {(sp.spouse.note || sp.spouse.isDeceased) && (
                        <div className="node-sub" style={{ color: theme.deceasedText }}>
                          {[
                            sp.spouse.note,
                            sp.spouse.isDeceased
                              ? sp.spouse.gender === 'female'
                                ? 'رحمها الله'
                                : 'رحمه الله'
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </React.Fragment>
            );
          })}
        </div>

        {/* Cross-Marriage Golden Arcs Overlay */}
        {showCrossMarriageLines && layout.crossArcs.length > 0 && (
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="tree-cross-overlay"
          >
            {layout.crossArcs.map((arc) => {
              const isHighlighted =
                selectedId === arc.marriage.partnerAId ||
                selectedId === arc.marriage.partnerBId;
              const d = `M ${arc.x1} ${arc.y1} C ${arc.cx1} ${arc.cy1}, ${arc.cx2} ${arc.cy2}, ${arc.x2} ${arc.y2}`;
              return (
                <g key={arc.id} opacity={selectedId && !isHighlighted ? 0.35 : 0.92}>
                  <path
                    d={d}
                    fill="none"
                    stroke={theme.marriageColor}
                    strokeWidth={isHighlighted ? 3 : 2.1}
                    strokeDasharray={isHighlighted ? undefined : '7 4'}
                    strokeLinecap="round"
                  />
                  {/* Twin intertwined rings emblem at midpoint */}
                  <circle cx={arc.midX} cy={arc.midY} r="10" fill={theme.canvasBg} />
                  <circle
                    cx={arc.midX - 3.5}
                    cy={arc.midY}
                    r="4.5"
                    fill="none"
                    stroke={theme.marriageColor}
                    strokeWidth="1.8"
                  />
                  <circle
                    cx={arc.midX + 3.5}
                    cy={arc.midY}
                    r="4.5"
                    fill="none"
                    stroke={theme.marriageColor}
                    strokeWidth="1.8"
                  />
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
};

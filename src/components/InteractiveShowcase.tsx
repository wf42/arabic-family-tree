import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  Pencil,
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  ChevronDown,
  ChevronLeft,
  Users,
  Heart,
  Sparkles,
  X,
  Plus,
  Minus,
  Layers,
  Image as ImageIcon,
  FileCode2,
  Globe,
  FileJson,
  Expand,
  Shrink,
  Trees,
} from 'lucide-react';
import { FamilyTreeState, LayoutMode, Person, ThemeId } from '../types/family';
import { computeTreeLayout, getDisplayName } from '../lib/layout';
import { getGenerationStyle, THEME_LIST, THEMES } from '../lib/themes';
import {
  countDescendants,
  findParent,
  findPerson,
  getCrossPartnersForPerson,
  searchPeopleInTree,
} from '../lib/treeOps';
import { computeMaxGenerationDepth } from '../lib/storage';
import { OrganicTreeBackdrop } from './OrganicTreeBackdrop';
import { OrganicNodeVisual } from './OrganicNodeVisual';

interface InteractiveShowcaseProps {
  state: FamilyTreeState;
  isExporting: boolean;
  onBackToHome: () => void;
  onSwitchToEditor: () => void;
  onChangeTheme: (id: ThemeId) => void;
  onChangeLayout: (mode: LayoutMode) => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportJson: () => void;
  onExportHtml: () => void;
}

function pruneTreeForView(
  node: Person,
  collapsedIds: Set<string>,
  maxVisibleDepth: number | null,
  depth = 0
): Person {
  if (
    collapsedIds.has(node.id) ||
    (maxVisibleDepth !== null && depth >= maxVisibleDepth)
  ) {
    return { ...node, children: [] };
  }
  return {
    ...node,
    children: node.children.map((c) =>
      pruneTreeForView(c, collapsedIds, maxVisibleDepth, depth + 1)
    ),
  };
}

function findAncestorChain(root: Person, targetId: string): Person[] {
  if (root.id === targetId) return [root];
  for (const child of root.children) {
    const sub = findAncestorChain(child, targetId);
    if (sub.length > 0) return [root, ...sub];
  }
  return [];
}

function collectNodeIdsAtDepth(root: Person, targetDepth: number, depth = 0): string[] {
  if (depth === targetDepth) return root.children.length > 0 ? [root.id] : [];
  return root.children.flatMap((c) => collectNodeIdsAtDepth(c, targetDepth, depth + 1));
}

export const InteractiveShowcase: React.FC<InteractiveShowcaseProps> = ({
  state,
  isExporting,
  onBackToHome,
  onSwitchToEditor,
  onChangeTheme,
  onChangeLayout,
  onExportPng,
  onExportSvg,
  onExportJson,
  onExportHtml,
}) => {
  const theme = THEMES[state.theme];
  const shellRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [maxVisibleDepth, setMaxVisibleDepth] = useState<number | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [scale, setScale] = useState(0.5);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [animateCamera, setAnimateCamera] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  const totalMaxDepth = useMemo(
    () => computeMaxGenerationDepth(state.root),
    [state.root]
  );

  // Build visible tree taking branch collapse + generation filter into account
  const visibleRoot = useMemo(
    () => pruneTreeForView(state.root, collapsedIds, maxVisibleDepth),
    [state.root, collapsedIds, maxVisibleDepth]
  );

  const layout = useMemo(
    () =>
      computeTreeLayout(
        visibleRoot,
        state.layoutMode,
        state.nameMode,
        state.crossMarriages
      ),
    [visibleRoot, state.layoutMode, state.nameMode, state.crossMarriages]
  );

  // Map original person metadata (real child counts) for expand/collapse badges
  const originalChildrenCount = useMemo(() => {
    const map = new Map<string, number>();
    const walk = (p: Person) => {
      map.set(p.id, p.children.length);
      p.children.forEach(walk);
    };
    walk(state.root);
    return map;
  }, [state.root]);

  const fitToView = useCallback(
    (smooth = false) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const vw = vp.clientWidth;
      const vh = vp.clientHeight;
      if (vw <= 0 || vh <= 0) return;

      const padX = 36;
      const topReserve = 82;
      const bottomReserve = 76;
      const fitScale = Math.min(
        1.05,
        Math.max(
          0.22,
          Math.min(
            (vw - padX * 2) / layout.width,
            (vh - topReserve - bottomReserve) / layout.height
          )
        )
      );
      const nx = (vw - layout.width * fitScale) / 2;
      const ny = topReserve + Math.max(0, (vh - topReserve - bottomReserve - layout.height * fitScale) / 2);
      setAnimateCamera(smooth);
      setScale(fitScale);
      setOffset({ x: nx, y: ny });
    },
    [layout.width, layout.height]
  );

  const sizeKey = `${Math.round(layout.width / 80)}-${Math.round(layout.height / 80)}`;
  useEffect(() => {
    const timer = requestAnimationFrame(() => fitToView(false));
    return () => cancelAnimationFrame(timer);
  }, [sizeKey, fitToView]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && shellRef.current) {
      await shellRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const flyToPerson = useCallback(
    (personId: string) => {
      // Automatically expand any collapsed ancestors so the target is visible!
      const chain = findAncestorChain(state.root, personId);
      if (chain.length > 1) {
        const ancestorIds = chain.slice(0, -1).map((a) => a.id);
        setCollapsedIds((prev) => {
          const needsChange = ancestorIds.some((id) => prev.has(id));
          if (!needsChange) return prev;
          const next = new Set(prev);
          ancestorIds.forEach((id) => next.delete(id));
          return next;
        });
        if (maxVisibleDepth !== null && chain.length - 1 > maxVisibleDepth) {
          setMaxVisibleDepth(null);
        }
      }

      setFocusedId(personId);
      requestAnimationFrame(() => {
        const vp = viewportRef.current;
        const node = layout.nodes.find((n) => n.person.id === personId);
        if (!vp || !node) return;
        const targetScale = Math.max(scale, 0.92);
        const cx = node.x + node.width / 2;
        const cy = node.y + node.height / 2;
        // Shift slightly left so the right-side dossier panel doesn't cover the card
        const shiftX = -120;
        setAnimateCamera(true);
        setScale(targetScale);
        setOffset({
          x: vp.clientWidth / 2 + shiftX - cx * targetScale,
          y: vp.clientHeight / 2 - cy * targetScale,
        });
      });
    },
    [state.root, maxVisibleDepth, layout.nodes, scale]
  );

  // Spotlight calculation for focused member
  const focusedPerson = useMemo(
    () => (focusedId ? findPerson(state.root, focusedId) : null),
    [state.root, focusedId]
  );

  const focusedChain = useMemo(
    () => (focusedId ? findAncestorChain(state.root, focusedId) : []),
    [state.root, focusedId]
  );

  const focusedParent = useMemo(
    () => (focusedId ? findParent(state.root, focusedId) : null),
    [state.root, focusedId]
  );

  const focusedCrossPartners = useMemo(
    () =>
      focusedId ? getCrossPartnersForPerson(state.root, state.crossMarriages, focusedId) : [],
    [state.root, state.crossMarriages, focusedId]
  );

  const spotlightIds = useMemo(() => {
    if (!focusedPerson) return null;
    const set = new Set<string>();
    focusedChain.forEach((p) => set.add(p.id));
    focusedPerson.children.forEach((c) => set.add(c.id));
    focusedCrossPartners.forEach(({ partner }) => set.add(partner.id));
    return set;
  }, [focusedPerson, focusedChain, focusedCrossPartners]);

  const spotlightEdgeKeys = useMemo(() => {
    if (!focusedPerson) return null;
    const keys = new Set<string>();
    // Direct ancestor edges along chain
    for (let i = 0; i < focusedChain.length - 1; i++) {
      const pId = focusedChain[i].id;
      const cId = focusedChain[i + 1].id;
      keys.add(`e-${pId}-${cId}`);
      keys.add(`twig-${pId}-${cId}`);
      keys.add(`subtwig-${pId}-${cId}`);
      keys.add(`sp-head-${pId}`);
      keys.add(`spine-${pId}`);
      keys.add(`subhead-${pId}`);
      keys.add(`subspine-${pId}`);
    }
    // Direct children edges of the focused person
    if (focusedPerson.children.length > 0) {
      keys.add(`sp-head-${focusedPerson.id}`);
      keys.add(`spine-${focusedPerson.id}`);
      keys.add(`subhead-${focusedPerson.id}`);
      keys.add(`subspine-${focusedPerson.id}`);
      for (const ch of focusedPerson.children) {
        keys.add(`e-${focusedPerson.id}-${ch.id}`);
        keys.add(`twig-${focusedPerson.id}-${ch.id}`);
        keys.add(`subtwig-${focusedPerson.id}-${ch.id}`);
      }
    }
    // Direct marriage edges of focused person
    for (const sp of focusedPerson.spouses) {
      keys.add(`m-${focusedPerson.id}-${sp.id}`);
    }
    return keys;
  }, [focusedPerson, focusedChain]);

  const toggleBranch = (personId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  };

  const collapseBranchesToGen2 = () => {
    const gen1Ids = collectNodeIdsAtDepth(state.root, 1);
    setCollapsedIds(new Set(gen1Ids));
    setMaxVisibleDepth(null);
  };

  const expandAllBranches = () => {
    setCollapsedIds(new Set());
    setMaxVisibleDepth(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextScale = Math.min(2.2, Math.max(0.2, scale * factor));
    const ratio = nextScale / scale;
    setAnimateCamera(false);
    setOffset({
      x: mx - (mx - offset.x) * ratio,
      y: my - (my - offset.y) * ratio,
    });
    setScale(nextScale);
  };

  const handlePointerDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-interactive="true"]')) return;
    setAnimateCamera(false);
    setIsPanning(true);
    panStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };

  const handlePointerMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setOffset({
      x: panStart.current.ox + (e.clientX - panStart.current.x),
      y: panStart.current.oy + (e.clientY - panStart.current.y),
    });
  };

  const zoomBy = (delta: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const cx = vp.clientWidth / 2;
    const cy = vp.clientHeight / 2;
    const nextScale = Math.min(2.2, Math.max(0.2, scale * delta));
    const ratio = nextScale / scale;
    setAnimateCamera(true);
    setOffset({
      x: cx - (cx - offset.x) * ratio,
      y: cy - (cy - offset.y) * ratio,
    });
    setScale(nextScale);
  };

  const searchMatches = useMemo(
    () => searchPeopleInTree(state.root, searchQuery),
    [state.root, searchQuery]
  );

  // Frame banner geometry
  const fm = layout.frameMargin;
  const title = state.familyTitle || 'شجرة العائلة';
  const subtitle = state.familySubtitle || '';
  const bannerW = Math.min(
    layout.width - fm * 2 - 120,
    Math.max(440, title.length * 20 + 160)
  );
  const bannerH = subtitle.trim() ? 98 : 74;
  const bannerX = (layout.width - bannerW) / 2;
  const bannerY = fm + 28;

  const generationNames = [
    'الجد المؤسس',
    'الجيل الثاني (الأبناء)',
    'الجيل الثالث (الأحفاد)',
    'الجيل الرابع (أبناء الأحفاد)',
    'الجيل الخامس',
  ];

  const siblings = useMemo(() => {
    if (!focusedParent || !focusedPerson) return [];
    return focusedParent.children.filter((c) => c.id !== focusedPerson.id);
  }, [focusedParent, focusedPerson]);

  return (
    <div
      ref={shellRef}
      className="showcase-shell"
      style={{ backgroundColor: theme.canvasBg }}
    >
      {/* Floating Glass Top Bar */}
      <header
        className="showcase-topbar"
        style={{
          backgroundColor: theme.toolbarBg,
          borderColor: theme.toolbarBorder,
          color: theme.toolbarText,
        }}
      >
        <div className="topbar-group">
          <button type="button" className="tb-btn" onClick={onBackToHome} title="العودة لبروفايلات العائلات">
            <Home size={16} />
            <span className="tb-label">العائلات</span>
          </button>

          <div className="tb-divider" />

          <div className="showcase-title-block">
            <span className="showcase-badge">
              <Sparkles size={12} /> عرض تفاعلي
            </span>
            <h1 className="showcase-title">{title}</h1>
          </div>
        </div>

        {/* Center Search & Fly */}
        <div className="showcase-search-wrap">
          <Search size={15} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث وانتقل لأي فرد..."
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
                      flyToPerson(p.id);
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

        {/* Left Controls */}
        <div className="topbar-group">
          <div className="tb-swatches">
            {THEME_LIST.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`tb-swatch ${t.id === theme.id ? 'active' : ''}`}
                onClick={() => onChangeTheme(t.id)}
                title={t.label}
                style={{
                  background: `linear-gradient(135deg, ${t.swatchPrimary} 55%, ${t.swatchAccent} 55%)`,
                }}
              />
            ))}
          </div>

          <button
            type="button"
            className={`tb-btn ${state.layoutMode === 'organic' ? 'tb-btn-gold-active' : ''}`}
            onClick={() =>
              onChangeLayout(state.layoutMode === 'organic' ? 'compact' : 'organic')
            }
            title="التبديل بين عرض الشجرة الحقيقية المتفرعة والمخطط الهرمي"
          >
            <Trees size={15} />
            <span className="tb-label">
              {state.layoutMode === 'organic' ? 'مخطط هرمي' : 'شجرة حقيقية'}
            </span>
          </button>

          <button
            type="button"
            className="tb-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'إنهاء ملء الشاشة' : 'عرض بملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>

          {/* Export Dropdown */}
          <div className="tb-menu-wrap">
            <button
              type="button"
              className="tb-export-btn"
              disabled={isExporting}
              onClick={() => setExportOpen((o) => !o)}
              style={{
                background: `linear-gradient(135deg, ${theme.frameInner}, ${theme.frameAccent})`,
                color: '#17120A',
              }}
            >
              <Download size={15} />
              <span>{isExporting ? 'جاري التصدير...' : 'تصدير'}</span>
              <ChevronDown size={14} />
            </button>
            {exportOpen && (
              <>
                <div className="tb-backdrop" onClick={() => setExportOpen(false)} />
                <div className="tb-dropdown export-dropdown">
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExportPng();
                    }}
                  >
                    <ImageIcon size={15} />
                    <span>حفظ صورة عالية الدقة (PNG)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExportSvg();
                    }}
                  >
                    <FileCode2 size={15} />
                    <span>حفظ فيكتور للطباعة (SVG)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExportHtml();
                    }}
                  >
                    <Globe size={15} />
                    <span>تصدير صفحة تفاعلية (HTML)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      onExportJson();
                    }}
                  >
                    <FileJson size={15} />
                    <span>حفظ ملف بيانات العائلة (JSON)</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            className="tb-btn"
            onClick={onSwitchToEditor}
            title="العودة لوضع التعديل"
          >
            <Pencil size={15} />
            <span className="tb-label">تعديل</span>
          </button>
        </div>
      </header>

      {/* Interactive Pan/Zoom Canvas */}
      <div
        ref={viewportRef}
        className={`canvas-viewport ${isPanning ? 'panning' : ''}`}
        onWheel={handleWheel}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={() => setIsPanning(false)}
        onMouseLeave={() => setIsPanning(false)}
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest('[data-interactive="true"]')) {
            setFocusedId(null);
          }
        }}
      >
        <div
          className={`tree-stage ${animateCamera ? 'camera-smooth' : ''}`}
          style={{
            width: layout.width,
            height: layout.height,
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transformOrigin: '0 0',
            backgroundColor: theme.canvasBg,
          }}
        >
          {/* SVG Backdrop */}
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
                familyTitle={title}
                familySubtitle={subtitle}
                canvasWidth={layout.width}
                canvasHeight={layout.height}
                spotlightBranchIds={spotlightEdgeKeys}
              />
            ) : (
              <>
                <defs>
                  <pattern
                    id={`show-pat-${theme.id}`}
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
                  width={layout.width}
                  height={layout.height}
                  fill={`url(#show-pat-${theme.id})`}
                />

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

                {/* Crest */}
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
                  <text
                    x={layout.width / 2}
                    y={subtitle.trim() ? bannerY + 41 : bannerY + bannerH / 2 + 6}
                    textAnchor="middle"
                    fill={theme.crestTitle}
                    style={{
                      fontFamily: '"Amiri", "Traditional Arabic", serif',
                      fontSize: '32px',
                      fontWeight: 700,
                    }}
                  >
                    {title}
                  </text>
                  {subtitle.trim() && (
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
                      {subtitle}
                    </text>
                  )}
                </g>

                {/* Edges */}
                <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                  {layout.edges.map((edge) => {
                    const isEdgeOnSpotlight =
                      !spotlightEdgeKeys || spotlightEdgeKeys.has(edge.id);

                    if (edge.kind === 'marriage') {
                      const mx = (edge.x1 + edge.x2) / 2;
                      const my = (edge.y1 + edge.y2) / 2;
                      return (
                        <g key={edge.id} opacity={isEdgeOnSpotlight ? 1 : 0.2}>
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

                    const strokeCol =
                      spotlightIds && isEdgeOnSpotlight ? theme.frameInner : theme.edgeColor;
                    const baseEdgeW =
                      edge.strokeWidth ?? (edge.kind === 'twig' ? 1.8 : 2.1);
                    const strokeW =
                      spotlightIds && isEdgeOnSpotlight ? Math.max(2.8, baseEdgeW) : baseEdgeW;

                    if (edge.kind === 'spine') {
                      return (
                        <line
                          key={edge.id}
                          x1={edge.x1}
                          y1={edge.y1}
                          x2={edge.x2}
                          y2={edge.y2}
                          stroke={strokeCol}
                          strokeWidth={strokeW}
                          opacity={isEdgeOnSpotlight ? 1 : 0.22}
                        />
                      );
                    }

                    const d = `M ${edge.x1} ${edge.y1} C ${edge.cx1} ${edge.cy1}, ${edge.cx2} ${edge.cy2}, ${edge.x2} ${edge.y2}`;
                    return (
                      <path
                        key={edge.id}
                        d={d}
                        stroke={strokeCol}
                        strokeWidth={strokeW}
                        opacity={isEdgeOnSpotlight ? 1 : 0.22}
                      />
                    );
                  })}
                </g>
              </>
            )}
          </svg>

          {/* Interactive Cards with Spotlight & Expand/Collapse Pills */}
          <div className="tree-cards-layer">
            {layout.nodes.map((node) => {
              const gen = getGenerationStyle(theme, node.depth);
              const isRoot = node.depth === 0;
              const isFemale = node.person.gender === 'female';
              const isFocused = focusedId === node.person.id;
              const isInSpotlight = !spotlightIds || spotlightIds.has(node.person.id);
              const realChildCount = originalChildrenCount.get(node.person.id) ?? 0;
              const isCollapsed =
                collapsedIds.has(node.person.id) ||
                (maxVisibleDepth !== null &&
                  node.depth >= maxVisibleDepth &&
                  realChildCount > 0);

              const bg = !isRoot && isFemale ? theme.femaleCardTint : gen.bg;
              const borderCol = isRoot ? gen.border : isFemale ? theme.femaleAccent : gen.border;
              const barCol = isRoot
                ? gen.accentBar
                : isFemale
                ? theme.femaleAccent
                : theme.maleAccent;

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
                    className={`tree-node-card showcase-card ${isRoot && !isOrganicShape ? 'is-root' : ''} ${
                      isOrganicShape ? 'is-organic-node' : ''
                    } ${isTrunkFounder ? 'is-organic-trunk' : ''} ${
                      node.organicShape === 'leaf' || node.organicShape === 'gold-leaf'
                        ? 'is-organic-leaf'
                        : ''
                    } ${node.organicShape === 'oval' ? 'is-organic-bough' : ''} ${
                      isFocused ? 'is-selected' : ''
                    } ${!isInSpotlight ? 'is-dimmed' : ''}`}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: node.width,
                      height: node.height,
                      backgroundColor: isOrganicShape ? 'transparent' : bg,
                      borderColor: isOrganicShape
                        ? 'transparent'
                        : isFocused
                        ? theme.frameInner
                        : borderCol,
                      color: isTrunkFounder
                        ? '#FFFFFF'
                        : isOrganicShape
                        ? '#172909'
                        : gen.text,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isFocused) {
                        setFocusedId(null);
                      } else {
                        flyToPerson(node.person.id);
                      }
                    }}
                  >
                    {node.organicShape ? (
                      <OrganicNodeVisual
                        shape={node.organicShape}
                        width={node.width}
                        height={node.height}
                        isFemale={isFemale}
                        angle={node.leafAngle}
                        isSelected={isFocused}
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
                        {getDisplayName(node.person, state.nameMode)}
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
                            backgroundColor: isRoot
                              ? 'rgba(201, 158, 76, 0.25)'
                              : theme.spouseBg,
                            borderColor: theme.marriageColor,
                            color: isRoot ? theme.crestSubtitle : theme.marriageColor,
                          }}
                        >
                          {node.crossMarriageBadges.join(' • ')}
                        </div>
                      )}
                    </div>

                    {/* Interactive Collapse / Expand Branch Pill */}
                    {realChildCount > 0 && node.depth > 0 && (
                      <button
                        type="button"
                        className={`branch-toggle-pill ${isCollapsed ? 'is-collapsed' : ''} ${
                          layout.organicTree ? 'is-organic-top-pill' : ''
                        }`}
                        style={{
                          backgroundColor: isCollapsed ? theme.frameOuter : '#ffffff',
                          borderColor: theme.frameInner,
                          color: isCollapsed ? '#ffffff' : theme.frameOuter,
                        }}
                        title={isCollapsed ? `عرض الأبناء (${realChildCount})` : 'طيّ هذا الفرع'}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (maxVisibleDepth !== null && node.depth >= maxVisibleDepth) {
                            setMaxVisibleDepth(null);
                          }
                          toggleBranch(node.person.id);
                        }}
                      >
                        {isCollapsed ? (
                          <>
                            <Plus size={11} />
                            <span>{realChildCount}</span>
                          </>
                        ) : (
                          <Minus size={11} />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Spouses */}
                  {node.spouses.map((sp) => (
                    <div
                      key={sp.spouse.id}
                      data-interactive="true"
                      className={`tree-spouse-card ${!isInSpotlight ? 'is-dimmed' : ''}`}
                      style={{
                        left: sp.x,
                        top: sp.y,
                        width: sp.width,
                        height: sp.height,
                        backgroundColor: theme.spouseBg,
                        borderColor: theme.spouseBorder,
                        color: theme.spouseText,
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusedId(node.person.id);
                      }}
                    >
                      <div className="node-content">
                        <div className="spouse-name">
                          {getDisplayName(sp.spouse, state.nameMode)}
                        </div>
                      </div>
                    </div>
                  ))}
                </React.Fragment>
              );
            })}
          </div>

          {/* Cross-Marriage Golden Arcs Overlay */}
          {state.showCrossMarriageLines && layout.crossArcs.length > 0 && (
            <svg
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              className="tree-cross-overlay"
            >
              {layout.crossArcs.map((arc) => {
                const isLit =
                  focusedId === arc.marriage.partnerAId ||
                  focusedId === arc.marriage.partnerBId;
                const d = `M ${arc.x1} ${arc.y1} C ${arc.cx1} ${arc.cy1}, ${arc.cx2} ${arc.cy2}, ${arc.x2} ${arc.y2}`;
                return (
                  <g key={arc.id} opacity={focusedId && !isLit ? 0.18 : 0.95}>
                    <path
                      d={d}
                      fill="none"
                      stroke={theme.marriageColor}
                      strokeWidth={isLit ? 3.2 : 2.1}
                      strokeDasharray={isLit ? undefined : '7 4'}
                      strokeLinecap="round"
                    />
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

      {/* Sliding Member Dossier Drawer (بطاقة التعريف والنسب التفاعلية) */}
      {focusedPerson && (
        <aside
          className="dossier-drawer"
          data-interactive="true"
          style={{ borderColor: theme.frameInner }}
        >
          <div
            className="dossier-head"
            style={{
              backgroundColor: theme.crestBg,
              color: theme.crestTitle,
              borderBottomColor: theme.crestBorder,
            }}
          >
            <div className="dossier-head-top">
              <span
                className="dossier-gen-pill"
                style={{ borderColor: theme.crestBorder, color: theme.crestSubtitle }}
              >
                {generationNames[Math.min(focusedChain.length - 1, generationNames.length - 1)]}
              </span>
              <button
                type="button"
                className="dossier-close"
                onClick={() => setFocusedId(null)}
                aria-label="إغلاق البطاقة"
              >
                <X size={16} />
              </button>
            </div>
            <h2>{focusedPerson.fullName || focusedPerson.name}</h2>
            <div className="dossier-badges">
              <span>{focusedPerson.gender === 'female' ? 'أنثى' : 'ذكر'}</span>
              {focusedPerson.note && <span>{focusedPerson.note}</span>}
              {focusedPerson.isDeceased && (
                <span>{focusedPerson.gender === 'female' ? 'رحمها الله' : 'رحمه الله'}</span>
              )}
            </div>
          </div>

          <div className="dossier-body">
            {/* Clickable Lineage Chain */}
            <div className="dossier-section">
              <h4>سلسلة النسب</h4>
              <div className="lineage-crumbs">
                {focusedChain.map((ancestor, i) => (
                  <React.Fragment key={ancestor.id}>
                    <button
                      type="button"
                      className={`crumb-btn ${ancestor.id === focusedPerson.id ? 'current' : ''}`}
                      onClick={() => flyToPerson(ancestor.id)}
                    >
                      {ancestor.name}
                    </button>
                    {i < focusedChain.length - 1 && (
                      <ChevronLeft size={13} className="crumb-sep" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Spouses & Cousin Marriages */}
            {(focusedPerson.spouses.length > 0 || focusedCrossPartners.length > 0) && (
              <div className="dossier-section">
                <h4>
                  <Heart size={13} /> الزوج / الزوجة
                </h4>
                <div className="dossier-chips">
                  {focusedPerson.spouses.map((sp) => (
                    <span key={sp.id} className="dossier-chip static">
                      {sp.fullName || sp.name}
                    </span>
                  ))}
                  {focusedCrossPartners.map(({ marriage, partner }) => (
                    <button
                      key={marriage.id}
                      type="button"
                      className="dossier-chip cross"
                      onClick={() => flyToPerson(partner.id)}
                    >
                      {partner.name} (زواج أقارب)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Children */}
            <div className="dossier-section">
              <h4>
                <Users size={13} /> الأبناء ({focusedPerson.children.length})
                {countDescendants(focusedPerson) > focusedPerson.children.length && (
                  <small> — إجمالي الذرية: {countDescendants(focusedPerson)}</small>
                )}
              </h4>
              {focusedPerson.children.length === 0 ? (
                <p className="dossier-muted">لا يوجد أبناء مسجلون حالياً.</p>
              ) : (
                <div className="dossier-chips">
                  {focusedPerson.children.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      className="dossier-chip"
                      style={{
                        borderRightColor:
                          child.gender === 'female' ? theme.femaleAccent : theme.maleAccent,
                      }}
                      onClick={() => flyToPerson(child.id)}
                    >
                      {child.name}
                      {child.children.length > 0 && (
                        <span className="chip-count">{child.children.length}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Siblings */}
            {siblings.length > 0 && (
              <div className="dossier-section">
                <h4>الإخوة والأخوات ({siblings.length})</h4>
                <div className="dossier-chips">
                  {siblings.map((sib) => (
                    <button
                      key={sib.id}
                      type="button"
                      className="dossier-chip"
                      style={{
                        borderRightColor:
                          sib.gender === 'female' ? theme.femaleAccent : theme.maleAccent,
                      }}
                      onClick={() => flyToPerson(sib.id)}
                    >
                      {sib.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Floating Bottom Interactive Control Bar */}
      <div className="showcase-bottom-dock" data-interactive="true">
        {/* Generation Filter */}
        <div className="gen-filter-group">
          <Layers size={14} style={{ color: theme.frameOuter }} />
          <button
            type="button"
            className={maxVisibleDepth === null ? 'active' : ''}
            style={
              maxVisibleDepth === null
                ? { backgroundColor: theme.frameOuter, color: '#fff' }
                : undefined
            }
            onClick={() => setMaxVisibleDepth(null)}
          >
            كل الأجيال
          </button>
          {Array.from({ length: Math.max(0, totalMaxDepth - 1) }, (_, idx) => {
            const depthVal = idx + 1;
            const active = maxVisibleDepth === depthVal;
            return (
              <button
                key={depthVal}
                type="button"
                className={active ? 'active' : ''}
                style={
                  active ? { backgroundColor: theme.frameOuter, color: '#fff' } : undefined
                }
                onClick={() => {
                  setCollapsedIds(new Set());
                  setMaxVisibleDepth(depthVal);
                }}
              >
                حتى الجيل {depthVal + 1}
              </button>
            );
          })}
        </div>

        <div className="zoom-sep" />

        <button
          type="button"
          className="dock-action-btn"
          onClick={expandAllBranches}
          title="توسيع جميع الفروع"
        >
          <Expand size={14} />
          <span>توسيع الكل</span>
        </button>

        <button
          type="button"
          className="dock-action-btn"
          onClick={collapseBranchesToGen2}
          title="طيّ الأحفاد للاستعراض فرعاً بفرع"
        >
          <Shrink size={14} />
          <span>طيّ الأحفاد</span>
        </button>

        <div className="zoom-sep" />

        <button type="button" className="dock-icon-btn" onClick={() => zoomBy(1.18)} title="تكبير">
          <ZoomIn size={15} />
        </button>
        <span className="zoom-pct">{Math.round(scale * 100)}%</span>
        <button type="button" className="dock-icon-btn" onClick={() => zoomBy(0.84)} title="تصغير">
          <ZoomOut size={15} />
        </button>
        <button
          type="button"
          className="dock-action-btn"
          onClick={() => fitToView(true)}
          title="احتواء الشجرة بالكامل"
        >
          <Maximize2 size={14} />
          <span>احتواء</span>
        </button>
      </div>
    </div>
  );
};

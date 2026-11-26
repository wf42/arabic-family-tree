import React, { useRef, useState } from 'react';
import {
  Download,
  Undo2,
  LayoutGrid,
  GitFork,
  Check,
  Pencil,
  PanelRightOpen,
  PanelRightClose,
  Sparkles,
  Link2,
  Home,
  ChevronDown,
  Image as ImageIcon,
  FileCode2,
  Globe,
  FileJson,
  Upload,
  Trees,
} from 'lucide-react';
import { LayoutMode, NameDisplayMode, ThemeId } from '../types/family';
import { THEME_LIST, ThemePalette } from '../lib/themes';

interface HeaderBarProps {
  familyTitle: string;
  familySubtitle: string;
  theme: ThemePalette;
  layoutMode: LayoutMode;
  nameMode: NameDisplayMode;
  canUndo: boolean;
  isExporting: boolean;
  sidebarOpen: boolean;
  unlinkedCount: number;
  totalInTree: number;
  crossMarriageCount: number;
  showCrossMarriageLines: boolean;
  onBackToHome: () => void;
  onOpenInteractive: () => void;
  onToggleCrossLines: () => void;
  onUpdateTitle: (title: string, subtitle: string) => void;
  onChangeTheme: (id: ThemeId) => void;
  onChangeLayout: (mode: LayoutMode) => void;
  onChangeNameMode: (mode: NameDisplayMode) => void;
  onUndo: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportJson: () => void;
  onExportHtml: () => void;
  onImportJsonFile: (file: File) => void;
  onToggleSidebar: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  familyTitle,
  familySubtitle,
  theme,
  layoutMode,
  nameMode,
  canUndo,
  isExporting,
  sidebarOpen,
  unlinkedCount,
  totalInTree,
  crossMarriageCount,
  showCrossMarriageLines,
  onBackToHome,
  onOpenInteractive,
  onToggleCrossLines,
  onUpdateTitle,
  onChangeTheme,
  onChangeLayout,
  onChangeNameMode,
  onUndo,
  onExportPng,
  onExportSvg,
  onExportJson,
  onExportHtml,
  onImportJsonFile,
  onToggleSidebar,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(familyTitle);
  const [draftSubtitle, setDraftSubtitle] = useState(familySubtitle);
  const [exportOpen, setExportOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openTitleEdit = () => {
    setDraftTitle(familyTitle);
    setDraftSubtitle(familySubtitle);
    setEditingTitle(true);
  };

  const saveTitle = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateTitle(draftTitle.trim() || 'شجرة العائلة', draftSubtitle.trim());
    setEditingTitle(false);
  };

  return (
    <header
      className="topbar"
      style={{
        backgroundColor: theme.toolbarBg,
        borderBottomColor: theme.toolbarBorder,
        color: theme.toolbarText,
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportJsonFile(file);
          e.target.value = '';
        }}
      />

      {/* Right section: Home, Sidebar toggle & editable Family Title */}
      <div className="topbar-group">
        <button
          type="button"
          className="tb-btn"
          onClick={onBackToHome}
          title="العودة إلى بروفايلات العائلات"
        >
          <Home size={16} />
          <span className="tb-label">العائلات</span>
        </button>

        <button
          type="button"
          className="tb-btn tb-sidebar-toggle"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'إخفاء صندوق الأسماء' : 'إظهار صندوق الأسماء'}
        >
          {sidebarOpen ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}
          <span className="tb-label">الصندوق</span>
          {unlinkedCount > 0 && <span className="tb-badge">{unlinkedCount}</span>}
        </button>

        <div className="tb-divider" />

        <div className="tb-title-wrap">
          {!editingTitle ? (
            <button
              type="button"
              className="tb-title-btn"
              onClick={openTitleEdit}
              title="اضغط لتعديل اسم العائلة والوصف"
            >
              <span className="tb-title-text">{familyTitle}</span>
              <Pencil size={13} className="tb-title-edit-icon" />
            </button>
          ) : (
            <form className="tb-title-popover" onSubmit={saveTitle}>
              <label className="tb-pop-field">
                <span>اسم العائلة</span>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="مثال: شجرة عائلة آل كريم"
                  autoFocus
                />
              </label>
              <label className="tb-pop-field">
                <span>سطر فرعي اختياري</span>
                <input
                  type="text"
                  value={draftSubtitle}
                  onChange={(e) => setDraftSubtitle(e.target.value)}
                  placeholder="مثال: ذرية الجد المؤسس"
                />
              </label>
              <div className="tb-pop-actions">
                <button type="submit" className="btn-primary-sm">
                  <Check size={14} /> حفظ
                </button>
                <button
                  type="button"
                  className="btn-ghost-sm"
                  onClick={() => setEditingTitle(false)}
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}
          <span className="tb-count-chip" title="إجمالي الأفراد داخل الشجرة">
            {totalInTree} فرد
          </span>
        </div>
      </div>

      {/* Middle section: Theme swatches, Layout mode, Name display */}
      <div className="topbar-group topbar-controls">
        <div className="tb-swatches" role="group" aria-label="اختيار الألوان">
          {THEME_LIST.map((t) => {
            const active = t.id === theme.id;
            return (
              <button
                key={t.id}
                type="button"
                className={`tb-swatch ${active ? 'active' : ''}`}
                onClick={() => onChangeTheme(t.id)}
                title={t.label}
                aria-label={t.label}
                style={{
                  background: `linear-gradient(135deg, ${t.swatchPrimary} 55%, ${t.swatchAccent} 55%)`,
                }}
              />
            );
          })}
        </div>

        <div className="tb-divider" />

        <div className="tb-segmented" role="group" aria-label="تخطيط الشجرة">
          <button
            type="button"
            className={layoutMode === 'compact' ? 'active' : ''}
            onClick={() => onChangeLayout('compact')}
            title="عرض مدمج عمودي للأحفاد (مثالي للواتساب والطباعة)"
          >
            <LayoutGrid size={14} />
            <span>مدمج</span>
          </button>
          <button
            type="button"
            className={layoutMode === 'wide' ? 'active' : ''}
            onClick={() => onChangeLayout('wide')}
            title="عرض هرمي أفقي واسع"
          >
            <GitFork size={14} />
            <span>أفقي</span>
          </button>
          <button
            type="button"
            className={layoutMode === 'organic' ? 'active' : ''}
            onClick={() => onChangeLayout('organic')}
            title="عرض كشجرة حقيقية متفرعة بجذور وجذع وأغصان وأوراق"
          >
            <Trees size={14} />
            <span>شجرة</span>
          </button>
        </div>

        <div className="tb-segmented" role="group" aria-label="طريقة عرض الأسماء">
          <button
            type="button"
            className={nameMode === 'short' ? 'active' : ''}
            onClick={() => onChangeNameMode('short')}
            title="عرض الاسم الأول المختصر"
          >
            <span>مختصر</span>
          </button>
          <button
            type="button"
            className={nameMode === 'full' ? 'active' : ''}
            onClick={() => onChangeNameMode('full')}
            title="عرض الاسم الكامل"
          >
            <span>كامل</span>
          </button>
        </div>

        {crossMarriageCount > 0 && (
          <button
            type="button"
            className={`tb-btn ${showCrossMarriageLines ? 'tb-btn-gold-active' : ''}`}
            onClick={onToggleCrossLines}
            title={
              showCrossMarriageLines
                ? 'إخفاء أقواس زواج الأقارب (تبقى الشارات على البطاقات)'
                : 'إظهار أقواس زواج الأقارب'
            }
          >
            <Link2 size={14} />
            <span className="tb-label">زواج الأقارب ({crossMarriageCount})</span>
          </button>
        )}
      </div>

      {/* Left section: Undo, Interactive Showcase, Export Menu */}
      <div className="topbar-group">
        <button
          type="button"
          className="tb-btn"
          onClick={onUndo}
          disabled={!canUndo}
          title="تراجع عن آخر تعديل (Ctrl+Z)"
        >
          <Undo2 size={15} />
          <span className="tb-label">تراجع</span>
        </button>

        <button
          type="button"
          className="tb-btn tb-showcase-btn"
          onClick={onOpenInteractive}
          title="فتح العرض التفاعلي الجميل للشجرة"
        >
          <Sparkles size={15} />
          <span>عرض تفاعلي</span>
        </button>

        <div className="tb-menu-wrap">
          <button
            type="button"
            className="tb-export-btn"
            onClick={() => setExportOpen((o) => !o)}
            disabled={isExporting}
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
                  <div>
                    <strong>حفظ صورة عالية الدقة (PNG)</strong>
                    <small>مثالية للمشاركة على واتساب والطباعة</small>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExportSvg();
                  }}
                >
                  <FileCode2 size={15} />
                  <div>
                    <strong>حفظ فيكتور للطباعة (SVG)</strong>
                    <small>دقة لا نهائية للوحات الكبيرة والتعديل</small>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExportHtml();
                  }}
                >
                  <Globe size={15} />
                  <div>
                    <strong>تصدير صفحة تفاعلية (HTML)</strong>
                    <small>ملف مستقل يُفتح على أي جهاز بدون إنترنت</small>
                  </div>
                </button>
                <div className="tb-dropdown-sep" />
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    onExportJson();
                  }}
                >
                  <FileJson size={15} />
                  <div>
                    <strong>تصدير ملف بيانات (JSON)</strong>
                    <small>نسخة احتياطية لنقل العائلة أو مشاركتها</small>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    fileInputRef.current?.click();
                  }}
                >
                  <Upload size={15} />
                  <div>
                    <strong>استيراد ملف بيانات (JSON)</strong>
                    <small>استبدال أو تحميل ملف شجرة محفوظة</small>
                  </div>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

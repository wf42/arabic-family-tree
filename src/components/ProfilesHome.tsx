import React, { useRef, useState } from 'react';
import {
  Plus,
  Sparkles,
  Pencil,
  Copy,
  Trash2,
  Download,
  Upload,
  Users,
  Layers,
  Inbox,
  X,
  RotateCcw,
} from 'lucide-react';
import { FamilyProfile, ThemeId } from '../types/family';
import { THEME_LIST, THEMES } from '../lib/themes';
import { countTotalPeople } from '../lib/treeOps';
import { computeMaxGenerationDepth } from '../lib/storage';
import { exportTreeToJson } from '../lib/exportUtils';

interface ProfilesHomeProps {
  profiles: FamilyProfile[];
  onOpenEditor: (profileId: string) => void;
  onOpenInteractive: (profileId: string) => void;
  onCreateProfile: (params: {
    familyTitle: string;
    familySubtitle: string;
    founderName: string;
    theme: ThemeId;
  }) => void;
  onDuplicateProfile: (profileId: string) => void;
  onDeleteProfile: (profileId: string) => void;
  onImportJsonFile: (file: File) => void;
  onRestoreSampleProfile: () => void;
}

export const ProfilesHome: React.FC<ProfilesHomeProps> = ({
  profiles,
  onOpenEditor,
  onOpenInteractive,
  onCreateProfile,
  onDuplicateProfile,
  onDeleteProfile,
  onImportJsonFile,
  onRestoreSampleProfile,
}) => {
  const [creating, setCreating] = useState(false);
  const [familyTitle, setFamilyTitle] = useState('');
  const [familySubtitle, setFamilySubtitle] = useState('');
  const [founderName, setFounderName] = useState('');
  const [themeId, setThemeId] = useState<ThemeId>('emerald');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasSample = profiles.some((p) => p.id === 'profile-sample');

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyTitle.trim()) return;
    onCreateProfile({
      familyTitle: familyTitle.trim(),
      familySubtitle: familySubtitle.trim(),
      founderName: founderName.trim() || 'الجد الأكبر',
      theme: themeId,
    });
    setCreating(false);
    setFamilyTitle('');
    setFamilySubtitle('');
    setFounderName('');
    setThemeId('emerald');
  };

  const formatDate = (ts: number) => {
    try {
      return new Intl.DateTimeFormat('ar', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(ts));
    } catch {
      return '';
    }
  };

  return (
    <div className="home-shell">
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

      {/* Heritage Hero Banner */}
      <header className="home-hero">
        <div className="home-hero-inner">
          <div className="home-crest-badge">
            <span>صانع شجرة الأنساب العربية</span>
          </div>
          <h1 className="home-hero-title">بروفايلات شجرات العائلات</h1>
          <p className="home-hero-sub">
            اختر شجرة عائلة للتعديل أو استعراضها بالعرض التفاعلي، أو أنشئ بروفايل عائلة جديدة مستقلة بالكامل.
          </p>

          <div className="home-hero-actions">
            <button
              type="button"
              className="home-primary-cta"
              onClick={() => setCreating(true)}
            >
              <Plus size={18} />
              <span>إضافة بروفايل عائلة جديد</span>
            </button>

            <button
              type="button"
              className="home-secondary-cta"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={16} />
              <span>استيراد ملف عائلة (JSON)</span>
            </button>

            {!hasSample && (
              <button
                type="button"
                className="home-secondary-cta"
                onClick={onRestoreSampleProfile}
              >
                <RotateCcw size={15} />
                <span>إضافة نموذج عائلة تجريبي</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Profiles Grid */}
      <main className="home-main">
        <div className="home-section-head">
          <h2>العائلات المحفوظة ({profiles.length})</h2>
          <span className="home-section-note">
            جميع البيانات محفوظة محلياً على جهازك مع حفظ تلقائي فوري
          </span>
        </div>

        <div className="profiles-grid">
          {profiles.map((profile) => {
            const theme = THEMES[profile.data.theme];
            const memberCount = countTotalPeople(profile.data.root);
            const genDepth = computeMaxGenerationDepth(profile.data.root);
            const unlinkedCount = profile.data.unlinked.length;

            return (
              <article
                key={profile.id}
                className="profile-card"
                style={{ borderTopColor: theme.frameOuter }}
              >
                {/* Decorative Crest Strip */}
                <div
                  className="profile-card-banner"
                  style={{
                    backgroundColor: theme.crestBg,
                    borderBottomColor: theme.crestBorder,
                    color: theme.crestTitle,
                  }}
                  onClick={() => onOpenEditor(profile.id)}
                >
                  <div className="profile-banner-top">
                    <span
                      className="profile-theme-chip"
                      style={{
                        borderColor: theme.crestBorder,
                        color: theme.crestSubtitle,
                      }}
                    >
                      {theme.label}
                    </span>
                    <span className="profile-updated">{formatDate(profile.updatedAt)}</span>
                  </div>
                  <h3>{profile.data.familyTitle}</h3>
                  <p style={{ color: theme.crestSubtitle }}>
                    {profile.data.familySubtitle || `الجد: ${profile.data.root.name}`}
                  </p>
                </div>

                {/* Stats Row */}
                <div className="profile-stats-row">
                  <div className="profile-stat">
                    <Users size={15} style={{ color: theme.frameOuter }} />
                    <strong>{memberCount}</strong>
                    <span>فرد بالشجرة</span>
                  </div>
                  <div className="profile-stat">
                    <Layers size={15} style={{ color: theme.frameOuter }} />
                    <strong>{genDepth}</strong>
                    <span>أجيال</span>
                  </div>
                  <div className="profile-stat">
                    <Inbox size={15} style={{ color: theme.marriageColor }} />
                    <strong>{unlinkedCount}</strong>
                    <span>بالصندوق</span>
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="profile-card-actions">
                  <button
                    type="button"
                    className="profile-btn-main"
                    style={{ backgroundColor: theme.frameOuter, color: '#fff' }}
                    onClick={() => onOpenEditor(profile.id)}
                  >
                    <Pencil size={15} />
                    <span>فتح للتعديل</span>
                  </button>

                  <button
                    type="button"
                    className="profile-btn-showcase"
                    style={{
                      borderColor: theme.frameInner,
                      color: theme.frameOuter,
                      backgroundColor: theme.spouseBg,
                    }}
                    onClick={() => onOpenInteractive(profile.id)}
                  >
                    <Sparkles size={15} />
                    <span>عرض تفاعلي</span>
                  </button>
                </div>

                {/* Utility Footer */}
                <div className="profile-card-footer">
                  <button
                    type="button"
                    onClick={() => exportTreeToJson(profile.data)}
                    title="تصدير نسخة احتياطية JSON"
                  >
                    <Download size={14} />
                    <span>تصدير JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateProfile(profile.id)}
                    title="إنشاء نسخة من هذا البروفايل"
                  >
                    <Copy size={14} />
                    <span>نسخ</span>
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => onDeleteProfile(profile.id)}
                    title="حذف البروفايل"
                  >
                    <Trash2 size={14} />
                    <span>حذف</span>
                  </button>
                </div>
              </article>
            );
          })}

          {/* Add New Family Card */}
          <button
            type="button"
            className="profile-card-add"
            onClick={() => setCreating(true)}
          >
            <span className="profile-add-circle">
              <Plus size={26} />
            </span>
            <strong>إضافة بروفايل عائلة جديد</strong>
            <span>أنشئ شجرة مستقلة باسم عائلة جديدة وألوانها الخاصة</span>
          </button>
        </div>
      </main>

      {/* New Family Profile Modal */}
      {creating && (
        <div className="modal-overlay" onClick={() => setCreating(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>إنشاء بروفايل عائلة جديد</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setCreating(false)}
                aria-label="إغلاق"
              >
                <X size={18} />
              </button>
            </div>

            <form className="modal-form" onSubmit={handleSubmitNew}>
              <label className="form-field">
                <span>اسم العائلة *</span>
                <input
                  type="text"
                  value={familyTitle}
                  onChange={(e) => setFamilyTitle(e.target.value)}
                  placeholder="مثال: شجرة عائلة آل كريم"
                  required
                  autoFocus
                />
              </label>

              <label className="form-field">
                <span>السطر الفرعي (اختياري)</span>
                <input
                  type="text"
                  value={familySubtitle}
                  onChange={(e) => setFamilySubtitle(e.target.value)}
                  placeholder="مثال: ذرية الجد المؤسس"
                />
              </label>

              <label className="form-field">
                <span>اسم الجد المؤسس (رأس الشجرة) *</span>
                <input
                  type="text"
                  value={founderName}
                  onChange={(e) => setFounderName(e.target.value)}
                  placeholder="مثال: كريم بن سالم"
                  required
                />
              </label>

              <div className="form-field">
                <span>لوحة الألوان</span>
                <div className="theme-pick-grid">
                  {THEME_LIST.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`theme-pick-option ${themeId === t.id ? 'active' : ''}`}
                      style={
                        themeId === t.id
                          ? { borderColor: t.swatchPrimary, backgroundColor: t.canvasBg }
                          : undefined
                      }
                      onClick={() => setThemeId(t.id)}
                    >
                      <span
                        className="theme-pick-dot"
                        style={{
                          background: `linear-gradient(135deg, ${t.swatchPrimary} 55%, ${t.swatchAccent} 55%)`,
                        }}
                      />
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ backgroundColor: THEMES[themeId].frameOuter, color: '#fff' }}
                >
                  إنشاء وفتح الشجرة
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCreating(false)}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

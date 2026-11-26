import React, { useEffect, useMemo, useState } from 'react';
import { Link2, Search, X } from 'lucide-react';
import { Gender } from '../types/family';
import { ThemePalette } from '../lib/themes';
import { FlatPersonEntry } from '../lib/treeOps';
import { PartnerOption } from './DropChoiceModal';

export type PersonModalMode =
  | {
      kind: 'add-child';
      parentId: string;
      parentName: string;
      parentPartners: PartnerOption[];
      /** If adding a child from a wife in a cross-marriage, optionally allow placing under husband's branch */
      suggestedBranchOwner?: { ownerId: string; ownerName: string; motherId: string };
    }
  | {
      kind: 'add-spouse';
      personId: string;
      personName: string;
      defaultGender: Gender;
      existingCandidates: FlatPersonEntry[];
    }
  | { kind: 'prepend-father'; currentRootName: string }
  | { kind: 'add-unlinked' }
  | {
      kind: 'edit-person';
      personId: string;
      initial: {
        name: string;
        fullName?: string;
        gender: Gender;
        isDeceased: boolean;
        note?: string;
        motherId?: string;
      };
      parentPartners: PartnerOption[];
    }
  | {
      kind: 'edit-spouse';
      personId: string;
      spouseId: string;
      initial: {
        name: string;
        fullName?: string;
        gender: Gender;
        isDeceased: boolean;
        note?: string;
      };
    };

export interface PersonFormValues {
  name: string;
  fullName: string;
  gender: Gender;
  isDeceased: boolean;
  note: string;
  motherId?: string;
  group?: string;
  /** Optional override parentId when adding child via a cousin-marriage partner */
  overrideParentId?: string;
  /** Set when linking an existing tree member as a cousin-marriage partner */
  existingPartnerId?: string;
}

interface PersonModalProps {
  mode: PersonModalMode | null;
  theme: ThemePalette;
  onClose: () => void;
  onSubmit: (values: PersonFormValues) => void;
}

export const PersonModal: React.FC<PersonModalProps> = ({
  mode,
  theme,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [isDeceased, setIsDeceased] = useState(false);
  const [note, setNote] = useState('');
  const [motherId, setMotherId] = useState<string>('');
  const [group, setGroup] = useState('أفراد مضافون');
  const [spouseTab, setSpouseTab] = useState<'new' | 'existing'>('new');
  const [candidateSearch, setCandidateSearch] = useState('');
  const [useSuggestedOwner, setUseSuggestedOwner] = useState(true);

  useEffect(() => {
    if (!mode) return;
    setSpouseTab('new');
    setCandidateSearch('');
    setUseSuggestedOwner(true);

    if (mode.kind === 'edit-person') {
      setName(mode.initial.name);
      setFullName(mode.initial.fullName ?? '');
      setGender(mode.initial.gender);
      setIsDeceased(mode.initial.isDeceased);
      setNote(mode.initial.note ?? '');
      setMotherId(mode.initial.motherId ?? '');
    } else if (mode.kind === 'edit-spouse') {
      setName(mode.initial.name);
      setFullName(mode.initial.fullName ?? '');
      setGender(mode.initial.gender);
      setIsDeceased(mode.initial.isDeceased);
      setNote(mode.initial.note ?? '');
      setMotherId('');
    } else if (mode.kind === 'add-spouse') {
      setName('');
      setFullName('');
      setGender(mode.defaultGender);
      setIsDeceased(false);
      setNote('');
      setMotherId('');
    } else if (mode.kind === 'add-child') {
      setName('');
      setFullName('');
      setGender('male');
      setIsDeceased(false);
      setNote('');
      setMotherId(mode.parentPartners.length === 1 ? mode.parentPartners[0].id : '');
    } else {
      setName('');
      setFullName('');
      setGender('male');
      setIsDeceased(false);
      setNote('');
      setMotherId('');
      setGroup('أفراد مضافون');
    }
  }, [mode]);

  const filteredCandidates = useMemo(() => {
    if (!mode || mode.kind !== 'add-spouse') return [];
    const q = candidateSearch.trim().toLowerCase();
    if (!q) return mode.existingCandidates;
    return mode.existingCandidates.filter((c) =>
      `${c.person.name} ${c.person.fullName ?? ''} ${c.parentName ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [mode, candidateSearch]);

  if (!mode) return null;

  let heading = '';
  let submitLabel = 'حفظ';
  if (mode.kind === 'add-child') {
    heading = `إضافة ابن / ابنة لـ ${mode.parentName}`;
    submitLabel = 'إضافة للشجرة';
  } else if (mode.kind === 'add-spouse') {
    heading = `إضافة زوج / زوجة لـ ${mode.personName}`;
    submitLabel = 'إضافة زوج/زوجة';
  } else if (mode.kind === 'prepend-father') {
    heading = `إضافة أب أعلى من ${mode.currentRootName}`;
    submitLabel = 'إضافة كجد أكبر';
  } else if (mode.kind === 'add-unlinked') {
    heading = 'إضافة اسم جديد إلى صندوق السحب والإفلات';
    submitLabel = 'إضافة للصندوق';
  } else if (mode.kind === 'edit-person') {
    heading = 'تعديل بيانات الفرد';
    submitLabel = 'حفظ التعديلات';
  } else if (mode.kind === 'edit-spouse') {
    heading = 'تعديل بيانات الزوج / الزوجة';
    submitLabel = 'حفظ التعديلات';
  }

  const partnersForMotherPick =
    mode.kind === 'add-child'
      ? mode.parentPartners
      : mode.kind === 'edit-person'
      ? mode.parentPartners
      : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const overrideOwner =
      mode.kind === 'add-child' && mode.suggestedBranchOwner && useSuggestedOwner
        ? mode.suggestedBranchOwner
        : undefined;

    onSubmit({
      name: name.trim(),
      fullName: fullName.trim() || name.trim(),
      gender,
      isDeceased,
      note: note.trim(),
      motherId: overrideOwner ? overrideOwner.motherId : motherId || undefined,
      overrideParentId: overrideOwner?.ownerId,
      group: group.trim() || undefined,
    });
  };

  const handlePickExistingPartner = (partnerId: string) => {
    onSubmit({
      name: '',
      fullName: '',
      gender: 'male',
      isDeceased: false,
      note: '',
      existingPartnerId: partnerId,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ borderBottomColor: theme.toolbarBorder }}>
          <h3>{heading}</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>

        {/* Tab switch when adding spouse: New external person OR Existing cousin inside tree */}
        {mode.kind === 'add-spouse' && mode.existingCandidates.length > 0 && (
          <div className="modal-tabs">
            <button
              type="button"
              className={spouseTab === 'new' ? 'active' : ''}
              style={
                spouseTab === 'new'
                  ? { borderBottomColor: theme.frameOuter, color: theme.frameOuter }
                  : undefined
              }
              onClick={() => setSpouseTab('new')}
            >
              شخص جديد (خارج الشجرة)
            </button>
            <button
              type="button"
              className={spouseTab === 'existing' ? 'active' : ''}
              style={
                spouseTab === 'existing'
                  ? { borderBottomColor: theme.marriageColor, color: theme.marriageColor }
                  : undefined
              }
              onClick={() => setSpouseTab('existing')}
            >
              <Link2 size={14} />
              <span>زواج أقارب (من داخل الشجرة)</span>
            </button>
          </div>
        )}

        {mode.kind === 'add-spouse' && spouseTab === 'existing' ? (
          <div className="modal-existing-picker">
            <p className="picker-hint">
              اختر الزوج / الزوجة من داخل الشجرة — سيبقى كل منهما في فرع والده مع إظهار رابط زواج
              الأقارب بينهما وإتاحة إضافة أبنائهما وأحفادهما.
            </p>
            <div className="sidebar-search">
              <Search size={14} />
              <input
                type="text"
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
                placeholder="ابحث بالاسم أو اسم الأب..."
                autoFocus
              />
            </div>
            <div className="candidate-list">
              {filteredCandidates.length === 0 ? (
                <div className="search-empty">لا يوجد فرد مطابق</div>
              ) : (
                filteredCandidates.map(({ person, parentName }) => (
                  <button
                    key={person.id}
                    type="button"
                    className="candidate-item"
                    onClick={() => handlePickExistingPartner(person.id)}
                  >
                    <span
                      className="candidate-dot"
                      style={{
                        backgroundColor:
                          person.gender === 'female' ? theme.femaleAccent : theme.maleAccent,
                      }}
                    />
                    <span className="candidate-texts">
                      <strong>{person.name}</strong>
                      <small>
                        {parentName
                          ? `${person.gender === 'female' ? 'بنت' : 'بن'} ${parentName}`
                          : person.fullName || ''}
                      </small>
                    </span>
                    <span
                      className="candidate-action"
                      style={{ color: theme.marriageColor }}
                    >
                      ربط
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <form className="modal-form" onSubmit={handleSubmit}>
            {mode.kind === 'add-child' && mode.suggestedBranchOwner && (
              <label className="cross-owner-notice">
                <input
                  type="checkbox"
                  checked={useSuggestedOwner}
                  onChange={(e) => setUseSuggestedOwner(e.target.checked)}
                />
                <span>
                  وضع الابن/الابنة تحت فرع الزوج{' '}
                  <strong>{mode.suggestedBranchOwner.ownerName}</strong> (موصى به في زواج الأقارب
                  حتى تجتمع الذرية في مكان واحد)
                </span>
              </label>
            )}

            <label className="form-field">
              <span>الاسم (يظهر على البطاقة) *</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: سالم"
                required
                autoFocus
              />
            </label>

            <label className="form-field">
              <span>الاسم الكامل (اختياري — لوضع العرض الكامل)</span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: سالم بن ناصر بن كريم"
              />
            </label>

            <div className="form-row-2">
              <div className="form-field">
                <span>النوع</span>
                <div className="gender-toggle">
                  <button
                    type="button"
                    className={gender === 'male' ? 'active' : ''}
                    style={
                      gender === 'male'
                        ? {
                            backgroundColor: theme.maleAccent,
                            color: '#fff',
                            borderColor: theme.maleAccent,
                          }
                        : undefined
                    }
                    onClick={() => setGender('male')}
                  >
                    ذكر
                  </button>
                  <button
                    type="button"
                    className={gender === 'female' ? 'active' : ''}
                    style={
                      gender === 'female'
                        ? {
                            backgroundColor: theme.femaleAccent,
                            color: '#fff',
                            borderColor: theme.femaleAccent,
                          }
                        : undefined
                    }
                    onClick={() => setGender('female')}
                  >
                    أنثى
                  </button>
                </div>
              </div>

              <div className="form-field">
                <span>الحالة</span>
                <label className="checkbox-pill">
                  <input
                    type="checkbox"
                    checked={isDeceased}
                    onChange={(e) => setIsDeceased(e.target.checked)}
                  />
                  <span>{gender === 'female' ? 'متوفاة (رحمها الله)' : 'متوفى (رحمه الله)'}</span>
                </label>
              </div>
            </div>

            {partnersForMotherPick.length > 0 &&
              !(mode.kind === 'add-child' && mode.suggestedBranchOwner && useSuggestedOwner) && (
                <label className="form-field">
                  <span>الأم / الزوجة المرتبطة (اختياري)</span>
                  <select value={motherId} onChange={(e) => setMotherId(e.target.value)}>
                    <option value="">غير محدد</option>
                    {partnersForMotherPick.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name}
                        {sp.isCross ? ' (زواج أقارب)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              )}

            {mode.kind === 'add-unlinked' && (
              <label className="form-field">
                <span>المجموعة داخل الصندوق</span>
                <input
                  type="text"
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                  placeholder="مثال: أفراد مضافون"
                />
              </label>
            )}

            <label className="form-field">
              <span>لقب أو ملاحظة قصيرة (اختياري)</span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثال: أبو محمد، أو مواليد 2020"
              />
            </label>

            <div className="modal-footer">
              <button
                type="submit"
                className="btn-primary"
                style={{ backgroundColor: theme.frameOuter, color: '#fff' }}
              >
                {submitLabel}
              </button>
              <button type="button" className="btn-secondary" onClick={onClose}>
                إلغاء
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

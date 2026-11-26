import React, { useState } from 'react';
import { Heart, Link2, UserPlus, X } from 'lucide-react';
import { Person } from '../types/family';
import { ThemePalette } from '../lib/themes';

export interface PartnerOption {
  id: string;
  name: string;
  isCross?: boolean;
}

export interface PendingDrop {
  source: 'unlinked' | 'tree';
  sourceId: string;
  sourceName: string;
  targetPerson: Person;
  targetPartners: PartnerOption[];
  canReparentAsChild: boolean;
  alreadyCrossMarried: boolean;
}

interface DropChoiceModalProps {
  pending: PendingDrop | null;
  theme: ThemePalette;
  onChooseSpouse: () => void;
  onChooseChild: (motherId?: string) => void;
  onCancel: () => void;
}

export const DropChoiceModal: React.FC<DropChoiceModalProps> = ({
  pending,
  theme,
  onChooseSpouse,
  onChooseChild,
  onCancel,
}) => {
  const [selectedMotherId, setSelectedMotherId] = useState<string>('');

  if (!pending) return null;

  const {
    sourceName,
    targetPerson,
    source,
    targetPartners,
    canReparentAsChild,
    alreadyCrossMarried,
  } = pending;

  const isTreeToTree = source === 'tree';

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card modal-compact" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ borderBottomColor: theme.toolbarBorder }}>
          <h3>كيف تبي تربط «{sourceName}»؟</h3>
          <button type="button" className="modal-close" onClick={onCancel} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>

        <div className="drop-choice-body">
          <p className="drop-choice-subtitle">
            الشخص المستهدف في الشجرة: <strong>{targetPerson.name}</strong>
          </p>

          {targetPartners.length > 0 && canReparentAsChild && (
            <label className="form-field">
              <span>في حال الإضافة كابن/ابنة — حدد الأم (اختياري)</span>
              <select
                value={selectedMotherId}
                onChange={(e) => setSelectedMotherId(e.target.value)}
              >
                <option value="">غير محدد</option>
                {targetPartners.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name}
                    {sp.isCross ? ' (زواج أقارب)' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="drop-choice-grid">
            {!alreadyCrossMarried && (
              <button
                type="button"
                className="drop-choice-btn"
                style={{ borderColor: theme.frameInner }}
                onClick={onChooseSpouse}
              >
                <span
                  className="drop-choice-icon"
                  style={{ backgroundColor: theme.spouseBg, color: theme.marriageColor }}
                >
                  {isTreeToTree ? <Link2 size={20} /> : <Heart size={20} />}
                </span>
                <span className="drop-choice-title">
                  {isTreeToTree ? 'ربط كزواج أقارب' : 'إضافة كزوج / زوجة'}
                </span>
                <span className="drop-choice-desc">
                  {isTreeToTree
                    ? `يبقى كل منهما تحت والده مع رابط زواج ذهبي ومكان لأحفادهما`
                    : `يظهر بجانب ${targetPerson.name} برابط زواج`}
                </span>
              </button>
            )}

            {canReparentAsChild && (
              <button
                type="button"
                className="drop-choice-btn"
                style={{ borderColor: theme.frameOuter }}
                onClick={() => onChooseChild(selectedMotherId || undefined)}
              >
                <span
                  className="drop-choice-icon"
                  style={{ backgroundColor: theme.generations[2].bg, color: theme.frameOuter }}
                >
                  <UserPlus size={20} />
                </span>
                <span className="drop-choice-title">
                  {isTreeToTree ? 'نقل كابن / ابنة' : 'إضافة كابن / ابنة'}
                </span>
                <span className="drop-choice-desc">
                  يتفرع مباشرة تحت {targetPerson.name}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

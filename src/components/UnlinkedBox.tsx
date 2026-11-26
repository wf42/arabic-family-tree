import React, { useMemo, useState } from 'react';
import {
  GripVertical,
  Plus,
  Search,
  Trash2,
  Link2,
  X,
  ChevronDown,
  ChevronLeft,
  Inbox,
} from 'lucide-react';
import { DragPayload, DropMode, UnlinkedPerson } from '../types/family';
import { ThemePalette } from '../lib/themes';

interface UnlinkedBoxProps {
  items: UnlinkedPerson[];
  theme: ThemePalette;
  dropMode: DropMode;
  linkingPerson: UnlinkedPerson | null;
  onChangeDropMode: (mode: DropMode) => void;
  onAddNewUnlinked: () => void;
  onDeleteUnlinked: (id: string) => void;
  onStartQuickLink: (person: UnlinkedPerson | null) => void;
  onDropTreePersonToBox: (treePersonId: string) => void;
}

export const UnlinkedBox: React.FC<UnlinkedBoxProps> = ({
  items,
  theme,
  dropMode,
  linkingPerson,
  onChangeDropMode,
  onAddNewUnlinked,
  onDeleteUnlinked,
  onStartQuickLink,
  onDropTreePersonToBox,
}) => {
  const [search, setSearch] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [isDragOverBox, setIsDragOverBox] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((p) =>
      `${p.name} ${p.fullName ?? ''} ${p.group ?? ''} ${p.note ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [items, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, UnlinkedPerson[]>();
    for (const person of filtered) {
      const key = person.group || 'أفراد غير مربوطين';
      const arr = map.get(key) ?? [];
      arr.push(person);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const toggleGroup = (g: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [g]: !prev[g] }));
  };

  const handleDragStart = (e: React.DragEvent, person: UnlinkedPerson) => {
    const payload: DragPayload = {
      source: 'unlinked',
      personId: person.id,
      name: person.name,
    };
    e.dataTransfer.setData('application/json', JSON.stringify(payload));
    e.dataTransfer.setData('text/plain', person.name);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleBoxDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverBox(true);
  };

  const handleBoxDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverBox(false);
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return;
      const payload = JSON.parse(raw) as DragPayload;
      if (payload.source === 'tree' && payload.personId) {
        onDropTreePersonToBox(payload.personId);
      }
    } catch {
      // Ignore invalid drag data
    }
  };

  return (
    <aside
      className={`unlinked-sidebar ${isDragOverBox ? 'drag-over-box' : ''}`}
      style={{ backgroundColor: theme.sidebarBg }}
      onDragOver={handleBoxDragOver}
      onDragLeave={() => setIsDragOverBox(false)}
      onDrop={handleBoxDrop}
    >
      <div className="sidebar-header">
        <div className="sidebar-title-row">
          <div className="sidebar-title-main">
            <Inbox size={18} style={{ color: theme.frameOuter }} />
            <h2>صندوق السحب والإفلات</h2>
            <span className="sidebar-count" style={{ backgroundColor: theme.frameOuter }}>
              {items.length}
            </span>
          </div>
          <button
            type="button"
            className="sidebar-add-btn"
            onClick={onAddNewUnlinked}
            title="إضافة اسم جديد إلى الصندوق"
            style={{ color: theme.frameOuter, borderColor: theme.frameInner }}
          >
            <Plus size={15} />
            <span>إضافة</span>
          </button>
        </div>

        <p className="sidebar-hint">
          اسحب أي اسم وأفلته فوق أي فرد بالشجرة لربطه، أو اسحب فرداً من الشجرة لإعادته هنا.
        </p>

        {/* Drop mode selector */}
        <div className="drop-mode-bar">
          <span className="drop-mode-label">عند الإفلات:</span>
          <div className="drop-mode-pills">
            {(
              [
                ['ask', 'اسألني'],
                ['spouse', 'زوج/زوجة'],
                ['child', 'ابن/ابنة'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={dropMode === val ? 'active' : ''}
                style={
                  dropMode === val
                    ? { backgroundColor: theme.frameOuter, color: '#fff' }
                    : undefined
                }
                onClick={() => onChangeDropMode(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Active click-to-link banner */}
        {linkingPerson && (
          <div
            className="quick-link-banner"
            style={{ borderColor: theme.frameInner, backgroundColor: '#FFFDF7' }}
          >
            <span>
              اضغط على الشخص المطلوب في الشجرة لربط <strong>{linkingPerson.name}</strong>
            </span>
            <button
              type="button"
              onClick={() => onStartQuickLink(null)}
              title="إلغاء الربط السريع"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Search input */}
        <div className="sidebar-search">
          <Search size={14} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في الصندوق..."
          />
          {search && (
            <button type="button" onClick={() => setSearch('')} aria-label="مسح البحث">
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="sidebar-body">
        {grouped.length === 0 ? (
          <div className="sidebar-empty">
            <p>
              {items.length === 0
                ? 'ممتاز! جميع الأسماء تم ربطها داخل الشجرة.'
                : 'لا توجد نتائج مطابقة للبحث.'}
            </p>
          </div>
        ) : (
          grouped.map(([groupName, people]) => {
            const isCollapsed = collapsedGroups[groupName];
            return (
              <div key={groupName} className="unlinked-group">
                <button
                  type="button"
                  className="unlinked-group-header"
                  onClick={() => toggleGroup(groupName)}
                >
                  <span className="group-chevron">
                    {isCollapsed ? <ChevronLeft size={15} /> : <ChevronDown size={15} />}
                  </span>
                  <span className="group-name">{groupName}</span>
                  <span className="group-count">{people.length}</span>
                </button>

                {!isCollapsed && (
                  <div className="unlinked-list">
                    {people.map((person) => {
                      const isLinking = linkingPerson?.id === person.id;
                      const genderColor =
                        person.gender === 'female' ? theme.femaleAccent : theme.maleAccent;
                      return (
                        <div
                          key={person.id}
                          className={`unlinked-card ${isLinking ? 'linking-active' : ''}`}
                          draggable
                          onDragStart={(e) => handleDragStart(e, person)}
                          style={{
                            borderRightColor: genderColor,
                          }}
                        >
                          <span className="drag-handle" title="اسحب وأفلت على الشجرة">
                            <GripVertical size={15} />
                          </span>

                          <div className="unlinked-card-info">
                            <div className="unlinked-card-name">{person.name}</div>
                            {person.fullName && person.fullName !== person.name && (
                              <div className="unlinked-card-sub">{person.fullName}</div>
                            )}
                            {person.note && (
                              <div className="unlinked-card-note">{person.note}</div>
                            )}
                          </div>

                          <div className="unlinked-card-actions">
                            <button
                              type="button"
                              className={`icon-mini-btn ${isLinking ? 'active' : ''}`}
                              onClick={() => onStartQuickLink(isLinking ? null : person)}
                              title="ربط بالنقر (بديل للسحب)"
                            >
                              <Link2 size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-mini-btn danger"
                              onClick={() => onDeleteUnlinked(person.id)}
                              title="حذف من الصندوق"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};

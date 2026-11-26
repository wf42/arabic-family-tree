import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppView,
  DragPayload,
  DropMode,
  FamilyProfile,
  FamilyTreeState,
  LayoutMode,
  NameDisplayMode,
  Person,
  Spouse,
  ThemeId,
  UnlinkedPerson,
} from './types/family';
import { createSampleFamily } from './data/initialFamily';
import { THEMES } from './lib/themes';
import { computeTreeLayout } from './lib/layout';
import {
  addChild,
  addSpouse,
  countDescendants,
  createCrossMarriageRecord,
  deletePerson,
  deleteSpouse,
  extractSubtreeAsUnlinked,
  findParent,
  findPerson,
  flattenAllPeople,
  generateId,
  getCrossPartnersForPerson,
  hasCrossMarriageBetween,
  isDescendant,
  moveChildOrder,
  prependRootFather,
  pruneInvalidCrossMarriages,
  reparentPerson,
  updatePerson,
  updateSpouse,
} from './lib/treeOps';
import {
  createCustomProfile,
  duplicateProfile,
  loadProfiles,
  normalizeTreeState,
  saveProfiles,
} from './lib/storage';
import { exportTreeToPng } from './lib/exportImage';
import {
  exportInteractiveHtml,
  exportTreeToJson,
  exportTreeToSvg,
} from './lib/exportUtils';
import { ProfilesHome } from './components/ProfilesHome';
import { InteractiveShowcase } from './components/InteractiveShowcase';
import { HeaderBar } from './components/HeaderBar';
import { UnlinkedBox } from './components/UnlinkedBox';
import { TreeCanvas } from './components/TreeCanvas';
import { PersonFormValues, PersonModal, PersonModalMode } from './components/PersonModal';
import { DropChoiceModal, PartnerOption, PendingDrop } from './components/DropChoiceModal';

const MAX_UNDO = 35;

export const App: React.FC = () => {
  const [profiles, setProfiles] = useState<FamilyProfile[]>(loadProfiles);
  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    const initial = loadProfiles();
    return initial[0]?.id ?? 'profile-sample';
  });
  const [view, setView] = useState<AppView>('home');
  const [history, setHistory] = useState<FamilyTreeState[]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<PersonModalMode | null>(null);
  const [dropMode, setDropMode] = useState<DropMode>('ask');
  const [pendingDrop, setPendingDrop] = useState<PendingDrop | null>(null);
  const [linkingPerson, setLinkingPerson] = useState<UnlinkedPerson | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist all profiles automatically
  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0],
    [profiles, activeProfileId]
  );

  const state: FamilyTreeState = activeProfile?.data ?? createSampleFamily();

  const updateActiveTree = useCallback(
    (updater: (prev: FamilyTreeState) => FamilyTreeState, recordUndo: boolean) => {
      setProfiles((prevProfiles) => {
        const target = prevProfiles.find((p) => p.id === activeProfileId) ?? prevProfiles[0];
        if (!target) return prevProfiles;
        const nextData = updater(target.data);
        if (nextData === target.data) return prevProfiles;
        if (recordUndo) {
          setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), target.data]);
        }
        return prevProfiles.map((p) =>
          p.id === target.id ? { ...p, updatedAt: Date.now(), data: nextData } : p
        );
      });
    },
    [activeProfileId]
  );

  // StrictMode-safe commit (computes next outside nested setter when possible)
  const commitState = useCallback(
    (updater: (prev: FamilyTreeState) => FamilyTreeState) => {
      const current = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
      if (!current) return;
      const nextData = updater(current.data);
      if (nextData === current.data) return;
      setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), current.data]);
      setProfiles((prev) =>
        prev.map((p) =>
          p.id === current.id ? { ...p, updatedAt: Date.now(), data: nextData } : p
        )
      );
    },
    [profiles, activeProfileId]
  );

  const setStateNoUndo = useCallback(
    (updater: (prev: FamilyTreeState) => FamilyTreeState) => {
      updateActiveTree(updater, false);
    },
    [updateActiveTree]
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === activeProfileId ? { ...p, updatedAt: Date.now(), data: previous } : p
      )
    );
    setSelectedId(null);
    showToast('تم التراجع عن آخر تعديل');
  }, [history, activeProfileId, showToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (view !== 'editor') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        handleUndo();
      } else if (e.key === 'Escape') {
        setLinkingPerson(null);
        setPendingDrop(null);
        setModalMode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, handleUndo]);

  const openProfileInView = useCallback((profileId: string, nextView: AppView) => {
    setActiveProfileId(profileId);
    setHistory([]);
    setSelectedId(null);
    setLinkingPerson(null);
    setPendingDrop(null);
    setModalMode(null);
    setView(nextView);
  }, []);

  const handleCreateProfile = useCallback(
    (params: {
      familyTitle: string;
      familySubtitle: string;
      founderName: string;
      theme: ThemeId;
    }) => {
      const created = createCustomProfile(params);
      setProfiles((prev) => [created, ...prev]);
      openProfileInView(created.id, 'editor');
      showToast(`تم إنشاء بروفايل «${created.data.familyTitle}»`);
    },
    [openProfileInView, showToast]
  );

  const handleDuplicateProfile = useCallback(
    (profileId: string) => {
      const source = profiles.find((p) => p.id === profileId);
      if (!source) return;
      const copy = duplicateProfile(source);
      setProfiles((prev) => [copy, ...prev]);
      showToast(`تم إنشاء نسخة: «${copy.data.familyTitle}»`);
    },
    [profiles, showToast]
  );

  const handleDeleteProfile = useCallback(
    (profileId: string) => {
      const target = profiles.find((p) => p.id === profileId);
      if (!target) return;
      if (
        !window.confirm(
          `هل أنت متأكد من حذف بروفايل «${target.data.familyTitle}» نهائياً؟`
        )
      ) {
        return;
      }
      setProfiles((prev) => {
        const remaining = prev.filter((p) => p.id !== profileId);
        if (activeProfileId === profileId && remaining[0]) {
          setActiveProfileId(remaining[0].id);
        }
        return remaining;
      });
      showToast(`تم حذف بروفايل «${target.data.familyTitle}»`);
    },
    [profiles, activeProfileId, showToast]
  );

  const handleRestoreSampleProfile = useCallback(() => {
    const fresh: FamilyProfile = {
      id: 'profile-sample',
      updatedAt: Date.now(),
      data: createSampleFamily(),
    };
    setProfiles((prev) => [fresh, ...prev]);
    showToast('تمت إضافة النموذج التجريبي');
  }, [showToast]);

  const handleImportJson = useCallback(
    (file: File, targetMode: 'new-profile' | 'replace-active') => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as Partial<FamilyTreeState>;
          const normalized = normalizeTreeState(parsed);
          if (!normalized) {
            showToast('الملف غير صالح — تأكد أنه ملف شجرة عائلة بصيغة JSON');
            return;
          }
          if (targetMode === 'new-profile') {
            const importedProfile: FamilyProfile = {
              id: generateId('prof'),
              updatedAt: Date.now(),
              data: normalized,
            };
            setProfiles((prev) => [importedProfile, ...prev]);
            openProfileInView(importedProfile.id, 'editor');
            showToast(`تم استيراد «${normalized.familyTitle}» كبروفايل جديد`);
          } else {
            commitState(() => normalized);
            setSelectedId(null);
            showToast(`تم استيراد بيانات «${normalized.familyTitle}»`);
          }
        } catch {
          showToast('تعذر قراءة ملف JSON');
        }
      };
      reader.readAsText(file);
    },
    [openProfileInView, commitState, showToast]
  );

  const theme = THEMES[state.theme];
  const layout = useMemo(
    () =>
      computeTreeLayout(
        state.root,
        state.layoutMode,
        state.nameMode,
        state.crossMarriages
      ),
    [state.root, state.layoutMode, state.nameMode, state.crossMarriages]
  );

  const getPartnerOptionsFor = useCallback(
    (person: Person): PartnerOption[] => {
      const external: PartnerOption[] = person.spouses.map((s) => ({
        id: s.id,
        name: s.name,
        isCross: false,
      }));
      const cross: PartnerOption[] = getCrossPartnersForPerson(
        state.root,
        state.crossMarriages,
        person.id
      ).map(({ partner }) => ({
        id: partner.id,
        name: partner.name,
        isCross: true,
      }));
      return [...external, ...cross];
    },
    [state.root, state.crossMarriages]
  );

  const linkCrossMarriage = useCallback(
    (personAId: string, personBId: string) => {
      if (personAId === personBId) return;
      if (hasCrossMarriageBetween(state.crossMarriages, personAId, personBId)) {
        showToast('رابط الزواج موجود مسبقاً بين هذين الفردين');
        return;
      }
      const record = createCrossMarriageRecord(state.root, personAId, personBId);
      if (!record) return;
      const pA = findPerson(state.root, personAId);
      const pB = findPerson(state.root, personBId);
      commitState((prev) => ({
        ...prev,
        crossMarriages: [...prev.crossMarriages, record],
      }));
      showToast(`تم ربط زواج الأقارب بين «${pA?.name}» و«${pB?.name}»`);
    },
    [state.root, state.crossMarriages, commitState, showToast]
  );

  const handleRemoveCrossMarriage = useCallback(
    (marriageId: string, partnerName: string) => {
      if (!window.confirm(`هل تريد فك رابط زواج الأقارب مع «${partnerName}»؟`)) return;
      commitState((prev) => ({
        ...prev,
        crossMarriages: prev.crossMarriages.filter((m) => m.id !== marriageId),
      }));
      showToast(`تم فك رابط الزواج مع «${partnerName}»`);
    },
    [commitState, showToast]
  );

  const attachUnlinkedPerson = useCallback(
    (
      unlinkedId: string,
      targetPersonId: string,
      asKind: 'spouse' | 'child',
      motherId?: string
    ) => {
      const person = state.unlinked.find((u) => u.id === unlinkedId);
      const target = findPerson(state.root, targetPersonId);
      if (!person || !target) return;

      commitState((prev) => {
        const nextUnlinked = prev.unlinked.filter((u) => u.id !== unlinkedId);
        if (asKind === 'spouse') {
          const { root: nextRoot } = addSpouse(prev.root, targetPersonId, {
            id: person.id,
            name: person.name,
            fullName: person.fullName,
            gender: person.gender,
            isDeceased: person.isDeceased,
            note: person.note,
          });
          return { ...prev, root: nextRoot, unlinked: nextUnlinked };
        }
        const { root: nextRoot } = addChild(prev.root, targetPersonId, {
          id: person.id,
          name: person.name,
          fullName: person.fullName,
          gender: person.gender,
          isDeceased: person.isDeceased,
          note: person.note,
          motherId,
        });
        return { ...prev, root: nextRoot, unlinked: nextUnlinked };
      });

      setLinkingPerson(null);
      showToast(
        asKind === 'spouse'
          ? `تم ربط «${person.name}» كزوج/زوجة لـ ${target.name}`
          : `تمت إضافة «${person.name}» كابن/ابنة لـ ${target.name}`
      );
    },
    [state.unlinked, state.root, commitState, showToast]
  );

  const handleDropOnPerson = useCallback(
    (payload: DragPayload, targetPerson: Person) => {
      const targetPartners = getPartnerOptionsFor(targetPerson);

      if (payload.source === 'unlinked') {
        if (dropMode === 'spouse') {
          attachUnlinkedPerson(payload.personId, targetPerson.id, 'spouse');
          return;
        }
        if (dropMode === 'child') {
          const defaultMother =
            targetPartners.length === 1 ? targetPartners[0].id : undefined;
          attachUnlinkedPerson(payload.personId, targetPerson.id, 'child', defaultMother);
          return;
        }
        setPendingDrop({
          source: 'unlinked',
          sourceId: payload.personId,
          sourceName: payload.name,
          targetPerson,
          targetPartners,
          canReparentAsChild: true,
          alreadyCrossMarried: false,
        });
        return;
      }

      if (payload.source === 'tree') {
        const sourceNode = findPerson(state.root, payload.personId);
        if (!sourceNode || payload.personId === targetPerson.id) return;

        const canReparentAsChild =
          payload.personId !== state.root.id && !isDescendant(sourceNode, targetPerson.id);
        const alreadyCrossMarried = hasCrossMarriageBetween(
          state.crossMarriages,
          payload.personId,
          targetPerson.id
        );

        if (!canReparentAsChild && alreadyCrossMarried) {
          showToast('هذان الفردان مرتبطان بالفعل');
          return;
        }

        setPendingDrop({
          source: 'tree',
          sourceId: payload.personId,
          sourceName: payload.name,
          targetPerson,
          targetPartners,
          canReparentAsChild,
          alreadyCrossMarried,
        });
      }
    },
    [
      dropMode,
      attachUnlinkedPerson,
      state.root,
      state.crossMarriages,
      getPartnerOptionsFor,
      showToast,
    ]
  );

  const handleQuickLinkOnPerson = useCallback(
    (targetPerson: Person) => {
      if (!linkingPerson) return;
      handleDropOnPerson(
        {
          source: 'unlinked',
          personId: linkingPerson.id,
          name: linkingPerson.name,
        },
        targetPerson
      );
    },
    [linkingPerson, handleDropOnPerson]
  );

  const handleDetachToBox = useCallback(
    (person: Person) => {
      if (person.id === state.root.id) return;
      const desc = countDescendants(person);
      if (
        desc > 0 &&
        !window.confirm(
          `سيتم نقل «${person.name}» ومعه ${desc} من فروعه إلى صندوق السحب والإفلات. هل تريد المتابعة؟`
        )
      ) {
        return;
      }
      const extracted = extractSubtreeAsUnlinked(person);
      commitState((prev) => {
        const nextRoot = deletePerson(prev.root, person.id);
        return {
          ...prev,
          root: nextRoot,
          crossMarriages: pruneInvalidCrossMarriages(nextRoot, prev.crossMarriages),
          unlinked: [...extracted, ...prev.unlinked],
        };
      });
      setSelectedId(null);
      showToast(`تم نقل «${person.name}» إلى الصندوق`);
    },
    [state.root.id, commitState, showToast]
  );

  const handleDropTreePersonToBox = useCallback(
    (treePersonId: string) => {
      const target = findPerson(state.root, treePersonId);
      if (target && target.id !== state.root.id) {
        handleDetachToBox(target);
      }
    },
    [state.root, handleDetachToBox]
  );

  const handleDeletePerson = useCallback(
    (person: Person) => {
      if (person.id === state.root.id) return;
      const desc = countDescendants(person);
      const msg =
        desc > 0
          ? `هل أنت متأكد من حذف «${person.name}»؟ سيُحذف معه ${desc} من الأبناء/الأحفاد. (يمكنك التراجع لاحقاً)`
          : `هل تريد حذف «${person.name}» من الشجرة؟`;
      if (!window.confirm(msg)) return;
      commitState((prev) => {
        const nextRoot = deletePerson(prev.root, person.id);
        return {
          ...prev,
          root: nextRoot,
          crossMarriages: pruneInvalidCrossMarriages(nextRoot, prev.crossMarriages),
        };
      });
      setSelectedId(null);
      showToast(`تم حذف «${person.name}»`);
    },
    [state.root.id, commitState, showToast]
  );

  const handleModalSubmit = (values: PersonFormValues) => {
    if (!modalMode) return;

    if (modalMode.kind === 'add-child') {
      const targetParentId = values.overrideParentId ?? modalMode.parentId;
      commitState((prev) => {
        const { root: nextRoot } = addChild(prev.root, targetParentId, values);
        return { ...prev, root: nextRoot };
      });
      showToast(`تمت إضافة «${values.name}»`);
    } else if (modalMode.kind === 'add-spouse') {
      if (values.existingPartnerId) {
        linkCrossMarriage(modalMode.personId, values.existingPartnerId);
      } else {
        commitState((prev) => {
          const { root: nextRoot } = addSpouse(prev.root, modalMode.personId, values);
          return { ...prev, root: nextRoot };
        });
        showToast(`تمت إضافة «${values.name}» كزوج/زوجة`);
      }
    } else if (modalMode.kind === 'prepend-father') {
      commitState((prev) => ({
        ...prev,
        root: prependRootFather(prev.root, values),
      }));
      showToast(`تمت إضافة «${values.name}» كجد أعلى`);
    } else if (modalMode.kind === 'add-unlinked') {
      commitState((prev) => ({
        ...prev,
        unlinked: [
          {
            id: generateId('u'),
            name: values.name,
            fullName: values.fullName,
            gender: values.gender,
            isDeceased: values.isDeceased,
            note: values.note || undefined,
            group: values.group || 'أفراد مضافون',
          },
          ...prev.unlinked,
        ],
      }));
      showToast(`تمت إضافة «${values.name}» إلى الصندوق`);
    } else if (modalMode.kind === 'edit-person') {
      commitState((prev) => ({
        ...prev,
        root: updatePerson(prev.root, modalMode.personId, {
          name: values.name,
          fullName: values.fullName,
          gender: values.gender,
          isDeceased: values.isDeceased,
          note: values.note || undefined,
          motherId: values.motherId || undefined,
        }),
      }));
      showToast('تم حفظ التعديلات');
    } else if (modalMode.kind === 'edit-spouse') {
      commitState((prev) => ({
        ...prev,
        root: updateSpouse(prev.root, modalMode.personId, modalMode.spouseId, {
          name: values.name,
          fullName: values.fullName,
          gender: values.gender,
          isDeceased: values.isDeceased,
          note: values.note || undefined,
        }),
      }));
      showToast('تم تحديث بيانات الزوج/الزوجة');
    }

    setModalMode(null);
  };

  // Export handlers
  const handleExportPng = async () => {
    setIsExporting(true);
    try {
      const filename = await exportTreeToPng(state);
      showToast(`تم حفظ الصورة بنجاح (${filename})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تصدير الصورة');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSvg = () => {
    const filename = exportTreeToSvg(state);
    showToast(`تم تصدير ملف الفيكتور (${filename})`);
  };

  const handleExportJson = () => {
    const filename = exportTreeToJson(state);
    showToast(`تم حفظ ملف بيانات العائلة (${filename})`);
  };

  const handleExportHtml = () => {
    const filename = exportInteractiveHtml(state);
    showToast(`تم تصدير الصفحة التفاعلية (${filename})`);
  };

  const handleChangeTheme = useCallback(
    (id: ThemeId) => {
      setStateNoUndo((prev) => ({
        ...prev,
        theme: id,
        layoutMode: id === 'botanical' ? 'organic' : prev.layoutMode,
      }));
    },
    [setStateNoUndo]
  );

  if (view === 'home') {
    return (
      <>
        <ProfilesHome
          profiles={profiles}
          onOpenEditor={(id) => openProfileInView(id, 'editor')}
          onOpenInteractive={(id) => openProfileInView(id, 'interactive')}
          onCreateProfile={handleCreateProfile}
          onDuplicateProfile={handleDuplicateProfile}
          onDeleteProfile={handleDeleteProfile}
          onImportJsonFile={(file) => handleImportJson(file, 'new-profile')}
          onRestoreSampleProfile={handleRestoreSampleProfile}
        />
        {toast && (
          <div
            className="toast-pill"
            style={{ backgroundColor: '#0B3227', borderColor: '#C69A48' }}
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  if (view === 'interactive') {
    return (
      <>
        <InteractiveShowcase
          state={state}
          isExporting={isExporting}
          onBackToHome={() => setView('home')}
          onSwitchToEditor={() => setView('editor')}
          onChangeTheme={handleChangeTheme}
          onChangeLayout={(mode: LayoutMode) =>
            setStateNoUndo((prev) => ({ ...prev, layoutMode: mode }))
          }
          onExportPng={handleExportPng}
          onExportSvg={handleExportSvg}
          onExportJson={handleExportJson}
          onExportHtml={handleExportHtml}
        />
        {toast && (
          <div
            className="toast-pill"
            style={{ backgroundColor: theme.toolbarBg, borderColor: theme.frameInner }}
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="app-shell">
      <HeaderBar
        familyTitle={state.familyTitle}
        familySubtitle={state.familySubtitle}
        theme={theme}
        layoutMode={state.layoutMode}
        nameMode={state.nameMode}
        canUndo={history.length > 0}
        isExporting={isExporting}
        sidebarOpen={sidebarOpen}
        unlinkedCount={state.unlinked.length}
        totalInTree={layout.totalMembers}
        crossMarriageCount={state.crossMarriages.length}
        showCrossMarriageLines={state.showCrossMarriageLines}
        onBackToHome={() => setView('home')}
        onOpenInteractive={() => setView('interactive')}
        onToggleCrossLines={() =>
          setStateNoUndo((prev) => ({
            ...prev,
            showCrossMarriageLines: !prev.showCrossMarriageLines,
          }))
        }
        onUpdateTitle={(title, subtitle) =>
          commitState((prev) => ({
            ...prev,
            familyTitle: title,
            familySubtitle: subtitle,
          }))
        }
        onChangeTheme={handleChangeTheme}
        onChangeLayout={(mode: LayoutMode) =>
          setStateNoUndo((prev) => ({ ...prev, layoutMode: mode }))
        }
        onChangeNameMode={(mode: NameDisplayMode) =>
          setStateNoUndo((prev) => ({ ...prev, nameMode: mode }))
        }
        onUndo={handleUndo}
        onExportPng={handleExportPng}
        onExportSvg={handleExportSvg}
        onExportJson={handleExportJson}
        onExportHtml={handleExportHtml}
        onImportJsonFile={(file) => handleImportJson(file, 'replace-active')}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
      />

      <main className="app-workspace">
        {sidebarOpen && (
          <UnlinkedBox
            items={state.unlinked}
            theme={theme}
            dropMode={dropMode}
            linkingPerson={linkingPerson}
            onChangeDropMode={setDropMode}
            onAddNewUnlinked={() => setModalMode({ kind: 'add-unlinked' })}
            onDeleteUnlinked={(id) => {
              commitState((prev) => ({
                ...prev,
                unlinked: prev.unlinked.filter((u) => u.id !== id),
              }));
              if (linkingPerson?.id === id) setLinkingPerson(null);
            }}
            onStartQuickLink={(p) => setLinkingPerson(p)}
            onDropTreePersonToBox={handleDropTreePersonToBox}
          />
        )}

        <TreeCanvas
          layout={layout}
          root={state.root}
          crossMarriages={state.crossMarriages}
          showCrossMarriageLines={state.showCrossMarriageLines}
          familyTitle={state.familyTitle}
          familySubtitle={state.familySubtitle}
          theme={theme}
          nameMode={state.nameMode}
          selectedId={selectedId}
          linkingPerson={linkingPerson}
          onSelectPerson={setSelectedId}
          onAddChild={(person) => {
            const crossPartners = getCrossPartnersForPerson(
              state.root,
              state.crossMarriages,
              person.id
            );
            const owningMarriage = crossPartners.find(
              ({ marriage }) => marriage.childrenOwnerId !== person.id
            );
            const suggestedBranchOwner = owningMarriage
              ? {
                  ownerId: owningMarriage.partner.id,
                  ownerName: owningMarriage.partner.name,
                  motherId: person.id,
                }
              : undefined;

            setModalMode({
              kind: 'add-child',
              parentId: person.id,
              parentName: person.name,
              parentPartners: getPartnerOptionsFor(person),
              suggestedBranchOwner,
            });
          }}
          onAddSpouse={(person) => {
            const allPeople = flattenAllPeople(state.root).filter(
              (entry) =>
                entry.person.id !== person.id &&
                !hasCrossMarriageBetween(state.crossMarriages, person.id, entry.person.id)
            );
            allPeople.sort((a, b) => {
              const aOpp = a.person.gender !== person.gender ? 0 : 1;
              const bOpp = b.person.gender !== person.gender ? 0 : 1;
              return aOpp - bOpp;
            });
            setModalMode({
              kind: 'add-spouse',
              personId: person.id,
              personName: person.name,
              defaultGender: person.gender === 'male' ? 'female' : 'male',
              existingCandidates: allPeople,
            });
          }}
          onEditPerson={(person) => {
            const parent = findParent(state.root, person.id);
            setModalMode({
              kind: 'edit-person',
              personId: person.id,
              initial: {
                name: person.name,
                fullName: person.fullName,
                gender: person.gender,
                isDeceased: person.isDeceased,
                note: person.note,
                motherId: person.motherId,
              },
              parentPartners: parent ? getPartnerOptionsFor(parent) : [],
            });
          }}
          onDeletePerson={handleDeletePerson}
          onMoveChildOrder={(parentId, childId, dir) =>
            commitState((prev) => ({
              ...prev,
              root: moveChildOrder(prev.root, parentId, childId, dir),
            }))
          }
          onDetachToBox={handleDetachToBox}
          onPrependFather={() =>
            setModalMode({
              kind: 'prepend-father',
              currentRootName: state.root.name,
            })
          }
          onEditSpouse={(personId, spouse: Spouse) =>
            setModalMode({
              kind: 'edit-spouse',
              personId,
              spouseId: spouse.id,
              initial: {
                name: spouse.name,
                fullName: spouse.fullName,
                gender: spouse.gender,
                isDeceased: spouse.isDeceased,
                note: spouse.note,
              },
            })
          }
          onDeleteSpouse={(personId, spouse) => {
            if (!window.confirm(`هل تريد حذف «${spouse.name}»؟`)) return;
            commitState((prev) => ({
              ...prev,
              root: deleteSpouse(prev.root, personId, spouse.id),
            }));
            showToast(`تم حذف «${spouse.name}»`);
          }}
          onRemoveCrossMarriage={handleRemoveCrossMarriage}
          onDropOnPerson={handleDropOnPerson}
          onQuickLinkOnPerson={handleQuickLinkOnPerson}
        />
      </main>

      <PersonModal
        mode={modalMode}
        theme={theme}
        onClose={() => setModalMode(null)}
        onSubmit={handleModalSubmit}
      />

      <DropChoiceModal
        pending={pendingDrop}
        theme={theme}
        onChooseSpouse={() => {
          if (!pendingDrop) return;
          if (pendingDrop.source === 'unlinked') {
            attachUnlinkedPerson(pendingDrop.sourceId, pendingDrop.targetPerson.id, 'spouse');
          } else {
            linkCrossMarriage(pendingDrop.sourceId, pendingDrop.targetPerson.id);
          }
          setPendingDrop(null);
        }}
        onChooseChild={(motherId) => {
          if (!pendingDrop) return;
          if (pendingDrop.source === 'unlinked') {
            attachUnlinkedPerson(
              pendingDrop.sourceId,
              pendingDrop.targetPerson.id,
              'child',
              motherId
            );
          } else {
            commitState((prev) => {
              const moved = reparentPerson(
                prev.root,
                pendingDrop.sourceId,
                pendingDrop.targetPerson.id,
                motherId
              );
              return moved ? { ...prev, root: moved } : prev;
            });
            showToast(`تم نقل «${pendingDrop.sourceName}» تحت ${pendingDrop.targetPerson.name}`);
          }
          setPendingDrop(null);
        }}
        onCancel={() => setPendingDrop(null)}
      />

      {toast && (
        <div
          className="toast-pill"
          style={{ backgroundColor: theme.toolbarBg, borderColor: theme.frameInner }}
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;

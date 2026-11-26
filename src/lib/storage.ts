import {
  FamilyProfile,
  FamilyTreeState,
  Person,
  ThemeId,
} from '../types/family';
import { createSampleFamily } from '../data/initialFamily';
import { generateId, pruneInvalidCrossMarriages } from './treeOps';

const PROFILES_STORAGE_KEY = 'arabic_family_tree_profiles_v1';

export function normalizeTreeState(raw: Partial<FamilyTreeState>): FamilyTreeState | null {
  if (!raw || !raw.root || !raw.root.id || !raw.root.name) return null;
  const fallback = createSampleFamily();
  const root = sanitizePerson(raw.root);
  if (!root) return null;

  return {
    familyTitle:
      typeof raw.familyTitle === 'string' && raw.familyTitle.trim()
        ? raw.familyTitle.trim()
        : 'شجرة العائلة',
    familySubtitle: typeof raw.familySubtitle === 'string' ? raw.familySubtitle : '',
    root,
    unlinked: Array.isArray(raw.unlinked) ? raw.unlinked : [],
    crossMarriages: Array.isArray(raw.crossMarriages)
      ? pruneInvalidCrossMarriages(root, raw.crossMarriages)
      : [],
    showCrossMarriageLines: raw.showCrossMarriageLines ?? true,
    theme:
      raw.theme &&
      ['emerald', 'navy', 'olive', 'burgundy', 'botanical'].includes(raw.theme)
        ? raw.theme
        : fallback.theme,
    layoutMode:
      raw.layoutMode === 'wide' || raw.layoutMode === 'organic'
        ? raw.layoutMode
        : 'compact',
    nameMode: raw.nameMode === 'full' ? 'full' : 'short',
  };
}

function sanitizePerson(p: Partial<Person>): Person | null {
  if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') return null;
  return {
    id: p.id,
    name: p.name,
    fullName: typeof p.fullName === 'string' ? p.fullName : p.name,
    gender: p.gender === 'female' ? 'female' : 'male',
    isDeceased: Boolean(p.isDeceased),
    note: typeof p.note === 'string' && p.note.trim() ? p.note : undefined,
    motherId: typeof p.motherId === 'string' && p.motherId ? p.motherId : undefined,
    spouses: Array.isArray(p.spouses) ? p.spouses : [],
    children: Array.isArray(p.children)
      ? p.children.map((c) => sanitizePerson(c)).filter((c): c is Person => c !== null)
      : [],
  };
}

export function loadProfiles(): FamilyProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FamilyProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = parsed
          .map((prof) => {
            const norm = normalizeTreeState(prof?.data);
            if (!norm) return null;
            return {
              id: typeof prof.id === 'string' ? prof.id : generateId('prof'),
              updatedAt: typeof prof.updatedAt === 'number' ? prof.updatedAt : Date.now(),
              data: norm,
            };
          })
          .filter((p): p is FamilyProfile => p !== null);
        if (cleaned.length > 0) return cleaned;
      }
    }
  } catch {
    // Fall back to sample demo profile
  }

  return [
    {
      id: 'profile-sample',
      updatedAt: Date.now(),
      data: createSampleFamily(),
    },
  ];
}

export function saveProfiles(profiles: FamilyProfile[]): void {
  try {
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors
  }
}

export function createCustomProfile(params: {
  familyTitle: string;
  familySubtitle: string;
  founderName: string;
  theme: ThemeId;
}): FamilyProfile {
  const title = params.familyTitle.trim() || 'شجرة عائلة جديدة';
  const founder = params.founderName.trim() || 'الجد الأكبر';
  return {
    id: generateId('prof'),
    updatedAt: Date.now(),
    data: {
      familyTitle: title,
      familySubtitle: params.familySubtitle.trim(),
      root: {
        id: generateId('root'),
        name: founder,
        fullName: founder,
        gender: 'male',
        isDeceased: false,
        note: 'الجد المؤسس',
        spouses: [],
        children: [],
      },
      unlinked: [],
      crossMarriages: [],
      showCrossMarriageLines: true,
      theme: params.theme,
      layoutMode: params.theme === 'botanical' ? 'organic' : 'compact',
      nameMode: 'short',
    },
  };
}

export function duplicateProfile(source: FamilyProfile): FamilyProfile {
  const clonedData = JSON.parse(JSON.stringify(source.data)) as FamilyTreeState;
  clonedData.familyTitle = `${clonedData.familyTitle} (نسخة)`;
  return {
    id: generateId('prof'),
    updatedAt: Date.now(),
    data: clonedData,
  };
}

export function computeMaxGenerationDepth(root: Person): number {
  if (root.children.length === 0) return 1;
  return 1 + Math.max(...root.children.map((c) => computeMaxGenerationDepth(c)));
}

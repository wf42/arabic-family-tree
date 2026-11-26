import { CrossMarriage, Gender, Person, Spouse, UnlinkedPerson } from '../types/family';

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function findPerson(root: Person, id: string): Person | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findPerson(child, id);
    if (found) return found;
  }
  return null;
}

export function findParent(root: Person, targetId: string): Person | null {
  for (const child of root.children) {
    if (child.id === targetId) return root;
    const found = findParent(child, targetId);
    if (found) return found;
  }
  return null;
}

export function isDescendant(node: Person, potentialDescendantId: string): boolean {
  if (node.id === potentialDescendantId) return true;
  return node.children.some((c) => isDescendant(c, potentialDescendantId));
}

export function countDescendants(person: Person): number {
  let count = 0;
  for (const child of person.children) {
    count += 1 + child.spouses.length + countDescendants(child);
  }
  return count;
}

export function countTotalPeople(root: Person): number {
  return 1 + root.spouses.length + countDescendants(root);
}

export function updatePerson(
  root: Person,
  personId: string,
  patch: Partial<Pick<Person, 'name' | 'fullName' | 'gender' | 'isDeceased' | 'note' | 'motherId'>>
): Person {
  if (root.id === personId) {
    return { ...root, ...patch };
  }
  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = updatePerson(child, personId, patch);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...root, children: nextChildren } : root;
}

export function addChild(
  root: Person,
  parentId: string,
  data: {
    id?: string;
    name: string;
    fullName?: string;
    gender: Gender;
    isDeceased?: boolean;
    note?: string;
    motherId?: string;
  }
): { root: Person; newId: string } {
  const newId = data.id ?? generateId('p');
  const newChild: Person = {
    id: newId,
    name: data.name.trim(),
    fullName: data.fullName?.trim() || data.name.trim(),
    gender: data.gender,
    isDeceased: data.isDeceased ?? false,
    note: data.note?.trim() || undefined,
    motherId: data.motherId || undefined,
    spouses: [],
    children: [],
  };

  function walk(node: Person): Person {
    if (node.id === parentId) {
      return {
        ...node,
        children: [...node.children, newChild],
      };
    }
    let changed = false;
    const nextChildren = node.children.map((c) => {
      const updated = walk(c);
      if (updated !== c) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }

  return { root: walk(root), newId };
}

export function addSpouse(
  root: Person,
  personId: string,
  data: {
    id?: string;
    name: string;
    fullName?: string;
    gender: Gender;
    isDeceased?: boolean;
    note?: string;
  }
): { root: Person; newSpouseId: string } {
  const newSpouseId = data.id ?? generateId('sp');
  const newSpouse: Spouse = {
    id: newSpouseId,
    name: data.name.trim(),
    fullName: data.fullName?.trim() || data.name.trim(),
    gender: data.gender,
    isDeceased: data.isDeceased ?? false,
    note: data.note?.trim() || undefined,
  };

  function walk(node: Person): Person {
    if (node.id === personId) {
      return {
        ...node,
        spouses: [...node.spouses, newSpouse],
      };
    }
    let changed = false;
    const nextChildren = node.children.map((c) => {
      const updated = walk(c);
      if (updated !== c) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }

  return { root: walk(root), newSpouseId };
}

export function updateSpouse(
  root: Person,
  personId: string,
  spouseId: string,
  patch: Partial<Pick<Spouse, 'name' | 'fullName' | 'gender' | 'isDeceased' | 'note'>>
): Person {
  function walk(node: Person): Person {
    if (node.id === personId) {
      return {
        ...node,
        spouses: node.spouses.map((sp) => (sp.id === spouseId ? { ...sp, ...patch } : sp)),
      };
    }
    let changed = false;
    const nextChildren = node.children.map((c) => {
      const updated = walk(c);
      if (updated !== c) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }
  return walk(root);
}

export function deleteSpouse(root: Person, personId: string, spouseId: string): Person {
  function walk(node: Person): Person {
    if (node.id === personId) {
      return {
        ...node,
        spouses: node.spouses.filter((sp) => sp.id !== spouseId),
        children: node.children.map((ch) =>
          ch.motherId === spouseId ? { ...ch, motherId: undefined } : ch
        ),
      };
    }
    let changed = false;
    const nextChildren = node.children.map((c) => {
      const updated = walk(c);
      if (updated !== c) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }
  return walk(root);
}

export function deletePerson(root: Person, personId: string): Person {
  if (root.id === personId) return root;

  function walk(node: Person): Person {
    const filtered = node.children.filter((c) => c.id !== personId);
    if (filtered.length !== node.children.length) {
      return { ...node, children: filtered };
    }
    let changed = false;
    const nextChildren = node.children.map((c) => {
      const updated = walk(c);
      if (updated !== c) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }

  return walk(root);
}

export function moveChildOrder(
  root: Person,
  parentId: string,
  childId: string,
  direction: 'earlier' | 'later'
): Person {
  function walk(node: Person): Person {
    if (node.id === parentId) {
      const idx = node.children.findIndex((c) => c.id === childId);
      if (idx === -1) return node;
      const targetIdx = direction === 'earlier' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= node.children.length) return node;
      const next = [...node.children];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return { ...node, children: next };
    }
    let changed = false;
    const nextChildren = node.children.map((c) => {
      const updated = walk(c);
      if (updated !== c) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }
  return walk(root);
}

export function prependRootFather(
  currentRoot: Person,
  fatherData: { name: string; fullName?: string; gender: Gender; isDeceased?: boolean; note?: string }
): Person {
  return {
    id: generateId('root'),
    name: fatherData.name.trim(),
    fullName: fatherData.fullName?.trim() || fatherData.name.trim(),
    gender: fatherData.gender,
    isDeceased: fatherData.isDeceased ?? false,
    note: fatherData.note?.trim() || 'الجد الأكبر',
    spouses: [],
    children: [currentRoot],
  };
}

export function reparentPerson(
  root: Person,
  sourceId: string,
  targetParentId: string,
  motherId?: string
): Person | null {
  if (sourceId === root.id || sourceId === targetParentId) return null;
  const sourceNode = findPerson(root, sourceId);
  if (!sourceNode) return null;
  if (isDescendant(sourceNode, targetParentId)) return null;

  const withoutSource = deletePerson(root, sourceId);
  const movedNode: Person = { ...sourceNode, motherId: motherId || undefined };

  function attach(node: Person): Person {
    if (node.id === targetParentId) {
      return {
        ...node,
        children: [...node.children, movedNode],
      };
    }
    let changed = false;
    const nextChildren = node.children.map((c) => {
      const updated = attach(c);
      if (updated !== c) changed = true;
      return updated;
    });
    return changed ? { ...node, children: nextChildren } : node;
  }

  return attach(withoutSource);
}

export function extractSubtreeAsUnlinked(person: Person): UnlinkedPerson[] {
  const result: UnlinkedPerson[] = [
    {
      id: person.id,
      name: person.name,
      fullName: person.fullName,
      gender: person.gender,
      isDeceased: person.isDeceased,
      note: person.note,
      group: 'أفراد مفصولون من الشجرة',
    },
  ];
  for (const sp of person.spouses) {
    result.push({
      id: sp.id,
      name: sp.name,
      fullName: sp.fullName,
      gender: sp.gender,
      isDeceased: sp.isDeceased,
      note: sp.note,
      group: 'أفراد مفصولون من الشجرة',
    });
  }
  for (const child of person.children) {
    result.push(...extractSubtreeAsUnlinked(child));
  }
  return result;
}

export function searchPeopleInTree(root: Person, query: string): Person[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches: Person[] = [];

  function walk(node: Person) {
    const hay = `${node.name} ${node.fullName ?? ''} ${node.note ?? ''}`.toLowerCase();
    const spouseMatch = node.spouses.some((s) =>
      `${s.name} ${s.fullName ?? ''} ${s.note ?? ''}`.toLowerCase().includes(q)
    );
    if (hay.includes(q) || spouseMatch) {
      matches.push(node);
    }
    for (const c of node.children) walk(c);
  }

  walk(root);
  return matches;
}

export interface FlatPersonEntry {
  person: Person;
  parentName?: string;
  depth: number;
}

export function flattenAllPeople(root: Person): FlatPersonEntry[] {
  const list: FlatPersonEntry[] = [];
  function walk(node: Person, depth: number, parentName?: string) {
    list.push({ person: node, parentName, depth });
    for (const c of node.children) {
      walk(c, depth + 1, node.name);
    }
  }
  walk(root, 0, undefined);
  return list;
}

export function collectAllPersonIds(root: Person): Set<string> {
  const ids = new Set<string>();
  function walk(node: Person) {
    ids.add(node.id);
    for (const c of node.children) walk(c);
  }
  walk(root);
  return ids;
}

export function pruneInvalidCrossMarriages(
  root: Person,
  marriages: CrossMarriage[]
): CrossMarriage[] {
  const ids = collectAllPersonIds(root);
  return marriages.filter(
    (m) =>
      m.partnerAId !== m.partnerBId &&
      ids.has(m.partnerAId) &&
      ids.has(m.partnerBId)
  );
}

export function getCrossPartnersForPerson(
  root: Person,
  marriages: CrossMarriage[],
  personId: string
): { marriage: CrossMarriage; partner: Person }[] {
  const results: { marriage: CrossMarriage; partner: Person }[] = [];
  for (const m of marriages) {
    if (m.partnerAId === personId) {
      const partner = findPerson(root, m.partnerBId);
      if (partner) results.push({ marriage: m, partner });
    } else if (m.partnerBId === personId) {
      const partner = findPerson(root, m.partnerAId);
      if (partner) results.push({ marriage: m, partner });
    }
  }
  return results;
}

export function hasCrossMarriageBetween(
  marriages: CrossMarriage[],
  idA: string,
  idB: string
): boolean {
  return marriages.some(
    (m) =>
      (m.partnerAId === idA && m.partnerBId === idB) ||
      (m.partnerAId === idB && m.partnerBId === idA)
  );
}

export function createCrossMarriageRecord(
  root: Person,
  idA: string,
  idB: string
): CrossMarriage | null {
  if (idA === idB) return null;
  const pA = findPerson(root, idA);
  const pB = findPerson(root, idB);
  if (!pA || !pB) return null;
  // Prefer placing shared children under the male partner (standard Arabic lineage convention), or partnerA
  const childrenOwnerId =
    pA.gender === 'male'
      ? pA.id
      : pB.gender === 'male'
      ? pB.id
      : pA.id;
  return {
    id: generateId('cm'),
    partnerAId: pA.id,
    partnerBId: pB.id,
    childrenOwnerId,
  };
}


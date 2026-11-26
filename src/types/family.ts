export type Gender = 'male' | 'female';

export type ThemeId = 'emerald' | 'navy' | 'olive' | 'burgundy' | 'botanical';

export type LayoutMode = 'compact' | 'wide' | 'organic';

export type NameDisplayMode = 'short' | 'full';

export type DropMode = 'ask' | 'child' | 'spouse';

export interface Spouse {
  id: string;
  name: string;
  fullName?: string;
  gender: Gender;
  isDeceased: boolean;
  note?: string;
}

export interface Person {
  id: string;
  name: string;
  fullName?: string;
  gender: Gender;
  isDeceased: boolean;
  note?: string;
  motherId?: string;
  spouses: Spouse[];
  children: Person[];
}

export interface CrossMarriage {
  id: string;
  partnerAId: string;
  partnerBId: string;
  /** The partner whose branch carries their shared children (defaults to the husband) */
  childrenOwnerId: string;
}

export interface UnlinkedPerson {
  id: string;
  name: string;
  fullName?: string;
  gender: Gender;
  isDeceased: boolean;
  note?: string;
  group?: string;
}

export interface FamilyTreeState {
  familyTitle: string;
  familySubtitle: string;
  root: Person;
  unlinked: UnlinkedPerson[];
  crossMarriages: CrossMarriage[];
  showCrossMarriageLines: boolean;
  theme: ThemeId;
  layoutMode: LayoutMode;
  nameMode: NameDisplayMode;
}

export interface DragPayload {
  source: 'unlinked' | 'tree';
  personId: string;
  name: string;
}

export interface FamilyProfile {
  id: string;
  updatedAt: number;
  data: FamilyTreeState;
}

export type AppView = 'home' | 'editor' | 'interactive';

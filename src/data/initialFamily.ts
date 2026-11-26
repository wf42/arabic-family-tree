import { FamilyTreeState, Gender, Person, UnlinkedPerson } from '../types/family';

function makePerson(
  id: string,
  name: string,
  fullName: string,
  gender: Gender,
  children: Person[] = [],
  options?: { isDeceased?: boolean; note?: string }
): Person {
  return {
    id,
    name,
    fullName,
    gender,
    isDeceased: options?.isDeceased ?? false,
    note: options?.note,
    spouses: [],
    children,
  };
}

function makeUnlinked(
  id: string,
  name: string,
  fullName: string,
  gender: Gender,
  group: string,
  note?: string
): UnlinkedPerson {
  return {
    id,
    name,
    fullName,
    gender,
    isDeceased: false,
    group,
    note,
  };
}

/**
 * نموذج تجريبي افتراضي بالكامل لتوضيح مزايا التطبيق (السحب والإفلات، الأجيال، الثيمات)
 */
export function createSampleFamily(): FamilyTreeState {
  const root: Person = makePerson(
    'root-founder',
    'الجد كريم بن سالم',
    'كريم بن سالم',
    'male',
    [
      makePerson('p-nasser', 'ناصر', 'ناصر بن كريم', 'male', [
        makePerson('p-khalid', 'خالد', 'خالد بن ناصر بن كريم', 'male'),
        makePerson('p-sara', 'سارة', 'سارة بنت ناصر بن كريم', 'female'),
        makePerson('p-omar', 'عمر', 'عمر بن ناصر بن كريم', 'male'),
      ]),
      makePerson('p-hind', 'هند', 'هند بنت كريم', 'female'),
      makePerson('p-faisal', 'فيصل', 'فيصل بن كريم', 'male', [
        makePerson('p-noura', 'نورة', 'نورة بنت فيصل بن كريم', 'female'),
        makePerson('p-tariq', 'طارق', 'طارق بن فيصل بن كريم', 'male'),
        makePerson('p-reem', 'ريم', 'ريم بنت فيصل بن كريم', 'female'),
        makePerson('p-zaid', 'زيد', 'زيد بن فيصل بن كريم', 'male'),
      ]),
      makePerson('p-layla', 'ليلى', 'ليلى بنت كريم', 'female'),
      makePerson('p-sami', 'سامي', 'سامي بن كريم', 'male', [
        makePerson('p-dana', 'دانة', 'دانة بنت سامي بن كريم', 'female'),
        makePerson('p-majed', 'ماجد', 'ماجد بن سامي بن كريم', 'male'),
      ]),
    ],
    { note: 'الجد المؤسس' }
  );

  const unlinked: UnlinkedPerson[] = [
    makeUnlinked('u-demo-1', 'مريم', 'مريم بنت راشد', 'female', 'أمثلة للسحب والإفلات', 'اسحبها لربطها كزوجة أو ابنة'),
    makeUnlinked('u-demo-2', 'سلطان', 'سلطان بن عادل', 'male', 'أمثلة للسحب والإفلات', 'اسحبه لأي بطاقة في الشجرة'),
  ];

  return {
    familyTitle: 'شجرة عائلة آل كريم',
    familySubtitle: 'نموذج تجريبي — يمكنك تعديل الأسماء أو إنشاء عائلتك الخاصة',
    root,
    unlinked,
    crossMarriages: [],
    showCrossMarriageLines: true,
    theme: 'emerald',
    layoutMode: 'compact',
    nameMode: 'short',
  };
}

export function createEmptyFamily(): FamilyTreeState {
  return {
    familyTitle: 'شجرة عائلة آل فلان',
    familySubtitle: 'أصلٌ ثابت وفرعٌ في السماء',
    root: makePerson('root-new', 'الجد الأكبر', 'الجد الأكبر', 'male', [], { note: 'الجد المؤسس' }),
    unlinked: [],
    crossMarriages: [],
    showCrossMarriageLines: true,
    theme: 'emerald',
    layoutMode: 'compact',
    nameMode: 'short',
  };
}

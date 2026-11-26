import { ThemeId } from '../types/family';

export interface GenerationStyle {
  bg: string;
  border: string;
  text: string;
  subtext: string;
  accentBar: string;
}

export interface ThemePalette {
  id: ThemeId;
  label: string;
  swatchPrimary: string;
  swatchAccent: string;
  isOrganicDefault?: boolean;
  // App chrome
  toolbarBg: string;
  toolbarBorder: string;
  toolbarText: string;
  sidebarBg: string;
  // Canvas & frame
  canvasBg: string;
  canvasPattern: string;
  frameOuter: string;
  frameInner: string;
  frameAccent: string;
  crestBg: string;
  crestBorder: string;
  crestTitle: string;
  crestSubtitle: string;
  // Connectors
  edgeColor: string;
  edgeHighlight: string;
  marriageColor: string;
  // Organic tree elements (trunk, boughs, canopy foliage)
  trunkColor: string;
  trunkHighlight: string;
  canopyFill: string;
  canopyFillSoft: string;
  canopyAccentLeaf: string;
  // Gender cues (refined, never loud)
  maleAccent: string;
  femaleAccent: string;
  femaleCardTint: string;
  // Spouse card
  spouseBg: string;
  spouseBorder: string;
  spouseText: string;
  // Deceased badge
  deceasedBg: string;
  deceasedText: string;
  // Generation progression
  generations: [GenerationStyle, GenerationStyle, GenerationStyle, GenerationStyle];
  generationLabels: [string, string, string, string];
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  emerald: {
    id: 'emerald',
    label: 'زمردي وذهبي',
    swatchPrimary: '#0E3F31',
    swatchAccent: '#C99E4C',
    toolbarBg: '#0B3227',
    toolbarBorder: 'rgba(201, 158, 76, 0.35)',
    toolbarText: '#F8F4EC',
    sidebarBg: '#F4EFE6',
    canvasBg: '#F8F4EB',
    canvasPattern: 'rgba(14, 63, 49, 0.045)',
    frameOuter: '#0E3F31',
    frameInner: '#C69A48',
    frameAccent: '#D9B66C',
    crestBg: '#0E3F31',
    crestBorder: '#C99E4C',
    crestTitle: '#FDF9F0',
    crestSubtitle: '#E3C98D',
    edgeColor: '#2D6A56',
    edgeHighlight: '#C69A48',
    marriageColor: '#B88437',
    trunkColor: '#5B3E28',
    trunkHighlight: '#7D583B',
    canopyFill: 'rgba(25, 92, 68, 0.11)',
    canopyFillSoft: 'rgba(46, 122, 92, 0.075)',
    canopyAccentLeaf: 'rgba(30, 102, 76, 0.28)',
    maleAccent: '#135542',
    femaleAccent: '#A56352',
    femaleCardTint: '#FDF8F5',
    spouseBg: '#FBF7EE',
    spouseBorder: '#CFA863',
    spouseText: '#2A2218',
    deceasedBg: 'rgba(14, 63, 49, 0.1)',
    deceasedText: '#3A544B',
    generations: [
      {
        bg: '#0E3F31',
        border: '#C99E4C',
        text: '#FDF9F0',
        subtext: '#DFC58A',
        accentBar: '#D8B162',
      },
      {
        bg: '#FFFDF8',
        border: '#1B5E48',
        text: '#0F2A21',
        subtext: '#516B62',
        accentBar: '#1B5E48',
      },
      {
        bg: '#F2F7F4',
        border: '#4E826F',
        text: '#132C24',
        subtext: '#4E6A60',
        accentBar: '#B88A3D',
      },
      {
        bg: '#FFFFFF',
        border: '#C5A264',
        text: '#1D2B26',
        subtext: '#5B6B65',
        accentBar: '#9E793B',
      },
    ],
    generationLabels: ['الجد المؤسس', 'الجيل الثاني', 'الجيل الثالث', 'الجيل الرابع+'],
  },
  navy: {
    id: 'navy',
    label: 'كحلي ملكي ونحاسي',
    swatchPrimary: '#132642',
    swatchAccent: '#CFA049',
    toolbarBg: '#0E1D33',
    toolbarBorder: 'rgba(207, 160, 73, 0.35)',
    toolbarText: '#F5F7FA',
    sidebarBg: '#EEF1F6',
    canvasBg: '#F4F6FA',
    canvasPattern: 'rgba(19, 38, 66, 0.045)',
    frameOuter: '#132642',
    frameInner: '#C69641',
    frameAccent: '#DFB96F',
    crestBg: '#132642',
    crestBorder: '#CFA049',
    crestTitle: '#FAFBFD',
    crestSubtitle: '#E4C788',
    edgeColor: '#36547A',
    edgeHighlight: '#C69641',
    marriageColor: '#BA853A',
    trunkColor: '#4E3B31',
    trunkHighlight: '#6E5546',
    canopyFill: 'rgba(30, 58, 98, 0.09)',
    canopyFillSoft: 'rgba(72, 104, 148, 0.065)',
    canopyAccentLeaf: 'rgba(36, 70, 118, 0.24)',
    maleAccent: '#1D3C66',
    femaleAccent: '#8F4F62',
    femaleCardTint: '#FCF7F9',
    spouseBg: '#FAF8F2',
    spouseBorder: '#CAA15C',
    spouseText: '#1F2530',
    deceasedBg: 'rgba(19, 38, 66, 0.09)',
    deceasedText: '#44556E',
    generations: [
      {
        bg: '#132642',
        border: '#CFA049',
        text: '#FAFBFD',
        subtext: '#E1C586',
        accentBar: '#DCBA72',
      },
      {
        bg: '#FFFFFF',
        border: '#244573',
        text: '#101F35',
        subtext: '#50627C',
        accentBar: '#244573',
      },
      {
        bg: '#EFF3F8',
        border: '#577399',
        text: '#14243B',
        subtext: '#4D617D',
        accentBar: '#BE8E3E',
      },
      {
        bg: '#FFFFFF',
        border: '#C49F5C',
        text: '#1C283B',
        subtext: '#59687D',
        accentBar: '#A07B3C',
      },
    ],
    generationLabels: ['الجد المؤسس', 'الجيل الثاني', 'الجيل الثالث', 'الجيل الرابع+'],
  },
  olive: {
    id: 'olive',
    label: 'زيتوني طبيعي ورملي',
    swatchPrimary: '#354928',
    swatchAccent: '#B88346',
    toolbarBg: '#29391F',
    toolbarBorder: 'rgba(184, 131, 70, 0.4)',
    toolbarText: '#F8F6F0',
    sidebarBg: '#F3EFE7',
    canvasBg: '#F8F5EE',
    canvasPattern: 'rgba(53, 73, 40, 0.045)',
    frameOuter: '#354928',
    frameInner: '#B47E42',
    frameAccent: '#D1A56E',
    crestBg: '#354928',
    crestBorder: '#C08D50',
    crestTitle: '#FBF9F4',
    crestSubtitle: '#E3C69C',
    edgeColor: '#566E43',
    edgeHighlight: '#B47E42',
    marriageColor: '#A96F3B',
    trunkColor: '#66452B',
    trunkHighlight: '#885F3E',
    canopyFill: 'rgba(72, 102, 52, 0.12)',
    canopyFillSoft: 'rgba(110, 142, 78, 0.08)',
    canopyAccentLeaf: 'rgba(76, 108, 56, 0.3)',
    maleAccent: '#435C32',
    femaleAccent: '#9F5C48',
    femaleCardTint: '#FDF8F4',
    spouseBg: '#FBF7EE',
    spouseBorder: '#C59A62',
    spouseText: '#2A261D',
    deceasedBg: 'rgba(53, 73, 40, 0.1)',
    deceasedText: '#4F5E45',
    generations: [
      {
        bg: '#354928',
        border: '#C08D50',
        text: '#FBF9F4',
        subtext: '#E1C49B',
        accentBar: '#D1A166',
      },
      {
        bg: '#FFFDF8',
        border: '#4A6338',
        text: '#202D18',
        subtext: '#5A694F',
        accentBar: '#4A6338',
      },
      {
        bg: '#F3F6EE',
        border: '#768E62',
        text: '#24311C',
        subtext: '#58684D',
        accentBar: '#B47E42',
      },
      {
        bg: '#FFFFFF',
        border: '#C49A64',
        text: '#2B3324',
        subtext: '#646C5D',
        accentBar: '#9A6F3C',
      },
    ],
    generationLabels: ['الجد المؤسس', 'الجيل الثاني', 'الجيل الثالث', 'الجيل الرابع+'],
  },
  burgundy: {
    id: 'burgundy',
    label: 'عنابي دمشقي وذهبي',
    swatchPrimary: '#561B29',
    swatchAccent: '#C99B50',
    toolbarBg: '#42131E',
    toolbarBorder: 'rgba(201, 155, 80, 0.38)',
    toolbarText: '#FAF5F2',
    sidebarBg: '#F5EEEC',
    canvasBg: '#FAF5F2',
    canvasPattern: 'rgba(86, 27, 41, 0.04)',
    frameOuter: '#561B29',
    frameInner: '#C49449',
    frameAccent: '#DCB676',
    crestBg: '#561B29',
    crestBorder: '#C99B50',
    crestTitle: '#FDF9F6',
    crestSubtitle: '#E8CB94',
    edgeColor: '#7C3947',
    edgeHighlight: '#C49449',
    marriageColor: '#BA853F',
    trunkColor: '#5A332D',
    trunkHighlight: '#7D4B43',
    canopyFill: 'rgba(116, 44, 62, 0.095)',
    canopyFillSoft: 'rgba(160, 86, 102, 0.065)',
    canopyAccentLeaf: 'rgba(130, 52, 70, 0.25)',
    maleAccent: '#692334',
    femaleAccent: '#A56352',
    femaleCardTint: '#FDF8F6',
    spouseBg: '#FBF7F0',
    spouseBorder: '#CFA562',
    spouseText: '#2F1F22',
    deceasedBg: 'rgba(86, 27, 41, 0.09)',
    deceasedText: '#69474F',
    generations: [
      {
        bg: '#561B29',
        border: '#C99B50',
        text: '#FDF9F6',
        subtext: '#E6C892',
        accentBar: '#DAB16A',
      },
      {
        bg: '#FFFDFB',
        border: '#72293A',
        text: '#2F1119',
        subtext: '#6D4B54',
        accentBar: '#72293A',
      },
      {
        bg: '#F8F1F2',
        border: '#9C5C6A',
        text: '#34161E',
        subtext: '#6F4F57',
        accentBar: '#C08E44',
      },
      {
        bg: '#FFFFFF',
        border: '#C8A062',
        text: '#331E23',
        subtext: '#6E585D',
        accentBar: '#A27B3F',
      },
    ],
    generationLabels: ['الجد المؤسس', 'الجيل الثاني', 'الجيل الثالث', 'الجيل الرابع+'],
  },
  botanical: {
    id: 'botanical',
    label: 'شجرة طبيعية متفرعة',
    swatchPrimary: '#5EA826',
    swatchAccent: '#7C361E',
    isOrganicDefault: true,
    toolbarBg: '#1F4B2A',
    toolbarBorder: 'rgba(218, 184, 72, 0.45)',
    toolbarText: '#FAF8F0',
    sidebarBg: '#F1F6EA',
    canvasBg: '#DFF3FC',
    canvasPattern: 'rgba(36, 88, 52, 0.03)',
    frameOuter: '#C8A534',
    frameInner: '#D9BA4E',
    frameAccent: '#EED47B',
    crestBg: '#23592E',
    crestBorder: '#D4B040',
    crestTitle: '#FCFBF4',
    crestSubtitle: '#EAE0A6',
    edgeColor: '#7C361E',
    edgeHighlight: '#D8A62E',
    marriageColor: '#D48A1F',
    trunkColor: '#7A331C',
    trunkHighlight: '#9A4B30',
    canopyFill: 'rgba(116, 188, 43, 0.14)',
    canopyFillSoft: 'rgba(146, 208, 72, 0.09)',
    canopyAccentLeaf: '#68B428',
    maleAccent: '#4C8E1D',
    femaleAccent: '#B75D4B',
    femaleCardTint: '#94CE42',
    spouseBg: '#ECAD2D',
    spouseBorder: '#B97814',
    spouseText: '#2A1806',
    deceasedBg: 'rgba(36, 88, 52, 0.12)',
    deceasedText: '#2D4822',
    generations: [
      {
        bg: '#7A331C',
        border: '#D9BA4E',
        text: '#FFFFFF',
        subtext: '#F7E3A8',
        accentBar: '#D9BA4E',
      },
      {
        bg: '#DCE02C',
        border: '#8E9C18',
        text: '#1D290D',
        subtext: '#46541B',
        accentBar: '#8E9C18',
      },
      {
        bg: '#72B92A',
        border: '#448215',
        text: '#142908',
        subtext: '#234410',
        accentBar: '#448215',
      },
      {
        bg: '#DFC580',
        border: '#AE8D3E',
        text: '#2C2109',
        subtext: '#584417',
        accentBar: '#AE8D3E',
      },
    ],
    generationLabels: ['الجذع والجد', 'الأبناء', 'الأحفاد', 'أبناء الأحفاد'],
  },
};

export const THEME_LIST: ThemePalette[] = [
  THEMES.emerald,
  THEMES.navy,
  THEMES.olive,
  THEMES.burgundy,
  THEMES.botanical,
];

export function getGenerationStyle(theme: ThemePalette, depth: number): GenerationStyle {
  const index = Math.min(Math.max(depth, 0), theme.generations.length - 1);
  return theme.generations[index];
}

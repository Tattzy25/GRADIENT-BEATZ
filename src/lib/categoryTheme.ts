export interface CategoryTheme {
  key: string;
  from: string;
  to: string;
  gradient: string;
  softWash: string;
  border: string;
  hoverBorder: string;
  shadow: string;
  selectedShadow: string;
  accentText: string;
  tintBg: string;
}

const PRESET_THEMES: Record<string, CategoryTheme> = {
  drama: {
    key: 'drama',
    from: '#e11d74',
    to: '#f43f5e',
    gradient: 'linear-gradient(135deg, #e11d74 0%, #f43f5e 100%)',
    softWash: 'linear-gradient(155deg, rgba(225, 29, 116, 0.09) 0%, #ffffff 55%, rgba(244, 63, 94, 0.11) 100%)',
    border: 'rgba(225, 29, 116, 0.22)',
    hoverBorder: 'rgba(225, 29, 116, 0.45)',
    shadow: '0 10px 26px -8px rgba(225, 29, 116, 0.24), 0 2px 6px rgba(0, 0, 0, 0.04)',
    selectedShadow: '0 16px 36px -8px rgba(225, 29, 116, 0.48), 0 6px 14px rgba(0, 0, 0, 0.1)',
    accentText: '#be185d',
    tintBg: 'rgba(225, 29, 116, 0.1)',
  },
  diss: {
    key: 'diss',
    from: '#dc2626',
    to: '#ea580c',
    gradient: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
    softWash: 'linear-gradient(155deg, rgba(220, 38, 38, 0.09) 0%, #ffffff 55%, rgba(234, 88, 12, 0.11) 100%)',
    border: 'rgba(220, 38, 38, 0.22)',
    hoverBorder: 'rgba(220, 38, 38, 0.45)',
    shadow: '0 10px 26px -8px rgba(220, 38, 38, 0.24), 0 2px 6px rgba(0, 0, 0, 0.04)',
    selectedShadow: '0 16px 36px -8px rgba(220, 38, 38, 0.48), 0 6px 14px rgba(0, 0, 0, 0.1)',
    accentText: '#b91c1c',
    tintBg: 'rgba(220, 38, 38, 0.1)',
  },
  comedy: {
    key: 'comedy',
    from: '#d97706',
    to: '#f97316',
    gradient: 'linear-gradient(135deg, #d97706 0%, #f97316 100%)',
    softWash: 'linear-gradient(155deg, rgba(217, 119, 6, 0.1) 0%, #ffffff 55%, rgba(249, 115, 22, 0.12) 100%)',
    border: 'rgba(217, 119, 6, 0.24)',
    hoverBorder: 'rgba(217, 119, 6, 0.48)',
    shadow: '0 10px 26px -8px rgba(217, 119, 6, 0.26), 0 2px 6px rgba(0, 0, 0, 0.04)',
    selectedShadow: '0 16px 36px -8px rgba(217, 119, 6, 0.48), 0 6px 14px rgba(0, 0, 0, 0.1)',
    accentText: '#b45309',
    tintBg: 'rgba(217, 119, 6, 0.11)',
  },
  parody: {
    key: 'parody',
    from: '#7c3aed',
    to: '#a855f7',
    gradient: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
    softWash: 'linear-gradient(155deg, rgba(124, 58, 237, 0.09) 0%, #ffffff 55%, rgba(168, 85, 247, 0.11) 100%)',
    border: 'rgba(124, 58, 237, 0.22)',
    hoverBorder: 'rgba(124, 58, 237, 0.45)',
    shadow: '0 10px 26px -8px rgba(124, 58, 237, 0.24), 0 2px 6px rgba(0, 0, 0, 0.04)',
    selectedShadow: '0 16px 36px -8px rgba(124, 58, 237, 0.48), 0 6px 14px rgba(0, 0, 0, 0.1)',
    accentText: '#6d28d9',
    tintBg: 'rgba(124, 58, 237, 0.1)',
  },
  unhinged: {
    key: 'unhinged',
    from: '#16a34a',
    to: '#059669',
    gradient: 'linear-gradient(135deg, #16a34a 0%, #059669 100%)',
    softWash: 'linear-gradient(155deg, rgba(22, 163, 74, 0.09) 0%, #ffffff 55%, rgba(5, 150, 105, 0.11) 100%)',
    border: 'rgba(22, 163, 74, 0.22)',
    hoverBorder: 'rgba(22, 163, 74, 0.45)',
    shadow: '0 10px 26px -8px rgba(22, 163, 74, 0.24), 0 2px 6px rgba(0, 0, 0, 0.04)',
    selectedShadow: '0 16px 36px -8px rgba(22, 163, 74, 0.46), 0 6px 14px rgba(0, 0, 0, 0.1)',
    accentText: '#15803d',
    tintBg: 'rgba(22, 163, 74, 0.1)',
  },
  'ai roast': {
    key: 'ai roast',
    from: '#0284c7',
    to: '#2563eb',
    gradient: 'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)',
    softWash: 'linear-gradient(155deg, rgba(2, 132, 199, 0.09) 0%, #ffffff 55%, rgba(37, 99, 235, 0.11) 100%)',
    border: 'rgba(2, 132, 199, 0.22)',
    hoverBorder: 'rgba(2, 132, 199, 0.45)',
    shadow: '0 10px 26px -8px rgba(37, 99, 235, 0.24), 0 2px 6px rgba(0, 0, 0, 0.04)',
    selectedShadow: '0 16px 36px -8px rgba(37, 99, 235, 0.48), 0 6px 14px rgba(0, 0, 0, 0.1)',
    accentText: '#0369a1',
    tintBg: 'rgba(2, 132, 199, 0.1)',
  },
  broadcast: {
    key: 'broadcast',
    from: '#0d9488',
    to: '#0284c7',
    gradient: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
    softWash: 'linear-gradient(155deg, rgba(13, 148, 136, 0.09) 0%, #ffffff 55%, rgba(2, 132, 199, 0.11) 100%)',
    border: 'rgba(13, 148, 136, 0.22)',
    hoverBorder: 'rgba(13, 148, 136, 0.45)',
    shadow: '0 10px 26px -8px rgba(13, 148, 136, 0.24), 0 2px 6px rgba(0, 0, 0, 0.04)',
    selectedShadow: '0 16px 36px -8px rgba(13, 148, 136, 0.46), 0 6px 14px rgba(0, 0, 0, 0.1)',
    accentText: '#0f766e',
    tintBg: 'rgba(13, 148, 136, 0.1)',
  },
};

const FALLBACK_LIST = Object.values(PRESET_THEMES);

export function getCategoryTheme(category?: string | null): CategoryTheme {
  const normalized = (category ?? '').trim().toLowerCase();
  if (normalized && PRESET_THEMES[normalized]) {
    return PRESET_THEMES[normalized];
  }

  if (!normalized) {
    return PRESET_THEMES.parody;
  }

  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_LIST[hash % FALLBACK_LIST.length];
}

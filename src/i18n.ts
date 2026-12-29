export type Lang = 'zh' | 'en';

export const languages: Record<Lang, { label: string; htmlLang: string }> = {
  zh: { label: '中文', htmlLang: 'zh-Hant-TW' },
  en: { label: 'EN', htmlLang: 'en' },
};

/** 產生含 base path 與語言前綴的站內連結。path 例如 '/'、'/about'、'/projects/vm-self-service' */
export function url(lang: Lang, path = '/'): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const [p, hash] = path.split('#');
  const clean = p === '/' ? '' : p.replace(/\/$/, '');
  const prefix = lang === 'en' ? '/en' : '';
  return `${base}${prefix}${clean}/` + (hash ? `#${hash}` : '');
}

/** 靜態資源路徑（public/ 底下） */
export function asset(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${path.replace(/^\//, '')}`;
}

export const ui = {
  zh: {
    nav: { home: '首頁', about: '關於', projects: '專案', notes: '筆記' },
    switchTo: 'EN',
    footer: '以 Astro 建置，部署於 GitHub Pages。',
    viewProject: '查看專案',
    allProjects: '所有專案',
    readMore: '關於我',
    backToProjects: '← 回到專案列表',
    backToNotes: '← 回到筆記列表',
    allNotes: '所有筆記',
    readNote: '閱讀筆記',
    toc: '目錄',
    prev: '上一篇',
    next: '下一篇',
    minRead: '分鐘閱讀',
  },
  en: {
    nav: { home: 'Home', about: 'About', projects: 'Projects', notes: 'Notes' },
    switchTo: '中文',
    footer: 'Built with Astro and deployed on GitHub Pages.',
    viewProject: 'View project',
    allProjects: 'All projects',
    readMore: 'About me',
    backToProjects: '← Back to projects',
    backToNotes: '← Back to notes',
    allNotes: 'All notes',
    readNote: 'Read note',
    toc: 'On this page',
    prev: 'Previous',
    next: 'Next',
    minRead: 'min read',
  },
} as const;

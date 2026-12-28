// 技術筆記：系列定義與共用工具
import { getCollection, type CollectionEntry } from 'astro:content';
import type { Lang } from '../i18n';

export const series = {
  tanzu: {
    icon: 'layers',
    name: { zh: 'vSphere with Tanzu 實戰', en: 'vSphere with Tanzu in practice' },
    desc: { zh: '從 AVI、Supervisor 到 TKC：在企業內網建置與重建 Tanzu 的完整紀錄。', en: 'From AVI and the Supervisor to TKCs: building and rebuilding Tanzu on an enterprise network.' },
  },
  harbor: {
    icon: 'database',
    name: { zh: 'Harbor 私有映像倉庫', en: 'Harbor private registry' },
    desc: { zh: '離線安裝、弱點掃描，以及網路問題的排查。', en: 'Offline install, vulnerability scanning and network troubleshooting.' },
  },
  container: {
    icon: 'server',
    name: { zh: '容器基礎', en: 'Container basics' },
    desc: { zh: 'Docker 與 Compose 的日常指令，以及在企業內網使用的注意事項。', en: 'Everyday Docker and Compose, and what changes behind a corporate proxy.' },
  },
  k8s: {
    icon: 'cpu',
    name: { zh: 'Kubernetes 維運', en: 'Kubernetes operations' },
    desc: { zh: '元件、網路、Helm 部署與 CIS 組態檢核。', en: 'Components, networking, Helm releases and CIS configuration audits.' },
  },
} as const;
export type SeriesKey = keyof typeof series;
export const seriesOrder: SeriesKey[] = ['tanzu', 'harbor', 'container', 'k8s'];

export type Note = CollectionEntry<'notes'> & { slug: string; lang: Lang };

/** 取得某語言的所有筆記：依系列順序、再依系列內 order 排序 */
export async function getNotes(lang: Lang): Promise<Note[]> {
  const all = await getCollection('notes', ({ id }) => id.startsWith(`${lang}/`));
  return all
    .map((e) => ({ ...e, slug: e.id.split('/').slice(1).join('/'), lang }))
    .sort((a, b) => seriesOrder.indexOf(a.data.series) - seriesOrder.indexOf(b.data.series) || a.data.order - b.data.order);
}

/** 最新筆記（依日期） */
export async function latestNotes(lang: Lang, n = 3): Promise<Note[]> {
  return (await getNotes(lang)).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf()).slice(0, n);
}

export function fmtDate(d: Date, lang: Lang) {
  return lang === 'zh'
    ? `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`
    : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** 粗估閱讀時間：散文依字數、程式碼依行數估算 */
export function readingMinutes(body: string | undefined, lang: Lang) {
  const src = body ?? '';
  const codeLines = (src.match(/```[\s\S]*?```/g) ?? []).reduce((n, b) => n + b.split('\n').length - 2, 0);
  const text = src.replace(/```[\s\S]*?```/g, ' ');
  const units = lang === 'zh' ? (text.match(/[\u4e00-\u9fff]/g)?.length ?? 0) + (text.match(/[A-Za-z]+/g)?.length ?? 0) / 2 : text.split(/\s+/).length;
  return Math.max(1, Math.round(units / (lang === 'zh' ? 300 : 200) + codeLines / 20));
}

// 技術筆記：系列定義與共用工具
import { getCollection, type CollectionEntry } from 'astro:content';
import type { Lang } from '../i18n';

export const series = {
  vsphere: {
    icon: 'server',
    name: { zh: 'vSphere 維運', en: 'vSphere operations' },
    desc: { zh: 'vCenter／ESXi 的升級、網路設定、憑證與常見錯誤排除，以及用 PowerCLI 批次作業。', en: 'Upgrading vCenter and ESXi, host networking, certificates, common errors, and batch work with PowerCLI.' },
  },
  linux: {
    icon: 'activity',
    name: { zh: 'Linux 維運', en: 'Linux operations' },
    desc: { zh: 'RHEL 的網路、校時、磁碟擴充、版本升級、開機救援，以及 Nginx、Proxy 與防火牆。', en: 'RHEL networking, time sync, disk growth, upgrades and boot recovery, plus Nginx, proxies and firewalls.' },
  },
  automation: {
    icon: 'zap',
    name: { zh: '自動化工具', en: 'Automation tooling' },
    desc: { zh: 'Ansible 與 Jenkins 在離線環境的安裝、Plugin 管理、Webhook 串接與憑證信任。', en: 'Ansible and Jenkins offline: installs, plugins, webhooks and certificate trust.' },
  },
  monitoring: {
    icon: 'activity',
    name: { zh: '監控與日誌', en: 'Monitoring & logs' },
    desc: { zh: 'Grafana 的離線升級、Plugin 與面板技巧，以及用 rsyslog 集中日誌。', en: 'Grafana upgrades, plugins and panel tips offline, plus central logging with rsyslog.' },
  },
  tanzu: {
    icon: 'layers',
    name: { zh: 'vSphere with Tanzu', en: 'vSphere with Tanzu' },
    desc: { zh: '從 AVI、Supervisor 到 TKC：Tanzu 的架構、建置與除錯。', en: 'From AVI and the Supervisor to TKCs: Tanzu architecture, setup and troubleshooting.' },
  },
  harbor: {
    icon: 'database',
    name: { zh: 'Harbor 私有映像倉庫', en: 'Harbor private registry' },
    desc: { zh: '離線安裝、弱點掃描，以及網路問題的排查。', en: 'Offline install, vulnerability scanning and network troubleshooting.' },
  },
  container: {
    icon: 'download',
    name: { zh: '容器基礎', en: 'Container basics' },
    desc: { zh: 'Docker、Compose 與 Podman 的日常指令，以及在離線環境使用的注意事項。', en: 'Everyday Docker, Compose and Podman, and what changes behind a proxy.' },
  },
  k8s: {
    icon: 'cpu',
    name: { zh: 'Kubernetes 維運', en: 'Kubernetes operations' },
    desc: { zh: '元件、網路、Helm 部署與 CIS 組態檢核。', en: 'Components, networking, Helm releases and CIS configuration audits.' },
  },
} as const;
export type SeriesKey = keyof typeof series;
export const seriesOrder: SeriesKey[] = ['vsphere', 'linux', 'automation', 'monitoring', 'tanzu', 'harbor', 'container', 'k8s'];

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

/** 首頁精選：跨系列各挑一篇（依 slug） */
export const featuredSlugs = ['powercli-batch-operations', 'rebuild-tanzu-debug-log', 'harbor-docker-network-conflict'];
export async function featuredNotes(lang: Lang): Promise<Note[]> {
  const all = await getNotes(lang);
  return featuredSlugs.map((s) => all.find((n) => n.slug === s)).filter((n): n is Note => !!n);
}

/** 各系列篇數（依 seriesOrder） */
export async function seriesStats(lang: Lang) {
  const all = await getNotes(lang);
  return seriesOrder.map((k) => ({ k, s: series[k], count: all.filter((n) => n.data.series === k).length })).filter((x) => x.count);
}

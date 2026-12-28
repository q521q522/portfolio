// 專案列表（首頁與專案頁的卡片）。新增專案時在這裡加一筆，並建立對應頁面。
// flow：卡片與專案頁頂端的流程帶（icon 需存在於 Icon.astro）
export type FlowStep = { icon: string; t: { zh: string; en: string }; s: string };

export const projects = [
  {
    slug: 'monitoring-platform',
    category: 'Observability',
    title: { zh: '全行監控與日誌平台', en: 'Organisation-wide Monitoring & Logging Platform' },
    summary: {
      zh: '一人從規劃到上線：以 Kafka 緩衝、Logstash 分流、Elasticsearch 儲存日誌，Prometheus 收集指標，Grafana 整合成戰情、網路線路與服務狀態儀表板，異常主動告警。',
      en: 'Designed and built solo: Kafka buffers, Logstash routes and Elasticsearch stores the logs, Prometheus collects metrics, and Grafana brings it together into war-room, network and service-status dashboards with proactive alerting.',
    },
    tags: ['Kafka', 'Logstash', 'Elasticsearch', 'Prometheus', 'Grafana', 'Filebeat', 'RHEL'],
    stats: [
      { value: '2,000+', label: { zh: '台設備健康監控', en: 'devices health-checked' } },
      { value: '500+', label: { zh: '台網路設備', en: 'network devices' } },
      { value: '20+', label: { zh: '個線上服務探測', en: 'online services probed' } },
    ],
    flow: [
      { icon: 'download', t: { zh: '收集', en: 'Collect' }, s: 'Beats · Exporter' },
      { icon: 'layers', t: { zh: '緩衝', en: 'Buffer' }, s: 'Kafka' },
      { icon: 'filter', t: { zh: '處理', en: 'Process' }, s: 'Logstash' },
      { icon: 'database', t: { zh: '儲存', en: 'Store' }, s: 'Elasticsearch' },
      { icon: 'activity', t: { zh: '視覺化', en: 'Visualise' }, s: 'Grafana' },
      { icon: 'message', t: { zh: '告警', en: 'Alert' }, s: 'Email · IM' },
    ] as FlowStep[],
  },
  {
    slug: 'vm-self-service',
    category: 'DevOps',
    title: { zh: 'VM 自助服務自動化平台', en: 'Self-Service VM Automation Platform' },
    summary: {
      zh: 'Jira 申請、主管核准後自動觸發 Jenkins，以 Ansible / PowerCLI 完成 VMware 與 Hyper-V 的 VM 建立、快照與電源操作，結果自動回寫 Jira。',
      en: 'Request and approve in Jira; Jenkins then runs Ansible / PowerCLI against VMware and Hyper-V to create VMs, manage snapshots and power state, and reports back to the ticket.',
    },
    tags: ['Jira', 'Jenkins', 'GitLab', 'Ansible', 'PowerCLI', 'VMware', 'Hyper-V'],
    stats: [
      { value: '80%+', label: { zh: '交付時間縮短', en: 'faster delivery' } },
      { value: '300+', label: { zh: '張申請單', en: 'requests handled' } },
      { value: '秒級', label: { zh: '單次執行時間', en: 'per run (seconds)' } },
    ],
    flow: [
      { icon: 'file', t: { zh: '線上申請', en: 'Request' }, s: 'Jira' },
      { icon: 'user', t: { zh: '主管核准', en: 'Approve' }, s: 'Jira' },
      { icon: 'play', t: { zh: '觸發 Pipeline', en: 'Trigger' }, s: 'Jenkins' },
      { icon: 'zap', t: { zh: '自動執行', en: 'Execute' }, s: 'Ansible · PowerCLI' },
      { icon: 'server', t: { zh: '平台異動', en: 'Change' }, s: 'VMware · Hyper-V' },
      { icon: 'message', t: { zh: '結果回寫', en: 'Report' }, s: 'Jira' },
    ] as FlowStep[],
  },
];

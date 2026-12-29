// 專案列表（首頁與專案頁的卡片）。新增專案時在這裡加一筆，並建立對應頁面。

export const projects = [
  {
    slug: 'monitoring-platform',
    category: 'Observability',
    area: { zh: '監控與日誌', en: 'Observability' },
    title: { zh: '集中式監控與日誌平台', en: 'Centralised Monitoring & Logging Platform' },
    summary: {
      zh: '一人從規劃到上線：以 Kafka 緩衝、Logstash 分流、Elasticsearch 儲存日誌，Prometheus 收集指標，Grafana 整合成戰情、網路線路、服務狀態與主機資源儀表板，異常主動告警。',
      en: 'Designed and built solo: Kafka buffers, Logstash routes and Elasticsearch stores the logs, Prometheus collects metrics, and Grafana brings it together into war-room, network, service-status and host-resource dashboards with proactive alerting.',
    },
    // 首頁：要解決的問題、一行流程、數字句
    problem: {
      zh: '各系統的監控工具分散、告警各自發送，排查問題時得在好幾個畫面之間切換才拼得出全貌。',
      en: 'Monitoring was spread across separate tools that each sent their own alerts, so tracing a problem meant jumping between several screens.',
    },
    pipeline: { zh: 'Beats/Exporter → Kafka → Logstash → Elasticsearch → Grafana → 告警', en: 'Beats/Exporter → Kafka → Logstash → Elasticsearch → Grafana → Alerts' },
    proof: {
      zh: '涵蓋 1,000+ 台設備健康狀態、100+ 台網路設備、10+ 個線上服務探測。',
      en: 'Covers the health of 1,000+ devices, 100+ network devices and 10+ online service probes.',
    },
    role: { zh: '一人負責：規劃、建置、儀表板與維運', en: 'Sole engineer: design, build, dashboards and operations' },
    tags: ['Kafka', 'Logstash', 'Elasticsearch', 'Prometheus', 'Grafana', 'Filebeat', 'RHEL'],
    stats: [
      { value: '1,000+', label: { zh: '台設備健康監控', en: 'devices health-checked' } },
      { value: '100+', label: { zh: '台網路設備', en: 'network devices' } },
      { value: '10+', label: { zh: '個線上服務探測', en: 'online services probed' } },
    ],
  },
  {
    slug: 'vm-self-service',
    category: 'DevOps',
    area: { zh: '維運自動化', en: 'Automation' },
    title: { zh: 'VM 自助服務自動化平台', en: 'Self-Service VM Automation Platform' },
    summary: {
      zh: 'Jira 申請、主管核准後自動觸發 Jenkins，由 Ansible 完成 VMware 的 VM 建立，以及 VMware 與 Hyper-V 的快照與電源操作，結果自動回寫 Jira。',
      en: 'Request and approve in Jira; Jenkins then runs Ansible to build VMs on VMware and to manage snapshots and power state on VMware and Hyper-V, and reports back to the ticket.',
    },
    problem: {
      zh: '建一台 VM 原本要人工收單、轉交、登入平台逐步操作，步驟多、耗時，也難追蹤誰在什麼時候做了什麼。',
      en: 'Building a VM used to mean collecting the request by hand, passing it on and clicking through the platform step by step: slow, and hard to trace who did what and when.',
    },
    pipeline: { zh: 'Jira 申請 → 主管核准 → Jenkins → Ansible → VMware · Hyper-V → 回寫 Jira', en: 'Jira request → approval → Jenkins → Ansible → VMware · Hyper-V → Jira update' },
    proof: {
      zh: '已處理 100+ 張申請單，交付時間縮短 80% 以上，一般操作單次約數秒完成。',
      en: '100+ requests handled, delivery over 80% faster, and a typical run finishes in seconds.',
    },
    role: { zh: '一人負責：架構設計、流程整合、Pipeline 開發', en: 'Sole engineer: architecture, integration and pipeline development' },
    tags: ['Jira', 'Jenkins', 'GitLab', 'Ansible', 'PowerShell', 'VMware', 'Hyper-V'],
    stats: [
      { value: '80%+', label: { zh: '交付時間縮短', en: 'faster delivery' } },
      { value: '100+', label: { zh: '張申請單', en: 'requests handled' } },
      { value: { zh: '秒級', en: 'Seconds' }, label: { zh: '快照／電源操作', en: 'per snapshot / power run' } },
    ],
  },
];

// 個人資料（依履歷整理、濃縮重點）
// 公開原則：只放姓名與 LinkedIn；不放電話、Email、求職條件。
// 網站上不出現任何公司名稱與任職經歷（避免與專案內容對上）；完整經歷只放 LinkedIn。

export const profile = {
  name: { zh: '廖祐賢', en: 'Eric Liao' },
  givenName: { zh: '祐賢', en: 'Eric' },
  title: { zh: '資深基礎架構工程師', en: 'Senior Infrastructure Engineer' },
  linkedin: 'https://www.linkedin.com/in/ericliao-r',
  github: 'https://github.com/q521q522',

  tagline: {
    zh: '從應用走到底層，打造穩定、自動化、好維運的基礎架構。',
    en: 'From applications down to the metal, building infrastructure that is stable, automated and easy to operate.',
  },

  summary: {
    zh: '10 年以上 IT 系統經驗，近年專注於基礎架構。熟悉虛擬化平台、Kubernetes、集中監控與維運自動化，擅長把人工作業標準化、自動化，並兼顧資安與稽核要求。',
    en: '10+ years in IT systems, focused on infrastructure in recent years. I work on virtualization, Kubernetes, centralised observability and operations automation, making manual work standardised, automated and audit-ready.',
  },

  metrics: [
    { icon: 'clock', value: '10', label: { zh: '年 IT 系統經驗', en: 'years in IT systems' } },
    { icon: 'server', value: '1,000', label: { zh: '台虛擬主機維運', en: 'VMs under management' } },
    { icon: 'activity', value: '1,000', label: { zh: '台設備納管監控', en: 'devices under monitoring' } },
    { icon: 'zap', value: '80%', label: { zh: '主機交付時間縮短', en: 'faster VM delivery' } },
  ],

  // 首頁「專長領域」
  focus: [
    {
      icon: 'server',
      title: { zh: '虛擬化', en: 'Virtualization' },
      desc: { zh: 'VMware / Hyper-V 平台維運、OS 母版與資安基準', en: 'VMware / Hyper-V operations, golden images, security baselines' },
      tools: ['VMware vSphere', 'Hyper-V', 'RHEL', 'Windows Server'],
    },
    {
      icon: 'layers',
      title: { zh: '容器平台', en: 'Container Platform' },
      desc: { zh: 'Kubernetes 叢集、負載平衡與私有映像倉庫', en: 'Kubernetes clusters, load balancing, private registry' },
      tools: ['Kubernetes', 'VMware Tanzu', 'Harbor', 'NSX ALB'],
    },
    {
      icon: 'activity',
      title: { zh: '監控與日誌', en: 'Observability' },
      desc: { zh: '集中收集指標與日誌，並主動告警', en: 'Centralised metrics and logging, proactive alerts' },
      tools: ['Prometheus', 'Grafana', 'ELK', 'Kafka'],
    },
    {
      icon: 'zap',
      title: { zh: '自動化', en: 'Automation' },
      desc: { zh: '從申請、核准到執行全自動，留下完整稽核軌跡', en: 'Request → approval → execution, fully automated and auditable' },
      tools: ['Ansible', 'Jenkins', 'Jira', 'PowerCLI', 'GitLab'],
    },
  ],

  skills: [
    { group: { zh: 'Linux / OS 與虛擬化', en: 'Linux / OS & Virtualization' }, items: ['RHEL', 'Ubuntu', 'VMware ESXi / vCenter', 'Hyper-V', 'Windows Server', 'Active Directory'] },
    { group: { zh: '容器平台', en: 'Container Platform' }, items: ['Kubernetes', 'VMware Tanzu', 'Harbor', 'Helm', 'Docker', 'NSX ALB (AVI)'] },
    { group: { zh: '自動化與 IaC', en: 'Automation & IaC' }, items: ['Ansible', 'Jenkins', 'Git', 'Jira', 'PowerCLI', 'Python', 'Shell Script'] },
    { group: { zh: '可觀測性與日誌', en: 'Observability & Logging' }, items: ['Prometheus', 'Grafana', 'Elasticsearch', 'Logstash', 'Kibana', 'Filebeat', 'Kafka'] },
    { group: { zh: '資料庫與 Web', en: 'Database & Web' }, items: ['MS SQL Server', 'MariaDB', 'Nginx'] },
  ],

  // image：Credly 官方徽章（public/images/badges/）；verify：Credly 公開驗證頁
  certifications: [
    // 依體系由高到低：Red Hat（RHCE → Advanced SysAdmin → RHCSA）→ Kubernetes（CKA → CKAD）→ iPAS
    {
      code: 'RHCE', name: 'Red Hat Certified Engineer in Ansible', date: '2026.11', issuer: 'Red Hat', color: '#c9190b',
      image: 'images/badges/rhce-ansible.webp', verify: 'https://www.credly.com/badges/2fc4c7a9-eef4-4fd0-8160-b8c3560e1c01',
    },
    {
      code: 'Ansible', name: 'Red Hat Certified Advanced System Administrator in Ansible', date: '2026.11', issuer: 'Red Hat', color: '#c9190b',
      image: 'images/badges/rhcsa-adv-ansible.webp', verify: 'https://www.credly.com/badges/119823e0-14f9-469e-ade8-0c22347283aa',
    },
    {
      code: 'RHCSA', name: 'Red Hat Certified System Administrator', date: '2025.12', issuer: 'Red Hat', color: '#c9190b',
      image: 'images/badges/rhcsa.webp', verify: 'https://www.credly.com/badges/93a893e8-358c-4617-81d9-1a072ef4ef05',
    },
    {
      code: 'CKA', name: 'Certified Kubernetes Administrator', date: '2025.08', issuer: 'The Linux Foundation', color: '#326ce5',
      image: 'images/badges/cka.webp', verify: 'https://www.credly.com/badges/de972751-ecff-471a-b8b4-f8fac99aad46',
    },
    {
      code: 'CKAD', name: 'Certified Kubernetes Application Developer', date: '2026.10', issuer: 'The Linux Foundation', color: '#326ce5',
      image: 'images/badges/ckad.webp', verify: 'https://www.credly.com/badges/7f433316-d78d-43ba-ab10-d5e853bbb5f6',
    },
    { code: 'iPAS', name: 'AI Application Planner (Intermediate)', nameZh: 'AI 應用規劃師（中級）', date: '2026.07', issuer: 'iPAS', color: '#7a4fd1', image: 'images/badges/ipas.webp' },
  ] as { code: string; name: string; nameZh?: string; date: string; issuer: string; color: string; image?: string; verify?: string }[],
  // 技術能力分三層（主力／熟悉／使用過）：名稱需與 skills.items 一致。
  // 由本人分配；還沒填（空物件）時，關於頁沿用下方 strengths 的「擅長」標示。
  // 依據：主力＝原本標為「擅長」的項目；熟悉＝有專屬技術筆記或在代表專案中使用；其餘為使用過
  skillLevels: {
    'RHEL': 'core', 'VMware ESXi / vCenter': 'core', 'Kubernetes': 'core', 'VMware Tanzu': 'core', 'Ansible': 'core', 'Jenkins': 'core', 'Git': 'core', 'Jira': 'core', 'PowerCLI': 'core', 'Shell Script': 'core',
    'Prometheus': 'core', 'Grafana': 'core', 'Elasticsearch': 'core', 'Logstash': 'core', 'Kibana': 'core', 'Filebeat': 'core', 'Kafka': 'core',
    'Hyper-V': 'familiar', 'Windows Server': 'familiar', 'Harbor': 'familiar', 'Helm': 'familiar', 'Docker': 'familiar', 'NSX ALB (AVI)': 'familiar', 'Nginx': 'familiar',
    'Ubuntu': 'used', 'Active Directory': 'used', 'Python': 'used', 'MS SQL Server': 'used', 'MariaDB': 'used',
  } as Record<string, 'core' | 'familiar' | 'used'>,
  // 技術能力中標為「擅長」的項目（名稱需與 skills.items 一致）；各分類內排在前面
  strengths: ['RHEL', 'VMware ESXi / vCenter', 'Kubernetes', 'VMware Tanzu', 'Ansible', 'Jenkins', 'Git', 'Jira', 'PowerCLI', 'Shell Script', 'Prometheus', 'Grafana', 'Elasticsearch', 'Logstash', 'Kibana', 'Filebeat', 'Kafka'],
  credly: 'https://www.credly.com/users/yu-sian-liao.023f35f2/badges',

  // 能力頁「工作方式」：只寫做法，不寫在哪裡做的
  principles: [
    {
      icon: 'layers',
      title: { zh: '先標準化', en: 'Standardise first' },
      desc: {
        zh: 'OS 母版、資安基準與部署步驟先定成一份標準，每台主機長得一樣，問題才好重現、好排除。',
        en: 'Golden images, security baselines and build steps become one standard, so every host looks the same and problems are easy to reproduce.',
      },
      link: { href: '/notes/cis-benchmark-audit', zh: '相關筆記：CIS 組態檢核', en: 'Note: CIS configuration audits' },
    },
    {
      icon: 'zap',
      title: { zh: '再自動化', en: 'Then automate' },
      desc: {
        zh: '重複的人工作業交給 Ansible、Jenkins 與 PowerCLI，讓流程能一鍵執行、結果一致。',
        en: 'Repeated manual work moves to Ansible, Jenkins and PowerCLI, so a process runs with one click and gives the same result every time.',
      },
      link: { href: '/notes/powercli-batch-operations', zh: '相關筆記：PowerCLI 批次作業', en: 'Note: batch work with PowerCLI' },
    },
    {
      icon: 'activity',
      title: { zh: '看得到才算穩', en: 'Visible means stable' },
      desc: {
        zh: '指標與日誌集中收集、異常主動告警，在使用者發現之前先知道哪裡出問題。',
        en: 'Metrics and logs are collected in one place with proactive alerts, so I know what broke before users do.',
      },
      link: { href: '/projects/monitoring-platform', zh: '專案：集中式監控與日誌平台', en: 'Project: monitoring and logging platform' },
    },
    {
      icon: 'shield',
      title: { zh: '每一步都可稽核', en: 'Every step is auditable' },
      desc: {
        zh: '從申請、核准到執行都留下紀錄；帳密集中管理、不寫死在腳本裡。',
        en: 'Request, approval and execution are all on record; credentials are managed centrally, never hard-coded in scripts.',
      },
      link: { href: '/projects/vm-self-service#workflow', zh: '專案：VM 自助服務的申請單流程', en: 'Project: the VM self-service ticket workflow' },
    },
  ],

  education: {
    school: { zh: '國立台灣科技大學', en: 'National Taiwan University of Science and Technology' },
    degree: { zh: '資訊工程系 學士', en: 'B.S., Computer Science & Information Engineering' },
    period: '2010 – 2014',
  },
};

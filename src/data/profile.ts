// 個人資料（依履歷整理、濃縮重點）
// 公開原則：只放姓名與 LinkedIn；不放電話、Email、求職條件。
// 公司名稱只出現在「關於我／經歷」；專案頁一律匿名。

export const profile = {
  name: { zh: '廖祐賢', en: 'Eric Liao' },
  givenName: { zh: '祐賢', en: 'Eric' },
  title: { zh: '資深基礎架構工程師', en: 'Senior Infrastructure Engineer' },
  linkedin: 'https://www.linkedin.com/in/ericliao-r',
  github: 'https://github.com/q521q522',

  tagline: {
    zh: '從應用走到底層，打造穩定、自動化、好維運的基礎架構。',
    en: 'From applications down to the metal — building infrastructure that is stable, automated and easy to operate.',
  },

  summary: {
    zh: '10 年以上企業系統經驗，近年專注於基礎架構。熟悉虛擬化平台、Kubernetes、集中監控與維運自動化，擅長把人工作業標準化、自動化，並兼顧資安與稽核要求。',
    en: '10+ years in enterprise IT, focused on infrastructure in recent years. I work on virtualization, Kubernetes, centralised observability and operations automation — making manual work standardised, automated and audit-ready.',
  },

  metrics: [
    { icon: 'clock', value: '10', label: { zh: '年企業系統經驗', en: 'years in enterprise IT' } },
    { icon: 'server', value: '1,000', label: { zh: '台虛擬主機維運', en: 'VMs under management' } },
    { icon: 'activity', value: '1,000', label: { zh: '台設備納管監控', en: 'devices under monitoring' } },
    { icon: 'zap', value: '80%', label: { zh: '主機交付時間縮短', en: 'faster VM delivery' } },
  ],

  // 首頁「專長領域」
  focus: [
    {
      icon: 'server',
      title: { zh: '虛擬化與作業系統', en: 'Virtualization & OS' },
      desc: { zh: 'VMware / Hyper-V 平台維運、OS 母版與資安基準', en: 'VMware / Hyper-V operations, golden images, security baselines' },
      tools: ['VMware vSphere', 'Hyper-V', 'RHEL', 'Windows Server'],
    },
    {
      icon: 'layers',
      title: { zh: '容器平台', en: 'Container Platform' },
      desc: { zh: 'Kubernetes 叢集、負載平衡與私有映像倉庫', en: 'Kubernetes clusters, load balancing, private registry' },
      tools: ['Kubernetes', 'Tanzu', 'Harbor', 'NSX ALB'],
    },
    {
      icon: 'activity',
      title: { zh: '監控與日誌', en: 'Observability' },
      desc: { zh: '集中收集指標與日誌，並主動告警', en: 'Centralised metrics and logging, proactive alerts' },
      tools: ['Prometheus', 'Grafana', 'ELK', 'Kafka'],
    },
    {
      icon: 'zap',
      title: { zh: '維運自動化', en: 'Automation' },
      desc: { zh: '從申請、核准到執行全自動，留下完整稽核軌跡', en: 'Request → approval → execution, fully automated and auditable' },
      tools: ['Ansible', 'Jenkins', 'Jira', 'PowerCLI'],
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
    {
      code: 'RHCE', name: 'Red Hat Certified Engineer in Ansible', date: '2026.11', issuer: 'Red Hat', color: '#c9190b',
      image: 'images/badges/rhce-ansible.webp', verify: 'https://www.credly.com/badges/2fc4c7a9-eef4-4fd0-8160-b8c3560e1c01',
    },
    {
      code: 'Ansible', name: 'Red Hat Certified Advanced System Administrator in Ansible', date: '2026.11', issuer: 'Red Hat', color: '#c9190b',
      image: 'images/badges/rhcsa-adv-ansible.webp', verify: 'https://www.credly.com/badges/119823e0-14f9-469e-ade8-0c22347283aa',
    },
    {
      code: 'CKAD', name: 'Certified Kubernetes Application Developer', date: '2026.10', issuer: 'The Linux Foundation', color: '#326ce5',
      image: 'images/badges/ckad.webp', verify: 'https://www.credly.com/badges/7f433316-d78d-43ba-ab10-d5e853bbb5f6',
    },
    { code: 'iPAS', name: 'AI Application Planner (Intermediate)', nameZh: 'AI 應用規劃師（中級）', date: '2026.07', issuer: 'iPAS', color: '#7a4fd1', image: 'images/badges/ipas.webp' },
    {
      code: 'RHCSA', name: 'Red Hat Certified System Administrator', date: '2025.12', issuer: 'Red Hat', color: '#c9190b',
      image: 'images/badges/rhcsa.webp', verify: 'https://www.credly.com/badges/93a893e8-358c-4617-81d9-1a072ef4ef05',
    },
    {
      code: 'CKA', name: 'Certified Kubernetes Administrator', date: '2025.08', issuer: 'The Linux Foundation', color: '#326ce5',
      image: 'images/badges/cka.webp', verify: 'https://www.credly.com/badges/de972751-ecff-471a-b8b4-f8fac99aad46',
    },
  ] as { code: string; name: string; nameZh?: string; date: string; issuer: string; color: string; image?: string; verify?: string }[],
  credly: 'https://www.credly.com/users/yu-sian-liao.023f35f2/badges',

  // 經歷：start/end 用於時間軸圖（年份小數）
  experience: [
    {
      company: { zh: '台中商業銀行', en: 'Taichung Commercial Bank' },
      role: { zh: '資訊部 資深工程師', en: 'Senior Engineer, IT' },
      period: { zh: '2023.06 – 至今', en: '2023.06 – Present' },
      start: 2023.42, end: null as number | null,
      color: '#a066ff',
      highlights: {
        zh: [
          '負責企業級虛擬化平台維運（100+ 台實體機、1,000+ 台 VM），制定 OS 母版與資安基準',
          '負責 Kubernetes 容器平台維運，涵蓋負載平衡與私有映像倉庫',
          '獨立建置集中式監控與日誌平台，整合既有監控系統納管 1,000+ 台設備，異常主動告警',
          '導入主機交付自動化，從申請、核准到執行全自動，部署時間縮短 80% 以上',
        ],
        en: [
          'Run an enterprise virtualization platform (100+ hosts, 1,000+ VMs); own golden images and security baselines',
          'Operate the Kubernetes container platform, including load balancing and a private registry',
          'Built a centralised monitoring & logging platform on my own, integrating existing monitoring systems to cover 1,000+ devices with proactive alerting',
          'Automated VM delivery end to end — request, approval and execution — over 80% faster',
        ],
      },
      tech: ['Virtualization', 'Kubernetes', 'Observability', 'Automation'],
    },
    {
      company: { zh: '星展銀行', en: 'DBS Bank' },
      role: { zh: '資訊暨營運處 系統分析師', en: 'Systems Analyst, T&O' },
      period: { zh: '2022.06 – 2023.05', en: '2022.06 – 2023.05' },
      start: 2022.42, end: 2023.38,
      color: '#e07a98',
      highlights: {
        zh: ['與新加坡團隊協作維運台灣客服系統；參與銀行併購整合專案的系統介接、資料移轉與上線切換'],
        en: ['Ran the Taiwan contact-centre system with the Singapore team; interfaces, data migration and cut-over for a bank merger integration'],
      },
      tech: ['Migration', 'Cut-over'],
    },
    {
      company: { zh: '樂天國際商業銀行', en: 'Rakuten Bank (Taiwan)' },
      role: { zh: '資訊處 資深襄理', en: 'Senior Assistant Manager, IT' },
      period: { zh: '2020.11 – 2022.06', en: '2020.11 – 2022.06' },
      start: 2020.83, end: 2022.42,
      color: '#ff8f6b',
      highlights: {
        zh: ['維運 CRM、合規系統與關鍵批次；疫情期間調整遠端連線架構，確保客服不中斷'],
        en: ['Ran CRM, compliance systems and critical batch jobs; redesigned remote access during the pandemic with zero customer-service downtime'],
      },
      tech: ['CRM', 'Compliance', 'Networking'],
    },
    {
      company: { zh: '台灣微軟', en: 'Microsoft Taiwan' },
      role: { zh: 'Support Engineer', en: 'Support Engineer' },
      period: { zh: '2020.06 – 2020.11', en: '2020.06 – 2020.11' },
      start: 2020.42, end: 2020.83,
      color: '#5aa2ff',
      highlights: {
        zh: ['Azure、Exchange、Office 365 混合雲技術支援（AD Connect、Exchange Hybrid）'],
        en: ['Hybrid-cloud support for Azure, Exchange and Office 365 (AD Connect, Exchange Hybrid)'],
      },
      tech: ['Azure', 'Exchange', 'AD'],
    },
    {
      company: { zh: '德鴻科技', en: 'Grandsys' },
      role: { zh: '產品經理／主任工程師', en: 'Product Manager / Lead Engineer' },
      period: { zh: '2015.09 – 2020.05', en: '2015.09 – 2020.05' },
      start: 2015.67, end: 2020.38,
      color: '#f5c84c',
      highlights: {
        zh: ['為企業客戶導入客服中心系統，負責平台、SQL Server 與 Web Server 建置整合'],
        en: ['Delivered contact-centre platforms for enterprise clients — servers, SQL Server and web tier'],
      },
      tech: ['SQL Server', 'IIS / Web', 'Contact Center'],
    },
  ],

  education: {
    school: { zh: '國立台灣科技大學', en: 'National Taiwan University of Science and Technology' },
    degree: { zh: '資訊工程系 學士', en: 'B.S., Computer Science & Information Engineering' },
    period: '2010 – 2014',
  },
};

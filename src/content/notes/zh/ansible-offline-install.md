---
title: 離線環境安裝 Ansible 與 Collection：pip、galaxy download 與升級路徑
description: 在可連外的主機下載 Ansible 與 Collection，搬到離線主機安裝；升級 Collection 時先弄清楚 Ansible 實際讀的是哪個路徑。
date: 2026-12-29
series: automation
order: 1
tags: [Ansible, Collection, Python, pip, Offline]
---

離線環境裝 Ansible，難的不是指令本身，而是**依賴**：Ansible 本體是 Python 套件，Collection（例如 `community.vmware`）又各自需要 Python 函式庫。思路很簡單：**在一台能連外、環境相同的主機把東西全部下載好，打包搬進去，再用「只找本地檔案」的方式安裝。**

## 1. 準備一台「下載用」主機

- 作業系統與 **Python 版本要和離線主機一致**，例如兩邊都是 RHEL 9 + Python 3.12。pip 下載的 wheel 會綁定 Python 版本與平台，版本不同就裝不起來。
- 如果需要透過 proxy 連外，先設定好環境變數（細節見〈[Linux 的 Proxy 設定](/portfolio/notes/linux-proxy-settings/)〉）：

```bash
export https_proxy=http://proxy.example.com:3128
export http_proxy=http://proxy.example.com:3128
```

如果系統還沒有 pip：

```bash
sudo dnf install -y python3.12
python3.12 -m ensurepip --default-pip
```

## 2. 離線安裝 Ansible 本體

在下載用主機，把 Ansible 和所有依賴下載到一個目錄：

```bash
mkdir ansible-wheels && cd ansible-wheels
python3.12 -m pip download ansible
```

> 如果公司 proxy 會做 SSL 檢查，pip 會出現憑證錯誤。比較好的做法是讓 pip 信任內部 CA：`pip download ansible --cert /path/to/internal-ca.crt`，而不是一律加 `--trusted-host` 略過驗證。

打包後搬到離線主機，用 `--no-index` 告訴 pip「不要上網，只看本地目錄」：

```bash
python3.12 -m pip install --no-index --find-links . ansible
ansible --version
```

| 參數 | 意思 |
|---|---|
| `--no-index` | 不連 PyPI |
| `--find-links .` | 從目前目錄找安裝檔 |

## 3. 離線安裝 Collection

`ansible-galaxy collection download` 會把 Collection **連同它依賴的其他 Collection** 一起下載，並產生一份 `requirements.yml`：

```bash
# 最新版
ansible-galaxy collection download community.vmware -p ./collections
# 指定版本
ansible-galaxy collection download community.vmware:<version> -p ./collections
ls ./collections
# community-vmware-<version>.tar.gz  requirements.yml  ...
```

搬到離線主機後，在那個目錄執行：

```bash
cd collections
ansible-galaxy collection install -r requirements.yml
```

**別忘了 Collection 自己的 Python 依賴。** 例如 `community.vmware` 需要 `pyvmomi`，同樣要用第 2 步的方式 `pip download pyvmomi` 再離線安裝，不然 Playbook 一執行就會出現 `Failed to import the required Python library`。

## 4. 升級 Collection：先確認 Ansible 讀哪一份

升級最常踩的坑是：**新版裝好了，執行時卻還是舊版。** 原因是同一個 Collection 可能存在好幾個路徑：

```bash
ansible-galaxy collection list community.vmware
# /root/.ansible/collections/ansible_collections
#   community.vmware  <舊版>
# /usr/local/lib/python3.12/site-packages/ansible_collections
#   community.vmware  <套件內附版本>
```

- 透過 pip 安裝的 `ansible` 套件，本身就**內附**一批 Collection，放在 `site-packages/ansible_collections`。
- Ansible 依 `COLLECTIONS_PATHS` 的順序搜尋，**先找到的那份就會被使用**。

```bash
ansible-config dump | grep COLLECTIONS_PATHS
```

確認順序後，把新版裝到**排在最前面**的路徑，用 `-f` 覆蓋舊版：

```bash
ansible-galaxy collection install community-vmware-<version>.tar.gz -f \
  -p ~/.ansible/collections
```

再跑一次 `ansible-galaxy collection list community.vmware`，確認第一個出現的就是新版本。

## 小結

- 下載與安裝的主機，Python 版本要一致。
- Ansible 本體用 `pip download`／`pip install --no-index`，Collection 用 `galaxy collection download`／`install -r requirements.yml`。
- Collection 的 Python 依賴也要一起帶。
- 升級前先看 `collection list` 有幾份、哪一份排在前面。

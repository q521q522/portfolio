---
title: Grafana 離線安裝 Plugin：未簽章 Plugin 與 x509 憑證錯誤
description: 離線環境用 zip 檔安裝 Grafana Plugin，允許載入未簽章的私有 Plugin，並正確處理資料來源連 HTTPS API 時的 x509 錯誤。
date: 2026-12-29
series: monitoring
order: 2
tags: [Grafana, Plugin, Offline, Certificate]
---

Grafana 能連線時，`grafana cli plugins install <plugin-id>` 一行就好。離線環境則要先在外面下載 zip 檔。

## 1. 下載 zip

到 Grafana 官網的 Plugin 頁面下載指定版本。**有後端程式的 Plugin（多數資料來源）要選對平台**，例如 `linux_amd64`，選錯會載入失敗。

## 2. 安裝

### 方法 A：用 grafana cli 指定 zip

```bash
cd /opt/grafana
./bin/grafana cli --homepath /opt/grafana \
  --pluginsDir /var/lib/grafana/plugins \
  --pluginUrl /tmp/yesoreyeram-infinity-datasource-<version>.linux_amd64.zip \
  plugins install yesoreyeram-infinity-datasource
```

- `--pluginUrl`：zip 檔的位置，本機路徑也可以。
- 最後的參數是 **Plugin ID**，不是檔名。

套件版（RPM）安裝的 Grafana 指令一樣，`--homepath` 改成 `/usr/share/grafana`。

### 方法 B：直接解壓縮

```bash
sudo unzip /tmp/<plugin>.zip -d /var/lib/grafana/plugins/
```

### 共同步驟

```bash
sudo chown -R grafana:grafana /var/lib/grafana/plugins
sudo systemctl restart grafana
```

Plugin 目錄要和設定檔的 `[paths] plugins` 一致（建議寫在 `custom.ini`，見〈[Grafana 離線升級](/portfolio/notes/grafana-offline-upgrade/)〉），升級 Grafana 時 Plugin 才不會跟著程式目錄被換掉。

## 3. 私有或未簽章的 Plugin

自行開發或廠商提供、沒有經過 Grafana 簽章的 Plugin，預設不會載入，日誌會出現 `plugin is unsigned`。在設定檔中明確列出允許的 Plugin ID：

```ini
[plugins]
allow_loading_unsigned_plugins = vendor-example-datasource
```

- 填的是 **Plugin ID**，不含版本號，多個用逗號分隔。
- 只列真的需要的，不要用萬用字元。

## 4. x509: certificate signed by unknown authority

資料來源（例如用 Infinity 呼叫內部 HTTPS API）測試連線時出現：

```text
x509: certificate signed by unknown authority
```

意思是 Grafana 不信任 API 的憑證。由好到壞的解法：

1. **在資料來源設定中提供 CA 憑證**：資料來源的 TLS 設定勾選 **With CA Cert**，貼上簽發該 API 憑證的內部 CA。
2. **把內部 CA 加入系統信任庫**：Grafana 的後端會使用系統的憑證清單。

   ```bash
   sudo cp internal-ca.crt /etc/pki/ca-trust/source/anchors/
   sudo update-ca-trust && sudo systemctl restart grafana
   ```

3. **Skip TLS Verify**：只建議在測試環境暫時使用，正式環境等於不檢查對方是誰。

## 確認

到 **Administration → Plugins and data → Plugins**，搜尋 Plugin 名稱，確認版本與狀態。載入失敗時，看 `journalctl -u grafana` 或 `data/log/grafana.log` 裡 `plugin` 相關的訊息。

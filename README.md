# Personal Smart Home Command Center

一套以 **Home Assistant** 為中樞的獨立 PWA 智慧家庭指揮中心面板，採用 **React 18 + TypeScript + Vite + Tailwind CSS + Framer Motion + Recharts** 前端與 **Node.js BFF 安全代理**，可安裝在手機、平板與桌機上使用。

> 本倉庫**不包含**任何個人區網 IP、房間名稱、實體 ID 清單或 API Token，並支援**動態探索**你自己的 Home Assistant 區域、燈具、家電、掃地機器人分區與 Synology NAS 狀態。你可以直接 fork / clone 後依照下方說明改成自己的專屬面板。

---

## 核心特色

- **憑證完全隔離**：`HA_TOKEN` 只存在後端 `.env` / `.env.local` 與環境變數中，前端瀏覽器、Git 與 Docker 映像檔皆不會接觸 Token。
- **7 大功能分頁**：首頁總覽、房間控制、燈光控制、智慧家電、居家安全、NAS 與系統、情境與自動化（支援深淺色模式與響應式手機/平板版面）。
- **雙模式預覽**：可一鍵切換 **`真實 HA`**（WebSocket 即時推播＋非樂觀更新）與 **`Mock 展示`**（離線範例資料）。
- **動態房間與卡片排序**：首頁四大區塊、房間顯示順序／隱藏、房間內設備卡片順序皆可調整並自動儲存於 `localStorage`。
- **App 級裝置控制彈窗**：
  - **掃地機器人（如 Dyson SpotScrub Ai）**：即時平面地圖代理、主控（全屋清掃／暫停／返回充電／停止）、動態探索各房間清掃開關與面積 `m²`、各房間獨立設定（模式／吸力策略／出水量／清掃次數）、基座維護與機身設定、耗材使用率。
  - **除濕機（如 LG ThinQ）**：大字濕度與舒適度、目標濕度 `±5%` 與快捷、6 種模式圖示卡、風速切換、滿水通知紀錄、**後端持久化定時自動關機**。
  - **門鎖二次確認與唯讀保護**：高風險裝置（門鎖解鎖需二次確認；洗衣機／乾衣機／冰箱預設唯讀檢視；NAS 隱藏重啟/關機按鈕）。
- **9 組可編輯預設情境**：可自由組合全屋關燈、單燈開關/亮度、除濕機模式/定時、掃地機器人全屋或指定房間、HA 原始情境，透過後端 API 跨裝置同步。
- **Google AI 語音管家**：後端 `/api/assist` 轉發至 Home Assistant Assist（`conversation.google_ai_conversation`），支援打字、語音輸入與 TTS 朗讀回覆。
- **安全攝影機代理**：`/api/camera/:entityId/(stream|snapshot)` 由後端代理串流與快照，不暴露 HA Token。
- **PWA 與離線保護**：Service Worker 僅快取 App Shell（排除 `/api/*` 與 `/ws`），斷線時顯示最後快照並鎖定控制按鈕。

---

## 快速開始（本機開發）

### 1. 安裝相依套件
```bash
npm install
```

### 2. 建立環境設定檔
複製範例檔 `.env.example` 為 `.env.local`，填入**你自己的** Home Assistant 連線資訊：

```bash
cp .env.example .env.local
```

```env
HA_URL=http://your-ha-host:8123
HA_TOKEN=your_long_lived_access_token_here

# 選填：若 Synology NAS 與 Home Assistant 在不同主機，可指定顯示用 IP
# NAS_IP=your-nas-ip
```

> **如何取得 `HA_TOKEN`**：登入你的 Home Assistant → 左下角個人頭像 → **安全性（Security）** → 最下方 **長期存取權杖（Long-lived access tokens）** → **建立權杖**。

### 3. 打包並啟動
```bash
npm run build
npm start
```

啟動後打開 **`http://localhost:3001/`** 即可使用（`localhost` 可直接測試瀏覽器麥克風語音辨識）。

> Windows PowerShell 若遇到執行原則限制，可將 `npm` 改用 `npm.cmd`。

---

## Docker / NAS 部署

```bash
cp .env.example .env
# 編輯 .env 填入你的 HA_URL 與 HA_TOKEN
docker compose up -d --build
```

部署完成後可透過 `http://<你的主機-IP>:3001/` 存取。

> **iPhone / iPad 語音輸入提醒**：iOS 瀏覽器僅允許在 **`https://`** 網址使用網頁麥克風。建議搭配 **Tailscale HTTPS**、**Cloudflare Tunnel（+ Access 登入鎖）** 或 **NAS 反向代理（需啟用 `WebSocket` 標頭）** 使用。

---

## 如何改成你自己的設備與房間？

本專案大部分資訊都會**自動從 Home Assistant 讀取**，你只需要調整以下少數設定位置即可完全客製化：

| 你想客製化的項目 | 對應檔案與說明 |
| :--- | :--- |
| **房間清單與圖示** | 自動讀取 HA Areas。想新增圖示關鍵字，可修改 [`server/haMapper.mjs`](server/haMapper.mjs) 中的 `AREA_ICON_RULES`。 |
| **掃地機器人房間分區** | 自動探索 `switch.<prefix>_*` 並讀取各房間面積與細部設定（`cleaning_mode` / `cleaning_strategy` / `water_level` / `clean_repetitions`），無需寫死房間名稱。 |
| **唯讀保護清單（防誤觸）** | 在 [`server/haMapper.mjs`](server/haMapper.mjs) 中的 `READONLY_LG_APPLIANCE_NAMES` 加入你希望設為「僅檢視」的開關實體 ID。 |
| **輔助燈光開關（Apple Home 等）** | 在 HA 建立 `input_boolean.*` 並包含「燈 / light / deng」字樣，面板會自動辨識為燈光開關卡片。 |
| **隱藏重複或診斷子實體** | 在 [`server/haMapper.mjs`](server/haMapper.mjs) 中的 `isHiddenSubEntity()` 調整隱藏規則。 |
| **9 組預設情境初始內容** | 可直接在網頁「情境與自動化」點選 **設定** 自訂並自動存檔；或修改 [`src/data/presetScenes.ts`](src/data/presetScenes.ts)。 |
| **AI 語音管家代理** | 於 HA 設定 Google Generative AI（或任意 Assist 對話代理），並只將**安全的實體**加入 HA 語音助理公開清單（切勿公開門鎖、NAS 重啟/關機等高風險實體）。 |
| **Mock 離線展示資料** | 修改 [`src/data/mockHomeData.ts`](src/data/mockHomeData.ts) 中的範例房間與裝置。 |

### 盤點自己的 Home Assistant 實體
專案內附唯讀盤點腳本 [`scripts/ha-inventory.mjs`](scripts/ha-inventory.mjs)，可用來快速確認自己 HA 的區域、裝置與實體數量（會自動遮蔽敏感欄位，輸出至 `.gitignore` 排除的 `scratch/ha-inventory.json`）：

```bash
node scripts/ha-inventory.mjs
```

---

## 目錄結構

```text
├── server/
│   ├── index.mjs              # 安全 BFF 代理、WebSocket 轉發、定時關機、情境持久化、攝影機代理
│   └── haMapper.mjs           # HA 實體動態聚合、天氣繁中化、隱藏規則與設備卡片資料映射
├── src/
│   ├── components/            # UI 元件（DysonAppPanel、DehumidifierAppPanel、AssistDrawer、NASStatusCard 等）
│   ├── context/HomeContext.tsx # 全域狀態、雙模式切換、非樂觀服務呼叫
│   ├── data/                  # Mock 展示資料與 9 組預設情境初始範本
│   ├── hooks/useLayoutPrefs.ts # 版面與卡片排序偏好（localStorage）
│   ├── pages/                 # 7 大分頁畫面
│   └── services/              # API 與 WebSocket 用戶端
├── public/                    # PWA Manifest、圖示與 Service Worker（排除 /api/* 與 /ws）
├── scripts/ha-inventory.mjs   # 唯讀 HA 實體盤點工具
├── .env.example               # 環境變數範本（無真實憑證）
├── Dockerfile / docker-compose.yml
└── README.md
```

---

## 安全原則

- 絕不將 `.env`、`.env.local`、真實 `HA_TOKEN`、Gemini API Key 或個人部署報告提交至 Git。
- Gemini API Key 僅存於 Home Assistant 的整合設定中，面板後端不另行存放。
- 所有控制指令皆採**非樂觀更新**：等待真實 HA API 回應，失敗時提示錯誤訊息。
- 離線時顯示最後快照並鎖定所有控制操作。

# FinLedger — Daily & Monthly Financial Tracker

**FinLedger** is a fast, mobile-first Progressive Web App (PWA) for tracking daily and monthly expenses, visualizing category spending, monitoring live electricity bills, managing recurring subscriptions on a calendar, creating itemized bills with UPI QR codes, scanning UPI QR payments, and exporting monthly PDF statements — all synced privately to **Firebase Firestore**.

![FinLedger Dashboard Overview](src/assets/images/finledger_dashboard_overview_1798211947751.jpg)
*Illustrative UI preview — Home dashboard featuring the emerald net balance hero card, interactive monthly expense pie graph, circular budget gauge, and live electric bill snapshot.*

---

## Core Features

- **Daily & Monthly Expense Ledger** — Record expenses and income in seconds, edit or delete entries, filter by type/category, and search merchants or notes.
- **Interactive Monthly Expense Pie Graph (Home)** — Hover or tap any category slice or ranked bar right on the first page to highlight its share and filter the transaction ledger below.
- **Multi-Currency Engine** — Switch between **INR, USD, EUR, GBP, JPY, AUD, CAD, SGD, and AED** from the top bar or Settings, with an optional approximate FX conversion toggle.
- **Range & Category Analytics** — Plot **Weekly**, **Monthly**, **Quarterly**, or **Custom Date Range** bar and area charts comparing Income vs. Expenses alongside ranked category breakdowns.
- **Live Electric Bill Monitor** — Real-time smart-meter load estimator (with pause/resume), tiered domestic tariff slab calculator, cycle progress bar, reading history chart, optional JSON/webhook meter sync, and one-tap expense logging.
- **Subscriptions & Todo Calendar** — Monthly calendar view with color-coded renewal markers for subscriptions and one-time financial reminders. Mark items **Paid** to advance the renewal cycle and automatically log the expense.
- **On-the-Go Bill Maker & UPI Scanner** — Build itemized invoices with tax/discount math, auto-attach a scannable **UPI payment QR code**, export invoice PDFs, or decode any UPI QR via your Android camera, screenshot upload, or manual URI paste.
- **Monthly PDF Statements** — Generate and download clean, offline-ready monthly PDF reports containing KPIs, category breakdowns, projected electric cost, active subscriptions, and itemized ledger tables.
- **Installable Android PWA + Dark Mode** — Includes a Web App Manifest, offline service worker caching, safe-area mobile navigation, in-app install button, and Light/Dark theme toggle.

---

## App Previews & Mini Walkthroughs

### 1. Spending Analytics (Weekly · Monthly · Quarterly · Custom Range)

![FinLedger Spending Analytics](src/assets/images/finledger_analytics_charts_1798211948281.jpg)
*Illustrative UI preview — Compare Income vs. Expenses across multiple time windows and drill into category rankings.*

**Quick Demo:**
1. Open the **Analytics** tab from the sidebar (desktop) or bottom bar (mobile).
2. Switch between **Weekly**, **Monthly**, **Quarterly**, or **Range** (custom start/end dates).
3. Toggle between **Bar** and **Area** chart views or filter by a specific category dropdown.
4. Tap **Download Monthly PDF** to save a complete statement for any month.

---

### 2. Live Electric Bill Integration & Tariff Slabs

![FinLedger Live Electric Bill Monitor](src/assets/images/finledger_electric_monitor_1798211949260.jpg)
*Illustrative UI preview — Real-time bill output, tiered slab math, and historical kWh usage trend.*

**Quick Demo:**
1. Open the **Electric** tab and click **Meter Settings** to enter your provider, consumer ID, billing cycle start day, previous/current kWh reading, fixed charge, tax %, and baseline load in Watts.
2. Optionally paste a **smart-meter JSON endpoint URL** returning `{ "kwh": 4290, "watts": 510 }` and click **Sync Meter**.
3. Log new manual readings under **Log Meter Reading** to update your cloud history chart.
4. Tap **Record Bill as Expense** to add the current cycle amount straight to your ledger under `Electricity`.

---

### 3. Subscriptions Calendar, Bill Maker & UPI Scanner

![FinLedger Subscriptions Calendar and Invoice Maker with UPI QR](src/assets/images/finledger_mobile_bills_upi_1798211948421.jpg)
*Illustrative UI preview — Mobile calendar agenda (left) and itemized Invoice Maker with scannable UPI QR code (right).*

**Quick Demo — Subscriptions Calendar:**
1. Open **Calendar**, tap any day, and select **+ Add here**.
2. Choose **Subscription** (weekly, monthly, quarterly, or yearly) or **Todo Reminder** (once).
3. When a payment is due, tap **Mark Paid** — FinLedger advances the next renewal date and (optionally) records the expense in your ledger.

**Quick Demo — On-the-Go Bills & UPI Scan:**
1. Open **Bills → Bill Maker**, add line items, tax/discount, and your **UPI ID** (e.g., `yourname@okaxis`). A scannable UPI QR appears live and embeds directly into the downloaded invoice PDF.
2. Switch to **Bills → Scan UPI** to open your Android camera, upload a QR screenshot, or paste a `upi://pay?...` string. Inspect the decoded payee details and tap **Log as Expense** or **Open in UPI App**.

---

## Supported Currencies

| Code | Symbol | Name | FX Support |
| :--- | :---: | :--- | :---: |
| `INR` | ₹ | Indian Rupee | Included |
| `USD` | $ | US Dollar | Included |
| `EUR` | € | Euro | Included |
| `GBP` | £ | British Pound | Included |
| `JPY` | ¥ | Japanese Yen | Included |
| `AUD` | A$ | Australian Dollar | Included |
| `CAD` | C$ | Canadian Dollar | Included |
| `SGD` | S$ | Singapore Dollar | Included |
| `AED` | AED | UAE Dirham | Included |

> **Tip:** Leaving **FX conversion** disabled preserves original numeric values when changing currency symbols; enabling it applies approximate reference exchange rates for display and reporting.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Charts & Visualizations:** Recharts + custom SVG progress gauges
- **Backend & Cloud Storage:** Firebase Authentication (Google Sign-In) & Cloud Firestore
- **PDF Generation:** `jspdf` & `jspdf-autotable`
- **QR Scanning & Generation:** `html5-qrcode` & `qrcode`
- **PWA & Offline Support:** `vite-plugin-pwa` (Workbox service worker + Web App Manifest)
- **Icons & Typography:** `lucide-react`, Plus Jakarta Sans, IBM Plex Mono (`tabular-nums`)

---

## Project Structure

```text
├── public/                     # PWA icons, favicon.ico, and brand SVG
├── src/
│   ├── assets/images/          # README UI preview assets
│   ├── components/             # ErrorBoundary, TransactionModal, PdfExportModal, PWAInstallButton
│   ├── context/FinanceContext.tsx  # Auth gate, Firestore listeners, CRUD actions
│   ├── hooks/                  # usePWAInstall, useOnlineStatus
│   ├── lib/                    # firebase, currency, dates, electric, upi, pdfExport
│   ├── views/                  # DashboardView, AnalyticsView, ElectricView, CalendarView, BillsView, SettingsView
│   ├── App.tsx                 # Shell, sidebar, mobile bottom bar, currency selector
│   └── types.ts                # Shared TypeScript interfaces & validation constants
├── firebase-applet-config.json # Firebase project config (explicit firestoreDatabaseId)
├── firebase-blueprint.json     # Schema blueprint matching Firestore rules
├── firestore.rules             # Owner-isolated Firestore security rules
├── security_spec.md            # Data invariants & adversarial test cases
└── vite.config.ts              # Vite + VitePWA configuration
```

---

## How to Install

### Option A: Install Directly on Your Android Phone (Recommended, No APK Needed)

1. Publish or host the app over **HTTPS**.
2. Open the live URL in **Chrome on Android**.
3. Tap the **Install App** button inside FinLedger (or tap Chrome's menu `⋮` → **Install app** / **Add to Home screen**).
4. Launch **FinLedger** from your home screen as a full-screen standalone app with offline caching and camera QR access.

---

### Option B: Run Locally for Development

**Prerequisites:** Node.js **20+**

```bash
git clone <your-repo-url>
cd <your-repo-folder>
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. Sign in with Google to initialize your private cloud ledger, or tap **Load Sample Data** on the empty home dashboard to explore charts, calendar items, and electric readings right away.

---

### Option C: Deploy to a Linux VM (Production HTTPS)

1. Build the static production bundle:
   ```bash
   npm install
   npm run build
   ```
   Ensure `firebase-applet-config.json` is present in the project root before building.

2. Serve `dist/` over **HTTPS** (required for PWA install & camera UPI scanning). Example `Caddyfile`:
   ```text
   your-domain.com {
     root * /path/to/dist
     file_server
     try_files {path} /index.html
   }
   ```

3. **Authorize your domain in Firebase:**
   Open **Firebase Console → Authentication → Settings → Authorized domains** and add `your-domain.com` so Google Sign-In works from your VM.

---

### Option D: Package as a Standalone Android `.apk` (Without Android Studio)

Once hosted on a public **HTTPS** domain:

1. **Via Browser (PWABuilder — fastest):**
   Visit **pwabuilder.com**, paste your HTTPS URL, choose **Package for stores → Android**, and download the generated `.apk` (or `.aab`). Upload the included `assetlinks.json` to `/.well-known/assetlinks.json` on your host to hide the browser URL bar.
2. **Via CLI (Bubblewrap):**
   ```bash
   npm install -g @bubblewrap/cli
   bubblewrap init --manifest=https://your-domain.com/manifest.webmanifest
   bubblewrap build
   ```

For a native WebView APK with **Capacitor** (requires Android Studio or GitHub Actions cloud build):
```bash
npm install @capacitor/core @capacitor/android && npm install -D @capacitor/cli
npx cap init FinLedger com.finledger.app --web-dir=dist
npm run build && npx cap add android && npx cap sync android
```

---

## Security & Data Privacy

- All user records live under `/users/{userId}` with subcollections for `transactions`, `subscriptions`, `bills`, and `electricReadings`.
- `firestore.rules` enforces default-deny access, verified Google authentication (`email_verified == true`), strict owner isolation, schema key allowlists, string/array bounds, server-time timestamps, and terminal state locking on paid invoices.
- Always review and test `firestore.rules` before sharing your deployment broadly. If you edit the rules locally, redeploy with `firebase deploy --only firestore:rules`.

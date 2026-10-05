# 🐐 Smart Goat Management System (SGMS)

> **Precision Livestock & Farm Intelligence Platform for Commercial, Stud Breeder, and Smallholder Caprine Enterprises**

[![Version](https://img.shields.io/badge/version-1.2.0-emerald.svg)](package.json)
[![React](https://img.shields.io/badge/React-18.3.1-61DAFB.svg?logo=react&logoColor=black)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7.3-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.2.0-646CFF.svg?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-4.0.9-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore%20%26%20Auth-FFCA28.svg?logo=firebase&logoColor=black)](https://firebase.google.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Offline First](https://img.shields.io/badge/Architecture-Offline--First%20PWA-success.svg)]()

---

## 📖 Table of Contents

1. [🌟 Executive Overview & Mission](#-executive-overview--mission)
2. [👥 Actors & Operational Personas](#-actors--operational-personas)
3. [📊 How It Works: Visual Workflows & Architectural Diagrams](#-how-it-works-visual-workflows--architectural-diagrams)
   - [3.1 High-Level System Architecture](#31-high-level-system-architecture)
   - [3.2 The Complete 4-Stage Breeding Lifecycle Journey](#32-the-complete-4-stage-breeding-lifecycle-journey)
   - [3.3 14-Day Biosecurity Quarantine Protocol](#33-14-day-biosecurity-quarantine-protocol)
   - [3.4 Multi-Generational Pedigree & Inbreeding Prevention Tree](#34-multi-generational-pedigree--inbreeding-prevention-tree)
   - [3.5 UI Layout & Navigation Hierarchy](#35-ui-layout--navigation-hierarchy)
4. [🚀 Core Modules & Capabilities](#-core-modules--capabilities)
5. [🛠️ Technologies Used & Stack Breakdown](#️-technologies-used--stack-breakdown)
6. [💻 Step-by-Step Local Setup & Execution Guide](#-step-by-step-local-setup--execution-guide)
   - [Prerequisites](#prerequisites)
   - [Installation](#installation)
   - [Environment Configuration](#environment-configuration)
   - [Running the Local Development Server](#running-the-local-development-server)
   - [Building for Production & Previewing](#building-for-production--previewing)
   - [Hardware & Camera Permissions Setup](#hardware--camera-permissions-setup)
   - [Local Troubleshooting & FAQs](#local-troubleshooting--faqs)
7. [📁 Project Directory Structure](#-project-directory-structure)
8. [🗄️ Core Data Models & Schemas](#️-core-data-models--schemas)
9. [🛡️ Security, Privacy & Biosecurity Standards](#️-security-privacy--biosecurity-standards)
10. [📄 License](#-license)

---

## 🌟 Executive Overview & Mission

The **Smart Goat Management System (SGMS)** is an enterprise-grade, offline-first digital livestock operating platform designed specifically for caprine agriculture (meat, dairy, dual-purpose, and pedigree breeding stock).

### The Challenge in Modern Caprine Farming
Traditional goat farming operations suffer from critical vulnerabilities:
* **Fragmented Paper Notebooks**: Lost genealogical lines, unrecorded kidding details, and missed vaccination boosters.
* **Unmonitored Inbreeding**: Accidental mating of closely related bucks and does causes genetic depression, birth defects, high kid mortality, and stunted growth.
* **Biosecurity Lapses**: Premature introduction of new or sick goats introduces contagious diseases (CCPP, Orf, Caseous Lymphadenitis, Caprine Arthritis Encephalitis).
* **Withdrawal Non-Compliance**: Slaughtering or milking treated goats before antibiotic withdrawal periods expire risks consumer safety and severe regulatory fines.
* **Undetected Kid Stunting**: Failure to detect suboptimal Average Daily Gain (ADG) before weaning results in irreversible adult weight and production deficits.

### The SGMS Solution
SGMS solves these challenges by combining **smart livestock workflows**, **optical ear tag scanning**, **automated reproductive transitions**, **14-day biosecurity quarantine timers**, **interactive pedigree lineage trees**, and **dual-layer local/cloud persistence**.

---

## 👥 Actors & Operational Personas

SGMS is built around real-world farm roles, ensuring that every team member has dedicated tools matching their operational responsibilities:

| Actor / Persona | Role & Focus | Core Responsibilities | Daily SGMS Tools Used |
| :--- | :--- | :--- | :--- |
| **👨‍💼 Farm Owner / Investor**<br>*(e.g., John)* | **Executive Management & Finance** | • Capital allocation & herd valuation<br>• Profitability and revenue tracking<br>• Livestock sales contracts and invoices<br>• Audit-ready farm reports & census | • Dashboard Summary Cards<br>• Financial Cash Flow Ledger<br>• Farm Census & PDF/Excel Export<br>• Sales & Buyer Registry |
| **🤠 Head Herdsman / Supervisor**<br>*(e.g., Elijah)* | **Operations & Daily Husbandry** | • Morning herd headcounts & pen management<br>• Daily feeding and ration allocation<br>• Ear tag application and scanning<br>• Assigning & executing tasks | • Camera Ear Tag Scanner<br>• Daily Tasks Widget & Calendar<br>• Bulk Status Editor (Quarantine/Sold)<br>• Feed & Supply Stock Monitor |
| **🧬 Breeding & Genetics Specialist** | **Reproduction & Lineage** | • Doe pre-breeding flushing & buck conditioning<br>• Mating pair planning & inbreeding checks<br>• Pregnancy diagnosis & kidding logs<br>• Offspring pedigree registration | • 3-Stage Breeding Lifecycle Hub<br>• Inbreeding Coefficient Safeguard<br>• 150-Day Gestation Countdown<br>• Record Kidding Modal & Lineage Tree |
| **🩺 Attending Veterinarian**<br>*(e.g., Dr. Wekesa)* | **Animal Health & Biosecurity** | • Disease diagnosis & treatment administration<br>• Medication dosage & withdrawal logging<br>• Biosecurity 14-day quarantine clearance<br>• Pre-kidding CD/T vaccine boosters | • Health Care & Medical Ledger<br>• Withdrawal Period Safe Dates<br>• 7-Day & 14-Day Quarantine Timers<br>• Ultrasound & Gestation Logs |
| **🥛 Milking & Nursery Attendant** | **Dairy & Kid Rearing** | • Morning and evening milk yield recording<br>• Daily kid weigh-ins from birth to weaning<br>• Identifying weak or stunted kids<br>• Creep feeding and colostrum management | • Daily Milk Yield Module<br>• Kid Growth Tracker & ADG Curves<br>• Kid Nursery Widget<br>• Weight Trajectory Benchmarks |

---

## 📊 How It Works: Visual Workflows & Architectural Diagrams

### 3.1 High-Level System Architecture

SGMS operates with a **dual-layer persistence architecture**: immediate zero-latency responsiveness in the field via local storage cache, backed by real-time bidirectional synchronization with Google Cloud Firestore when connectivity is present.

```
+-----------------------------------------------------------------------------------------+
|                                    CLIENT APPLICATION                                   |
|                                                                                         |
|  +------------------------+  +-------------------------+  +--------------------------+  |
|  |    UI Views & Pages    |  |  Component & Modal Hub  |  | Hardware & Visual Engines|  |
|  |  • Dashboard (Summary) |  |  • Record Kidding Modal |  |  • Optical Camera Scanner|  |
|  |  • Herd Records Table  |  |  • Pedigree Tree Modal  |  |  • Recharts Visual Engine|  |
|  |  • Breeding Estimator  |  |  • Tag Scanner Dialog   |  |  • XLSX Import / Export  |  |
|  |  • Health & Medication |  |  • Task Suggester Modal |  |  • Motion Animations     |  |
|  +-----------+------------+  +------------+------------+  +------------+-------------+  |
|              |                            |                            |                |
|              +----------------------------+----------------------------+                |
|                                           v                                             |
|                             +----------------------------+                              |
|                             |  FarmContext (Central VM)  |                              |
|                             | Global State & Dispatcher  |                              |
|                             +--------------+-------------+                              |
|                                            |                                            |
|                       +--------------------+--------------------+                       |
|                       |                                         |                       |
|                       v                                         v                       |
|          +-------------------------+               +-------------------------+          |
|          |    Local Cache Engine   |               |   Firebase Client SDK   |          |
|          |   localStorage Sync     |               | Firestore Realtime Hub  |          |
|          | 100% Offline Durability |               |  Firebase Authentication|          |
|          +-------------------------+               +------------+------------+          |
+-----------------------------------------------------------------|-----------------------+
                                                                  | WSS / HTTPS Sync
                                                                  v
                                                     +-------------------------+
                                                     | Google Cloud Firestore  |
                                                     | Multi-Tenant Collections|
                                                     | Granular Security Rules |
                                                     +-------------------------+
```

---

### 3.2 The Complete 4-Stage Breeding Lifecycle Journey

Reproduction is managed as a **continuous, automated journey**. Goats advance through distinct stages with automated state transitions, ensuring no animal is double-counted or lost in the cycle:

```
[ STAGE 1: PRE-BREEDING PREPARATION ]
  * High-energy flushing ration for does (2-3 weeks prior to mating)
  * Buck nutritional conditioning & Body Condition Scoring (BCS)
  * Deworming and veterinary health clearance
  * Filterable pool of all "Active" mature does ready for breeding
                     │
                     │  1. Initiate Mating / AI (Buck + Doe selected)
                     ▼
[ STAGE 2: MATING & INSEMINATION ]
  * System runs Inbreeding Risk Check (Sire vs Dam lineage comparison)
  * Mating record logged (Service date, sire, mating type: Natural / AI)
  * ➔ AUTOMATIC TRANSITION: Doe is automatically removed from Pre-Breeding pool
  * Doe status monitored for heat return (Day 18 - 21)
                     │
                     │  2. Ultrasound / Blood Test Confirmation
                     ▼
[ STAGE 3: PREGNANCY CONFIRMATION & GESTATION ]
  * Conception confirmed in system
  * ➔ AUTOMATIC TRANSITION: Doe status updates to "Pregnant"
  * ➔ AUTOMATIC TRANSITION: Doe moves from Mating tab to "Pregnancy & Kidding" Watchlist
  * 150-Day Gestation Counter begins counting down
  * Automated Day 120 Alert: Administer maternal CD/T clostridial booster
  * Kidding preparation & maternity pen allocation
                     │
                     │  3. Doe Gives Birth (Kidding Event Logged)
                     ▼
[ STAGE 4: KIDDING & HERD INGESTION ]
  * "Record Kidding" dialog triggered directly from Pregnancy Watchlist
  * Enter kid details: Ear tag, sex (Buckling/Doeling), birth weight, delivery type
  * ➔ AUTOMATIC SYSTEM UPDATES:
      ├─ 1. New kid(s) instantly recorded in Herd Records with Sire & Dam tags
      ├─ 2. Mother's status immediately reverts from "Pregnant" to "Active"
      ├─ 3. Doe is removed from the Pregnancy Watchlist
      ├─ 4. Pedigree tree links are permanently generated for the new kid(s)
      └─ 5. Kid is enrolled in Kid Nursery & ADG Growth Tracker
```

---

### 3.3 14-Day Biosecurity Quarantine Protocol

To shield the herd against catastrophic infectious outbreaks, whenever an animal is marked as `Quarantine` (upon arrival or sickness), SGMS auto-instantiates an automated 14-day protocol:

```
 DAY 0: INTAKE & ISOLATION
   • Goat moved to quarantine isolation facility
   • Status updated to "Quarantine"
   • Universal ear tag scanned and quarantine timer initiated
   • Initial deworming, vaccination, and symptom screening
               │
               ▼
 DAY 7: INTERMEDIATE AUDIT (Auto-Alert)
   • Mandatory clinical examination:
     - Temperature & respiratory check (CCPP screening)
     - Oral cavity audit (Orf / Sore mouth lesions)
     - Lymph node palpation (Caseous Lymphadenitis)
     - Fecal consistency check (Coccidiosis / Helminths)
               │
               ▼
 DAY 14: FINAL CLEARANCE & HERD RE-INTEGRATION
   • Final veterinary sign-off
   • Status transitioned from "Quarantine" ➔ "Active"
   • Goat safely introduced to general pasture and breeding pens
```

---

### 3.4 Multi-Generational Pedigree & Inbreeding Prevention Tree

SGMS constructs an interactive SVG/HTML family tree for any goat in the herd up to three ancestral generations. When planning a mating pairing, the system checks parental tags to protect genetic diversity:

```
                             ┌────────────── Paternal Grand-Sire
              ┌─── Sire ─────┤
              │              └────────────── Paternal Grand-Dam
[ Target Goat ]
              │              ┌────────────── Maternal Grand-Sire
              └─── Dam ──────┤
                             └────────────── Maternal Grand-Dam

* Inbreeding Guard: If (Sire.tag == Dam.tag) OR (Sire Ancestors ∩ Dam Ancestors ≠ ∅),
  the system flags an "Inbreeding Warning" with coefficient risk estimation.
```

---

### 3.5 UI Layout & Navigation Hierarchy

SGMS provides an uncluttered workspace. Sub-navigation menus start in a clean, minimized state by default to prevent visual fatigue, expanding intuitively upon selection:

```
+------------------------------------------------------------------------------------+
|  [🐐 SGMS Logo]   Search Bar / Scanner Icon    [Notifications]  [User] [Dark/Light]|
+-------------------+----------------------------------------------------------------+
|  NAVIGATION       |  PAGE CONTENT VIEW                                             |
|                   |                                                                |
|  📊 Dashboard     |  +----------------------------------------------------------+  |
|  📋 Herd Records  |  |  Page Header & Quick Action Buttons (Add, Export, Scan)  |  |
|  🧬 Breeding      |  +----------------------------------------------------------+  |
|    ├ Pre-Breeding |  |                                                          |  |
|    ├ Mating Pool  |  |  Active Tab / Sub-Module Workspace                       |  |
|    └ Pregnancy    |  |  (Tables, Recharts Analytics, Watchlists, Filter Toolbars) |
|  🩺 Health & Meds |  |                                                          |  |
|  📈 Kid Nursery   |  +----------------------------------------------------------+  |
|  🥛 Milk Yields   |  |                                                          |  |
|  🌾 Feed Supply   |  |  Detailed Data Records & Action Rows                     |  |
|  💰 Financials    |  +----------------------------------------------------------+  |
|  📄 Farm Reports  |                                                                |
|  ⚙️ Settings      |  [App Footer: Sync Status • Version 1.2.0 • Offline Ready]     |
+-------------------+----------------------------------------------------------------+
```

---

## 🚀 Core Modules & Capabilities

### 1. 🐐 Universal Herd Registry & Barcode/RFID Ear Tag Scanner
- **Optical Tag Scanner**: Scans 1D barcodes (Code-128, Code-39, EAN) and 2D QR codes using the device's native camera stream.
- **Bulk Batch Editor**: Filter goats by status, sex, or breed and perform one-click batch updates (`Quarantine`, `Sold`, `Active`, `Culled`).
- **Comprehensive Livestock Profiles**: Ear tag, electronic RFID tag, name, breed (Boer, Nubian, Saanen, Kalahari Red, Galla, Toggenburg), sex, horn status, birth weight, dam, sire, reproductive state, and pasture pen.

### 2. 🧬 Dynamic 4-Stage Breeding Hub
- **Pre-Breeding Preparation**: Filter eligible does, track doe flushing diets and buck conditioning scores.
- **Mating & Insemination Table**: Record mating date, buck utilized, service type (Natural / Artificial Insemination), and auto-remove from pre-breeding pool.
- **Pregnancy & Kidding Watchlist**: 150-day countdown timer, due date projection, expected CD/T vaccination date (Day 120).
- **One-Click Record Kidding**: Ingest newborn kids with birth weight, sex, and tag numbers while automatically resetting the doe's status to `Active`.

### 3. 📈 Kid Growth Tracker & ADG (Average Daily Gain) Analytics
- **Mathematical Formula**: Computes exact daily gain in grams:
  $$\text{ADG } (g/\text{day}) = \frac{\text{Current Weight} - \text{Birth Weight}}{\text{Age in Days}} \times 1000$$
- **Visual Growth Trajectory**: Interactive Recharts comparing individual kid growth against standard Boer, Dairy, and Dual-Purpose growth curves.
- **Early Stunting Warning**: Highlights kids with an ADG $< 140\text{ g/day}$ for targeted creep feeding and colostrum intervention.

### 4. 🩺 Clinical Health & Veterinary Ledger
- **Medical Records**: Log symptoms, diagnosed condition, attending veterinarian, medication administered, and dosage.
- **Withdrawal Compliance Engine**: Computes mandatory meat and milk withdrawal dates, displaying safety countdowns before products can enter the market.
- **Smart Task Suggester**: Auto-detects treatments or pregnancies to suggest upcoming booster vaccines, deworming, or hoof trimming.

### 5. 🥛 Dairy Milk Production & Yield Analytics
- **Daily Milking Logs**: Morning and evening milk volume recording per lactating doe.
- **Lactation Curve Charts**: Recharts line visualization of yield trends over 30, 60, and 90-day periods.
- **Top Producer Benchmarking**: Identifies high-yield does for elite replacement breeding programs.

### 6. 🌾 Feed Inventory & Ration Management
- **Supply Tracking**: Monitors roughage (hay, alfalfa), concentrates, and mineral licks.
- **Depletion Alerts**: Visual warnings when stock falls below safety thresholds.

### 7. 💰 Financial Cash Flow & Sales Ledger
- **Livestock Sales Records**: Buyer contact, ear tag, live weight, price per kg, and total revenue.
- **Expense Book**: Feed purchases, veterinary fees, medications, and equipment repairs.
- **Net Cash Flow Analytics**: Real-time gross margin and net farm profit calculations.

### 8. 📄 Official Farm Reports & Spreadsheet Tools
- **Instant Excel / CSV Import & Export**: Powered by SheetJS (`xlsx`) for batch data transfers.
- **Audit-Ready Farm Census**: One-click printable PDF/CSV census containing complete herd inventory by sex, age bracket, and reproductive status.

---

## 🛠️ Technologies Used & Stack Breakdown

| Category | Technology | Version | Purpose in SGMS |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | **React** | `18.3.1` | Component-based unidirectional UI architecture with custom hooks. |
| **Language** | **TypeScript** | `5.7.3` | End-to-end type safety, strict domain interfaces, and build-time validation. |
| **Build Tool & Bundler** | **Vite** | `6.2.0` | Ultra-fast Hot Module Replacement (HMR) and optimized rollup production bundles. |
| **Styling Framework** | **Tailwind CSS** | `4.0.9` | Zero-runtime modern CSS utilities, dark/light themes, and responsive mobile layouts. |
| **Animation Engine** | **Motion (Framer Motion)** | `12.4.7` | Smooth modal transitions, drawer animations, and toast feedback. |
| **Data Visualization** | **Recharts** | `2.15.1` | Responsive SVG charts for ADG kid curves, milk yields, and cash flow trends. |
| **Camera & Barcode Engine** | **html5-qrcode** | `2.3.8` | Real-time browser-based video stream barcode and QR tag optical recognition. |
| **Spreadsheet Processing** | **SheetJS (xlsx)** | `0.18.5` | In-browser parsing and generation of Microsoft Excel (.xlsx) and CSV files. |
| **UI Iconography** | **Lucide React** | `1.16.0` | Crisp, accessible SVG icons for livestock, veterinary, and financial tools. |
| **Cloud Database** | **Firebase Firestore** | `12.19.0` | Real-time NoSQL cloud database with offline caching and security rules. |
| **Authentication** | **Firebase Auth** | `12.19.0` | User authentication and multi-tenant security partition. |
| **Local Cache Storage** | **Browser localStorage** | Native | Complete offline resilience when working in remote pastures without internet. |

---

## 💻 Step-by-Step Local Setup & Execution Guide

Follow these instructions to clone, install, configure, and run the Smart Goat Management System on your local development machine.

### Prerequisites

Before beginning, ensure you have the following installed on your machine:
* **Node.js**: Version `20.0.0` or higher (`node -v` to check)
* **Package Manager**: `npm` (v10+), `bun`, or `yarn`
* **Modern Web Browser**: Chrome, Firefox, Safari, or Edge with webcam/camera support (for tag scanning)
* **Git**: To clone the repository

---

### Installation

1. **Clone the Repository**:
   ```bash
   git clone https://github.com/ochiengblasio/smart-goat-manager.git
   cd smart-goat-manager
   ```

2. **Install Node Dependencies**:
   ```bash
   npm install
   ```
   *(Alternatively, if using Bun: `bun install`)*

---

### Environment Configuration

SGMS supports two operating modes:
1. **Offline / Standalone Mode**: No external accounts required! SGMS uses browser `localStorage` out-of-the-box with preloaded sample caprine records.
2. **Cloud-Synchronized Mode**: Connects to your Google Firebase Firestore database for multi-device synchronization.

To configure Firebase Cloud Sync:
1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Open `.env` in your text editor and fill in your Firebase project credentials:
   ```env
   VITE_FIREBASE_API_KEY=your_api_key_here
   VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   VITE_FIREBASE_DATABASE_URL=https://your_project_id-default-rtdb.firebaseio.com
   VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id
   ```

> 💡 **Note**: If `.env` is left blank or omitted, SGMS automatically falls back to offline standalone mode using local persistence. You will never be locked out of the app.

---

### Running the Local Development Server

Start the Vite development server:

```bash
npm run dev
```

Once the server initializes, you will see output similar to:
```
  VITE v6.2.0  ready in 240 ms

  ➜  Local:   http://localhost:3000/
  ➜  Network: http://192.168.1.10:3000/
  ➜  press h + enter to show help
```

Open your browser and navigate to:
**`http://localhost:3000`**

---

### Building for Production & Previewing

To compile and bundle optimized production assets:

```bash
# 1. Typecheck and build production bundle into /dist
npm run build

# 2. Preview the production build locally
npm run preview
```

---

### Hardware & Camera Permissions Setup

To utilize the **Optical Ear Tag Scanner**:
1. When prompted by your browser (`http://localhost:3000 wants to use your camera`), click **Allow**.
2. If testing on mobile or tablet devices over your local Wi-Fi, modern mobile browsers require **HTTPS** or `localhost` to grant camera permissions. Use a port-forwarding tool like ngrok or Vite's HTTPS plugin if testing camera streams on remote mobile devices.
3. If no physical barcode is handy, standard printable Code-128 or QR codes of goat tag numbers (e.g. `TAG-001`, `BOER-102`) can be scanned directly from another screen or paper.

---

### Local Troubleshooting & FAQs

* **Port 3000 is already in use**:
  If port 3000 is occupied by another application, Vite will automatically prompt or select the next open port (e.g. 3001). To explicitly specify another port:
  ```bash
  npm run dev -- --port 3005
  ```

* **TypeScript Compilation Errors during build**:
  Run the lint check to inspect any type mismatches:
  ```bash
  npm run lint
  ```

* **Clearing Local Demo Data**:
  To reset the application to fresh factory sample records, open your browser's Developer Tools (`F12`), go to **Application > Local Storage**, and click **Clear All**, then reload the page.

---

## 📁 Project Directory Structure

```
smart-goat-manager/
├── public/                       # Static public assets (icons, manifest)
├── src/
│   ├── App.tsx                   # Top-level application router & layout orchestrator
│   ├── main.tsx                  # React DOM root entry point
│   ├── index.css                 # Tailwind CSS 4 theme imports & custom utilities
│   ├── types.ts                  # Core TypeScript domain models & interfaces
│   │
│   ├── components/               # Reusable UI & Business Logic Components
│   │   ├── AddRecordModal.tsx          # Livestock onboarding modal
│   │   ├── AnimalRecordDetailModal.tsx # Full profile viewer with lineage & health history
│   │   ├── CommandPaletteModal.tsx     # Quick keyboard search modal (Ctrl/Cmd + K)
│   │   ├── DailyTasksWidget.tsx        # Actionable daily farm chore checklist
│   │   ├── DesktopHeader.tsx           # Desktop top bar with search, dark mode, & alerts
│   │   ├── DoeFlushingBuckConditioning.tsx # Pre-breeding nutrition & conditioning module
│   │   ├── KidGrowthTracker.tsx        # ADG calculator and Recharts growth curves
│   │   ├── PedigreeTreeModal.tsx       # 3-generation family tree & inbreeding guard
│   │   ├── QuarantineMonitorWidget.tsx # 14-day quarantine timers & health milestones
│   │   ├── RecordKiddingModal.tsx      # Kidding event logger with offspring ingestion
│   │   ├── Sidebar.tsx                 # Responsive navigation with minimized sub-items
│   │   ├── TagScannerModal.tsx         # In-browser optical camera ear tag decoder
│   │   └── WeightTrendsChart.tsx       # Herd weight distribution charts
│   │
│   ├── context/
│   │   └── FarmContext.tsx       # Central state store, offline cache & Firebase sync engine
│   │
│   ├── data/
│   │   └── initialMockData.ts    # Seed caprine records for instant local onboarding
│   │
│   ├── pages/                    # Main Application Page Views
│   │   ├── DashboardView.tsx           # Farm KPI overview, alerts, & executive cards
│   │   ├── RecordsView.tsx             # Complete herd table with filtering, search & bulk edits
│   │   ├── BreedingEstimatorView.tsx   # 3-Stage Breeding Hub (Pre-Breeding, Mating, Kidding)
│   │   ├── HealthCareView.tsx          # Clinical logs, medical records & withdrawal alerts
│   │   ├── FeedSupplyView.tsx          # Feed inventory, concentrate rations & stock alerts
│   │   ├── TasksView.tsx               # Farm task scheduler with smart task suggester
│   │   ├── ReportsView.tsx             # Financial ledgers, sales records, & census exports
│   │   ├── AuthView.tsx                # Secure sign-in & farm account setup
│   │   ├── ProfileView.tsx             # Farm operator credentials & enterprise details
│   │   └── SettingsView.tsx            # Data backup, system preferences & theme settings
│   │
│   └── utils/                    # Helper Utilities
│       ├── calculations.ts       # Gestation math (150 days), ADG, and date helpers
│       └── exportHelpers.ts      # CSV / Excel formatting and sanitized export utilities
│
├── .env.example                  # Template for Firebase credentials
├── index.html                    # Single-page HTML entry point
├── metadata.json                 # AI Studio & applet metadata configuration
├── package.json                  # Dependencies, scripts, and package versions
├── tsconfig.json                 # TypeScript compiler configuration
└── vite.config.ts                # Vite build and plugin configuration
```

---

## 🗄️ Core Data Models & Schemas

SGMS enforces strict TypeScript type safety across all farm entities:

```typescript
// Core Livestock Record
export interface GoatRecord {
  id: string;
  tag_number: string;          // Ear Tag (e.g., "TAG-001")
  name: string;                // Name or Nickname
  breed: string;               // Boer, Nubian, Saanen, Kalahari, Galla, etc.
  sex: 'Doe' | 'Buck' | 'Wether';
  birth_date: string;          // YYYY-MM-DD
  weight_kg: number;           // Current live weight
  status: 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Deceased' | 'Culled';
  dam_tag?: string;            // Maternal ear tag
  sire_tag?: string;            // Paternal ear tag
  quarantine_start_date?: string;
  notes?: string;
}

// 4-Stage Breeding & Gestation Record
export interface BreedingRecord {
  id: string;
  dam_tag: string;             // Female Tag
  sire_tag: string;            // Male Tag
  mating_date: string;         // Service Date
  conception_status: 'Pending' | 'Confirmed' | 'Failed' | 'Delivered';
  expected_kidding_date: string; // Service Date + 150 Days
  cdt_booster_date: string;    // Service Date + 120 Days
  actual_kidding_date?: string;
  number_of_kids?: number;
}

// Kid Growth & Weight Record
export interface WeightRecord {
  id: string;
  goat_id: string;
  date: string;
  weight_kg: number;
  adg_grams_per_day?: number;  // Computed Average Daily Gain
}

// Clinical Health & Medication Record
export interface HealthRecord {
  id: string;
  goat_tag: string;
  date: string;
  condition: string;
  treatment: string;
  medication: string;
  dosage: string;
  withdrawal_days: number;
  safe_consumption_date: string; // Date + withdrawal days
  veterinarian: string;
}
```

---

## 🛡️ Security, Privacy & Biosecurity Standards

1. **Role & Multi-Tenant Isolation**: Every database write in Firestore is verified against the authenticated user's ID (`userId`), guaranteeing complete data privacy between different commercial farms.
2. **Spreadsheet CSV Injection Defense**: All exported CSV files automatically escape formula characters (`=`, `+`, `-`, `@`) to protect farm managers from spreadsheet macro injection vulnerabilities.
3. **Hardware Stream Sandboxing**: Camera video streams used by the optical barcode scanner are immediately terminated and hardware locks are cleared as soon as the modal is closed.
4. **Biosecurity Enforcement**: The system strictly mandates a 14-day quarantine duration for newly introduced animals before allowing them to be reassigned to active breeding or milking herds.

---

## 📄 License

This project is licensed under the **MIT License**. You are free to modify, deploy, and distribute SGMS for both commercial and private livestock operations. See the [LICENSE](LICENSE) file for complete details.

---

<div align="center">
  <sub>Built with ❤️ for precision livestock farmers, breeders, and caprine agriculturalists worldwide.</sub>
</div>

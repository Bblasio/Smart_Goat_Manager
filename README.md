# 🐐 Smart Goat Management System (SGMS)

> **Precision Caprine Agriculture & Enterprise Herd Operating System for Commercial Farms, Stud Breeders, and Smallholder Pastoralists**

<p align="center">
  <img src="images/logo.jpg" alt="Lula Farm Official Logo" width="160" style="border-radius: 50%; box-shadow: 0 4px 20px rgba(15, 110, 86, 0.25);" />
</p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/version-2.5.0-emerald.svg" alt="Version 2.5.0" /></a>
  <a href="https://reactjs.org/"><img src="https://img.shields.io/badge/React-18.3.1-61DAFB.svg?logo=react&logoColor=black" alt="React 18" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.7.3-3178C6.svg?logo=typescript&logoColor=white" alt="TypeScript 5" /></a>
  <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite-6.2.0-646CFF.svg?logo=vite&logoColor=white" alt="Vite 6" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/TailwindCSS-4.0.9-38B2AC.svg?logo=tailwind-css&logoColor=white" alt="Tailwind 4" /></a>
  <a href="https://firebase.google.com/"><img src="https://img.shields.io/badge/Firebase-Realtime%20Database-FFCA28.svg?logo=firebase&logoColor=black" alt="Firebase RTDB" /></a>
  <img src="https://img.shields.io/badge/Architecture-Offline--First%20PWA-059669.svg" alt="Offline First" />
  <img src="https://img.shields.io/badge/Security-Role--Based%20RBAC-blue.svg" alt="RBAC" />
</p>

---

## 📸 Executive Application Overview

The **Smart Goat Management System (SGMS)** is an all-in-one digital livestock operating platform crafted specifically for caprine agriculture. Whether managing meat goats (*Boer, Kalahari Red, Galla*), dairy herds (*Saanen, Toggenburg, Alpine*), or high-value stud breeding stock, SGMS replaces fragmented paper notebooks with real-time biometric tracking, automated reproductive lifecycle schedules, biosecurity quarantine controls, feed supply chain monitoring, and audit-ready financial ledgers.

<p align="center">
  <img src="images/app.png" alt="Smart Goat Management System Dashboard Preview" width="100%" style="border-radius: 14px; border: 1px solid #e2e8f0; box-shadow: 0 10px 30px rgba(0,0,0,0.15);" />
</p>

---

## 📖 Table of Contents

- [🐐 Smart Goat Management System (SGMS)](#-smart-goat-management-system-sgms)
  - [📸 Executive Application Overview](#-executive-application-overview)
  - [📖 Table of Contents](#-table-of-contents)
  - [🌟 Mission \& The Modern Livestock Challenge](#-mission--the-modern-livestock-challenge)
  - [🏗️ System Architecture \& Dual-Layer Sync](#️-system-architecture--dual-layer-sync)
  - [👥 Actors, Personas \& Daily SGMS Tools](#-actors-personas--daily-sgms-tools)
  - [🛡️ Enterprise Security \& Role-Based Protection (RBAC)](#️-enterprise-security--role-based-protection-rbac)
    - [The Safeguard Principle: Restock-Only Permissions for Non-Owners](#the-safeguard-principle-restock-only-permissions-for-non-owners)
  - [🔬 Detailed Visual Walkthrough of Core Modules](#-detailed-visual-walkthrough-of-core-modules)
    - [1. Executive Farm Summary \& Dashboard](#1-executive-farm-summary--dashboard)
    - [2. Herd Records \& Livestock Registry](#2-herd-records--livestock-registry)
    - [3. The 4-Stage Scientific Breeding Lifecycle](#3-the-4-stage-scientific-breeding-lifecycle)
    - [4. Health Care, Treatments \& 14-Day Biosecurity Quarantine](#4-health-care-treatments--14-day-biosecurity-quarantine)
    - [5. Inventory Management, Machinery \& Supply Chain](#5-inventory-management-machinery--supply-chain)
    - [6. Daily Operations, Tasks \& Farm Calendar](#6-daily-operations-tasks--farm-calendar)
    - [7. Financial Ledger, Invoicing \& Farm Census Reports](#7-financial-ledger-invoicing--farm-census-reports)
    - [8. Farm Profile \& User Management](#8-farm-profile--user-management)
  - [💻 Step-by-Step Installation \& Local Setup Guide](#-step-by-step-installation--local-setup-guide)
    - [Prerequisites](#prerequisites)
    - [1. Clone \& Install Dependencies](#1-clone--install-dependencies)
    - [2. Environment Configuration](#2-environment-configuration)
    - [3. Run the Development Server](#3-run-the-development-server)
    - [4. Building for Production](#4-building-for-production)
    - [5. Installing as a PWA in the Barn](#5-installing-as-a-pwa-in-the-barn)
  - [📁 Project Directory Structure](#-project-directory-structure)
  - [📊 Core Data Models](#-core-data-models)
  - [🤝 Credits \& Author](#-credits--author)

---

## 🌟 Mission & The Modern Livestock Challenge

Traditional goat farming operations suffer from critical vulnerabilities that undermine animal welfare, operational profits, and genetic quality:

* **Fragmented Paper Notebooks**: Lost genealogical lines, missed vaccination boosters, and unrecorded kidding birthweights.
* **Accidental Inbreeding**: Pairing closely related bucks and does causes genetic depression, lethal birth defects, and stunted offspring growth.
* **Biosecurity Lapses**: Introducing unquarantined animals exposes the entire herd to contagious caprine pleuropneumonia (CCPP), Caseous Lymphadenitis (CL), Orf, or Caprine Arthritis Encephalitis (CAE).
* **Antibiotic Residues**: Milking or slaughtering animals before medication withdrawal dates expire risks consumer health and violates food safety regulations.
* **Unauthorized Record Deletions**: Uncontrolled employee access can lead to accidental deletion of valuable livestock, capital machinery, or farm profiles.

SGMS solves each problem through **strict automated business logic**, **live status synchronization**, **role-based deletion guards**, **interactive genealogical trees**, and **dual-layer offline-first persistence**.

---

## 🏗️ System Architecture & Dual-Layer Sync

SGMS features a zero-latency, resilient hybrid architecture designed for remote rural pastures and high-connectivity offices alike:

<p align="center">
  <img src="images/architecture-diagram.svg" alt="SGMS Architecture Diagram" width="100%" style="border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.2);" />
</p>

1. **Presentation & Interaction Layer**: Fast, modular React 18 single-page application built on Vite and styled with Tailwind CSS 4. Responsive across smartphones, tablets, rugged barn devices, and desktop computers.
2. **Central State Machine (`FarmContext.tsx`)**: Unified dispatcher coordinating in-memory state, field-level validations, biometric calculations, automated lifecycle transitions, and role enforcement.
3. **Local Storage & IndexedDB Mirror**: All records are instantly saved locally upon entry. Farm workers can walk into remote pens with zero cellular connection and continue logging checkups, milk yields, and kid weights without interruption.
4. **Google Firebase Realtime Database Sync**: As soon as internet connectivity is detected, atomic multi-path updates push records to cloud nodes (`records/`, `users/{uid}/records/`, `staff_accounts/`), keeping all farm phones and computers synchronized in real time.
5. **Deletion Tombstone Tracking**: When records are legitimately deleted by the Farm Owner, unique tombstone identifiers prevent deleted items from being erroneously revived during cloud sync passes.

---

## 👥 Actors, Personas & Daily SGMS Tools

SGMS aligns with real-world farm organizational structures:

| Actor / Persona | Operational Focus | Core Responsibilities | Key SGMS Modules Used |
| :--- | :--- | :--- | :--- |
| **👑 Farm Owner / Admin**<br>*(e.g., Lula)* | **Executive Strategy & Capital** | • Herd valuation and enterprise balance sheet<br>• Farm profile, land configuration, and branding logo<br>• User management, staff logins, and access roles<br>• Authorizing all asset modifications and deletions | • Executive Dashboard<br>• Financial Cash Flow Ledger<br>• User Management Hub<br>• Farm Profile Settings<br>• Audit Census PDF/Excel Export |
| **📋 Farm Manager** | **Daily Operations & Supervision** | • Herd headcounts, pen assignments, and task scheduling<br>• Monitoring low-stock feed and supply thresholds<br>• Registering new livestock and health records<br>• Restocking warehouse feeds and medications | • Daily Tasks Hub<br>• Herd Registry & Quick Add<br>• Feed & Supply Restock Module<br>• Quarantine Protocol Monitor |
| **🧬 Breeding Specialist** | **Genetics & Reproduction** | • Doe pre-breeding flushing and buck conditioning<br>• Mating pair planning with inbreeding risk checks<br>• 150-day gestation countdown and milestone alerts<br>• Recording kidding deliveries and pedigree lineage | • 4-Stage Breeding Lifecycle Hub<br>• Inbreeding Co-efficient Checker<br>• Record Kidding Modal<br>• Multi-Generational Pedigree Tree |
| **🩺 Attending Veterinarian** | **Biosecurity & Herd Health** | • Diagnosing illnesses and administering treatments<br>• Enforcing meat and milk withdrawal periods<br>• Clearing 14-day biosecurity quarantine periods<br>• Administering pre-kidding CD/T vaccine boosters | • Health & Clinical Care Ledger<br>• Drug Withdrawal Timer & Countdown<br>• 14-Day Quarantine Isolation Hub<br>• Mortality & Necropsy Tracker |
| **🥛 Milking & Nursery Attendant** | **Dairy Production & Kid Rearing** | • Morning and evening milk yield logging<br>• Kid weigh-ins from birth to weaning<br>• Calculating Average Daily Gain (ADG) trajectories<br>• Managing creep feeding and colostrum intake | • Daily Milk Yield Module<br>• Kid Growth Tracker & ADG Curves<br>• Kid Nursery Widget<br>• Growth Benchmark Graph |

---

## 🛡️ Enterprise Security & Role-Based Protection (RBAC)

<p align="center">
  <img src="images/role-security-hierarchy.svg" alt="SGMS Role-Based Security Architecture" width="100%" style="border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.2);" />
</p>

### The Safeguard Principle: Restock-Only Permissions for Non-Owners
To prevent accidental or malicious destruction of farm assets without the owner's knowledge and consent, SGMS enforces strict role boundaries:

1. **👑 Farm Owner / Administrator**:
   - **Full Database Authority**: Can edit, save, and delete any record on the farm.
   - **Farm Profile Management**: Can edit farm details (name, owner, acreage, primary breed, contact information, bio, founded year, and custom logo). All changes immediately commit to the cloud database.
   - **User Management**: Can create staff login accounts, change passwords, adjust privilege scopes, switch roles, and delete accounts.
   - **Permanent Asset Deletion**: Only the Owner can delete livestock records, machinery, equipment, past health logs, mortality entries, sales, and expenses.

2. **📋 Farm Managers & 🧤 Farm Staff Attendants**:
   - **Add-Only Authority**: Can add new livestock, record mating pairs, record kidding deliveries, log healthcare checkups, register new sales/expenses, and add farm tasks.
   - **Restock-Only Inventory Access**: Can record incoming feed deliveries, restock medications, harvest fodder, and issue daily feed rations.
   - **Anti-Tamper Lock**: **Managers and Staff CANNOT edit item specifications or delete any farm property**. Edit and delete buttons are automatically removed from their interface, and backend context guards reject unauthorized mutation attempts with informative error messages.

---

## 🔬 Detailed Visual Walkthrough of Core Modules

### 1. Executive Farm Summary & Dashboard

<p align="center">
  <img src="images/dashboard.jpg" alt="Executive Dashboard" width="100%" style="border-radius: 10px; max-width: 800px; box-shadow: 0 4px 15px rgba(0,0,0,0.15);" />
</p>

The executive dashboard gives farm leadership an instant 360-degree pulse of farm operations:

* **Live Stock Card**: Displays the current remaining herd headcount (`31 remaining on herd`), categorized into Active does, breeding bucks, and newborn kids. Clicking navigates directly to the Herd Registry.
* **Active Pregnancy Card**: Displays the exact number of active confirmed pregnancies (`1`), while the bottom metric highlights **does currently undergoing pre-breeding flushing** (`"0 does in flushing"`), complete with a direct shortcut link to the **Doe Flushing** tab.
* **Herd Health Metric**: Real-time count of animals under treatment, in biosecurity quarantine, or deceased.
* **Financial Net Balance**: Net profit balance (`Ksh 25,500`), summarizing total sales revenue versus operational feed and medical expenditures.
* **Interactive Weight Trends Chart**: 6-month historical graph tracking herd biomass growth rate, mature doe/buck average weights, and kid post-weaning trajectories.

---

### 2. Herd Records & Livestock Registry

<p align="center">
  <img src="images/records.jpg" alt="Herd Records and Registry" width="100%" style="border-radius: 10px; max-width: 800px; box-shadow: 0 4px 15px rgba(0,0,0,0.15);" />
</p>

* **Universal Ear Tag Index**: Search and filter goats instantly by Ear Tag (e.g., `BK-004`), name, breed, or gender.
* **Instant Filter Chips**: Fast toggle between *All Registered*, *Remaining*, *Active*, *Quarantine*, *Sold*, *Deceased*, *Healthy*, and *Under Treatment*.
* **Comprehensive Animal Dossier**: Track ear tag, name, breed, gender, date of birth, current liveweight, horn status, pen location, physical evaluation score, and genealogical tags.
* **Interactive Multi-Generational Pedigree**: View parents (Sire & Dam) and grandparents with built-in inbreeding risk detection.
* **Bulk Excel Import & Export**: One-click import from spreadsheets (`.xlsx`) to onboard hundreds of goats in seconds, alongside clean PDF livestock ledger generation.

---

### 3. The 4-Stage Scientific Breeding Lifecycle

<p align="center">
  <img src="images/breeding-lifecycle-workflow.svg" alt="Breeding Lifecycle Workflow" width="100%" style="border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.2);" />
</p>

<p align="center">
  <img src="images/breeding.jpg" alt="Breeding Management View" width="100%" style="border-radius: 10px; max-width: 800px; box-shadow: 0 4px 15px rgba(0,0,0,0.15);" />
</p>

SGMS structures caprine reproduction into four biological phases:

1. **Stage 1: Pre-Breeding Doe Flushing & Buck Conditioning**
   - Track 14–21 day high-energy nutritional flushing programs.
   - Monitors target body condition scores (BCS 3.0–3.5) to maximize ovulation rate, conception success, and twin kidding frequency.
   - Buck mineral and protein supplementation logs ensure maximum sperm motility and stamina.

2. **Stage 2: Mating Pairing & Inbreeding Safeguard**
   - Log mating method: *Natural Pasture Mating*, *Hand Mating*, or *Artificial Insemination (AI)*.
   - Cross-references Sire and Dam lineage to alert herdsmen against close inbreeding (parent-offspring or sibling crosses).
   - Conception status lifecycle: `Pending` $\rightarrow$ `Suspected` $\rightarrow$ `Confirmed` $\rightarrow$ `Failed`.
   - Confirming pregnancy automatically switches the doe's herd status from **Active** to **Pregnant**.

3. **Stage 3: 150-Day Gestation Milestone Tracker**
   - Real-time countdown to anticipated delivery date based on standard 150-day caprine gestation.
   - **Day 45–60**: Veterinary ultrasound confirmation reminder.
   - **Day 120**: Mandatory CD/T (Clostridium perfringens Types C & D + Tetanus) booster reminder to pass maternal immunity through colostrum.
   - **Day 145**: Kidding pen disinfection, bedding, and emergency kidding kit checklist.

4. **Stage 4: Kidding Delivery Registration & Kid Nursery**
   - One-click **Record Birth** modal generates newborn ear tags, records birth weight, sex, and breed.
   - Automatically returns the mother doe's status from **Pregnant** to **Active**.
   - Enrolls kids into the **Kid Growth Tracker**, tracking Average Daily Gain (ADG in g/day) toward weaning targets.

---

### 4. Health Care, Treatments & 14-Day Biosecurity Quarantine

<p align="center">
  <img src="images/health.jpg" alt="Health Care and Quarantine" width="100%" style="border-radius: 10px; max-width: 800px; box-shadow: 0 4px 15px rgba(0,0,0,0.15);" />
</p>

* **Clinical Ledger**: Record symptoms, diagnoses, administered medications, dosage volume, route of administration, and attending veterinarian name.
* **Antibiotic Withdrawal Countdown**: Computes safe slaughter and milking dates based on medication withdrawal periods, displaying high-visibility warning badges.
* **14-Day Biosecurity Quarantine Protocol**:
  - Isolate sick animals or new arrivals into designated quarantine pens.
  - Active countdown timer tracks required clinical observation days.
  - Veterinary clearance workflow verifies zero contagious symptoms before releasing animals back into the active herd.
* **Deceased & Mortality Registry**: Log exact cause of death, necropsy examiner notes, and age at death for disease pattern auditing.

---

### 5. Inventory Management, Machinery & Supply Chain

<p align="center">
  <img src="images/inventory.jpg" alt="Inventory and Supplies" width="100%" style="border-radius: 10px; max-width: 800px; box-shadow: 0 4px 15px rgba(0,0,0,0.15);" />
</p>

* **Stock Overview Dashboard**: High-level valuation of total farm inventory assets across 5 distinct categories:
  - **Feeds & Concentrates**: Purchased commercial feeds, dairy meal, mineral salts, and bran.
  - **Machinery & Tools**: Tractors, chaff cutters, milking machines, and generators, complete with maintenance schedules.
  - **Farm Inputs**: Crop seeds, pasture fertilizers, and fencing supplies.
  - **Fodder & Forage Plots**: On-farm planted acreage (*Super Napier, Lucerne, Rhodes grass, Silage*), harvest yield records, and daily feeding logs.
  - **Veterinary Pharmacy**: Vaccines, dewormers, antibiotics, and antiseptics with batch numbers and expiration dates.
* **Restock & Issue Workflows**: Anyone on staff can log restocked quantities or consumed rations. Whenever feed is restocked at a given price per unit, an expense ledger entry is automatically generated.
* **Stock Movements Audit Trail**: Immutable ledger tracking who moved, issued, or received items across farm warehouses.

---

### 6. Daily Operations, Tasks & Farm Calendar

<p align="center">
  <img src="images/tasks.jpg" alt="Daily Farm Tasks" width="100%" style="border-radius: 10px; max-width: 800px; box-shadow: 0 4px 15px rgba(0,0,0,0.15);" />
</p>

* **Daily Task Checklist**: Morning routine, afternoon feeding, pen cleaning, and night security routines.
* **Automated Veterinary & Gestation Scheduling**: Tasks generated automatically by gestation milestones (e.g., *"Vaccinate Doe #BK-004 with CD/T booster"*).
* **Staff Task Assignment**: Assign chores to specific team members with priority levels (*High, Medium, Low*) and due dates.

---

### 7. Financial Ledger, Invoicing & Farm Census Reports

<p align="center">
  <img src="images/reports.jpg" alt="Reports and Financials" width="100%" style="border-radius: 10px; max-width: 800px; box-shadow: 0 4px 15px rgba(0,0,0,0.15);" />
</p>

* **Cash Flow & Profitability**: Track livestock sales revenues against feed purchases, veterinary bills, labor, and capital repairs.
* **Sales Contract & Receipt Generator**: Records goat tag, buyer name, contact details, sale price, and generates professional printable sales slips.
* **Official Farm Census & Audit Reports**: One-click generation of comprehensive herd health, census, and breeding activity reports exportable as printable PDFs or Excel spreadsheets.

---

### 8. Farm Profile & User Management

<p align="center">
  <img src="images/profile.jpg" alt="Farm Profile and User Management" width="100%" style="border-radius: 10px; max-width: 800px; box-shadow: 0 4px 15px rgba(0,0,0,0.15);" />
</p>

* **Farm Identity & Profile**: Configure Farm Name, Owner Name, Geographic Location, Country, County, Acreage, Primary Breeds, Grazing System, and Custom Farm Logo. All modifications immediately update the live app header, PDF reports, and cloud database.
* **User Accounts & Privileges**: Add, edit, or delete farm workers, assign user roles (*Owner, Manager, Staff*), generate temporary passwords, and copy printable login credential slips.

---

## 💻 Step-by-Step Installation & Local Setup Guide

Follow these steps to run SGMS on your local workstation or server.

### Prerequisites
* **Node.js**: Version 18.0.0 or higher ([Download Node.js](https://nodejs.org/))
* **Package Manager**: `npm` (bundled with Node) or `bun` / `pnpm`
* **Modern Web Browser**: Google Chrome, Mozilla Firefox, Microsoft Edge, or Safari with PWA support

### 1. Clone & Install Dependencies
```bash
# Clone the repository
git clone https://github.com/your-username/smart-goat-manager.git

# Navigate into the project directory
cd smart-goat-manager

# Install all npm dependencies
npm install
```

### 2. Environment Configuration
Create a `.env` file in the root directory (based on `.env.example`):
```bash
cp .env.example .env
```
Ensure your Firebase configuration variables are provided (or use the built-in default project configuration for rapid local development):
```env
VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=lula-farm.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://lula-farm-default-rtdb.firebaseio.com
VITE_FIREBASE_PROJECT_ID=lula-farm
VITE_FIREBASE_STORAGE_BUCKET=lula-farm.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### 3. Run the Development Server
```bash
npm run dev
```
Open your browser and navigate to:
```
http://localhost:3000
```

### 4. Building for Production
To generate an optimized, minified production build:
```bash
# Typecheck and compile the production bundle
npm run build

# Preview the production build locally
npm run preview
```

### 5. Installing as a PWA in the Barn
SGMS includes an offline-ready service worker (`sw.js`) and Web App Manifest (`manifest.json`):
1. Open the application in Google Chrome or Edge on your mobile phone or tablet.
2. Click the **Install** icon in the browser address bar (or select **"Add to Home screen"** in the mobile menu).
3. SGMS will run in full-screen standalone app mode with complete offline caching, enabling immediate data entry deep inside barn pens without internet connectivity.

---

## 📁 Project Directory Structure

```
smart-goat-manager/
├── images/                           # Visual documentation, screenshots & architecture SVGs
│   ├── app.png                       # High-resolution application preview
│   ├── architecture-diagram.svg      # Resilient dual-layer system architecture
│   ├── breeding-lifecycle-workflow.svg # 4-stage scientific reproduction workflow
│   ├── role-security-hierarchy.svg   # 3-tier RBAC security and restock-only rules
│   ├── dashboard.jpg                 # Dashboard & vital KPIs preview
│   ├── records.jpg                   # Livestock registry preview
│   ├── breeding.jpg                  # Breeding & gestation hub preview
│   ├── health.jpg                    # Health, medical & quarantine preview
│   ├── inventory.jpg                 # Inventory, feeds & machinery preview
│   ├── tasks.jpg                     # Daily operations & calendar preview
│   ├── reports.jpg                   # Financial ledger & reports preview
│   └── profile.jpg                   # Farm profile & user management preview
├── public/                           # Static assets, PWA icons & manifest
│   ├── manifest.json                 # Progressive Web App manifest
│   ├── sw.js                         # Service worker for offline caching
│   ├── pwa-192x192.png               # Mobile app launcher icon
│   └── pwa-512x512.png               # High-res PWA icon
├── src/
│   ├── assets/                       # Embedded application graphics & logo
│   ├── components/                   # Reusable UI component library (modals, forms, widgets)
│   │   ├── inventory/                # Farm inputs, machinery & stock movement tabs
│   │   ├── DashboardSummaryCard.tsx  # Executive 4-metric KPI summary panels
│   │   ├── GoatRecordsTableTemplate.tsx # Universal herd data grid with action menus
│   │   ├── RecordKiddingModal.tsx    # Newborn kid registration & delivery workflow
│   │   ├── PedigreeTreeModal.tsx     # Interactive genealogical family tree
│   │   ├── WeightTrendsChart.tsx     # Recharts liveweight biomass growth curve
│   │   └── FinancialTrackingModule.tsx # Cash flow ledger, sales & expense tables
│   ├── context/                      # Global state management & real-time sync
│   │   ├── FarmContext.tsx           # Central store, business logic & Firebase RTDB sync
│   │   ├── ToastContext.tsx          # Real-time field notification toasts
│   │   ├── ThemeContext.tsx          # Dark / Light mode preference manager
│   │   └── UnitsContext.tsx          # Currency (Ksh, USD, EUR) & Weight (kg, lbs)
│   ├── lib/                          # Backend & Cloud Infrastructure
│   │   └── firebase.ts               # Firebase App, Authentication & Realtime Database config
│   ├── pages/                        # Primary role-based application views
│   │   ├── DashboardView.tsx         # Executive farm dashboard & alerts
│   │   ├── RecordsView.tsx           # Herd registry & animal dossiers
│   │   ├── BreedingEstimatorView.tsx # 4-stage breeding lifecycle manager
│   │   ├── HealthCareView.tsx        # Healthcare, withdrawals & 14-day quarantine
│   │   ├── FeedSupplyView.tsx        # Feeds, fodder plots, machinery & movements
│   │   ├── TasksView.tsx             # Daily task checklists & schedule calendar
│   │   ├── ReportsView.tsx           # Census reports & PDF export engine
│   │   ├── ProfileView.tsx           # Farm profile, acreage & logo customizer
│   │   ├── UserManagementView.tsx    # Staff credentials, roles & permissions
│   │   ├── VetFrontlineView.tsx      # Specialized veterinarian frontline workstation
│   │   └── StaffFrontlineView.tsx    # Mobile barn staff daily operations workstation
│   ├── utils/                        # Business calculations, audio chimes & export tools
│   ├── types.ts                      # Strict TypeScript domain interfaces
│   ├── App.tsx                       # Root view router, push notifications & auth state
│   ├── main.tsx                      # Vite React entrypoint
│   └── index.css                     # Tailwind CSS global design system
├── metadata.json                     # AI Studio application metadata
├── package.json                      # Dependencies and npm scripts
├── tsconfig.json                     # TypeScript compiler configuration
└── vite.config.ts                    # Vite build tool configuration
```

---

## 📊 Core Data Models

SGMS is built upon strongly typed TypeScript domain models:

```typescript
// Core Livestock Record
export interface GoatRecord {
  id: string;
  tag_number: string;              // Unique ear tag identifier (e.g. BK-004)
  name?: string;
  breed: string;                   // Boer, Dairy, Galla, Indigenous, etc.
  gender: 'Male' | 'Female';
  status: 'Active' | 'Pregnant' | 'Quarantine' | 'Sold' | 'Dead';
  dob: string;
  weight_kg: number;
  sire_tag?: string;               // Father's ear tag for pedigree trees
  dam_tag?: string;                // Mother's ear tag for pedigree trees
  quarantine_start_date?: string;  // 14-day biosecurity countdown
  health_status?: 'Healthy' | 'Sick' | 'Under Treatment' | 'Critical';
}

// 4-Stage Breeding Record
export interface BreedingRecord {
  id: string;
  female_id: string;               // Dam ear tag
  male_id: string;                 // Sire ear tag
  breeding_date: string;
  conception_status?: 'Pending' | 'Suspected' | 'Confirmed' | 'Failed';
  status: 'In Progress' | 'Delivered' | 'Failed';
  expected_kidding_date: string;   // 150-day gestation estimate
  actual_birth_date?: string;
  kids_born?: number;
  kid_tags?: string[];
}

// User & Role Access Record
export interface WorkerRecord {
  id: string;
  full_name: string;
  username: string;
  email: string;
  password?: string;
  role: 'Owner' | 'Manager' | 'Staff';
  permissions: string[];
}
```

---

## 🤝 Credits & Author

* **Enterprise Application**: Lula Farm Precision Caprine Agriculture
* **Lead System Architect & Developer**: **Blasio Odhiambo**
* **Technical Inquiries**: `ochiengblasio@gmail.com`
* **License**: MIT License — open for modern commercial and stud livestock farming innovations worldwide.

---

<p align="center">
  <sub>Smart Goat Management System (SGMS) • Engineered for resilient livestock management, biosecurity compliance, and sustainable genetic excellence.</sub>
</p>

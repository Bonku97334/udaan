# Udaan — Discipline Lifts Dreams

A personal, single-user life-management Progressive Web App (PWA) hosted free on **GitHub Pages** and backed by **Google Sheets** via **Google Apps Script**.

## Step-by-Step Setup Guide

### 1. Create the Google Sheet & Apps Script Backend
1. Go to [sheets.google.com](https://sheets.google.com) and create a new blank spreadsheet named **Udaan Database**.
2. In the top menu, click **Extensions > Apps Script**.
3. Delete any default code inside `Code.gs`.
4. Open `apps-script/Code.gs` from this repository, copy the entire code, and paste it into `Code.gs`.
5. Click the **Save** icon (`Ctrl+S`).
6. In the top toolbar dropdown (next to *Debug*), choose **`setup`** and click **Run**.
7. Approve Google permissions when prompted. This creates all 11 database tabs and enables automatic Google Calendar backup.

### 2. Deploy the Apps Script Web App
1. Click **Deploy > New deployment** at the top right of Apps Script.
2. Click the gear icon next to *Select type* and select **Web app**.
3. Set **Execute as** to **Me** and **Who has access** to **Anyone**.
4. Click **Deploy** and copy the Web App URL (ends with `/exec`).

### 3. First Launch & PIN Setup
1. Open your GitHub Pages link (`https://bonku97334.github.io/udaan/`).
2. Paste your **Google Apps Script Web App URL** and tap **Connect & Continue**.
3. Enter any **4-digit PIN** on the keypad to set your personal PIN and unlock the Dashboard.
4. *(Forgot PIN later?)* Open your Google Sheet's **`Config`** tab, type a new 4-digit number into the `PIN` row, and unlock with that PIN.

### 4. Install on Your Android Home Screen
1. Open `https://bonku97334.github.io/udaan/` in **Google Chrome** on Android.
2. Tap the **three-dot menu (`⋮`)** at the top right > **Add to Home screen** (or **Install app**).

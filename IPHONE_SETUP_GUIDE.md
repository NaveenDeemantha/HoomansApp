# HOOMANS Expense Tracker — Complete iPhone Setup Guide

Everything runs **100% offline on your iPhone** using **Scriptable + Apple Shortcuts + local/iCloud JSON storage**.
No servers, no subscriptions, and **\$0 Apple Developer fee**.

---

## What You Need Before Starting
- Your **iPhone** (iOS 16+ / iOS 27)
- The deployment package built on Windows: **`HoomansExpenseTracker_iPhone.zip`**
- Two free Apple / App Store apps on your iPhone:
  1. **Scriptable** (free from the App Store)
  2. **Shortcuts** (already pre-installed by Apple on every iPhone)

---

## Step 1 — Install Scriptable & Create Its Folder
1. Open the **App Store** on your iPhone, search for **Scriptable** (by Simon Støvring), and install it.
2. Open **Scriptable** once so iOS automatically creates the `Scriptable` folder inside your iPhone's **Files** app.
3. Allow **Notifications** if Scriptable asks (you can also enable this anytime in **iPhone Settings → Notifications → Scriptable**).
4. Close Scriptable.

---

## Step 2 — Copy the App Files from Windows to Your iPhone
1. Transfer **`HoomansExpenseTracker_iPhone.zip`** from your Windows PC to your iPhone using any method you like:
   - **iCloud.com** (browser on Windows → iCloud Drive → upload the ZIP)
   - **Google Drive / OneDrive / Telegram / WhatsApp / Email** (save the ZIP to iPhone **Files**)
   - **USB cable** via iTunes / Apple Devices app
2. On your iPhone, open the **Files** app and tap **`HoomansExpenseTracker_iPhone.zip`** once to unzip it.
3. Open the unzipped folder. You will see:
   - 6 script files:
     - `ExpenseTracker.js` *(main app)*
     - `ExpenseTracker_Widget.js` *(Home Screen widget)*
     - `ExpenseTracker_ParseSMS.js` *(automatic bank SMS parser)*
     - `ExpenseTracker_DailyDigest.js` *(daily reminders & pace notification)*
     - `ExpenseTracker_QuickAdd.js` *(2-second manual popup)*
     - `ExpenseTracker_VoiceLog.js` *(Siri voice logging)*
   - 1 folder:
     - `ExpenseTracker/` *(contains `ui/app.html`, `lib/`, and `assets/`)*
4. Tap **`•••` (top right) → Select → Select All**, then tap **Move** (folder icon at bottom).
5. Navigate to **`iCloud Drive → Scriptable`** *(or `On My iPhone → Scriptable` if iCloud Drive is turned off)* and tap **Move / Copy**.

### Verify the Exact Folder Structure
Inside `iCloud Drive → Scriptable`, it **must** look exactly like this (not nested inside an extra subfolder):

```text
Scriptable/
├── ExpenseTracker.js
├── ExpenseTracker_Widget.js
├── ExpenseTracker_ParseSMS.js
├── ExpenseTracker_DailyDigest.js
├── ExpenseTracker_QuickAdd.js
├── ExpenseTracker_VoiceLog.js
└── ExpenseTracker/
    ├── assets/
    │   ├── app-icon-black.png
    │   ├── app-icon-white.png
    │   ├── favicon-180.png
    │   ├── logo-full-dark.png
    │   ├── logo-full-light.png
    │   ├── logo-mark-dark.png
    │   └── logo-mark-light.png
    ├── lib/
    │   ├── brand_assets.js
    │   ├── parser.js
    │   └── storage.js
    └── ui/
        └── app.html
```

---

## Step 3 — First Launch & Initial Configuration
1. Open **Scriptable** on your iPhone. You should now see **ExpenseTracker** in the script list.
2. Tap **ExpenseTracker** to launch the app.
3. Complete the **Quick Setup** screen:
   - **Currency:** `LKR` (default)
   - **Monthly Income:** Your salary (e.g., `280,000.00`)
   - **Savings Goal:** Amount to lock away first (e.g., `60,000.00`) — the app guides your daily spending from the remaining **Spendable Budget** so you never accidentally spend your savings.
   - **Salary / Payday:** e.g., `25` (tracks cycles from the 25th to the 24th of next month).
   - **Credit Card:** Keep ON if you use a credit card (enter Limit, Current Outstanding, Card Name, Last 4 Digits, Due Day), or turn OFF to hide all Credit Card sections cleanly across the entire app.
4. Tap **Save & Open**.
5. Anytime later, open the **Setup** tab (4 clean sub-tabs: **Budget | Alerts | Display | Data**) to adjust Theme (`Light / Dark / System`), **Content Visible Size**, Alerts, or Cycle Dates.

---

## Step 4 — Put HOOMANS on Your Home Screen (With Custom Icon & Name)

You have **two great options** (you can use both!):

### Option A — Home Screen Widget *(Fastest, Zero Shortcuts Bounce!)*
Tapping the widget opens straight into **HOOMANS** without bouncing through the Shortcuts app AND shows your live Spendable Remaining, progress bar, and Credit Card balance right on your Home Screen.

1. Long-press an empty space on your iPhone Home Screen until icons jiggle, then tap **`+` (Edit → Add Widget)** at the top left.
2. Search for **Scriptable**, choose **Small** or **Medium**, and tap **Add Widget**.
3. Tap the new widget (while still jiggling, or long-press → **Edit Widget**):
   - **Script:** `ExpenseTracker_Widget`
   - **When Interacting:** `Run Script` *(or `Open URL` — the widget automatically launches `ExpenseTracker`)*
4. Tap outside to finish. The widget automatically matches your Light or Dark theme.

### Option B — Custom App Icon on Your Home Screen
First, save the HOOMANS icon to your Photos:
1. Open **Files → iCloud Drive → Scriptable → ExpenseTracker → assets**.
2. Open **`app-icon-black.png`** *(or `app-icon-white.png`)*, tap **Share → Save Image**.

Now create the Home Screen icon:
1. Open **Scriptable**, tap the **`•••`** button on **ExpenseTracker** to open the editor.
2. Tap the **Settings sliders icon** (bottom-left) → **Add to Home Screen**.
   - *(Alternative via Apple Shortcuts: open **Shortcuts** → tap **`+`** → search **Scriptable** → choose **Run Script** → tap `Script` and pick **ExpenseTracker** → tap the down arrow next to the shortcut name at top → **Rename** to `HOOMANS` → tap the arrow again → **Add to Home Screen**.)*
3. On the **Add to Home Screen** preview screen:
   - Tap the **Name** field and type **`HOOMANS`** *(make sure to tap directly on the text box next to the icon — clear the old name first)*.
   - Tap the **Icon** thumbnail → **Choose Photo** → select the saved **HOOMANS** logo image.
4. Tap **Add** (top right).

> **Tip to remove the blue Shortcuts status indicator:** If you used a Shortcut to launch the app and want zero banner/indicator, inside the Shortcut's **Run Script** action tap the `>` arrow and turn **Show When Run** = **OFF**. Note: because iOS routes custom Shortcut icons through the Shortcuts app briefly, **Option A (the Home Screen Widget)** is the only way on iOS to launch Scriptable directly with zero Shortcuts hop.

---

## Step 5 — Automatic Bank & Credit Card SMS Tracking
This lets your iPhone automatically parse incoming bank/card SMS messages in the background, log expenses/credits, and send you an alert with your updated safe daily spend.

1. Open the **Shortcuts** app → tap the **Automation** tab (bottom center).
2. Tap **`+`** (top right) → select **Message**.
3. Configure the trigger:
   - **Message Contains:** Type `LKR` *(recommended — catches Sampath, ComBank, HNB, BOC, People's Bank, NTB/FriMi, Seylan, NDB, DFCC automatically! If your bank uses `Rs.` instead of `LKR`, create a second identical automation with `Message Contains: Rs.`)*.
     - *(Or leave Message Contains blank and select specific **Sender** IDs if you prefer).*
   - Select **Run Immediately** *(important — do NOT pick "Run After Confirmation")*.
   - Turn **Notify When Run** = **OFF** *(Scriptable sends its own smart balance notification instead)*.
4. Tap **Next** → tap **New Blank Automation**.
5. **Action 1 — Convert Message to Plain Text *(CRITICAL on iOS!)***:
   - Search for **`Get Text from Input`** and add it.
   - Tap the input slot inside `Get Text from Input` and choose **`Shortcut Input`**.
   - *(Why? Without this step, iOS Shortcuts sometimes passes an empty Message wrapper object to Scriptable instead of the actual SMS text!)*
6. **Action 2 — Run the HOOMANS SMS Parser**:
   - Search for **Scriptable** and add **Run Script**.
   - Tap **Script** and choose **`ExpenseTracker_ParseSMS`**.
   - Tap the small **`>`** arrow inside the Run Script box to expand its options:
     - **Texts:** Tap → select **`Text`** *(the output from Action 1)*
     - **Parameter:** Tap → select **`Text`** *(the output from Action 1)*
     - **Run In App:** Turn **OFF** *(critical so it runs silently in the background!)*
7. Tap **Done**.

### Verify & Debug SMS Sync Anytime Inside HOOMANS
- **Auto-Sync on App Return:** Whenever you return to HOOMANS after receiving an SMS, it automatically flushes both iCloud & Local inboxes and displays any newly synced SMS immediately.
- **Live SMS Sync Log:** Open **HOOMANS → Setup → Data → SMS Parser Lab (LKR)** and tap **Sync SMS Now**.
  - You will see your **Storage Mode (`iCloud` or `Local`)** and the **Recent Incoming SMS Log** showing every SMS Shortcuts sent to Scriptable along with its exact status (`logged`, `duplicate`, `ignored`, `empty_input`, or `error`).
  - Tap any logged SMS entry to load it directly into the parser test box and verify or log it manually.
  - If the log says **"No SMS received via Shortcuts yet"**, your Shortcuts trigger hasn't fired yet (check `Message Contains` = `LKR` / `Rs.` and `Run Immediately`). If it says **`empty_input`**, make sure Action 1 (`Get Text from Shortcut Input`) is added before `Run Script`!

---

## Step 6 — Daily Reminders & Pace Check-In *(Optional, Recommended)*
Fires automatic iOS notifications for upcoming Credit Card due dates, Koko / 12-month installments, recurring bills, 14-day Pawning maturity alerts, custom reminders, and your daily budget pace.

1. Open **Shortcuts → Automation → `+` → Time of Day**.
2. Pick your preferred time *(e.g., **8:30 PM** or **9:00 AM**)*, set **Repeat** to **Daily**, and select **Run Immediately**.
3. Tap **Next → New Blank Automation**.
4. Add **Scriptable → Run Script**:
   - **Script:** `ExpenseTracker_DailyDigest`
   - Expand `>` → **Run In App:** **OFF**
5. Tap **Done**.

> **Note on Notification Icon:** Because the app runs inside Scriptable (free, \$0 Apple Developer account), iOS displays Scriptable's app badge on system notifications — iOS restricts custom notification icons to signed App Store apps.

---

## Step 7 — Siri Voice Logging & 2-Second Quick Add *(Optional)*

### A. Siri Voice Log ("Hey Siri, Log Hoomans")
1. Open **Shortcuts → Shortcuts tab → `+`**.
2. Name the shortcut **`Log Hoomans`** (this becomes your Siri voice command).
3. Add 3 actions in order:
   1. **Dictate Text**
   2. **Scriptable → Run Script** → Script: `ExpenseTracker_VoiceLog`, Parameter: `Dictated Text`, `Run In App: OFF`
   3. **Speak Text** → `Shortcut Result`
4. Now just say **"Hey Siri, Log Hoomans"** and speak naturally:
   - *"2500 card lunch at Barista"* → Logs Credit Card expense
   - *"1800 cash PickMe"* → Logs Cash expense
   - *"35000 credit freelance"* → Logs Incoming Credit (adds to Spendable!)
   - *"15000 cc repay paid by sister"* → Logs Someone Else CC repayment (restores CC limit without deducting your Spendable!)

### B. 2-Second Manual Quick Add
- Create a Shortcut running **`ExpenseTracker_QuickAdd`** (you can assign it to your iPhone **Back Tap** in *Settings → Accessibility → Touch → Back Tap*, or add it to Control Center / Lock Screen) for an instant popup to log Cash, Income, CC Spend, CC Repay, or Credits in 2 seconds.

---

## Step 8 — Quick Guide to Key Features

- **3-Card Swipeable Hero Deck (Overview):**
  - **Slide 1 — Spendable Remaining:** Your safe spending balance *after* locking away Savings. Bottom 3 KPIs (`Spendable`, `Spent`, `Savings Locked`) are masked by default — tap any one to smoothly reveal/re-mask.
  - **Slide 2 — Total Balance · In Hand:** Full cash picture (`Total Income − Total Expenses = Total Balance / In Hand`, including locked savings). Also shown permanently at the top of **Ledger**.
  - **Slide 3 — Credit Card Available:** Tracks CC regular balance + held installments vs. CC limit (hidden if Credit Card tracking is turned off).
- **Early Salary / Custom Cycle Dates:**
  - Tap the **Cycle Date pill** at the top header (or **Setup → `CYCLE ›`**) if your salary arrives early (e.g., Dec 18 instead of Dec 25). Pick the start date & next regular payday (e.g., Jan 25 = 38 days) — the previous cycle closes cleanly and future cycles automatically resume your regular payday.
- **Credit Card & "Someone Else" Repayments:**
  - CC purchases track only on your Credit Card balance (never deducted from Spendable Cash until you repay the card).
  - When repaying the card (from Hero, Plans, or New Entry → `CC Repay`), pick **Income** / **Cash** (deducts your Spendable) or **Someone Else** (restores your CC limit while keeping your Spendable untouched — great for family/friend purchases!).
- **12-Month CC Installments, Koko, Loans & Pawning (`Plans` tab):**
  - **Card:** Credit Card summary, CC Repayments, and **Koko / 0% CC Hold-Limit Installments** (holds full amount on CC limit and releases monthly as repaid).
  - **Loans:** Track money **Owed to Me (Lent)** and **I Owe (Borrowed)** with partial collection/repayment history.
  - **Pawn:** Track pawned gold/articles, cycle start/end dates, live daily & monthly accrued interest, interest renewals, partial principal reductions, and full redemption.
  - **Bills:** Recurring bills & monthly category spending caps.
- **Monthly Statements & Exports (`Ledger → Statement`):**
  - Tap **Statement** in Ledger to preview your formatted HOOMANS statement and choose **Print / Save PDF** (native iOS print sheet → pinch out or Share → Save to Files as PDF), **Save HTML File**, **Export CSV**, or **Copy Text**.
  - Saved exports are stored permanently in **`Files → iCloud Drive → Scriptable → ExpenseTracker → exports/`**.

---

## Step 9 — How to Update the App Later *(Without Losing Data)*
Whenever you get an updated `HoomansExpenseTracker_iPhone.zip`:
1. Unzip the new ZIP on your iPhone.
2. Copy and **Replace** the updated script files (`ExpenseTracker*.js`) and the files inside `ExpenseTracker/ui/`, `ExpenseTracker/lib/`, and `ExpenseTracker/assets/`.
3. **NEVER delete or overwrite:**
   - `Scriptable/ExpenseTracker/settings.json` *(all your settings, income, CC, Koko, loans, pawnings & reminders)*
   - `Scriptable/ExpenseTracker/data/` *(all your saved monthly transaction JSON files)*
4. Before any major update, you can also tap **Setup → Data → Backup All Data (JSON)** for an extra one-tap safety backup.

---

## Quick Troubleshooting
| Issue | Fix |
| :--- | :--- |
| **`Scriptable` folder not showing in Files** | Open Scriptable once, create a blank test script, and save it — iOS will immediately generate the `iCloud Drive → Scriptable` folder. |
| **"Cannot find module `ExpenseTracker/lib/parser`"** | Make sure `ExpenseTracker` folder is directly inside `Scriptable/` (not `Scriptable/HoomansExpenseTracker_iPhone/ExpenseTracker/`). |
| **SMS automation didn't run automatically** | Check Shortcuts → Automation → ensure **Run Immediately** is selected and **Run In App** is **OFF** inside the Scriptable action. |
| **No notification banners showing** | Check **iPhone Settings → Notifications → Scriptable → Allow Notifications ON**, and verify **HOOMANS → Setup → Alerts → Enable Notifications** is ON, then tap **Test Alert**. |
| **Where do exported Statements / CSV / JSON files go?** | Open iPhone **Files → iCloud Drive → Scriptable → ExpenseTracker → exports/**. |

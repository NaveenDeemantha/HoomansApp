# Personal Expense Tracker for iPhone 12 (Built on Windows, \$0, Zero Servers)

A 100% private, offline-capable personal expense & credit-card tracker for your **iPhone 12** that you build and edit on **Windows**—with **no backend server**, **no \$99 Apple Developer fee**, and **no 7-day sideload expiry**.

---

## What's Inside

```text
scriptable/                              ← Copy EVERYTHING inside this folder to Scriptable on your iPhone
├── ExpenseTracker.js                    ← Main app UI (add this to Home Screen with your custom icon)
├── ExpenseTracker_ParseSMS.js           ← Silent background SMS parser (called by iOS Shortcuts)
├── ExpenseTracker_DailyDigest.js        ← Daily Reminders (CC due, Koko, Bills, Custom) + pace check-in
├── ExpenseTracker_VoiceLog.js           ← Siri Voice Quick-Log ("Hey Siri, Log Hoomans")
├── ExpenseTracker_QuickAdd.js           ← Optional 2-second quick-add prompt for manual entries
├── ExpenseTracker_Widget.js             ← Optional monochrome iPhone Home Screen widget
└── ExpenseTracker/
    ├── assets/
    │   ├── app-icon-black.png           ← 1024×1024 Black Hoomans iPhone Home Screen Icon
    │   └── app-icon-white.png           ← 1024×1024 White Hoomans iPhone Home Screen Icon
    ├── lib/
    │   ├── parser.js                    ← LKR SMS parser, Koko tracker, reminders, heatmap & voice engine
    │   ├── brand_assets.js              ← Inline Hoomans logos & favicon
    │   └── storage.js                   ← Monthly JSON storage (data/YYYY-MM.json + atomic inbox/)
    └── ui/
        └── app.html                     ← 5-page minimal monochrome UI (previews live on Windows!)
tests/
└── parser.test.js                       ← Automated unit tests (`node tests/parser.test.js`)
```

---

## Try It Right Now on Windows (Before Copying to iPhone)

1. Double-click `scriptable/ExpenseTracker/ui/app.html` to open it in Chrome or Edge (resize the window narrow or press `F12` → Toggle Device Toolbar → iPhone 12 Pro).
2. Complete the **first-time baseline screen** (Monthly Income, optional Savings Goal, Credit Card Limit, Card Last-4 digits).
3. Tap **SMS Test** in the bottom bar to try the sample bank debit, credit card spend, credit, and OTP messages—or paste your own real bank SMS!

---

## Step-by-Step Setup on Your iPhone 12

### Step 1: Install Scriptable (Free)
1. Install **Scriptable** from the iOS App Store (free).
2. Open Scriptable once and allow **Notifications** when prompted (or go to **iPhone Settings → Notifications → Scriptable → Allow Notifications**).

### Step 2: Copy the App Files from Windows to Your iPhone
Choose whichever transfer method you prefer:
- **Easiest (iCloud Drive for Windows):**
  1. Open `iCloud Drive\Scriptable\` on your Windows PC.
  2. Copy **all contents** of `scriptable/` into `iCloud Drive\Scriptable\` so that `ExpenseTracker.js`, `ExpenseTracker_ParseSMS.js`, and the `ExpenseTracker/` folder sit directly inside `Scriptable/`.
- **Without iCloud for Windows (LocalSend / USB):**
  1. Zip the contents of `scriptable/` and send it to your iPhone via [LocalSend](https://localsend.org/) or Files.
  2. Unzip and move all files into **Files app → On My iPhone → Scriptable** (or **iCloud Drive → Scriptable**).

### Step 3: Run First-Time Setup & Give It Your Own App Icon
1. Open **Scriptable** on your iPhone and tap **ExpenseTracker**.
2. Enter your **Monthly Income**, optional **Savings Goal**, **Credit Card Limit**, and **Card Last-4 Digits** → tap **Start Tracking My Month**.
3. Now create your **custom Hoomans Home Screen app icon**:
   - Save `scriptable/ExpenseTracker/assets/app-icon-black.png` (or `app-icon-white.png` if you prefer white) to your iPhone Photos.
   - Open the Apple **Shortcuts** app → tap **`+`** (top right).
   - Add Action → search **Scriptable** → choose **Run Script**.
   - Set **Script** to `ExpenseTracker`.
   - Expand the action arrow (`>`) and make sure **Run In App** is **ON**.
   - Tap the Share icon (or dropdown at top) → **Add to Home Screen**.
   - Tap the icon → **Choose Photo** → select `app-icon-black.png` (or `app-icon-white.png`), name it **Hoomans**, and tap **Add**.

### Step 4: Turn On Automatic Background SMS Tracking
Set up **iOS Shortcuts Message Automations** so bank/UPI/credit-card SMS messages log automatically—even when your phone is locked:

1. Open Apple **Shortcuts** → **Automation** tab → tap **`+`**.
2. Choose **Message**.
3. Leave **Sender** blank.
4. Set **Message Contains** to `debited`.
5. Select **Run Immediately** (and toggle **Notify When Run** OFF).
6. Tap **Next** → **New Blank Automation** → add **Scriptable → Run Script**:
   - **Script:** `ExpenseTracker_ParseSMS`
   - **Parameter:** tap and choose **Shortcut Input**
   - Expand (`>`) and make sure **Run In App** is **OFF** (so it runs invisibly in the background!).
7. Tap **Done**.

Repeat Steps 1–7 for your other bank/card SMS keywords so both deductions and credits are caught (deduplication is built in automatically):
- `credited`
- `spent`
- `received`
- `paid`
- `withdrawn`

### Step 5: Enable Daily Reminders & Pace Check-In Notifications
1. In **Shortcuts → Automation → `+` → Time of Day** (e.g., **9:00 AM Daily**).
2. Select **Run Immediately**.
3. Action: **Scriptable → Run Script** → `ExpenseTracker_DailyDigest` (**Run In App = OFF**).
4. Every day, it automatically sends native iOS reminder alerts for:
   - **Credit Card payment due dates** (3 days before & on due day)
   - **Koko / Split payment installments** (2 days before & on due day)
   - **Recurring bills** & **Custom reminders**
   - Plus your daily LKR spend & safe-daily pace summary.

### Step 6: Set Up Siri Voice Logging ("Hey Siri, Log Hoomans")
1. Open Apple **Shortcuts** → tap **`+`** → name the shortcut **Log Hoomans**.
2. Add Action 1: **Dictate Text** (Stop Listening: *After Pause*).
3. Add Action 2: **Scriptable → Run Script**:
   - **Script:** `ExpenseTracker_VoiceLog`
   - **Parameter:** choose **Dictated Text**
   - **Run In App:** **OFF**
4. Add Action 3 (optional): **Speak Text** → choose **Script Result**.
5. Now just say **"Hey Siri, Log Hoomans"** → say `"2500 card lunch"` or `"1800 cash pickme"` or `"35000 credit freelance"` and it logs hands-free in LKR!

### Step 7: Add the Live Monochrome Home Screen Widget (Optional)
1. Long-press your iPhone 12 Home Screen → tap **`+`** → search **Scriptable** → pick **Small** or **Medium** widget.
2. Long-press the new widget → **Edit Widget** → set **Script** to `ExpenseTracker_Widget`.

---

## How Notifications Work
Your app sends **native local iOS notifications** (zero server) for:
1. **Every parsed bank/CC SMS** (optional toggle in Setup): amount, merchant, remaining monthly budget, and updated safe daily spend.
2. **Budget threshold alerts** (default: **75%**, **90%**, **100%** of spendable budget).
3. **Credit Card limit alerts** (default: **30%** healthy utilization, **75%**, **90%** of CC limit).
4. **Daily 9 PM Pace Check-in** (via Step 5).
5. **Unparsed SMS Review Alert** if an SMS matched a keyword but couldn't extract an amount cleanly.

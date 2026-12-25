// Scriptable Local / iCloud Storage Module for ExpenseTracker
// Place inside: Scriptable/ExpenseTracker/lib/storage.js

const engine = importModule('ExpenseTracker/lib/parser');

function getFileManager() {
  const fname = String(typeof module !== 'undefined' && module.filename ? module.filename : '');
  const local = FileManager.local();
  const localDoc = String(local.documentsDirectory() || '');

  // 1. If the script itself is running from On My iPhone (Local), strictly use Local storage!
  if (fname && localDoc && fname.indexOf(localDoc) === 0) {
    return { fm: local, isICloud: false };
  }

  // 2. If the script is running from iCloud Drive, use iCloud storage
  const looksICloudPath = /Mobile Documents|iCloud~dk~simonbs~Scriptable/i.test(fname);
  try {
    const icloud = FileManager.iCloud();
    let storedInCloud = false;
    try {
      storedInCloud = !!(fname && icloud.isFileStoredIniCloud(fname));
    } catch (e1) {}
    if (storedInCloud || looksICloudPath) {
      return { fm: icloud, isICloud: true };
    }
    // 3. Only if module.filename wasn't available, prefer Local if local ExpenseTracker exists, else iCloud
    const localRoot = local.joinPath(localDoc, 'ExpenseTracker');
    if (local.fileExists(localRoot)) {
      return { fm: local, isICloud: false };
    }
    try {
      const cloudRoot = icloud.joinPath(icloud.documentsDirectory(), 'ExpenseTracker');
      if (icloud.fileExists(cloudRoot)) {
        return { fm: icloud, isICloud: true };
      }
    } catch (e2) {}
  } catch (e) {
    // Fallback to local storage if iCloud is unavailable
  }
  return { fm: local, isICloud: false };
}

function getAllFileManagers() {
  const list = [];
  try { list.push({ fm: FileManager.iCloud(), isICloud: true }); } catch (e) {}
  try { list.push({ fm: FileManager.local(), isICloud: false }); } catch (e) {}
  return list.length ? list : [{ fm, isICloud }];
}

const { fm, isICloud } = getFileManager();
const ROOT_DIR = fm.joinPath(fm.documentsDirectory(), 'ExpenseTracker');
const DATA_DIR = fm.joinPath(ROOT_DIR, 'data');
const INBOX_DIR = fm.joinPath(ROOT_DIR, 'inbox');
const SETTINGS_PATH = fm.joinPath(ROOT_DIR, 'settings.json');
const RAW_LOG_PATH = fm.joinPath(ROOT_DIR, 'raw_sms_log.jsonl');

function ensureDirs() {
  if (!fm.fileExists(ROOT_DIR)) fm.createDirectory(ROOT_DIR, true);
  if (!fm.fileExists(DATA_DIR)) fm.createDirectory(DATA_DIR, true);
  if (!fm.fileExists(INBOX_DIR)) fm.createDirectory(INBOX_DIR, true);
}

async function ensureDownloaded(path) {
  if (isICloud && fm.fileExists(path) && !fm.isFileDownloaded(path)) {
    await fm.downloadFileFromiCloud(path);
  }
}

async function readJsonSafe(path, fallback) {
  ensureDirs();
  if (!fm.fileExists(path)) return fallback;
  await ensureDownloaded(path);
  try {
    const raw = fm.readString(path);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeJson(path, obj) {
  ensureDirs();
  fm.writeString(path, JSON.stringify(obj, null, 2));
}

async function readSettings() {
  const saved = await readJsonSafe(SETTINGS_PATH, {});
  return Object.assign({}, engine.DEFAULT_SETTINGS, saved, {
    cycleStartOverrides: Object.assign({}, (saved && saved.cycleStartOverrides) || {}),
    categoryBudgets: Object.assign({}, (saved && saved.categoryBudgets) || {}),
    recurringBills: Array.isArray(saved && saved.recurringBills) ? saved.recurringBills : [],
    kokoPlans: Array.isArray(saved && saved.kokoPlans) ? saved.kokoPlans : [],
    loans: Array.isArray(saved && saved.loans) ? saved.loans : [],
    pawnings: Array.isArray(saved && saved.pawnings) ? saved.pawnings : [],
    reminders: Array.isArray(saved && saved.reminders) ? saved.reminders : [],
    notifications: Object.assign(
      {},
      engine.DEFAULT_SETTINGS.notifications,
      (saved && saved.notifications) || {}
    ),
    categories:
      saved && Array.isArray(saved.categories) && saved.categories.length
        ? saved.categories
        : engine.DEFAULT_CATEGORIES
  });
}

function saveSettings(settings) {
  const merged = Object.assign({}, engine.DEFAULT_SETTINGS, settings || {});
  writeJson(SETTINGS_PATH, merged);
  return merged;
}

function monthFilePath(monthKey) {
  return fm.joinPath(DATA_DIR, `${monthKey}.json`);
}

async function readMonth(monthKey) {
  const key = monthKey || engine.toMonthKey();
  const list = await readJsonSafe(monthFilePath(key), []);
  return Array.isArray(list) ? list : [];
}

function saveMonth(monthKey, transactions) {
  const key = monthKey || engine.toMonthKey();
  const sorted = (transactions || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  writeJson(monthFilePath(key), sorted);
  return sorted;
}

function listMonths() {
  ensureDirs();
  const files = fm.listContents(DATA_DIR) || [];
  const months = files
    .filter((f) => /^\d{4}-\d{2}\.json$/.test(f))
    .map((f) => f.replace('.json', ''))
    .sort()
    .reverse();
  const cur = engine.toMonthKey();
  if (!months.includes(cur)) months.unshift(cur);
  return months;
}

async function appendRawSmsLog(entry) {
  ensureDirs();
  let existing = '';
  if (fm.fileExists(RAW_LOG_PATH)) {
    await ensureDownloaded(RAW_LOG_PATH);
    existing = fm.readString(RAW_LOG_PATH) || '';
  }
  const line = JSON.stringify(Object.assign({ loggedAt: new Date().toISOString() }, entry));
  fm.writeString(RAW_LOG_PATH, existing + (existing && !existing.endsWith('\n') ? '\n' : '') + line + '\n');
}

// Atomic inbox write: prevents race conditions if two SMS automations fire simultaneously
function enqueueInboxTx(tx) {
  ensureDirs();
  const fname = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.json`;
  const fpath = fm.joinPath(INBOX_DIR, fname);
  fm.writeString(fpath, JSON.stringify(tx));
  return fpath;
}

function isDuplicate(existingList, candidate) {
  const candKey = candidate.dedupeKey || engine.buildDedupeHash(candidate);
  const candRaw = (candidate.rawSms || '').trim();
  const candTs = new Date(candidate.date).getTime();

  return existingList.some((tx) => {
    if (tx.id === candidate.id) return true;
    if (candRaw && tx.rawSms && tx.rawSms.trim() === candRaw && Math.abs(new Date(tx.date).getTime() - candTs) < 10 * 60 * 1000) {
      return true;
    }
    const txKey = tx.dedupeKey || engine.buildDedupeHash(tx);
    return txKey === candKey;
  });
}

async function readRawSmsLog(limit) {
  const maxItems = Math.max(1, Number(limit) || 20);
  const entries = [];
  const seen = {};
  for (const store of getAllFileManagers()) {
    try {
      const rootDir = store.fm.joinPath(store.fm.documentsDirectory(), 'ExpenseTracker');
      const logPath = store.fm.joinPath(rootDir, 'raw_sms_log.jsonl');
      if (!store.fm.fileExists(logPath)) continue;
      if (store.isICloud && !store.fm.isFileDownloaded(logPath)) {
        await store.fm.downloadFileFromiCloud(logPath);
      }
      const raw = store.fm.readString(logPath) || '';
      const lines = raw.split(/\r?\n/).filter((l) => l && l.trim());
      for (const line of lines) {
        try {
          const obj = JSON.parse(line);
          const key = `${obj.loggedAt || ''}|${obj.rawSms || ''}|${obj.reason || ''}`;
          if (!seen[key]) {
            seen[key] = true;
            entries.push(Object.assign({ storage: store.isICloud ? 'iCloud' : 'Local' }, obj));
          }
        } catch (e) {}
      }
    } catch (e) {}
  }
  entries.sort((a, b) => new Date(b.loggedAt || 0) - new Date(a.loggedAt || 0));
  return entries.slice(0, maxItems);
}

async function flushInbox() {
  ensureDirs();
  const byMonth = {};
  const processed = [];

  // Scan BOTH iCloud and Local inbox folders so background Shortcuts can never split-brain from the main app!
  for (const store of getAllFileManagers()) {
    try {
      const rootDir = store.fm.joinPath(store.fm.documentsDirectory(), 'ExpenseTracker');
      const inboxDir = store.fm.joinPath(rootDir, 'inbox');
      if (!store.fm.fileExists(inboxDir)) continue;
      const files = (store.fm.listContents(inboxDir) || []).filter((f) => f.endsWith('.json')).sort();
      for (const fname of files) {
        const fpath = store.fm.joinPath(inboxDir, fname);
        if (store.isICloud && store.fm.fileExists(fpath) && !store.fm.isFileDownloaded(fpath)) {
          await store.fm.downloadFileFromiCloud(fpath);
        }
        try {
          const tx = JSON.parse(store.fm.readString(fpath));
          const mKey = engine.toMonthKey(tx.date);
          if (!byMonth[mKey]) byMonth[mKey] = [];
          byMonth[mKey].push(tx);
          processed.push({ fm: store.fm, path: fpath });
        } catch (e) {
          // Remove corrupt inbox file so it doesn't stall future flushes
          processed.push({ fm: store.fm, path: fpath });
        }
      }
    } catch (e) {}
  }

  if (!processed.length) return { mergedCount: 0, mergedTransactions: [] };

  const mergedTransactions = [];
  for (const mKey of Object.keys(byMonth)) {
    const existing = await readMonth(mKey);
    let changed = false;
    for (const tx of byMonth[mKey]) {
      if (!isDuplicate(existing, tx)) {
        existing.push(tx);
        mergedTransactions.push(tx);
        changed = true;
      }
    }
    if (changed) {
      saveMonth(mKey, existing);
    }
  }

  for (const item of processed) {
    try {
      if (item.fm.fileExists(item.path)) item.fm.remove(item.path);
    } catch (e) {}
  }

  return { mergedCount: mergedTransactions.length, mergedTransactions };
}

async function addTransaction(tx) {
  const mKey = engine.toMonthKey(tx.date);
  const existing = await readMonth(mKey);
  if (tx.source === 'sms' && isDuplicate(existing, tx)) {
    return { added: false, duplicate: true, monthKey: mKey, transactions: existing };
  }
  existing.push(tx);
  const saved = saveMonth(mKey, existing);
  return { added: true, duplicate: false, monthKey: mKey, transactions: saved };
}

async function updateTransaction(oldMonthKey, updatedTx) {
  const newMonthKey = engine.toMonthKey(updatedTx.date);
  if (oldMonthKey && oldMonthKey !== newMonthKey) {
    const oldList = (await readMonth(oldMonthKey)).filter((t) => t.id !== updatedTx.id);
    saveMonth(oldMonthKey, oldList);
    const newList = await readMonth(newMonthKey);
    newList.push(updatedTx);
    return { monthKey: newMonthKey, transactions: saveMonth(newMonthKey, newList) };
  }
  const list = await readMonth(newMonthKey);
  const idx = list.findIndex((t) => t.id === updatedTx.id);
  if (idx >= 0) {
    list[idx] = updatedTx;
  } else {
    list.push(updatedTx);
  }
  return { monthKey: newMonthKey, transactions: saveMonth(newMonthKey, list) };
}

async function readCycle(cycleKey, settings) {
  const cfg = settings || (await readSettings());
  const sDay = engine.normalizeSalaryDay(cfg.salaryDay);
  const ov = cfg.cycleStartOverrides;
  const key = cycleKey || engine.toCycleKey(new Date(), sDay, ov);
  const bounds = engine.getCycleBounds(key, sDay, ov);
  let combined = [];
  for (const mk of bounds.storageMonths) {
    const list = await readMonth(mk);
    combined = combined.concat(list);
  }
  const filtered = engine.filterTransactionsForCycle(combined, key, sDay, ov);
  filtered.sort((a, b) => new Date(b.date) - new Date(a.date));
  return filtered;
}

async function deleteTransaction(monthKey, txId, settings) {
  const cfg = settings || (await readSettings());
  const sDay = engine.normalizeSalaryDay(cfg.salaryDay);
  const bounds = engine.getCycleBounds(monthKey, sDay, cfg.cycleStartOverrides);
  for (const mk of bounds.storageMonths) {
    const list = await readMonth(mk);
    const next = list.filter((t) => t.id !== txId);
    if (next.length !== list.length) {
      saveMonth(mk, next);
    }
  }
  return readCycle(monthKey, cfg);
}

async function getRecentHistory(anchorMonthKey, count) {
  const settings = await readSettings();
  const sDay = engine.normalizeSalaryDay(settings.salaryDay);
  const n = count || 6;
  const anchor = anchorMonthKey || engine.toCycleKey(new Date(), sDay, settings.cycleStartOverrides);
  const series = [];
  for (let i = n - 1; i >= 0; i--) {
    const mk = engine.shiftMonthKey(anchor, -i);
    const txs = await readCycle(mk, settings);
    const sum = engine.calculateMonthlySummary(txs, settings, mk);
    series.push({
      monthKey: mk,
      label: sum.cycleShortLabel,
      income: sum.effectiveIncome,
      spendable: sum.spendableBudget,
      spent: sum.totalDebit,
      credits: sum.totalCredit,
      ccSpent: sum.ccNetUsed,
      ccCycleUnpaid: sum.ccCycleUnpaid,
      ccRegularUsed: sum.ccRegularUsed
    });
  }
  return series;
}

async function importBackup(backupObj) {
  if (!backupObj || typeof backupObj !== 'object') throw new Error('Invalid backup file');
  if (backupObj.settings) {
    saveSettings(backupObj.settings);
  }
  if (backupObj.data && typeof backupObj.data === 'object') {
    for (const mk of Object.keys(backupObj.data)) {
      if (/^\d{4}-\d{2}$/.test(mk) && Array.isArray(backupObj.data[mk])) {
        saveMonth(mk, backupObj.data[mk]);
      }
    }
  }
  return { ok: true };
}

async function sendNotifications(alerts) {
  if (!Array.isArray(alerts) || !alerts.length) return;
  for (const item of alerts) {
    try {
      const n = new Notification();
      n.title = item.title || 'HOOMANS';
      n.subtitle = item.subtitle || 'HOOMANS';
      n.body = item.body || '';
      n.sound = item.level === 'critical' || item.level === 'high' ? 'default' : 'popup';
      n.threadIdentifier = 'hoomans-expense-tracker';
      n.openURL = 'scriptable:///run/ExpenseTracker';
      await n.schedule();
    } catch (e) {
      // Notification permissions may not be granted yet
    }
  }
}

function getUiHtmlPath() {
  return fm.joinPath(fm.joinPath(ROOT_DIR, 'ui'), 'app.html');
}

function getParserJsPath() {
  return fm.joinPath(fm.joinPath(ROOT_DIR, 'lib'), 'parser.js');
}

function getBrandAssetsJsPath() {
  return fm.joinPath(fm.joinPath(ROOT_DIR, 'lib'), 'brand_assets.js');
}

function getAssetPath(filename) {
  return fm.joinPath(fm.joinPath(ROOT_DIR, 'assets'), filename);
}

module.exports = {
  fm,
  isICloud,
  ROOT_DIR,
  DATA_DIR,
  INBOX_DIR,
  readSettings,
  saveSettings,
  readMonth,
  readCycle,
  saveMonth,
  listMonths,
  appendRawSmsLog,
  readRawSmsLog,
  enqueueInboxTx,
  flushInbox,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  getRecentHistory,
  importBackup,
  sendNotifications,
  getUiHtmlPath,
  getParserJsPath,
  getBrandAssetsJsPath,
  getAssetPath,
  ensureDownloaded
};

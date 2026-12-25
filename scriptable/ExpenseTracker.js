// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: wallet;

// Main App Launcher — Add a Shortcut running this script ("Run in App" = ON) to your Home Screen with your custom icon!
// Place inside: Scriptable/ExpenseTracker.js

const engine = importModule('ExpenseTracker/lib/parser');
const storage = importModule('ExpenseTracker/lib/storage');

async function saveAndShareExport(filename, content) {
  const exportsDir = storage.fm.joinPath(storage.ROOT_DIR, 'exports');
  if (!storage.fm.fileExists(exportsDir)) {
    storage.fm.createDirectory(exportsDir, true);
  }
  const filePath = storage.fm.joinPath(exportsDir, filename);
  storage.fm.writeString(filePath, content);

  let shared = false;
  try {
    await ShareSheet.present([filePath]);
    shared = true;
  } catch (e1) {
    try {
      await DocumentPicker.export(filePath);
      shared = true;
    } catch (e2) {
      shared = false;
    }
  }
  return {
    ok: true,
    filename,
    savedTo: `Scriptable/ExpenseTracker/exports/${filename}`,
    shared
  };
}

async function handleBridgeAction(action, payload) {
  switch (action) {
    case 'init': {
      await storage.flushInbox();
      const settings = await storage.readSettings();
      const monthKey = (payload && payload.monthKey) || engine.toCycleKey(new Date(), settings.salaryDay, settings.cycleStartOverrides);
      const transactions = await storage.readCycle(monthKey, settings);
      const months = storage.listMonths();
      const history = await storage.getRecentHistory(monthKey, 6);
      return { settings, monthKey, transactions, months, history };
    }

    case 'loadMonth': {
      await storage.flushInbox();
      const settings = await storage.readSettings();
      const monthKey = (payload && payload.monthKey) || engine.toCycleKey(new Date(), settings.salaryDay, settings.cycleStartOverrides);
      const transactions = await storage.readCycle(monthKey, settings);
      const months = storage.listMonths();
      const history = await storage.getRecentHistory(monthKey, 6);
      return { monthKey, transactions, months, history };
    }

    case 'syncInbox': {
      const flushRes = await storage.flushInbox();
      const settings = await storage.readSettings();
      const monthKey = (payload && payload.monthKey) || engine.toCycleKey(new Date(), settings.salaryDay, settings.cycleStartOverrides);
      const transactions = await storage.readCycle(monthKey, settings);
      const months = storage.listMonths();
      const history = await storage.getRecentHistory(monthKey, 6);
      const smsLog = await storage.readRawSmsLog(15);
      return {
        mergedCount: flushRes.mergedCount || 0,
        storageMode: storage.isICloud ? 'iCloud' : 'Local',
        monthKey,
        transactions,
        months,
        history,
        smsLog
      };
    }

    case 'getSmsLog': {
      const smsLog = await storage.readRawSmsLog(15);
      return {
        storageMode: storage.isICloud ? 'iCloud' : 'Local',
        smsLog
      };
    }

    case 'saveSettings': {
      const saved = storage.saveSettings(payload);
      const monthKey = engine.toCycleKey(new Date(), saved.salaryDay, saved.cycleStartOverrides);
      const transactions = await storage.readCycle(monthKey, saved);
      const history = await storage.getRecentHistory(monthKey, 6);
      return { settings: saved, monthKey, transactions, history };
    }

    case 'addTransaction': {
      const settings = await storage.readSettings();
      const tx = Object.assign(
        {
          id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          date: new Date().toISOString(),
          source: 'manual',
          needsReview: false
        },
        payload
      );
      tx.dedupeKey = engine.buildDedupeHash(tx);

      const cycleKey = engine.toCycleKey(tx.date, settings.salaryDay, settings.cycleStartOverrides);
      const prevTransactions = await storage.readCycle(cycleKey, settings);
      const prevSummary = engine.calculateMonthlySummary(prevTransactions, settings, cycleKey);

      const res = await storage.addTransaction(tx);
      const nextTransactions = await storage.readCycle(cycleKey, settings);
      const nextSummary = engine.calculateMonthlySummary(nextTransactions, settings, cycleKey);

      // Fire threshold alerts if a manual entry pushes over budget or CC limit
      if (res.added && settings.notifications && settings.notifications.enabled) {
        const alertSettings = Object.assign({}, settings, {
          notifications: Object.assign({}, settings.notifications, { onEverySms: false })
        });
        const alerts = engine.evaluateAlerts(prevSummary, nextSummary, tx, alertSettings);
        await storage.sendNotifications(alerts);
      }

      return {
        added: res.added,
        duplicate: res.duplicate,
        monthKey: cycleKey,
        transactions: nextTransactions,
        months: storage.listMonths(),
        history: await storage.getRecentHistory(cycleKey, 6)
      };
    }

    case 'updateTransaction': {
      const settings = await storage.readSettings();
      const { oldMonthKey, transaction } = payload;
      await storage.updateTransaction(oldMonthKey, transaction);
      const cycleKey = engine.toCycleKey(transaction.date, settings.salaryDay, settings.cycleStartOverrides);
      const transactions = await storage.readCycle(cycleKey, settings);
      return {
        monthKey: cycleKey,
        transactions,
        months: storage.listMonths(),
        history: await storage.getRecentHistory(cycleKey, 6)
      };
    }

    case 'deleteTransaction': {
      const settings = await storage.readSettings();
      const { monthKey, id } = payload;
      const transactions = await storage.deleteTransaction(monthKey, id, settings);
      const history = await storage.getRecentHistory(monthKey, 6);
      return { monthKey, transactions, months: storage.listMonths(), history };
    }

    case 'importBackup': {
      await storage.importBackup(payload);
      const settings = await storage.readSettings();
      const monthKey = engine.toCycleKey(new Date(), settings.salaryDay, settings.cycleStartOverrides);
      const transactions = await storage.readCycle(monthKey, settings);
      const history = await storage.getRecentHistory(monthKey, 6);
      return { settings, monthKey, transactions, months: storage.listMonths(), history };
    }

    case 'parseSms': {
      const settings = await storage.readSettings();
      const result = engine.parseSms(payload.text, settings);
      if (result.ok && payload.commit) {
        const cycleKey = engine.toCycleKey(result.transaction.date, settings.salaryDay, settings.cycleStartOverrides);
        const prevTx = await storage.readCycle(cycleKey, settings);
        const prevSummary = engine.calculateMonthlySummary(prevTx, settings, cycleKey);
        const res = await storage.addTransaction(result.transaction);
        const nextTx = await storage.readCycle(cycleKey, settings);
        const nextSummary = engine.calculateMonthlySummary(nextTx, settings, cycleKey);
        if (res.added) {
          const alerts = engine.evaluateAlerts(prevSummary, nextSummary, result.transaction, settings);
          await storage.sendNotifications(alerts);
        }
        return Object.assign({}, result, {
          committed: res.added,
          duplicate: res.duplicate,
          monthKey: cycleKey,
          transactions: nextTx
        });
      }
      return result;
    }

    case 'exportCsv': {
      const settings = await storage.readSettings();
      const monthKey = (payload && payload.monthKey) || engine.toCycleKey(new Date(), settings.salaryDay, settings.cycleStartOverrides);
      const transactions = await storage.readCycle(monthKey, settings);
      const headers = ['Date', 'Type', 'Amount', 'PaymentMethod', 'AccountLast4', 'Merchant', 'Category', 'Note', 'Source'];
      const esc = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const rows = [headers.join(',')];
      for (const tx of transactions) {
        rows.push([
          tx.date, tx.type, tx.amount, tx.paymentMethod, tx.accountLast4 || '',
          tx.merchant || '', tx.category || '', tx.note || '', tx.source || 'manual'
        ].map(esc).join(','));
      }
      return await saveAndShareExport(`expenses-${monthKey}.csv`, rows.join('\n'));
    }

    case 'exportBackup': {
      const settings = await storage.readSettings();
      const months = storage.listMonths();
      const data = {};
      for (const m of months) {
        data[m] = await storage.readMonth(m);
      }
      const fname = `hoomans-backup-${engine.toLocalDateKey()}.json`;
      return await saveAndShareExport(fname, JSON.stringify({ exportedAt: new Date().toISOString(), settings, data }, null, 2));
    }

    case 'exportStatement': {
      const monthKey = (payload && payload.monthKey) || engine.toMonthKey();
      const htmlContent = (payload && payload.html) || '';
      return await saveAndShareExport(`hoomans-statement-${monthKey}.html`, htmlContent);
    }

    case 'testNotification': {
      await storage.sendNotifications([{
        level: 'warning',
        title: 'Expense Tracker Alerts Active',
        body: 'You will receive automatic SMS logs, budget pace alerts, and credit card limit warnings.'
      }]);
      return { ok: true };
    }

    default:
      throw new Error('Unknown bridge action: ' + action);
  }
}

async function main() {
  const htmlPath = storage.getUiHtmlPath();
  const parserPath = storage.getParserJsPath();
  const brandPath = storage.getBrandAssetsJsPath();

  await storage.ensureDownloaded(htmlPath);
  await storage.ensureDownloaded(parserPath);
  await storage.ensureDownloaded(brandPath);

  if (!storage.fm.fileExists(htmlPath)) {
    const alert = new Alert();
    alert.title = 'Missing UI File';
    alert.message = 'Could not find ExpenseTracker/ui/app.html in your Scriptable folder. Please copy the full ExpenseTracker folder into Scriptable.';
    alert.addAction('OK');
    await alert.present();
    Script.complete();
    return;
  }

  let html = storage.fm.readString(htmlPath);
  const parserCode = storage.fm.readString(parserPath);
  const brandCode = storage.fm.fileExists(brandPath) ? storage.fm.readString(brandPath) : '';

  // Inject Scriptable runtime flag, shared engine, and inline Hoomans brand assets
  const injectedBoot = `<script>window.__IS_SCRIPTABLE = true;\n${parserCode}\n${brandCode}\n</script>`;
  html = html.replace('<!-- SCRIPTABLE_INJECT -->', injectedBoot);

  const wv = new WebView();
  let flushing = false;

  async function processQueue() {
    if (flushing) return;
    flushing = true;
    try {
      while (true) {
        const batchJson = await wv.evaluateJavaScript('window.__popBridgeQueue ? window.__popBridgeQueue() : "[]"');
        const batch = JSON.parse(batchJson || '[]');
        if (!batch.length) break;

        for (const msg of batch) {
          try {
            const result = await handleBridgeAction(msg.action, msg.payload);
            const resp = JSON.stringify({ id: msg.id, ok: true, data: result });
            await wv.evaluateJavaScript(`window.__onBridgeResponse(${JSON.stringify(resp)})`);
          } catch (err) {
            const resp = JSON.stringify({ id: msg.id, ok: false, error: String(err && err.message ? err.message : err) });
            await wv.evaluateJavaScript(`window.__onBridgeResponse(${JSON.stringify(resp)})`);
          }
        }
      }
    } finally {
      flushing = false;
    }
  }

  wv.shouldAllowRequest = (req) => {
    if (req.url && req.url.startsWith('scriptable-bridge://flush')) {
      processQueue();
      return false;
    }
    return true;
  };

  await wv.loadHTML(html);
  await wv.present(true);
  Script.complete();
}

await main();

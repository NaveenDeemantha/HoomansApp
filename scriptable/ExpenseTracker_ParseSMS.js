// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-green; icon-glyph: comment-dollar;

// Headless SMS Parser — Triggered by iOS Shortcuts Message Automation ("Run Immediately", Run in App = OFF)
// Recommended Shortcuts Action Order:
//   1) Get Text from Shortcut Input
//   2) Scriptable -> Run Script: ExpenseTracker_ParseSMS (Texts = Text, Parameter = Text, Run In App = OFF)
// Place inside: Scriptable/ExpenseTracker_ParseSMS.js

const engine = importModule('ExpenseTracker/lib/parser');
const storage = importModule('ExpenseTracker/lib/storage');

function extractTextFromValue(val) {
  if (val == null) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();
  if (Array.isArray(val)) {
    const parts = val.map(extractTextFromValue).filter(Boolean);
    return parts.join(' ').trim();
  }
  if (typeof val === 'object') {
    const preferredKeys = ['content', 'Content', 'body', 'Body', 'text', 'Text', 'message', 'Message', 'plainText', 'sms', 'msg'];
    for (const k of preferredKeys) {
      if (val[k] != null) {
        const extracted = extractTextFromValue(val[k]);
        if (extracted) return extracted;
      }
    }
    const vals = Object.keys(val)
      .map((k) => extractTextFromValue(val[k]))
      .filter((s) => s && s !== '{}' && s !== '[]');
    if (vals.length) return vals.join(' ').trim();
  }
  return '';
}

function extractIncomingSms() {
  // 1. Check plainTexts first (iOS Shortcuts "Texts" input / Get Text from Input)
  if (args.plainTexts && args.plainTexts.length) {
    const fromPlain = extractTextFromValue(args.plainTexts);
    if (fromPlain) return { text: fromPlain, channel: 'plainTexts' };
  }

  // 2. Check shortcutParameter (iOS Shortcuts "Parameter" input)
  if (args.shortcutParameter != null) {
    const fromParam = extractTextFromValue(args.shortcutParameter);
    if (fromParam) return { text: fromParam, channel: 'shortcutParameter' };
  }

  // 3. Check URL query parameters if launched via scriptable:///run/ExpenseTracker_ParseSMS?text=...
  if (args.queryParameters && typeof args.queryParameters === 'object') {
    const fromQuery = extractTextFromValue(args.queryParameters);
    if (fromQuery) return { text: fromQuery, channel: 'queryParameters' };
  }

  return {
    text: '',
    channel: 'empty',
    debug: `paramType=${typeof args.shortcutParameter}, plainCount=${(args.plainTexts || []).length}`
  };
}

async function main() {
  try {
    const incoming = extractIncomingSms();
    const rawSms = incoming.text;

    if (!rawSms) {
      await storage.appendRawSmsLog({
        rawSms: '',
        parsed: false,
        reason: 'empty_input',
        channel: incoming.channel,
        debug: incoming.debug || '',
        txId: null
      });
      Script.setShortcutOutput('No SMS text received. Add "Get Text from Shortcut Input" before Run Script.');
      Script.complete();
      return;
    }

    const settings = await storage.readSettings();
    const result = engine.parseSms(rawSms, settings);

    if (!result.ok) {
      await storage.appendRawSmsLog({
        rawSms: rawSms.trim(),
        parsed: false,
        reason: result.reason || 'unparsed',
        channel: incoming.channel,
        txId: null
      });

      // If it looked like a debit/credit but amount failed to parse, save a review placeholder
      if (result.needsReview) {
        const reviewTx = {
          id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          date: new Date().toISOString(),
          type: 'debit',
          amount: 0,
          paymentMethod: 'bank',
          accountLast4: '',
          merchant: 'Unparsed SMS (Tap to edit)',
          category: 'other',
          note: 'Auto-saved for manual review',
          source: 'sms',
          rawSms: rawSms.trim(),
          needsReview: true
        };
        storage.enqueueInboxTx(reviewTx);
        await storage.flushInbox();
        if (settings.notifications && settings.notifications.enabled) {
          await storage.sendNotifications([{
            level: 'warning',
            title: 'SMS Needs Quick Review',
            body: rawSms.trim().slice(0, 120)
          }]);
        }
        Script.setShortcutOutput('Saved for review');
      } else {
        Script.setShortcutOutput('Ignored: ' + result.reason);
      }
      Script.complete();
      return;
    }

    const tx = result.transaction;
    const monthKey = engine.toCycleKey(tx.date, settings.salaryDay, settings.cycleStartOverrides);

    // Snapshot before adding so we detect budget/CC threshold crossings accurately
    await storage.flushInbox();
    const prevTransactions = await storage.readCycle(monthKey, settings);
    const prevSummary = engine.calculateMonthlySummary(prevTransactions, settings, monthKey);

    // Drop into atomic inbox and flush
    storage.enqueueInboxTx(tx);
    const { mergedTransactions } = await storage.flushInbox();

    if (!mergedTransactions.length) {
      await storage.appendRawSmsLog({
        rawSms: rawSms.trim(),
        parsed: true,
        reason: 'duplicate',
        channel: incoming.channel,
        txId: tx.id
      });
      Script.setShortcutOutput('Duplicate SMS ignored');
      Script.complete();
      return;
    }

    await storage.appendRawSmsLog({
      rawSms: rawSms.trim(),
      parsed: true,
      reason: 'logged',
      channel: incoming.channel,
      txId: tx.id
    });

    const nextTransactions = await storage.readCycle(monthKey, settings);
    const nextSummary = engine.calculateMonthlySummary(nextTransactions, settings, monthKey);
    const alerts = engine.evaluateAlerts(prevSummary, nextSummary, tx, settings);

    await storage.sendNotifications(alerts);

    Script.setShortcutOutput(
      `Logged ${tx.type} ${engine.formatMoney(tx.amount, settings.currency)} (${tx.merchant})`
    );
    Script.complete();
  } catch (err) {
    const errMsg = String(err && err.message ? err.message : err);
    try {
      await storage.appendRawSmsLog({
        rawSms: '',
        parsed: false,
        reason: 'error: ' + errMsg,
        txId: null
      });
    } catch (e2) {}
    Script.setShortcutOutput('SMS Sync Error: ' + errMsg);
    Script.complete();
  }
}

await main();

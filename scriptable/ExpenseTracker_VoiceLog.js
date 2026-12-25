// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: microphone;

// HOOMANS DIGITAL — Siri Voice Quick-Log
// Trigger via a Shortcut named "Log Hoomans":
//   1) Dictate Text  2) Scriptable -> Run Script (ExpenseTracker_VoiceLog, Parameter = Dictated Text)  3) Speak Text (Shortcut Result)
// Example phrases: "2500 card lunch at barista", "1800 cash pickme", "35000 credit freelance"
// Place inside: Scriptable/ExpenseTracker_VoiceLog.js

const engine = importModule('ExpenseTracker/lib/parser');
const storage = importModule('ExpenseTracker/lib/storage');

async function main() {
  const settings = await storage.readSettings();
  const cur = settings.currency != null ? settings.currency : 'LKR ';

  let phrase = '';
  const param = args.shortcutParameter;
  if (typeof param === 'string') phrase = param;
  else if (param && typeof param === 'object') phrase = param.text || param.phrase || '';
  else if (args.plainTexts && args.plainTexts.length) phrase = args.plainTexts.join(' ');

  if (!phrase.trim()) {
    const a = new Alert();
    a.title = 'Hoomans Voice / Quick Log';
    a.message = 'Speak or type naturally, e.g. "2500 card lunch" or "1500 cash pickme".';
    a.addTextField('e.g., 2500 card lunch', '');
    a.addAction('Log Entry');
    a.addCancelAction('Cancel');
    const idx = await a.presentAlert();
    if (idx === -1) {
      Script.complete();
      return;
    }
    phrase = a.textFieldValue(0) || '';
  }

  const parsed = engine.parseVoicePhrase(phrase, settings);
  if (!parsed.ok) {
    const msg = 'Could not detect an amount. Try saying something like "2500 card lunch".';
    Script.setShortcutOutput(msg);
    if (!args.shortcutParameter) {
      const err = new Alert();
      err.title = 'Try Again';
      err.message = msg;
      err.addAction('OK');
      await err.present();
    }
    Script.complete();
    return;
  }

  const tx = parsed.transaction;
  const monthKey = engine.toCycleKey(tx.date, settings.salaryDay, settings.cycleStartOverrides);
  await storage.flushInbox();
  const prevTx = await storage.readCycle(monthKey, settings);
  const prevSummary = engine.calculateMonthlySummary(prevTx, settings, monthKey);
  await storage.addTransaction(tx);
  const nextTx = await storage.readCycle(monthKey, settings);
  const nextSummary = engine.calculateMonthlySummary(nextTx, settings, monthKey);

  const alerts = engine.evaluateAlerts(prevSummary, nextSummary, tx, settings);
  await storage.sendNotifications(alerts);

  const isExternal = tx.paymentMethod === 'external' || tx.excludeFromSpendable;
  const methodWord = tx.paymentMethod === 'credit_card'
    ? 'Credit Card'
    : isExternal
    ? (tx.paidBy ? tx.paidBy : 'Someone Else')
    : tx.paymentMethod === 'cash'
    ? 'Cash'
    : 'Income';
  const spoken = tx.type === 'transfer'
    ? (isExternal
        ? `Logged ${engine.formatMoney(tx.amount, cur)} Credit Card repayment by ${methodWord}. Spendable remaining unchanged at ${engine.formatMoney(nextSummary.remainingBudget, cur)}. CC available: ${engine.formatMoney(nextSummary.ccAvailable, cur)}.`
        : `Logged ${engine.formatMoney(tx.amount, cur)} Credit Card repayment from ${methodWord}. Spendable remaining: ${engine.formatMoney(nextSummary.remainingBudget, cur)}. CC available: ${engine.formatMoney(nextSummary.ccAvailable, cur)}.`)
    : `Logged ${engine.formatMoney(tx.amount, cur)} on ${methodWord} for ${tx.merchant}. Remaining this cycle: ${engine.formatMoney(nextSummary.remainingBudget, cur)}.`;

  Script.setShortcutOutput(spoken);
  Script.complete();
}

await main();

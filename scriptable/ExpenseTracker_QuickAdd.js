// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: orange; icon-glyph: plus-circle;

// 2-Second Quick Add (Optional Lock Screen / Home Screen Shortcut for fast Cash/Manual entries)
// Place inside: Scriptable/ExpenseTracker_QuickAdd.js

const engine = importModule('ExpenseTracker/lib/parser');
const storage = importModule('ExpenseTracker/lib/storage');

async function main() {
  const settings = await storage.readSettings();
  const cur = settings.currency != null ? settings.currency : 'LKR ';

  const hasCC = settings.hasCreditCard !== false;
  const a = new Alert();
  a.title = 'Quick Add Expense';
  a.message = hasCC
    ? 'Log a cash, bank, or credit card entry in seconds.'
    : 'Log a cash or income entry in seconds.';
  a.addTextField(`Amount (${cur.trim()})`, '');
  a.addTextField('Merchant / Note (e.g., Keells, PickMe, Tea)', '');
  const actions = [
    { label: 'Expense · Cash', type: 'debit', method: 'cash' },
    { label: 'Expense · Income', type: 'debit', method: 'bank' }
  ];
  if (hasCC) {
    actions.push({ label: 'Expense · Credit Card', type: 'debit', method: 'credit_card' });
    actions.push({ label: 'CC Repay · Income', type: 'transfer', method: 'bank' });
    actions.push({ label: 'CC Repay · Someone Else', type: 'transfer', method: 'external', excludeFromSpendable: true });
  }
  actions.push({ label: 'Income / Credit', type: 'credit', method: 'bank' });
  actions.forEach((act) => a.addAction(act.label));
  a.addCancelAction('Cancel');

  const idx = await a.presentAlert();
  if (idx === -1) {
    Script.complete();
    return;
  }

  const amount = parseFloat((a.textFieldValue(0) || '').replace(/[^0-9.]/g, ''));
  const rawMerchant = (a.textFieldValue(1) || '').trim();

  if (!amount || amount <= 0) {
    const err = new Alert();
    err.title = 'Invalid Amount';
    err.message = 'Please enter a valid number greater than 0.';
    err.addAction('OK');
    await err.present();
    Script.complete();
    return;
  }

  const chosen = actions[idx] || actions[1];
  const type = chosen.type;
  const paymentMethod = chosen.method;
  const isExternal = !!chosen.excludeFromSpendable;
  const category = type === 'credit' ? 'income' : type === 'transfer' ? 'transfer' : 'other';
  const cardTitle = settings.creditCardName || 'Credit Card';
  const merchant = type === 'transfer'
    ? (isExternal
        ? (rawMerchant ? `CC Repayment (${rawMerchant})` : `${cardTitle} Repayment (Other)`)
        : (rawMerchant || `${cardTitle} Repayment`))
    : (rawMerchant || 'Quick Entry');

  const tx = {
    id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
    date: new Date().toISOString(),
    type,
    amount: Math.round(amount * 100) / 100,
    paymentMethod,
    excludeFromSpendable: isExternal,
    paidBy: isExternal ? rawMerchant : '',
    accountLast4: (paymentMethod === 'credit_card' || type === 'transfer') ? settings.creditCardLast4 || '' : '',
    merchant,
    category,
    note: isExternal ? (rawMerchant ? `Quick Add · Repaid by ${rawMerchant}` : 'Quick Add · Repaid by someone else') : 'Quick Add',
    source: 'manual',
    needsReview: false
  };
  tx.dedupeKey = engine.buildDedupeHash(tx);

  const monthKey = engine.toCycleKey(tx.date, settings.salaryDay, settings.cycleStartOverrides);
  const prevTx = await storage.readCycle(monthKey, settings);
  const prevSummary = engine.calculateMonthlySummary(prevTx, settings, monthKey);
  await storage.addTransaction(tx);
  const nextTx = await storage.readCycle(monthKey, settings);
  const nextSummary = engine.calculateMonthlySummary(nextTx, settings, monthKey);

  const alerts = engine.evaluateAlerts(prevSummary, nextSummary, tx, settings);
  await storage.sendNotifications(alerts);

  Script.complete();
}

await main();

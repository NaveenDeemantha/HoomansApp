const assert = require('assert');
const engine = require('../scriptable/ExpenseTracker/lib/parser');

const settings = Object.assign({}, engine.DEFAULT_SETTINGS, {
  onboarded: true,
  currency: 'LKR ',
  monthlyIncome: 280000,
  salaryDay: 1, // Calendar month for baseline tests; salaryDay=25 tested explicitly below!
  savingsGoal: 60000, // spendableBudget = 220,000
  creditCardLimit: 300000,
  creditCardLast4: '4821',
  creditCardDueDay: 25,
  recurringBills: [
    { id: 'bill_rent', name: 'Apartment Rent', amount: 45000, dueDay: 2, category: 'bills', paymentMethod: 'bank', active: true },
    { id: 'bill_dialog', name: 'Dialog Postpaid', amount: 4200, dueDay: 22, category: 'bills', paymentMethod: 'credit_card', active: true }
  ],
  notifications: {
    enabled: true,
    onEverySms: true,
    budgetThresholds: [75, 90, 100],
    ccThresholds: [30, 75, 90]
  }
});

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS:', name);
  } catch (err) {
    console.error('FAIL:', name);
    console.error(err);
    process.exitCode = 1;
  }
}

test('Formats LKR with commas + always 2 decimals (and input helpers)', () => {
  assert.strictEqual(engine.formatMoney(90295, 'LKR '), 'LKR 90,295.00');
  assert.strictEqual(engine.formatMoney(280000, 'LKR '), 'LKR 280,000.00');
  assert.strictEqual(engine.formatMoney(4850.5, 'LKR '), 'LKR 4,850.50');
  assert.strictEqual(engine.formatMoney(280000, 'LKR ', true), 'LKR 280k');
  assert.strictEqual(engine.formatMoney(1250000, 'LKR ', true), 'LKR 1.3M');
  assert.strictEqual(engine.formatAmountInput(90000), '90,000.00');
  assert.strictEqual(engine.parseAmountInput('90,295.00'), 90295);
  assert.strictEqual(engine.parseAmountInput('LKR 110,000.50'), 110000.5);
});

test('Parses Sri Lankan Bank LKR debit SMS cleanly (Keells)', () => {
  const sms = 'Your A/c XX5678 has been debited by LKR 4,850.00 at KEELLS SUPER COLOMBO on 19/12/2026. Avl Bal: LKR 168,400.00.';
  const res = engine.parseSms(sms, settings, '2026-12-19T09:00:00Z');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.transaction.type, 'debit');
  assert.strictEqual(res.transaction.amount, 4850);
  assert.strictEqual(res.transaction.paymentMethod, 'bank');
  assert.strictEqual(res.transaction.accountLast4, '5678');
  assert.strictEqual(res.transaction.category, 'groceries');
  assert.strictEqual(res.transaction.availableBalance, 168400);
});

test('Parses Sri Lankan Credit Card LKR SMS (Sampath Visa + Uber Eats)', () => {
  const sms = 'Purchase of LKR 12,450.00 on your Sampath Visa Credit Card ending 4821 at UBER EATS COLOMBO on 19-Dec-26. Avl Credit Limit: LKR 242,550.00.';
  const res = engine.parseSms(sms, settings, '2026-12-19T10:00:00Z');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.transaction.type, 'debit');
  assert.strictEqual(res.transaction.amount, 12450);
  assert.strictEqual(res.transaction.paymentMethod, 'credit_card');
  assert.strictEqual(res.transaction.accountLast4, '4821');
  assert.strictEqual(res.transaction.category, 'food');
  assert.strictEqual(res.transaction.availableCreditLimit, 242550);
});

test('Parses LKR incoming credit SMS', () => {
  const sms = 'Your A/c XX5678 has been credited with LKR 35,000.00 from HOOMANS DIGITAL RETAINER on 19-Dec-26. Avl Bal: LKR 203,400.00.';
  const res = engine.parseSms(sms, settings, '2026-12-19T11:00:00Z');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.transaction.type, 'credit');
  assert.strictEqual(res.transaction.amount, 35000);
  assert.strictEqual(res.transaction.category, 'income');
});

test('Parses Credit Card settlement SMS as transfer', () => {
  const sms = 'Card settlement of LKR 50,000.00 received towards your Credit Card ending 4821 on 19-Dec-26.';
  const res = engine.parseSms(sms, settings, '2026-12-19T12:00:00Z');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.transaction.type, 'transfer');
  assert.strictEqual(res.transaction.paymentMethod, 'credit_card');
  assert.strictEqual(res.transaction.amount, 50000);
});

test('Ignores OTP, declined, and promo SMS', () => {
  const otp = 'Your OTP for HNB Card ending 4821 transaction of LKR 12,450.00 is 492817. Do not share this code.';
  const promo = 'Pre-approved instant loan of LKR 1,000,000! Apply now!';
  const failed = 'Your transaction of LKR 4,200 on Card 4821 was unsuccessful.';
  assert.strictEqual(engine.parseSms(otp, settings).ok, false);
  assert.strictEqual(engine.parseSms(promo, settings).ok, false);
  assert.strictEqual(engine.parseSms(failed, settings).ok, false);
});

test('Computes recurring bills, free-to-spend, daily series, projections & alerts', () => {
  const refDate = '2026-12-19T12:00:00'; // Day 19 of 31
  const initialTx = [
    { id: '1', date: '2026-12-02T10:00:00', type: 'debit', amount: 45000, paymentMethod: 'bank', merchant: 'Apartment Rent', category: 'bills', recurringId: 'bill_rent' },
    { id: '2', date: '2026-12-10T10:00:00', type: 'debit', amount: 85000, paymentMethod: 'credit_card', merchant: 'Shopping', category: 'shopping' },
    { id: '3', date: '2026-12-15T10:00:00', type: 'debit', amount: 115000, paymentMethod: 'bank', merchant: 'Groceries & Bills', category: 'groceries' }
  ];
  const prevSummary = engine.calculateMonthlySummary(initialTx, settings, '2026-12', refDate);
  assert.strictEqual(prevSummary.spendableBudget, 220000);
  // Only bank/cash expenses count in Spendable Spent (45k + 115k = 160k); 85k CC is tracked separately on CC!
  assert.strictEqual(prevSummary.totalDebit, 160000);
  assert.strictEqual(prevSummary.ccNetUsed, 85000);
  assert.strictEqual(prevSummary.unpaidBillsTotal, 4200); // Rent paid, Dialog unpaid
  assert.strictEqual(prevSummary.freeToSpend, 220000 - 160000 - 4200);
  assert.strictEqual(prevSummary.dailySeries.length, 31);
  assert.strictEqual(prevSummary.dailySeries[18].cumulative, 160000); // Day 19
  assert.strictEqual(prevSummary.dailySeries[20].cumulative, null); // Future day 21

  // Add LKR 10,000 CC spend -> CC climbs to 95,000 (31.7% -> crosses 30% CC alert!), Spendable stays 160,000!
  const newCCTx = {
    id: '4',
    date: '2026-12-19T11:30:00',
    type: 'debit',
    amount: 10000,
    paymentMethod: 'credit_card',
    merchant: 'Odel Colombo',
    category: 'shopping'
  };
  const afterCC = engine.calculateMonthlySummary(initialTx.concat([newCCTx]), settings, '2026-12', refDate);
  assert.strictEqual(afterCC.totalDebit, 160000); // Spendable untouched by CC purchase!
  assert.strictEqual(afterCC.ccUsedPct, 31.7);
  const ccAlerts = engine.evaluateAlerts(prevSummary, afterCC, newCCTx, settings);
  assert.ok(ccAlerts.some((a) => a.title.includes('30%')));
  assert.ok(!ccAlerts.some((a) => a.title.includes('75%')));

  // Now repay LKR 10,000 to CC from Income -> Spendable climbs to 170,000 (77.3% -> crosses 75% budget alert!), CC drops back to 85,000
  const repayTx = {
    id: '5',
    date: '2026-12-19T11:45:00',
    type: 'transfer',
    amount: 10000,
    paymentMethod: 'bank',
    category: 'transfer',
    merchant: 'CC Repayment'
  };
  const afterRepay = engine.calculateMonthlySummary(initialTx.concat([newCCTx, repayTx]), settings, '2026-12', refDate);
  assert.strictEqual(afterRepay.budgetUsedPct, 77.3);
  assert.strictEqual(afterRepay.ccNetUsed, 85000);
  assert.ok(afterRepay.projectedMonthSpend > 250000);

  const repayAlerts = engine.evaluateAlerts(afterCC, afterRepay, repayTx, settings);
  assert.ok(repayAlerts.some((a) => a.title.includes('75%')));
});

test('Tracks Koko installments, overdue reminders, CC due reminders, and heatmap', () => {
  const refDate = '2026-12-23T10:00:00'; // Day 23 -> CC due Day 25 (2d away <= 3d), Koko due Day 24 (1d away <= 2d)
  const cfg = Object.assign({}, settings, {
    creditCardDueDay: 25,
    kokoPlans: [
      { id: 'k1', name: 'Odel Sneakers', provider: 'Koko', totalAmount: 36000, totalInstallments: 3, paidInstallments: 1, monthlyAmount: 12000, dueDay: 24, paymentMethod: 'credit_card', lastPaidMonth: '', active: true }
    ],
    reminders: [
      { id: 'r1', title: 'Move Savings', note: 'LKR 60k', repeat: 'monthly', dueDay: 25, doneMonth: '', active: true },
      { id: 'r2', title: 'One-time Check', note: 'Verify', repeat: 'once', onceDate: '2026-12-24', done: false, active: true }
    ]
  });
  const tx = [
    { id: 't1', date: '2026-12-10T10:00:00', type: 'debit', amount: 40000, paymentMethod: 'bank', category: 'shopping' },
    { id: 't2', date: '2026-12-15T10:00:00', type: 'debit', amount: 10000, paymentMethod: 'bank', category: 'food' },
    { id: 't3', date: '2026-12-16T10:00:00', type: 'debit', amount: 15000, paymentMethod: 'credit_card', category: 'shopping' }
  ];
  const s = engine.calculateMonthlySummary(tx, cfg, '2026-12', refDate);
  assert.strictEqual(s.kokoUnpaidThisMonth, 12000);
  assert.strictEqual(s.kokoTotalRemainingDebt, 24000);
  assert.strictEqual(s.noSpendDays, 20); // 23 days elapsed, 3 days with spend (2 bank + 1 CC) -> 20 no-spend days
  assert.strictEqual(s.dailySeries[9].heatLevel, 4); // Day 10 max spend = level 4
  assert.ok(s.activeReminders.some((r) => r.kind === 'credit_card'));
  assert.ok(s.activeReminders.some((r) => r.kind === 'koko'));
  assert.ok(s.activeReminders.some((r) => r.kind === 'custom' && r.title === 'Move Savings'));
  assert.ok(s.activeReminders.some((r) => r.kind === 'custom' && r.title === 'One-time Check'));
});

test('Parses Siri natural voice phrases into structured LKR transactions', () => {
  const v1 = engine.parseVoicePhrase('2500 card lunch at barista', settings);
  assert.strictEqual(v1.ok, true);
  assert.strictEqual(v1.transaction.amount, 2500);
  assert.strictEqual(v1.transaction.paymentMethod, 'credit_card');
  assert.strictEqual(v1.transaction.category, 'food');

  const v2 = engine.parseVoicePhrase('1800 cash pickme', settings);
  assert.strictEqual(v2.ok, true);
  assert.strictEqual(v2.transaction.amount, 1800);
  assert.strictEqual(v2.transaction.paymentMethod, 'cash');
  assert.strictEqual(v2.transaction.category, 'transport');

  const v3 = engine.parseVoicePhrase('35,000 credit freelance', settings);
  assert.strictEqual(v3.ok, true);
  assert.strictEqual(v3.transaction.type, 'credit');
  assert.strictEqual(v3.transaction.amount, 35000);
});

test('Tracks CC purchases strictly on CC balance and deducts Spendable Cash ONLY when repaying CC', () => {
  const refDate = '2026-12-19T12:00:00';
  const cfg = Object.assign({}, settings, {
    monthlyIncome: 200000,
    savingsGoal: 0,
    creditCardLimit: 300000,
    creditCardOpeningBalance: 45000
  });

  // Case 1: Fresh month, paying LKR 45,000 existing CC outstanding via Transfer / CC -> deducts from Spendable & clears CC
  const s1 = engine.calculateMonthlySummary([
    { id: 'c1', date: refDate, type: 'transfer', amount: 45000, paymentMethod: 'bank', category: 'transfer', merchant: 'CC Outstanding Payment' }
  ], cfg, '2026-12', refDate);
  assert.strictEqual(s1.totalDebit, 45000);
  assert.strictEqual(s1.remainingBudget, 155000);
  assert.strictEqual(s1.ccNetUsed, 0);

  // Case 2: Exact user scenario — 90k income, 50k savings (40k spendable), 110k CC limit, 0 opening
  // Step A: Spend 6,500 on CC -> Spendable Remaining STAYS 40,000! CC Used = 6,500, CC Available = 103,500!
  const userCfg = Object.assign({}, settings, {
    monthlyIncome: 90000,
    savingsGoal: 50000,
    creditCardLimit: 110000,
    creditCardOpeningBalance: 0
  });
  const sUserBefore = engine.calculateMonthlySummary([
    { id: 'u1', date: refDate, type: 'debit', amount: 6500, paymentMethod: 'credit_card', merchant: 'Lunch', category: 'food' }
  ], userCfg, '2026-12', refDate);
  assert.strictEqual(sUserBefore.spendableBudget, 40000);
  assert.strictEqual(sUserBefore.totalDebit, 0);
  assert.strictEqual(sUserBefore.remainingBudget, 40000);
  assert.strictEqual(sUserBefore.ccSpend, 6500);
  assert.strictEqual(sUserBefore.ccNetUsed, 6500);
  assert.strictEqual(sUserBefore.ccAvailable, 103500);
  assert.strictEqual(sUserBefore.byCategoryExpenses.food, 6500);

  // Step B: Repay 6,500 to CC from in-hand spending budget -> Spendable Remaining drops 40,000 -> 33,500, CC returns to 0 / 110,000!
  const sUserAfter = engine.calculateMonthlySummary([
    { id: 'u1', date: refDate, type: 'debit', amount: 6500, paymentMethod: 'credit_card', merchant: 'Lunch', category: 'food' },
    { id: 'u2', date: refDate, type: 'transfer', amount: 6500, paymentMethod: 'bank', category: 'transfer', merchant: 'CC Repayment' }
  ], userCfg, '2026-12', refDate);
  assert.strictEqual(sUserAfter.totalDebit, 6500);
  assert.strictEqual(sUserAfter.remainingBudget, 33500);
  assert.strictEqual(sUserAfter.ccSpend, 6500);
  assert.strictEqual(sUserAfter.ccPayments, 6500);
  assert.strictEqual(sUserAfter.ccNetUsed, 0);
  assert.strictEqual(sUserAfter.ccAvailable, 110000);
  assert.strictEqual(sUserAfter.savingsRemaining, 50000);

  // Case 3: Partial repayment (repay 3,000 of 6,500 CC spend) -> Spendable drops by 3,000 (to 37,000), CC Used drops to 3,500
  const sPartial = engine.calculateMonthlySummary([
    { id: 'u1', date: refDate, type: 'debit', amount: 6500, paymentMethod: 'credit_card', merchant: 'Lunch', category: 'food' },
    { id: 'u2', date: refDate, type: 'transfer', amount: 3000, paymentMethod: 'bank', category: 'transfer', merchant: 'Partial CC Repay' }
  ], userCfg, '2026-12', refDate);
  assert.strictEqual(sPartial.totalDebit, 3000);
  assert.strictEqual(sPartial.remainingBudget, 37000);
  assert.strictEqual(sPartial.ccNetUsed, 3500);
  assert.strictEqual(sPartial.ccAvailable, 106500);

  // Case 4: Mixed — 30k opening + 15k CC swipe + 20k CC repayment -> Spendable spent = 20k, CC Used = 25k
  const cfg3 = Object.assign({}, cfg, { creditCardOpeningBalance: 30000 });
  const s4 = engine.calculateMonthlySummary([
    { id: 'c4a', date: refDate, type: 'debit', amount: 15000, paymentMethod: 'credit_card', merchant: 'Uber Eats', category: 'food' },
    { id: 'c4b', date: refDate, type: 'transfer', amount: 20000, paymentMethod: 'bank', category: 'transfer', merchant: 'CC Repayment' }
  ], cfg3, '2026-12', refDate);
  assert.strictEqual(s4.totalDebit, 20000);
  assert.strictEqual(s4.remainingBudget, 180000);
  assert.strictEqual(s4.ccNetUsed, 25000);
});

test('Strictly locks away Savings Goal so app guides spending from Spendable Budget only', () => {
  const refDate = '2026-12-15T12:00:00'; // Day 15 of 31
  const cfg = Object.assign({}, settings, {
    monthlyIncome: 280000,
    savingsGoal: 60000 // spendableBudget = 220,000
  });

  // Spent 230,000 -> within 280k raw income, but 10,000 OVER 220k spendable budget -> touching savings!
  const prev = engine.calculateMonthlySummary([
    { id: 's1', date: refDate, type: 'debit', amount: 210000, paymentMethod: 'bank', category: 'bills' }
  ], cfg, '2026-12', refDate);
  const next = engine.calculateMonthlySummary([
    { id: 's1', date: refDate, type: 'debit', amount: 210000, paymentMethod: 'bank', category: 'bills' },
    { id: 's2', date: refDate, type: 'debit', amount: 20000, paymentMethod: 'bank', category: 'shopping' }
  ], cfg, '2026-12', refDate);

  assert.strictEqual(next.spendableBudget, 220000);
  assert.strictEqual(next.remainingBudget, -10000);
  assert.strictEqual(next.touchingSavings, true);
  assert.strictEqual(next.savingsRemaining, 50000); // 60k goal - 10k overspend
  assert.ok(next.projectedSurplus < 0); // Compared against 220k spendable, NOT 280k income

  const alerts = engine.evaluateAlerts(prev, next, { type: 'debit', amount: 20000, paymentMethod: 'bank', merchant: 'Odel' }, cfg);
  assert.ok(alerts.some((a) => a.title.includes('Savings Goal')));
});

test('Tracks lendings (owed to me), borrowings (I owe), partial settlements & due reminders', () => {
  const refDate = '2026-12-19T12:00:00';
  const cfg = Object.assign({}, settings, {
    loans: [
      { id: 'l1', direction: 'lent', person: 'Kasun', totalAmount: 18000, settledAmount: 6000, dueDate: '2026-12-21', active: true },
      { id: 'l2', direction: 'borrowed', person: 'Nimal', totalAmount: 25000, settledAmount: 10000, dueDate: '2026-12-20', active: true },
      { id: 'l3', direction: 'lent', person: 'Done Friend', totalAmount: 5000, settledAmount: 5000, dueDate: '2026-12-10', active: true }
    ]
  });
  const s = engine.calculateMonthlySummary([], cfg, '2026-12', refDate);
  assert.strictEqual(s.totalLentOutstanding, 12000);
  assert.strictEqual(s.totalBorrowedOutstanding, 15000);
  assert.strictEqual(s.netLoanPosition, -3000);
  assert.ok(s.activeReminders.some((r) => r.kind === 'loan' && r.title.includes('Repay Nimal')));
  assert.ok(s.activeReminders.some((r) => r.kind === 'loan' && r.title.includes('Collect from Kasun')));
});

test('Holds full 12-month CC installment on CC limit and releases monthly as repaid from Spendable Cash', () => {
  const refDate = '2026-12-19T12:00:00';
  const baseCfg = Object.assign({}, settings, {
    monthlyIncome: 90000,
    savingsGoal: 50000, // spendableBudget = 40,000
    creditCardLimit: 110000,
    creditCardOpeningBalance: 0,
    creditCardDueDay: 25,
    kokoPlans: [
      {
        id: 'epp_12m',
        name: 'Laptop 12M 0%',
        provider: 'CC Installment',
        holdCCLimit: true,
        totalAmount: 60000,
        totalInstallments: 12,
        paidInstallments: 0,
        monthlyAmount: 5000,
        dueDay: 25,
        paymentMethod: 'bank',
        lastPaidMonth: '',
        active: true
      }
    ]
  });

  // Step 1: Day 1 after 12M installment purchase -> 60,000 held on CC limit, Avail = 50,000, Spendable STILL 40,000!
  const s1 = engine.calculateMonthlySummary([], baseCfg, '2026-12', refDate);
  assert.strictEqual(s1.ccInstallmentHeld, 60000);
  assert.strictEqual(s1.ccRegularUsed, 0);
  assert.strictEqual(s1.ccNetUsed, 60000);
  assert.strictEqual(s1.ccAvailable, 50000);
  assert.strictEqual(s1.ccDueThisMonth, 5000); // Only Month 1 installment due this month!
  assert.strictEqual(s1.remainingBudget, 40000);

  // Step 2: Also spend 6,500 regular CC swipe -> Regular = 6,500, Held = 60,000, Total CC Used = 66,500, Avail = 43,500, Due = 11,500
  const txSwipe = { id: 'tx_cc1', date: refDate, type: 'debit', amount: 6500, paymentMethod: 'credit_card', merchant: 'Lunch', category: 'food' };
  const s2 = engine.calculateMonthlySummary([txSwipe], baseCfg, '2026-12', refDate);
  assert.strictEqual(s2.ccRegularUsed, 6500);
  assert.strictEqual(s2.ccInstallmentHeld, 60000);
  assert.strictEqual(s2.ccNetUsed, 66500);
  assert.strictEqual(s2.ccAvailable, 43500);
  assert.strictEqual(s2.ccDueThisMonth, 11500);
  assert.strictEqual(s2.remainingBudget, 40000);

  // Step 3: Pay Month 1 installment (5,000) -> Spendable drops 40k -> 35k, Held drops 60k -> 55k, Avail rises 43.5k -> 48.5k, Regular STAYS 6,500!
  const cfgAfterM1 = Object.assign({}, baseCfg, {
    kokoPlans: [Object.assign({}, baseCfg.kokoPlans[0], { paidInstallments: 1, lastPaidMonth: '2026-12' })]
  });
  const txInst1 = {
    id: 'tx_epp1',
    date: refDate,
    type: 'transfer',
    amount: 5000,
    paymentMethod: 'bank',
    category: 'transfer',
    merchant: 'Laptop 12M 0% (CC Installment 1/12)',
    kokoPlanId: 'epp_12m',
    ccInstallmentRelease: true
  };
  const s3 = engine.calculateMonthlySummary([txSwipe, txInst1], cfgAfterM1, '2026-12', refDate);
  assert.strictEqual(s3.ccInstallmentHeld, 55000);
  assert.strictEqual(s3.ccRegularUsed, 6500); // NOT double-released!
  assert.strictEqual(s3.ccNetUsed, 61500);
  assert.strictEqual(s3.ccAvailable, 48500);
  assert.strictEqual(s3.ccDueThisMonth, 6500); // Only regular CC swipe remains due this month
  assert.strictEqual(s3.totalDebit, 5000);
  assert.strictEqual(s3.remainingBudget, 35000);

  // Step 4: Repay regular 6,500 CC balance -> Spendable drops 35k -> 28.5k, Regular = 0, Held = 55k, Avail = 55k!
  const txRepay = { id: 'tx_rep1', date: refDate, type: 'transfer', amount: 6500, paymentMethod: 'bank', category: 'transfer', merchant: 'CC Repayment' };
  const s4 = engine.calculateMonthlySummary([txSwipe, txInst1, txRepay], cfgAfterM1, '2026-12', refDate);
  assert.strictEqual(s4.ccRegularUsed, 0);
  assert.strictEqual(s4.ccInstallmentHeld, 55000);
  assert.strictEqual(s4.ccNetUsed, 55000);
  assert.strictEqual(s4.ccAvailable, 55000);
  assert.strictEqual(s4.ccDueThisMonth, 0);
  assert.strictEqual(s4.totalDebit, 11500);
  assert.strictEqual(s4.remainingBudget, 28500);
  assert.strictEqual(s4.savingsRemaining, 50000);
  assert.strictEqual(s4.ccRepayments.length, 2);
});

test('Calculates salary cycle from 25th to 24th of next month (remaining, safe daily, chart days & payday rollover)', () => {
  const salCfg = Object.assign({}, settings, {
    monthlyIncome: 90000,
    savingsGoal: 50000, // Spendable = 40,000
    salaryDay: 25
  });

  // On Dec 19, 2026 -> Active salary cycle is Nov 25 – Dec 24 (30 days total)
  const refDec19 = '2026-12-19T12:00:00';
  const cycleKey = engine.toCycleKey(refDec19, 25);
  assert.strictEqual(cycleKey, '2026-12');
  const bounds = engine.getCycleBounds(cycleKey, 25);
  assert.strictEqual(bounds.startKey, '2026-11-25');
  assert.strictEqual(bounds.endKey, '2026-12-24');
  assert.strictEqual(bounds.daysInCycle, 30);
  assert.deepStrictEqual(bounds.storageMonths, ['2026-11', '2026-12']);

  // Mix of Nov 24 (PREVIOUS cycle - excluded!), Nov 27 (THIS cycle), Dec 19 (THIS cycle), Dec 25 (NEXT cycle - excluded!)
  const allTxs = [
    { id: 'old', date: '2026-11-24T10:00:00', type: 'debit', amount: 15000, paymentMethod: 'bank', category: 'bills' },
    { id: 'c1', date: '2026-11-27T10:00:00', type: 'debit', amount: 10000, paymentMethod: 'bank', category: 'groceries' },
    { id: 'c2', date: '2026-12-19T10:00:00', type: 'debit', amount: 6000, paymentMethod: 'bank', category: 'food' },
    { id: 'next', date: '2026-12-25T10:00:00', type: 'debit', amount: 8000, paymentMethod: 'bank', category: 'food' }
  ];

  const s = engine.calculateMonthlySummary(allTxs, salCfg, cycleKey, refDec19);
  assert.strictEqual(s.daysInMonth, 30);
  assert.strictEqual(s.currentDay, 25); // Nov 25 (Day 1) .. Dec 19 (Day 25)
  assert.strictEqual(s.daysRemaining, 6); // Dec 19, 20, 21, 22, 23, 24 -> 6 days until Dec 25 payday!
  assert.strictEqual(s.totalDebit, 16000); // Only Nov 27 (10k) + Dec 19 (6k)! Nov 24 & Dec 25 excluded!
  assert.strictEqual(s.remainingBudget, 24000); // 40,000 - 16,000
  assert.strictEqual(s.safeDailySpend, 4000); // 24,000 / 6 days to payday!
  assert.strictEqual(s.dailySeries[0].day, 25); // Starts on Nov 25
  assert.strictEqual(s.dailySeries[0].monthShort, 'Nov');
  assert.strictEqual(s.dailySeries[6].day, 1); // Dec 1
  assert.strictEqual(s.dailySeries[6].isMonthStart, true);
  assert.strictEqual(s.dailySeries[29].day, 24); // Ends on Dec 24

  // On Dec 25, 2026 (Payday!) -> Automatically rolls into NEW cycle Dec 25 – Jan 24 (Day 1 of 31)!
  const refDec25 = '2026-12-25T09:00:00';
  const nextCycleKey = engine.toCycleKey(refDec25, 25);
  assert.strictEqual(nextCycleKey, '2027-01');
  const sNext = engine.calculateMonthlySummary(allTxs, salCfg, nextCycleKey, refDec25);
  assert.strictEqual(sNext.daysInMonth, 31); // Dec 25..31 (7) + Jan 1..24 (24) = 31 days
  assert.strictEqual(sNext.currentDay, 1);
  assert.strictEqual(sNext.daysRemaining, 31);
  assert.strictEqual(sNext.totalDebit, 8000); // Only Dec 25 spend!
  assert.strictEqual(sNext.remainingBudget, 32000); // 40,000 - 8,000
});

test('Suppresses CC due reminders & CC alerts when hasCreditCard is disabled', () => {
  const refDate = '2026-12-23T10:00:00';
  const noCCCfg = Object.assign({}, settings, {
    hasCreditCard: false,
    creditCardLimit: 300000,
    creditCardDueDay: 25
  });
  const s = engine.calculateMonthlySummary([
    { id: 'nc1', date: '2026-12-10T10:00:00', type: 'debit', amount: 120000, paymentMethod: 'credit_card', category: 'shopping' }
  ], noCCCfg, '2026-12', refDate);
  assert.ok(!s.activeReminders.some((r) => r.kind === 'credit_card'));

  const prev = engine.calculateMonthlySummary([], noCCCfg, '2026-12', refDate);
  const alerts = engine.evaluateAlerts(prev, s, { type: 'debit', amount: 120000, paymentMethod: 'credit_card', merchant: 'Test' }, noCCCfg);
  assert.ok(!alerts.some((a) => a.title.includes('Credit Card')));
});

test('Builds 24-hour hourly spending series cleanly for a given date', () => {
  const ref = '2026-12-19T16:30:00';
  const txs = [
    { id: 'h1', date: '2026-12-19T09:15:00', type: 'debit', amount: 2850, paymentMethod: 'bank', merchant: 'PickMe Ride' },
    { id: 'h2', date: '2026-12-19T13:10:00', type: 'debit', amount: 1650, paymentMethod: 'cash', merchant: 'Lunch' },
    { id: 'h3', date: '2026-12-19T13:45:00', type: 'debit', amount: 6500, paymentMethod: 'credit_card', merchant: 'CC Coffee' }, // excluded from cash hourly
    { id: 'h4', date: '2026-12-19T15:00:00', type: 'transfer', amount: 6500, paymentMethod: 'bank', category: 'transfer', merchant: 'CC Repay' }
  ];
  const hr = engine.calculateHourlySeries(txs, '2026-12-19', ref);
  assert.strictEqual(hr.hours.length, 24);
  assert.strictEqual(hr.currentHour, 16);
  assert.strictEqual(hr.dayTotal, 11000); // 2850 + 1650 + 6500 CC repay
  assert.strictEqual(hr.hours[9].spend, 2850);
  assert.strictEqual(hr.hours[9].topMerchant, 'PickMe Ride');
  assert.strictEqual(hr.hours[13].spend, 1650);
  assert.strictEqual(hr.hours[15].cumulative, 11000);
  assert.strictEqual(hr.hours[20].isFuture, true);
  assert.strictEqual(hr.hours[20].cumulative, null);
});

test('Resolves custom monthly reminders across 25th salary cycle & tracks ccCycleUnpaid for rollover', () => {
  const salCfg = Object.assign({}, settings, {
    salaryDay: 25,
    creditCardLimit: 110000,
    creditCardOpeningBalance: 0,
    reminders: [
      { id: 'rem_1st', title: 'Pay Rent', note: '1st of month', repeat: 'monthly', dueDay: 1, doneMonth: '', active: true },
      { id: 'rem_26th', title: 'Transfer Savings', note: '26th after salary', repeat: 'monthly', dueDay: 26, doneMonth: '', active: true }
    ]
  });

  // On Nov 29, 2026 inside Nov 25 – Dec 24 cycle:
  // - Day 1 maps to Dec 1 (+2d away, NOT overdue!)
  // - Day 26 maps to Nov 26 (-3d overdue!)
  const sNov29 = engine.calculateMonthlySummary([
    { id: 'cc1', date: '2026-11-28T10:00:00', type: 'debit', amount: 6500, paymentMethod: 'credit_card', category: 'food' },
    { id: 'cc2', date: '2026-11-29T10:00:00', type: 'transfer', amount: 2000, paymentMethod: 'bank', category: 'transfer', merchant: 'CC Repay' }
  ], salCfg, '2026-12', '2026-11-29T12:00:00');

  const r1 = sNov29.activeReminders.find((r) => r.refId === 'rem_1st');
  const r26 = sNov29.activeReminders.find((r) => r.refId === 'rem_26th');
  assert.ok(r1 && r1.daysUntil === 2 && r1.urgent === false);
  assert.ok(r26 && r26.daysUntil === -3 && r26.urgent === true);
  assert.strictEqual(sNov29.ccCycleUnpaid, 4500);
});

test('Computes Credit Card balance chronologically so earlier repayments never eat future CC swipes', () => {
  const cfg = Object.assign({}, settings, {
    monthlyIncome: 90000,
    savingsGoal: 50000,
    creditCardLimit: 110000,
    creditCardOpeningBalance: 0
  });
  // Earlier repayment of 3,010 (for an old unrecorded bill when opening was 0), then LATER a new 5,000 CC swipe:
  // Old non-chronological bug showed 5,000 - 3,010 = 1,990! Chronological balance MUST show EXACT 5,000!
  const txs = [
    { id: 'r1', date: '2026-12-10T10:00:00', type: 'transfer', amount: 3010, paymentMethod: 'bank', category: 'transfer', merchant: 'Prior CC Repay' },
    { id: 's1', date: '2026-12-19T14:00:00', type: 'debit', amount: 5000, paymentMethod: 'credit_card', merchant: 'Shopping', category: 'shopping' }
  ];
  const s = engine.calculateMonthlySummary(txs, cfg, '2026-12', '2026-12-19T18:00:00');
  assert.strictEqual(s.ccRegularUsed, 5000);
  assert.strictEqual(s.ccNetUsed, 5000);
  assert.strictEqual(s.ccAvailable, 105000);
  assert.strictEqual(s.ccSpend, 5000);
  assert.strictEqual(s.ccPayments, 3010);
  assert.strictEqual(s.totalDebit, 3010); // Only the 3,010 cash repayment reduced Spendable Remaining!
  assert.strictEqual(s.remainingBudget, 36990);
});

test('Allows third-party (Someone Else) CC repayment without deducting from Spendable Remaining', () => {
  const cfg = Object.assign({}, settings, {
    monthlyIncome: 90000,
    savingsGoal: 50000, // Spendable = 40,000
    creditCardLimit: 110000,
    creditCardOpeningBalance: 0
  });
  const txs = [
    // Sister's purchase of 15,000 on my CC + my own 5,000 CC purchase
    { id: 'c1', date: '2026-12-10T10:00:00', type: 'debit', amount: 15000, paymentMethod: 'credit_card', merchant: 'Odel (Sister)', category: 'shopping' },
    { id: 'c2', date: '2026-12-12T12:00:00', type: 'debit', amount: 5000, paymentMethod: 'credit_card', merchant: 'Dinner', category: 'food' },
    // Sister repays her 15,000 directly -> restores CC limit, does NOT deduct Spendable Remaining!
    { id: 'r1', date: '2026-12-14T15:00:00', type: 'transfer', amount: 15000, paymentMethod: 'external', excludeFromSpendable: true, paidBy: 'Sister', merchant: 'CC Repayment (Sister)', category: 'transfer' },
    // I repay my 5,000 from Income -> restores remaining CC limit AND deducts 5,000 from Spendable Remaining
    { id: 'r2', date: '2026-12-15T18:00:00', type: 'transfer', amount: 5000, paymentMethod: 'bank', merchant: 'CC Repayment', category: 'transfer' }
  ];
  const s = engine.calculateMonthlySummary(txs, cfg, '2026-12', '2026-12-19T18:00:00');
  assert.strictEqual(s.ccRegularUsed, 0);
  assert.strictEqual(s.ccNetUsed, 0);
  assert.strictEqual(s.ccAvailable, 110000);
  assert.strictEqual(s.ccPayments, 20000);
  assert.strictEqual(s.ccExternalPayments, 15000);
  assert.strictEqual(s.ccMyPayments, 5000);
  assert.strictEqual(s.totalDebit, 5000); // Sister's 15,000 did NOT reduce my Spendable Remaining!
  assert.strictEqual(s.remainingBudget, 35000); // 40,000 - 5,000
  assert.strictEqual(s.directBankSpend, 0);
  assert.strictEqual(s.ccRepayments.length, 2);

  // Hourly spend on Dec 14 (day Sister repaid) must be 0 (not counted as my cash spending!)
  const hr = engine.calculateHourlySeries(txs, '2026-12-14', '2026-12-19T18:00:00');
  assert.strictEqual(hr.dayTotal, 0);
});

test('Supports Someone Else CC repayments via Voice, SMS repayment parsing & CC Hold-Limit installments', () => {
  // 1. Voice phrase: sister repays CC
  const v = engine.parseVoicePhrase('15000 cc repay paid by sister', settings);
  assert.strictEqual(v.ok, true);
  assert.strictEqual(v.transaction.type, 'transfer');
  assert.strictEqual(v.transaction.paymentMethod, 'external');
  assert.strictEqual(v.transaction.excludeFromSpendable, true);
  assert.strictEqual(v.transaction.paidBy, 'Sister');

  // 2. SMS with "repayment" keyword parses as transfer
  const sms = engine.parseSms('Credit card repayment of LKR 6,500.00 received for Visa xx4821.', settings);
  assert.strictEqual(sms.ok, true);
  assert.strictEqual(sms.transaction.type, 'transfer');
  assert.strictEqual(sms.transaction.amount, 6500);

  // 3. CC Hold-Limit 12-month installment repaid by Someone Else releases CC hold WITHOUT reducing Spendable
  const cfg = Object.assign({}, settings, {
    monthlyIncome: 90000,
    savingsGoal: 50000,
    creditCardLimit: 110000,
    creditCardOpeningBalance: 0,
    kokoPlans: [
      { id: 'ext_inst', name: 'Sister Phone 12mo', provider: 'CC Installment', holdCCLimit: true, totalAmount: 60000, totalInstallments: 12, paidInstallments: 1, monthlyAmount: 5000, dueDay: 25, paymentMethod: 'external', lastPaidMonth: '2026-12', active: true }
    ]
  });
  const extReleaseTx = [
    { id: 'rel1', date: '2026-12-18T10:00:00', type: 'transfer', amount: 5000, paymentMethod: 'external', excludeFromSpendable: true, paidBy: 'Someone Else', category: 'transfer', merchant: 'Sister Phone 12mo (CC Installment 1/12)', kokoPlanId: 'ext_inst', ccInstallmentRelease: true }
  ];
  const s = engine.calculateMonthlySummary(extReleaseTx, cfg, '2026-12', '2026-12-19T12:00:00');
  assert.strictEqual(s.ccInstallmentHeld, 55000); // 11 months remaining held on CC
  assert.strictEqual(s.ccAvailable, 55000); // 110,000 - 55,000
  assert.strictEqual(s.totalDebit, 0); // Spendable untouched!
  assert.strictEqual(s.remainingBudget, 40000);
  assert.strictEqual(s.ccExternalPayments, 5000);
});

test('Builds within-hour exact-timestamp events & day-by-hour series cleanly', () => {
  const txs = [
    { id: 'e1', date: '2026-12-19T14:42:00', type: 'debit', amount: 1800, paymentMethod: 'credit_card', merchant: 'Barista' },
    { id: 'e2', date: '2026-12-19T14:10:00', type: 'debit', amount: 4500, paymentMethod: 'bank', merchant: 'Keells' },
    { id: 'e3', date: '2026-12-19T14:25:00', type: 'transfer', amount: 15000, paymentMethod: 'external', excludeFromSpendable: true, merchant: 'Sister Repay' },
    { id: 'e4', date: '2026-12-19T14:30:00', type: 'credit', amount: 5000, paymentMethod: 'bank', merchant: 'Refund' }
  ];
  const ev = engine.calculateHourEvents(txs, '2026-12-19', 14, true, '2026-12-19T18:00:00');
  assert.strictEqual(ev.hourLabel, '2 PM');
  assert.strictEqual(ev.events.length, 2); // Only Keells (2:10) and Barista (2:42); skips external repay & credit
  assert.strictEqual(ev.events[0].timeShort, '2:10');
  assert.strictEqual(ev.events[0].amount, 4500);
  assert.strictEqual(ev.events[1].timeShort, '2:42');
  assert.strictEqual(ev.events[1].isCC, true);
  assert.strictEqual(ev.hourTotal, 6300);

  const dayHr = engine.calculateHourlySeries(txs, '2026-12-19', '2026-12-19T18:00:00');
  assert.strictEqual(dayHr.hours[14].spend, 4500);
  assert.strictEqual(dayHr.hours[14].ccSpend, 1800);
});

test('Manual/cash credits immediately increase Spendable Remaining while CC refunds restore CC limit', () => {
  const cfg = Object.assign({}, settings, {
    monthlyIncome: 90000,
    savingsGoal: 50000, // base spendable = 40,000
    creditCardLimit: 110000,
    creditCardOpeningBalance: 0,
    countExtraCreditsAsIncome: false // even with SMS credits toggle OFF!
  });
  const txs = [
    // Money received from someone (manual credit to Income/Bank) -> MUST increase Spendable by +10,000!
    { id: 'cr1', date: '2026-12-10T10:00:00', type: 'credit', amount: 10000, paymentMethod: 'bank', source: 'manual', merchant: 'Received from Friend' },
    // Cash received from someone -> MUST increase Spendable by +2,500!
    { id: 'cr2', date: '2026-12-11T10:00:00', type: 'credit', amount: 2500, paymentMethod: 'cash', source: 'manual', merchant: 'Cash from Sister' },
    // Bank SMS salary credit when countExtraCreditsAsIncome is false -> does NOT double-count base salary
    { id: 'sms1', date: '2026-12-01T09:00:00', type: 'credit', amount: 90000, paymentMethod: 'bank', source: 'sms', merchant: 'Salary' },
    // CC purchase 8,000 then CC refund 3,000 -> reduces CC balance to 5,000 without inflating cash spendable!
    { id: 'cc1', date: '2026-12-12T10:00:00', type: 'debit', amount: 8000, paymentMethod: 'credit_card', merchant: 'Daraz' },
    { id: 'cc2', date: '2026-12-13T10:00:00', type: 'credit', amount: 3000, paymentMethod: 'credit_card', source: 'manual', merchant: 'Daraz Refund' }
  ];
  const s = engine.calculateMonthlySummary(txs, cfg, '2026-12', '2026-12-19T12:00:00');
  assert.strictEqual(s.spendableCredits, 12500);
  assert.strictEqual(s.effectiveIncome, 102500); // 90,000 + 10,000 + 2,500
  assert.strictEqual(s.spendableBudget, 52500);  // 102,500 - 50,000 locked savings
  assert.strictEqual(s.remainingBudget, 52500);
  assert.strictEqual(s.ccRegularUsed, 5000);     // 8,000 - 3,000 CC refund
  assert.strictEqual(s.ccAvailable, 105000);
});

test('Supports per-cycle custom payday overrides (e.g. Dec 18 early salary -> Jan 25 = 38 days)', () => {
  const ov = { '2027-01': '2026-12-18' };
  const cfg = Object.assign({}, settings, {
    monthlyIncome: 90000,
    savingsGoal: 50000, // spendable = 40,000
    salaryDay: 25,
    cycleStartOverrides: ov
  });

  // Previous cycle closes cleanly on Dec 17 (Nov 25 -> Dec 17 = 23 days)
  const prevB = engine.getCycleBounds('2026-12', 25, ov);
  assert.strictEqual(prevB.startKey, '2026-11-25');
  assert.strictEqual(prevB.endKey, '2026-12-17');
  assert.strictEqual(prevB.daysInCycle, 23);

  // Stretched December early-salary cycle runs Dec 18 -> Jan 24 = 38 days!
  const decB = engine.getCycleBounds('2027-01', 25, ov);
  assert.strictEqual(decB.startKey, '2026-12-18');
  assert.strictEqual(decB.endKey, '2027-01-24');
  assert.strictEqual(decB.daysInCycle, 38);
  assert.strictEqual(decB.shortLabel, 'Dec 18–Jan 24');
  assert.deepStrictEqual(decB.storageMonths, ['2026-12', '2027-01']);

  // Next cycle resumes regular 25th schedule automatically (Jan 25 -> Feb 24 = 31 days)
  const nextB = engine.getCycleBounds('2027-02', 25, ov);
  assert.strictEqual(nextB.startKey, '2027-01-25');
  assert.strictEqual(nextB.endKey, '2027-02-24');
  assert.strictEqual(nextB.daysInCycle, 31);

  // Today (Dec 22) automatically resolves into 2027-01 (Day 5 of 38, 34d to payday)
  assert.strictEqual(engine.toCycleKey('2026-12-17T23:00:00', 25, ov), '2026-12');
  assert.strictEqual(engine.toCycleKey('2026-12-18T08:00:00', 25, ov), '2027-01');
  assert.strictEqual(engine.toCycleKey('2026-12-22T15:00:00', 25, ov), '2027-01');
  assert.strictEqual(engine.toCycleKey('2027-01-25T09:00:00', 25, ov), '2027-02');

  const txs = [
    { id: 'old1', date: '2026-12-17T18:00:00', type: 'debit', amount: 12000, paymentMethod: 'bank', merchant: 'Before Payday' },
    { id: 'new1', date: '2026-12-18T12:00:00', type: 'debit', amount: 6000, paymentMethod: 'bank', merchant: 'After Early Payday' }
  ];
  const s = engine.calculateMonthlySummary(txs, cfg, '2027-01', '2026-12-22T15:00:00');
  assert.strictEqual(s.daysInMonth, 38);
  assert.strictEqual(s.currentDay, 5);
  assert.strictEqual(s.daysRemaining, 34);
  assert.strictEqual(s.totalDebit, 6000); // Only Dec 18 entry, NOT Dec 17!
  assert.strictEqual(s.remainingBudget, 34000);
  assert.strictEqual(s.safeDailySpend, 1000); // 34,000 / 34 days = LKR 1,000.00/day!
});

test('Tracks Pawning articles, cycle dates, daily/monthly accrued interest, partial repayments & 14-day reminders', () => {
  const refDate = '2026-12-22T12:00:00';
  const cfg = Object.assign({}, settings, {
    pawnings: [
      {
        id: 'p1',
        item: '22K Gold Chain',
        institution: "People's Bank",
        ticketNo: 'PWN-101',
        principal: 200000,
        principalPaid: 50000, // 150,000 remaining principal
        annualRate: 18,       // 18%/yr -> 2,250/mo
        pawnDate: '2026-01-01',
        interestStartDate: '2026-11-22', // 30 days accrued
        cycleMonths: 12,
        dueDate: '2027-01-01', // 10 days away -> dueSoon + reminder!
        interestPaid: 20000,
        redeemed: false,
        active: true
      },
      {
        id: 'p2',
        item: 'Gold Ring',
        institution: 'BOC',
        principal: 50000,
        principalPaid: 50000,
        annualRate: 18,
        pawnDate: '2026-02-01',
        dueDate: '2027-02-01',
        interestPaid: 3000,
        redeemed: true,
        active: true
      }
    ]
  });

  const s = engine.calculateMonthlySummary([], cfg, '2026-12', refDate);
  assert.strictEqual(s.activePawnCount, 1);
  assert.strictEqual(s.totalPawnPrincipal, 150000);
  const p1 = s.pawningsStatus[0];
  assert.strictEqual(p1.remainingPrincipal, 150000);
  assert.strictEqual(p1.monthlyInterest, 2250);
  assert.strictEqual(p1.daysSinceInterest, 30);
  // 150,000 * 0.18 * 30 / 365 = 2219.18
  assert.strictEqual(p1.accruedInterest, 2219.18);
  assert.strictEqual(p1.totalToRedeem, 152219.18);
  assert.strictEqual(p1.daysUntil, 10);
  assert.strictEqual(p1.dueSoon, true);
  assert.strictEqual(p1.overdue, false);
  assert.strictEqual(s.totalPawnAccruedInterest, 2219.18);
  assert.strictEqual(s.totalPawnRedeemNow, 152219.18);
  assert.ok(s.activeReminders.some((r) => r.kind === 'pawn' && r.refId === 'p1'));
  assert.strictEqual(engine.addMonthsToDateKey('2026-12-22', 12), '2027-12-22');
});

test('Parses diverse real Sri Lankan bank & card SMS formats (ComBank, Sampath, HNB, BOC, FriMi)', () => {
  const comBank = engine.parseSms('ComBank: Purchase authorized on your Card #4821 for LKR 3,500.00 at KEELLS COLOMBO. Bal: LKR 120,000.00', settings);
  assert.strictEqual(comBank.ok, true);
  assert.strictEqual(comBank.transaction.type, 'debit');
  assert.strictEqual(comBank.transaction.amount, 3500);
  assert.strictEqual(comBank.transaction.paymentMethod, 'credit_card');
  assert.strictEqual(comBank.transaction.accountLast4, '4821');

  const bocAtm = engine.parseSms('BOC: ATM Cash Withdrawal of Rs.10,000.00 from A/c xx9012. Avl Bal Rs.85,400.00', settings);
  assert.strictEqual(bocAtm.ok, true);
  assert.strictEqual(bocAtm.transaction.type, 'debit');
  assert.strictEqual(bocAtm.transaction.amount, 10000);
  assert.strictEqual(bocAtm.transaction.paymentMethod, 'bank');

  const hnbDr = engine.parseSms('HNB Alert: A/c xxx1234 Dr LKR 4,200.00 POS txn at CARGILLS. Avl Bal LKR 95,000.00', settings);
  assert.strictEqual(hnbDr.ok, true);
  assert.strictEqual(hnbDr.transaction.type, 'debit');
  assert.strictEqual(hnbDr.transaction.amount, 4200);

  const hnbCr = engine.parseSms('HNB Credit Alert: A/c xxx1234 Cr LKR 50,000.00 Salary. Bal: LKR 145,000.00', settings);
  assert.strictEqual(hnbCr.ok, true);
  assert.strictEqual(hnbCr.transaction.type, 'credit');
  assert.strictEqual(hnbCr.transaction.amount, 50000);

  const sampathTransfer = engine.parseSms('Sampath Vishwa: Rs. 15,000.00 transferred to Kasun via CEFT. Avl Bal Rs. 80,000.00', settings);
  assert.strictEqual(sampathTransfer.ok, true);
  assert.strictEqual(sampathTransfer.transaction.type, 'debit');
  assert.strictEqual(sampathTransfer.transaction.amount, 15000);

  const realWithFooter = engine.parseSms('Card ...4821 used at PICKME for LKR 1,250.00. Do not share card details.', settings);
  assert.strictEqual(realWithFooter.ok, true);
  assert.strictEqual(realWithFooter.transaction.amount, 1250);
  assert.strictEqual(realWithFooter.transaction.paymentMethod, 'credit_card');
});

console.log(`\nAll ${passed} tests completed.`);

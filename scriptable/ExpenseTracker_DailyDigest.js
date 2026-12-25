// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: bell;

// HOOMANS DIGITAL — Daily Reminders & Pace Check-in Notification
// Hook this up to an iOS Shortcuts "Time of Day" Automation (e.g., 9:00 AM or 8:30 PM daily, Run Immediately, Run in App = OFF)
// Automatically fires reminders for: Credit Card due dates, Koko installments, Recurring Bills, Custom Reminders, plus daily pace.
// Place inside: Scriptable/ExpenseTracker_DailyDigest.js

const engine = importModule('ExpenseTracker/lib/parser');
const storage = importModule('ExpenseTracker/lib/storage');

async function main() {
  await storage.flushInbox();
  const settings = await storage.readSettings();
  if (!settings.notifications || !settings.notifications.enabled) {
    Script.complete();
    return;
  }

  const monthKey = engine.toCycleKey(new Date(), settings.salaryDay, settings.cycleStartOverrides);
  const transactions = await storage.readCycle(monthKey, settings);
  const s = engine.calculateMonthlySummary(transactions, settings, monthKey);
  const cur = settings.currency != null ? settings.currency : 'LKR ';

  const notifications = [];

  // 1. Fire urgent / upcoming Reminders (CC due, Koko installments, Bills, Custom)
  for (const rem of (s.activeReminders || [])) {
    notifications.push({
      level: rem.urgent ? 'high' : 'warning',
      title: rem.title,
      body: rem.detail
    });
  }

  // 2. Daily Pace & Credit Card Summary
  const statusText =
    s.paceStatus === 'over_budget'
      ? 'Over budget'
      : s.paceStatus === 'over_pace'
      ? 'Ahead of pace'
      : s.paceStatus === 'watch'
      ? 'Watch pace'
      : 'On track';

  const lines = [
    `Today: ${engine.formatMoney(s.todaySpend, cur)} · Month: ${engine.formatMoney(s.totalDebit, cur)}`,
    s.spendableBudget > 0
      ? `Left: ${engine.formatMoney(s.remainingBudget, cur)} (${engine.formatMoney(s.safeDailySpend, cur)}/day · ${s.daysRemaining}d)`
      : 'Set your monthly LKR income in Setup.',
    settings.hasCreditCard !== false && s.ccLimit > 0
      ? `Credit Card: ${engine.formatMoney(s.ccNetUsed, cur)} / ${engine.formatMoney(s.ccLimit, cur)} (${s.ccUsedPct}%) · Due in ${s.ccDaysToDue}d`
      : null,
    s.kokoUnpaidThisMonth > 0
      ? `Koko remaining this month: ${engine.formatMoney(s.kokoUnpaidThisMonth, cur)}`
      : null
  ].filter(Boolean);

  notifications.push({
    level: s.paceStatus === 'over_budget' || s.ccUsedPct >= 90 ? 'high' : 'standard',
    title: `Hoomans Check-in · ${statusText}`,
    body: lines.join('\n')
  });

  await storage.sendNotifications(notifications);
  Script.setShortcutOutput(lines.join(' | '));
  Script.complete();
}

await main();

// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: credit-card;

// HOOMANS DIGITAL — Home Screen Widget (Small or Medium)
// Automatically matches your chosen Light or Dark theme in the app.
// Place inside: Scriptable/ExpenseTracker_Widget.js

const engine = importModule('ExpenseTracker/lib/parser');
const storage = importModule('ExpenseTracker/lib/storage');

function drawBar(pct, fillHex, trackHex, width, height) {
  const dc = new DrawContext();
  dc.size = new Size(width, height);
  dc.opaque = false;
  dc.respectScreenScale = true;

  const bgPath = new Path();
  bgPath.addRoundedRect(new Rect(0, 0, width, height), height / 2, height / 2);
  dc.setFillColor(new Color(trackHex));
  dc.addPath(bgPath);
  dc.fillPath();

  const clamped = Math.max(0, Math.min(100, pct));
  if (clamped > 0) {
    const fillW = Math.max(height, (width * clamped) / 100);
    const fillPath = new Path();
    fillPath.addRoundedRect(new Rect(0, 0, fillW, height), height / 2, height / 2);
    dc.setFillColor(new Color(fillHex));
    dc.addPath(fillPath);
    dc.fillPath();
  }
  return dc.getImage();
}

async function createWidget() {
  await storage.flushInbox();
  const settings = await storage.readSettings();
  const monthKey = engine.toCycleKey(new Date(), settings.salaryDay, settings.cycleStartOverrides);
  const transactions = await storage.readCycle(monthKey, settings);
  const s = engine.calculateMonthlySummary(transactions, settings, monthKey);
  const cur = settings.currency != null ? settings.currency : 'LKR ';

  const isDark = settings.theme === 'dark' || (settings.theme === 'system' && Device.isUsingDarkAppearance());

  const palette = isDark
    ? {
        bg: '#0A0A0A',
        fg: '#FFFFFF',
        muted: '#8E8E93',
        track: '#242424',
        bar: '#FFFFFF',
        pos: '#34C77B',
        warn: '#E8A238',
        neg: '#F25555'
      }
    : {
        bg: '#FFFFFF',
        fg: '#0A0A0A',
        muted: '#78787D',
        track: '#E8E8E5',
        bar: '#0A0A0A',
        pos: '#117A43',
        warn: '#A65E00',
        neg: '#C42323'
      };

  const w = new ListWidget();
  w.backgroundColor = new Color(palette.bg);
  w.setPadding(14, 15, 14, 15);
  w.url = 'scriptable:///run/ExpenseTracker';

  const isMedium = config.widgetFamily === 'medium' || config.widgetFamily === 'large';

  // Header row with Hoomans Logo Mark
  const hdr = w.addStack();
  hdr.centerAlignContent();

  const logoPath = storage.getAssetPath(isDark ? 'logo-mark-light.png' : 'logo-mark-dark.png');
  if (storage.fm.fileExists(logoPath)) {
    await storage.ensureDownloaded(logoPath);
    const img = hdr.addImage(Image.fromFile(logoPath));
    img.imageSize = new Size(18, 15);
    hdr.addSpacer(6);
  }

  const title = hdr.addText('HOOMANS');
  title.font = Font.boldSystemFont(10);
  title.textColor = new Color(palette.fg);
  hdr.addSpacer();

  const statusHex =
    s.paceStatus === 'over_budget'
      ? palette.neg
      : s.paceStatus === 'over_pace' || s.paceStatus === 'watch'
      ? palette.warn
      : palette.pos;
  const statusLabel =
    s.paceStatus === 'over_budget'
      ? 'OVER'
      : s.paceStatus === 'over_pace'
      ? 'FAST'
      : s.paceStatus === 'watch'
      ? 'WATCH'
      : 'ON TRACK';

  const badge = hdr.addText(statusLabel);
  badge.font = Font.boldSystemFont(9);
  badge.textColor = new Color(statusHex);

  w.addSpacer(8);

  // Remaining amount
  const mainVal = w.addText(
    s.spendableBudget > 0 ? engine.formatMoney(s.remainingBudget, cur) : engine.formatMoney(s.totalDebit, cur)
  );
  mainVal.font = Font.boldSystemFont(isMedium ? 26 : 21);
  mainVal.textColor = s.remainingBudget < 0 ? new Color(palette.neg) : new Color(palette.fg);
  mainVal.minimumScaleFactor = 0.7;

  const subVal = w.addText(
    s.spendableBudget > 0
      ? `left · ${engine.formatMoney(s.safeDailySpend, cur)}/day (${s.daysRemaining}d)`
      : 'spent this month'
  );
  subVal.font = Font.mediumSystemFont(11);
  subVal.textColor = new Color(palette.muted);

  w.addSpacer(8);

  // Monochrome progress bar
  const fillHex = s.paceStatus === 'over_budget' ? palette.neg : palette.bar;
  const barImg = w.addImage(drawBar(s.budgetUsedPct, fillHex, palette.track, isMedium ? 290 : 128, 5));
  barImg.resizable = false;

  w.addSpacer(8);

  // Bottom KPI row
  const footer = w.addStack();
  footer.centerAlignContent();

  const leftCol = footer.addStack();
  leftCol.layoutVertically();
  const lLbl = leftCol.addText('SPENT / TODAY');
  lLbl.font = Font.boldSystemFont(8);
  lLbl.textColor = new Color(palette.muted);
  const lVal = leftCol.addText(
    `${engine.formatMoney(s.totalDebit, cur)} / ${engine.formatMoney(s.todaySpend, cur)}`
  );
  lVal.font = Font.semiboldSystemFont(11);
  lVal.textColor = new Color(palette.fg);
  lVal.minimumScaleFactor = 0.75;

  const showCC = settings.hasCreditCard !== false && s.ccLimit > 0;
  if (isMedium && showCC) {
    footer.addSpacer();
    const rightCol = footer.addStack();
    rightCol.layoutVertically();
    const rLbl = rightCol.addText('CREDIT CARD');
    rLbl.font = Font.boldSystemFont(8);
    rLbl.textColor = new Color(palette.muted);
    const ccColor = s.ccUsedPct >= 90 ? palette.neg : s.ccUsedPct >= 75 ? palette.warn : palette.fg;
    const rVal = rightCol.addText(
      `${engine.formatMoney(s.ccNetUsed, cur)} / ${engine.formatMoney(s.ccLimit, cur)} (${s.ccUsedPct}%)`
    );
    rVal.font = Font.semiboldSystemFont(11);
    rVal.textColor = new Color(ccColor);
    rVal.minimumScaleFactor = 0.75;
  } else if (!isMedium && showCC) {
    footer.addSpacer();
    const ccTag = footer.addText(`CC ${Math.round(s.ccUsedPct)}%`);
    ccTag.font = Font.boldSystemFont(10);
    ccTag.textColor = new Color(s.ccUsedPct >= 90 ? palette.neg : s.ccUsedPct >= 75 ? palette.warn : palette.fg);
  }

  return w;
}

const widget = await createWidget();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();

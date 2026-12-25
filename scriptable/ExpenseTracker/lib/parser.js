// HOOMANS DIGITAL — Shared SMS Parser, LKR Engine, Koko Tracker, Reminders & Voice Parser
// Compatible with Scriptable (importModule), Node.js (require), and Browser (window.ExpenseEngine)

(function (root) {
  'use strict';

  const DEFAULT_CATEGORIES = [
    {
      id: 'food',
      name: 'Food & Dining',
      keywords: [
        'uber eats', 'pickme food', 'swiggy', 'zomato', 'kfc', 'mcdonald', 'pizza hut',
        'domino', 'burger king', 'subway', 'starbucks', 'barista', 'java lounge',
        'perera & sons', 'perera and sons', 'p&s', 'the fab', 'caravan fresh',
        'cafe', 'coffee', 'restaurant', 'bakery', 'dining', 'bistro', 'kitchen', 'hotel'
      ]
    },
    {
      id: 'groceries',
      name: 'Groceries',
      keywords: [
        'keells', 'cargills', 'food city', 'arpico', 'glomark', 'spar', 'laugfs super',
        'supermarket', 'grocery', 'groceries', 'fresh', 'mart', 'market', 'vegetables',
        'walmart', 'costco', 'aldi'
      ]
    },
    {
      id: 'transport',
      name: 'Transport & Fuel',
      keywords: [
        'pickme', 'uber', 'kangaroo cab', 'ceypetco', 'lanka ioc', 'ioc', 'sinopec',
        'laugfs fuel', 'filling station', 'petrol', 'diesel', 'fuel', 'highway',
        'expressway', 'parking', 'rail', 'srilankan', 'airline', 'flight', 'service station'
      ]
    },
    {
      id: 'bills',
      name: 'Bills & Utilities',
      keywords: [
        'dialog', 'mobitel', 'slt', 'sltmobitel', 'hutch', 'airtel', 'ceb', 'leco',
        'water board', 'nwsdb', 'peo tv', 'electricity', 'water', 'gas', 'broadband',
        'fiber', 'wifi', 'recharge', 'postpaid', 'rent', 'maintenance', 'insurance',
        'leasing', 'emi', 'loan', 'utility', 'bill payment'
      ]
    },
    {
      id: 'shopping',
      name: 'Shopping',
      keywords: [
        'daraz', 'odel', 'nolimit', 'cool planet', 'fashion bug', 'kelly felder',
        'abans', 'singer', 'softlogic', 'damro', 'koko', 'mintpay', 'amazon',
        'apple', 'nike', 'adidas', 'zara', 'decathlon', 'ikea', 'store', 'shop', 'mall'
      ]
    },
    {
      id: 'health',
      name: 'Health & Wellness',
      keywords: [
        'asiri', 'nawaloka', 'lanka hospital', 'durdans', 'hemas', 'healthguard',
        'osusala', 'union chemists', 'pharmacy', 'hospital', 'clinic', 'doctor',
        'dental', 'lab', 'diagnostic', 'medical', 'health', 'gym', 'fitness'
      ]
    },
    {
      id: 'entertainment',
      name: 'Media & Leisure',
      keywords: [
        'netflix', 'spotify', 'youtube', 'prime video', 'disney', 'apple.com/bill',
        'icloud', 'google play', 'openai', 'chatgpt', 'claude', 'scope cinemas',
        'pvr', 'cinema', 'movie', 'steam', 'playstation', 'xbox', 'subscription'
      ]
    },
    {
      id: 'income',
      name: 'Income',
      keywords: [
        'salary', 'payroll', 'bonus', 'dividend', 'interest credited', 'refund',
        'cashback', 'reimbursement', 'freelance', 'retainer', 'invoice'
      ]
    },
    {
      id: 'transfer',
      name: 'Transfer / CC Bill',
      keywords: [
        'credit card bill', 'credit card payment', 'card settlement', 'card payment',
        'self transfer', 'frimi', 'genie', 'ceft', 'slips', 'justpay', 'fund transfer'
      ]
    },
    { id: 'other', name: 'Other', keywords: [] }
  ];

  const DEFAULT_SETTINGS = {
    onboarded: false,
    theme: 'light', // 'light' | 'dark' | 'system'
    uiScale: 1, // 0.85 .. 1.20 content visible size scale
    privacyMode: false,
    currency: 'LKR ',
    monthlyIncome: 0,
    salaryDay: 25, // Day of month salary arrives (1..28). 25 -> cycle runs 25th to 24th of next month
    cycleStartOverrides: {}, // Per-cycle custom payday dates, e.g. { "2027-01": "2026-12-18" }
    savingsGoal: 0,
    countExtraCreditsAsIncome: false,
    hasCreditCard: true,
    creditCardLimit: 0,
    creditCardOpeningBalance: 0,
    lastCCRolloverCycle: '',
    creditCardName: 'Primary Credit Card',
    creditCardLast4: '',
    creditCardStatementDay: 1,
    creditCardDueDay: 25,
    categoryBudgets: {},
    recurringBills: [],
    kokoPlans: [], // [{ id, name, provider, totalAmount, totalInstallments, paidInstallments, monthlyAmount, dueDay, category, paymentMethod, lastPaidMonth, active }]
    loans: [], // [{ id, direction: 'lent'|'borrowed', person, totalAmount, settledAmount, dueDate, paymentMethod, note, createdAt, payments: [], active }]
    pawnings: [], // [{ id, item, institution, ticketNo, weight, principal, principalPaid, annualRate, pawnDate, interestStartDate, cycleMonths, dueDate, interestPaid, redeemed, note, payments: [], active }]
    reminders: [], // [{ id, title, note, dueDay, onceDate, repeat: 'monthly'|'once', doneMonth, done, active }]
    notifications: {
      enabled: true,
      onEverySms: true,
      ccDueReminderDays: 3,
      kokoReminderDays: 2,
      billReminderDays: 2,
      budgetThresholds: [75, 90, 100],
      ccThresholds: [30, 75, 90]
    },
    categories: DEFAULT_CATEGORIES
  };

  const SPAM_OR_OTP_PATTERNS = [
    /\botp\b/i,
    /one[\s-]*time[\s-]*password/i,
    /verification\s+code/i,
    /security\s+code/i,
    /\bpre[-\s]?approved\b/i,
    /\bapply\s+now\b/i,
    /\bavail\s+(?:instant\s+)?loan\b/i,
    /\bcredit\s+limit\s+(?:increase|enhancement|upgrade)\b/i,
    /\boffer\s+valid\b/i,
    /\bwin\s+cashback\b/i,
    /\bminimum\s+due\b/i,
    /\bstatement\s+(?:is\s+)?generated\b/i,
    /\bbill\s+is\s+due\b/i,
    /\bpayment\s+reminder\b/i,
    /\bdeclined\b/i,
    /\bfailed\b/i,
    /\bunsuccessful\b/i
  ];

  const CREDIT_KEYWORDS = [
    /\bcredited\b/i,
    /\bcredit\s+alert\b/i,
    /\breceived\b/i,
    /\bdeposited\b/i,
    /\brefund(?:ed)?\b/i,
    /\bcashback\s+credited\b/i,
    /\bsalary\s+credited\b/i,
    /\breversed\s+to\b/i,
    /\badded\s+to\s+(?:your\s+)?(?:a\/c|acct|account)\b/i,
    /\bcr\.?\s*[:\-]?\s*(?:to|a\/c|rs|lkr|slr|inr|\d)/i
  ];

  const DEBIT_KEYWORDS = [
    /\bdebited\b/i,
    /\bdebit\s+alert\b/i,
    /\bspent\b/i,
    /\bpaid\b/i,
    /\bwithdrawn\b/i,
    /\bwithdrawal\b/i,
    /\bdeducted\b/i,
    /\bpurchase(?:d)?\b/i,
    /\bcharged\b/i,
    /\bsent\b/i,
    /\btransferred\b/i,
    /\bfund\s+transfer\b/i,
    /\bbill\s+payment\b/i,
    /\bdr\.?\s*[:\-]?\s*(?:from|a\/c|rs|lkr|slr|inr|\d)/i,
    /\b(?:pos|atm|ceft|slips|justpay)\s+(?:txn|transaction|withdrawal|payment|transfer)\b/i,
    /\btxn\s+of\b/i,
    /\btransaction\s+of\b/i,
    /\bused\s+(?:for|at)\b/i,
    /\bauthorized\s+(?:for|on)\b/i,
    /\bapproved\s+(?:for|on)\b/i,
    /\bperformed\s+on\b/i
  ];

  const TRANSFER_KEYWORDS = [
    /\bcredit\s+card\s+(?:bill\s+)?(?:payment|repayment)\b/i,
    /\bcc\s+(?:bill\s+)?(?:payment|repayment)\b/i,
    /\bcard\s+(?:settlement|repayment)\b/i,
    /\bpayment\s+(?:received\s+)?(?:towards|for)\s+(?:your\s+)?credit\s+card\b/i,
    /\bself\s+transfer\b/i
  ];

  const CC_SIGNAL_PATTERNS = [
    /\bcredit\s*card\b/i,
    /\bcc\s*(?:ending|no\.?|xx|\*|#)/i,
    /\bcard\s*(?:ending|no\.?|xx|\*|#|\.{2,})/i,
    /\bvisa\s*(?:card|ending|\*|xx|#)/i,
    /\bmastercard\s*(?:ending|\*|xx|#)/i,
    /\bamex\s*(?:ending|\*|xx|#)/i,
    /\bavail(?:able)?\s*(?:credit\s*)?limit\b/i,
    /\bavl\.?\s*(?:cr\.?\s*)?lmt\b/i
  ];

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function toMonthKey(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    if (isNaN(d.getTime())) {
      const now = new Date();
      return now.getFullYear() + '-' + pad2(now.getMonth() + 1);
    }
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  function toLocalDateKey(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function shiftMonthKey(monthKey, delta) {
    const [y, m] = monthKey.split('-').map(Number);
    return toMonthKey(new Date(y, m - 1 + delta, 1));
  }

  function normalizeSalaryDay(salaryDay) {
    const n = parseInt(salaryDay, 10);
    if (isNaN(n) || n < 1) return 1;
    return Math.min(28, n);
  }

  function parseDateKeyLocal(dateKey) {
    if (!dateKey || typeof dateKey !== 'string') return null;
    const m = dateKey.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const d = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
    return isNaN(d.getTime()) ? null : d;
  }

  function getDefaultCycleStart(cycleKey, salaryDay) {
    const sDay = normalizeSalaryDay(salaryDay);
    const [yearStr, monStr] = cycleKey.split('-');
    const year = parseInt(yearStr, 10);
    const monthIdx = parseInt(monStr, 10) - 1;
    return sDay <= 1
      ? new Date(year, monthIdx, 1)
      : new Date(year, monthIdx - 1, sDay);
  }

  function getCycleStartDate(cycleKey, salaryDay, overrides) {
    if (overrides && typeof overrides === 'object' && overrides[cycleKey]) {
      const custom = parseDateKeyLocal(overrides[cycleKey]);
      if (custom) return custom;
    }
    return getDefaultCycleStart(cycleKey, salaryDay);
  }

  function toCycleKey(dateInput, salaryDay, overrides) {
    const d = dateInput ? new Date(dateInput) : new Date();
    const safe = isNaN(d.getTime()) ? new Date() : d;
    const sDay = normalizeSalaryDay(salaryDay);
    const mk = toMonthKey(safe);
    const defaultKey = sDay <= 1 ? mk : (safe.getDate() >= sDay ? shiftMonthKey(mk, 1) : mk);
    if (!overrides || typeof overrides !== 'object' || !Object.keys(overrides).length) {
      return defaultKey;
    }
    const targetKey = toLocalDateKey(safe);
    const candidates = [
      defaultKey,
      shiftMonthKey(defaultKey, 1),
      shiftMonthKey(defaultKey, -1),
      shiftMonthKey(defaultKey, 2),
      shiftMonthKey(defaultKey, -2)
    ];
    for (const ck of candidates) {
      const b = getCycleBounds(ck, sDay, overrides);
      if (targetKey >= b.startKey && targetKey <= b.endKey) return ck;
    }
    return defaultKey;
  }

  function getCycleBounds(cycleKey, salaryDay, overrides) {
    const sDay = normalizeSalaryDay(salaryDay);
    const ov = overrides && typeof overrides === 'object' ? overrides : null;
    const key = cycleKey || toCycleKey(new Date(), sDay, ov);
    const nextKey = shiftMonthKey(key, 1);
    const [yearStr, monStr] = key.split('-');
    const year = parseInt(yearStr, 10);
    const monthIdx = parseInt(monStr, 10) - 1;

    const start = getCycleStartDate(key, sDay, ov);
    const nextStart = getCycleStartDate(nextKey, sDay, ov);
    let end = new Date(nextStart.getFullYear(), nextStart.getMonth(), nextStart.getDate() - 1);
    if (end < start) {
      end = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    }

    const startKey = toLocalDateKey(start);
    const endKey = toLocalDateKey(end);
    const nextStartKey = toLocalDateKey(nextStart);
    const hasCustomBounds = !!(ov && (ov[key] || ov[nextKey]));
    const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const dates = [];
    const storageMonthSet = {};
    const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    let idx = 0;
    while (cur <= end && idx < 95) {
      storageMonthSet[toMonthKey(cur)] = true;
      dates.push({
        cycleDay: idx + 1,
        dayOfMonth: cur.getDate(),
        monthIdx: cur.getMonth(),
        monthShort: monthsShort[cur.getMonth()],
        year: cur.getFullYear(),
        weekday: cur.getDay(),
        dateKey: toLocalDateKey(cur)
      });
      cur.setDate(cur.getDate() + 1);
      idx++;
    }

    const storageMonths = Object.keys(storageMonthSet).sort();
    const isStandardCalendar = sDay <= 1 && !hasCustomBounds;

    const shortLabel = isStandardCalendar
      ? `${monthsShort[monthIdx]} ${year}`
      : `${monthsShort[start.getMonth()]} ${start.getDate()}–${monthsShort[end.getMonth()]} ${end.getDate()}`;
    const longLabel = isStandardCalendar
      ? start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : `${monthsShort[start.getMonth()]} ${start.getDate()} – ${monthsShort[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;

    return {
      cycleKey: key,
      salaryDay: sDay,
      start,
      end,
      startKey,
      endKey,
      nextStartKey,
      hasCustomBounds,
      daysInCycle: dates.length,
      firstWeekday: start.getDay(),
      storageMonths,
      dates,
      shortLabel,
      longLabel
    };
  }

  function filterTransactionsForCycle(transactions, cycleKey, salaryDay, overrides) {
    const bounds = getCycleBounds(cycleKey, salaryDay, overrides);
    return (transactions || []).filter((tx) => {
      const dk = toLocalDateKey(tx.date);
      return dk >= bounds.startKey && dk <= bounds.endKey;
    });
  }

  function resolveDueDateInCycle(bounds, dueDay) {
    const target = Math.max(1, Math.min(31, Number(dueDay) || 1));
    const exact = bounds.dates.find((d) => d.dayOfMonth === target);
    if (exact) return exact.dateKey;
    return bounds.dates[bounds.dates.length - 1].dateKey;
  }

  function diffDateKeys(dateKeyA, dateKeyB) {
    const a = new Date(dateKeyA + 'T12:00:00');
    const b = new Date(dateKeyB + 'T12:00:00');
    return Math.round((a - b) / 86400000);
  }

  function addMonthsToDateKey(dateKey, months) {
    const d = parseDateKeyLocal(dateKey) || new Date();
    const mAdd = parseInt(months, 10) || 12;
    const origDay = d.getDate();
    const target = new Date(d.getFullYear(), d.getMonth() + mAdd, 1);
    const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(origDay, maxDay));
    return toLocalDateKey(target);
  }

  function formatMoney(amount, currency, compact) {
    const sym = currency != null ? currency : 'LKR ';
    const num = Number(amount) || 0;
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';

    if (compact) {
      if (abs >= 1000000) return sign + sym + (abs / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
      if (abs >= 1000) return sign + sym + (abs / 1000).toFixed(abs >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k';
    }

    const locale = sym.trim() === '₹' ? 'en-IN' : 'en-US';
    const formatted = abs.toLocaleString(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return sign + sym + formatted;
  }

  function formatAmountInput(amount, allowZero) {
    if (amount === '' || amount == null) return '';
    const num = Number(amount);
    if (isNaN(num)) return '';
    if (num === 0 && !allowZero) return '';
    return num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function parseAmountInput(val) {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    const cleaned = String(val || '').replace(/[^0-9.-]/g, '');
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? 0 : Math.round(parsed * 100) / 100;
  }

  function isSpamOrOtp(text) {
    if (!text || typeof text !== 'string') return true;
    const trimmed = text.trim();
    if (trimmed.length < 10) return true;
    if (SPAM_OR_OTP_PATTERNS.some((re) => re.test(trimmed))) return true;
    // Ignore "do not share" messages ONLY when they aren't a real transaction confirmation
    if (/do\s+not\s+share/i.test(trimmed) && !DEBIT_KEYWORDS.some((re) => re.test(trimmed)) && !CREDIT_KEYWORDS.some((re) => re.test(trimmed))) {
      return true;
    }
    return false;
  }

  function extractAmount(text) {
    const cleaned = text
      .replace(
        /(?:avl\.?|avail(?:able)?|curr(?:ent)?|clear|net|closing|new)\s*(?:bal(?:ance)?|cr\.?\s*lmt|credit\s*lmt|credit\s*limit|lmt|limit)\s*(?:is|:|of|=|\-)?\s*(?:lkr|slr|rs\.?|inr|₹|\$|usd|eur|€|gbp|£|aed)?\s*[0-9,]+(?:\.[0-9]{1,2})?/gi,
        ' '
      )
      .replace(
        /\bbal(?:ance)?\s*(?:is|:|=|\-)\s*(?:lkr|slr|rs\.?|inr|₹|\$|usd|eur|€|gbp|£|aed)?\s*[0-9,]+(?:\.[0-9]{1,2})?/gi,
        ' '
      );

    const patterns = [
      /(?:lkr|slr|rs\.?|inr|₹|\$|usd|eur|€|gbp|£|aed|sgd)\s*[:\-]?\s*([0-9]{1,3}(?:,[0-9]{2,3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i,
      /(?:debited|credited|spent|paid|withdrawn|withdrawal|deducted|received|charged|authorized|approved|transferred|txn\s+of|transaction\s+of|amt|amount|dr\.?|cr\.?)\s*(?:by|of|for|:)?\s*(?:lkr|slr|rs\.?|inr|₹|\$|usd|eur|€|gbp|£|aed)?\s*([0-9]{1,3}(?:,[0-9]{2,3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i,
      /([0-9]{1,3}(?:,[0-9]{2,3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)\s*(?:lkr|slr|inr|rs\.?|usd|eur|gbp|aed)\b/i
    ];

    for (const re of patterns) {
      const m = cleaned.match(re);
      if (m && m[1]) {
        const val = parseFloat(m[1].replace(/,/g, ''));
        if (!isNaN(val) && val > 0 && val < 1000000000) {
          return Math.round(val * 100) / 100;
        }
      }
    }
    return null;
  }

  function extractBalanceOrLimit(text) {
    const balMatch = text.match(
      /(?:avl\.?|avail(?:able)?|curr(?:ent)?|closing)\s*(?:bal(?:ance)?)\s*(?:is|:|of)?\s*(?:lkr|slr|rs\.?|inr|₹|\$|usd|eur|€|gbp|£|aed)?\s*([0-9]{1,3}(?:,[0-9]{2,3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i
    );
    const limitMatch = text.match(
      /(?:avl\.?|avail(?:able)?)\s*(?:credit\s*)?(?:lmt|limit)\s*(?:is|:|of)?\s*(?:lkr|slr|rs\.?|inr|₹|\$|usd|eur|€|gbp|£|aed)?\s*([0-9]{1,3}(?:,[0-9]{2,3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i
    );
    return {
      availableBalance: balMatch ? parseFloat(balMatch[1].replace(/,/g, '')) : null,
      availableCreditLimit: limitMatch ? parseFloat(limitMatch[1].replace(/,/g, '')) : null
    };
  }

  function extractAccountLast4(text) {
    const patterns = [
      /(?:a\/c|acct|account|card|cc|visa|mastercard)\s*(?:no\.?|number|ending(?:\s+in|\s+with)?|xx+|x+|\*+|#|\.{2,})?\s*[xX*#.]*([0-9]{4})\b/i,
      /(?:xx+|x{2,}|\*{2,}|\.{3,})([0-9]{4})\b/i,
      /ending\s+(?:in\s+|with\s+)?([0-9]{4})\b/i
    ];
    for (const re of patterns) {
      const m = text.match(re);
      if (m && m[1]) return m[1];
    }
    return '';
  }

  function extractMerchant(text) {
    const patterns = [
      /\b(?:at|@)\s+([A-Za-z0-9][A-Za-z0-9 &._\-/*]{1,42}?)(?=\s+(?:on|via|using|for|ref|upi|avl|avail|bal|not|if|call|sms|to|from)\b|[.;,\n]|$)/i,
      /\b(?:to|paid\s+to|sent\s+to|towards)\s+([A-Za-z0-9][A-Za-z0-9 &._\-/*@]{1,42}?)(?=\s+(?:on|via|using|ref|upi|avl|avail|bal|not|if|from)\b|[.;,\n]|$)/i,
      /\b(?:info|vpa|merchant)\s*[:\-]\s*([A-Za-z0-9][A-Za-z0-9 &._\-/*@]{1,42}?)(?=\s+(?:on|ref|avl|avail|bal)\b|[.;,\n]|$)/i,
      /\b(?:from)\s+([A-Za-z][A-Za-z0-9 &._\-]{2,36}?)(?=\s+(?:on|via|ref|upi|avl|avail|bal|to\s+a\/c)\b|[.;,\n]|$)/i
    ];

    for (const re of patterns) {
      const m = text.match(re);
      if (m && m[1]) {
        let candidate = m[1].trim().replace(/^[-:\s]+|[-:\s.]+$/g, '');
        if (/^(?:a\/c|acct|account|your|card|xx|bank)/i.test(candidate)) continue;
        if (candidate.includes('/')) {
          const parts = candidate.split('/').filter((p) => p && !/^(?:upi|p2m|p2a|imps|neft|ceft|\d+)$/i.test(p));
          if (parts.length > 0) candidate = parts[parts.length - 1].trim();
        }
        if (candidate.length >= 2) return candidate.slice(0, 42);
      }
    }
    return '';
  }

  function detectType(text) {
    if (TRANSFER_KEYWORDS.some((re) => re.test(text))) return 'transfer';
    const isDebit = DEBIT_KEYWORDS.some((re) => re.test(text));
    const isCredit = CREDIT_KEYWORDS.some((re) => re.test(text));

    if (isDebit && isCredit) {
      const debitIdx = text.search(/debited|debit\s+alert|spent|paid|withdrawn|withdrawal|deducted|sent|purchase|transferred|fund\s+transfer|bill\s+payment|dr\.?\s/i);
      const creditIdx = text.search(/credited|credit\s+alert|received|deposited|refund|cr\.?\s/i);
      if (debitIdx !== -1 && (creditIdx === -1 || debitIdx < creditIdx)) return 'debit';
      return 'credit';
    }
    if (isCredit) return 'credit';
    if (isDebit) return 'debit';
    return null;
  }

  function detectPaymentMethod(text, accountLast4, settings) {
    const cfg = settings || DEFAULT_SETTINGS;
    const savedCCLast4 = (cfg.creditCardLast4 || '').trim();
    if (savedCCLast4 && accountLast4 && savedCCLast4 === accountLast4) return 'credit_card';
    if (/\bdebit\s*card\b/i.test(text)) return 'bank';
    if (CC_SIGNAL_PATTERNS.some((re) => re.test(text))) return 'credit_card';
    return 'bank';
  }

  function guessCategory(type, merchant, text, settings) {
    if (type === 'credit') return 'income';
    if (type === 'transfer') return 'transfer';
    const categories = (settings && settings.categories) || DEFAULT_CATEGORIES;
    const haystack = ((merchant || '') + ' ' + (text || '')).toLowerCase();

    for (const cat of categories) {
      if (cat.id === 'other' || cat.id === 'income' || cat.id === 'transfer') continue;
      if (Array.isArray(cat.keywords)) {
        for (const kw of cat.keywords) {
          if (kw && haystack.includes(kw.toLowerCase())) return cat.id;
        }
      }
    }
    return 'other';
  }

  function buildDedupeHash(tx) {
    const ts = new Date(tx.date || Date.now()).getTime();
    const bucket = Math.floor(ts / (5 * 60 * 1000));
    return [
      tx.type || '',
      Number(tx.amount || 0).toFixed(2),
      tx.accountLast4 || '',
      tx.paymentMethod || '',
      bucket
    ].join('|');
  }

  function parseSms(rawText, settings, receivedAt) {
    const text = String(rawText || '').replace(/\s+/g, ' ').trim();
    if (!text) return { ok: false, reason: 'empty' };
    if (isSpamOrOtp(text)) return { ok: false, reason: 'otp_or_promo' };

    const type = detectType(text);
    const amount = extractAmount(text);

    if (!amount) {
      return { ok: false, reason: 'no_amount', needsReview: !!type, rawSms: text };
    }

    const accountLast4 = extractAccountLast4(text);
    const merchant = extractMerchant(text);
    const paymentMethod = detectPaymentMethod(text, accountLast4, settings);
    const balances = extractBalanceOrLimit(text);
    const resolvedType = type || 'debit';
    const category = guessCategory(resolvedType, merchant, text, settings);
    const isoDate = receivedAt ? new Date(receivedAt).toISOString() : new Date().toISOString();

    const tx = {
      id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      date: isoDate,
      type: resolvedType,
      amount: amount,
      paymentMethod: paymentMethod,
      accountLast4: accountLast4,
      merchant: merchant || (resolvedType === 'credit' ? 'Incoming Credit' : 'Card / Income Spend'),
      category: category,
      note: /\bkoko\b/i.test(text) ? 'Koko payment' : '',
      source: 'sms',
      rawSms: text,
      needsReview: !type || !merchant,
      availableBalance: balances.availableBalance,
      availableCreditLimit: balances.availableCreditLimit
    };
    tx.dedupeKey = buildDedupeHash(tx);

    return { ok: true, transaction: tx };
  }

  // Natural language voice parser for Siri Quick-Log (e.g., "2500 card lunch at barista", "45000 credit freelance")
  function parseVoicePhrase(phrase, settings) {
    const text = String(phrase || '').replace(/\s+/g, ' ').trim();
    if (!text) return { ok: false, reason: 'empty' };

    const numMatch = text.match(/([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/);
    if (!numMatch) return { ok: false, reason: 'no_amount' };

    const amount = Math.round(parseFloat(numMatch[1].replace(/,/g, '')) * 100) / 100;
    if (!amount || amount <= 0) return { ok: false, reason: 'invalid_amount' };

    const lower = text.toLowerCase();
    let type = 'debit';
    if (/\b(transfer|cc\s*repay(?:ment)?|repay(?:ment)?\s*(?:cc|card|credit\s*card)?|cc\s*bill|card\s*payment|settlement)\b/.test(lower)) type = 'transfer';
    else if (/\b(credit|income|received|salary|refund|earned)\b/.test(lower)) type = 'credit';

    let paymentMethod = 'bank';
    let excludeFromSpendable = false;
    let paidBy = '';
    if (type === 'transfer') {
      const paidByMatch = text.match(/\b(?:paid\s+by|repaid\s+by|from|by)\s+(sister|brother|mom|mother|dad|father|wife|husband|friend|someone\s+else|external|[a-z]{2,18})\b/i);
      const isExternalHint = /\b(someone\s+else|external|other\s+person|reimburs(?:ed|ement)|not\s+my\s+money|sister|brother|mom|mother|dad|father|friend)\b/i.test(lower);
      if (isExternalHint) {
        paymentMethod = 'external';
        excludeFromSpendable = true;
        if (paidByMatch && !/^(someone\s+else|external|bank|cash|income|card|cc)$/i.test(paidByMatch[1])) {
          paidBy = paidByMatch[1].charAt(0).toUpperCase() + paidByMatch[1].slice(1).toLowerCase();
        }
      } else if (/\b(cash|wallet)\b/.test(lower)) {
        paymentMethod = 'cash';
      }
    } else if (/\b(credit\s*card|card|cc|visa|mastercard|koko)\b/.test(lower)) {
      paymentMethod = 'credit_card';
    } else if (/\b(cash|wallet)\b/.test(lower)) {
      paymentMethod = 'cash';
    }

    // Strip amount and filler keywords to extract clean merchant/description
    let merchant = text
      .replace(numMatch[0], '')
      .replace(/\b(lkr|rs\.?|rupees|spent|paid|repaid|repay|repayment|expense|credit\s*card|credit|income|received|transfer|cash|card|cc|bank|someone\s+else|external|on|for|at|from|via|with|by)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const cfg = settings || DEFAULT_SETTINGS;
    if (type === 'transfer') {
      const cardTitle = cfg.creditCardName || 'Credit Card';
      merchant = excludeFromSpendable
        ? (paidBy ? `CC Repayment (${paidBy})` : `${cardTitle} Repayment (Other)`)
        : (merchant ? `CC Repayment · ${merchant.charAt(0).toUpperCase() + merchant.slice(1)}` : `${cardTitle} Repayment`);
    } else if (merchant) {
      merchant = merchant.charAt(0).toUpperCase() + merchant.slice(1);
    } else {
      merchant = type === 'credit' ? 'Voice Credit' : 'Voice Entry';
    }

    const category = guessCategory(type, merchant, text, settings);

    const tx = {
      id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      date: new Date().toISOString(),
      type,
      amount,
      paymentMethod,
      excludeFromSpendable,
      paidBy,
      accountLast4: (paymentMethod === 'credit_card' || type === 'transfer') ? (cfg.creditCardLast4 || '') : '',
      merchant,
      category,
      note: excludeFromSpendable ? (paidBy ? `Siri Voice Log · Repaid by ${paidBy}` : 'Siri Voice Log · Repaid by someone else') : 'Siri Voice Log',
      source: 'voice',
      needsReview: false
    };
    tx.dedupeKey = buildDedupeHash(tx);
    return { ok: true, transaction: tx };
  }

  function evaluateRecurringStatus(transactions, settings, monthKey, referenceDate) {
    const cfg = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    const bills = Array.isArray(cfg.recurringBills) ? cfg.recurringBills.filter((b) => b.active !== false) : [];
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const sDay = normalizeSalaryDay(cfg.salaryDay);
    const ov = cfg.cycleStartOverrides;
    const bounds = getCycleBounds(monthKey || toCycleKey(now, sDay, ov), sDay, ov);
    const isCurrentCycle = toCycleKey(now, sDay, ov) === bounds.cycleKey;
    const todayKey = toLocalDateKey(now);

    return bills.map((bill) => {
      const paidTx = (transactions || []).find(
        (tx) =>
          tx.recurringId === bill.id ||
          (tx.type === 'debit' &&
            (tx.merchant || '').toLowerCase().includes((bill.name || '').toLowerCase()) &&
            Math.abs(Number(tx.amount) - Number(bill.amount)) <= Math.max(10, Number(bill.amount) * 0.05))
      );
      const dueDay = Number(bill.dueDay) || 1;
      const dueDateKey = resolveDueDateInCycle(bounds, dueDay);
      const daysUntil = isCurrentCycle ? diffDateKeys(dueDateKey, todayKey) : null;
      return Object.assign({}, bill, {
        paid: !!paidTx,
        paidTxId: paidTx ? paidTx.id : null,
        dueDateKey,
        overdue: isCurrentCycle && !paidTx && daysUntil < 0,
        daysUntil
      });
    }).sort((a, b) => (a.dueDateKey || '').localeCompare(b.dueDateKey || ''));
  }

  function evaluateKokoStatus(transactions, settings, monthKey, referenceDate) {
    const cfg = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    const plans = Array.isArray(cfg.kokoPlans) ? cfg.kokoPlans.filter((p) => p.active !== false) : [];
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const sDay = normalizeSalaryDay(cfg.salaryDay);
    const ov = cfg.cycleStartOverrides;
    const bounds = getCycleBounds(monthKey || toCycleKey(now, sDay, ov), sDay, ov);
    const isCurrentCycle = toCycleKey(now, sDay, ov) === bounds.cycleKey;
    const todayKey = toLocalDateKey(now);

    return plans.map((plan) => {
      const totalInst = Math.max(1, Number(plan.totalInstallments) || 3);
      const paidInst = Math.max(0, Math.min(totalInst, Number(plan.paidInstallments) || 0));
      const monthlyAmt = Number(plan.monthlyAmount) || Math.round(((Number(plan.totalAmount) || 0) / totalInst) * 100) / 100;
      const totalAmt = Math.max(0, Number(plan.totalAmount) || Math.round(monthlyAmt * totalInst * 100) / 100);
      const remainingInst = Math.max(0, totalInst - paidInst);
      const remainingAmount = remainingInst === 0
        ? 0
        : paidInst === 0
        ? Math.round(totalAmt * 100) / 100
        : Math.max(0, Math.round((totalAmt - paidInst * monthlyAmt) * 100) / 100);
      const nextPaymentAmount = remainingInst === 0
        ? 0
        : remainingInst === 1
        ? remainingAmount
        : monthlyAmt;
      const completed = remainingInst === 0;

      const paidThisMonthTx = (transactions || []).find((tx) => tx.kokoPlanId === plan.id);
      const paidThisMonth = completed || plan.lastPaidMonth === bounds.cycleKey || !!paidThisMonthTx;
      const dueDay = Number(plan.dueDay) || 15;
      const dueDateKey = resolveDueDateInCycle(bounds, dueDay);
      const daysUntil = isCurrentCycle ? diffDateKeys(dueDateKey, todayKey) : null;

      return Object.assign({}, plan, {
        holdCCLimit: !!plan.holdCCLimit,
        totalAmount: totalAmt,
        totalInstallments: totalInst,
        paidInstallments: paidInst,
        remainingInstallments: remainingInst,
        monthlyAmount: monthlyAmt,
        nextPaymentAmount,
        remainingAmount,
        completed,
        paidThisMonth,
        dueDateKey,
        overdue: isCurrentCycle && !paidThisMonth && !completed && daysUntil < 0,
        daysUntil
      });
    }).sort((a, b) => Number(a.completed) - Number(b.completed) || (a.dueDateKey || '').localeCompare(b.dueDateKey || ''));
  }

  function evaluateLoansStatus(settings, referenceDate) {
    const cfg = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    const list = Array.isArray(cfg.loans) ? cfg.loans.filter((l) => l.active !== false) : [];
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const todayIso = toLocalDateKey(now);

    return list.map((loan) => {
      const total = Math.max(0, Number(loan.totalAmount) || 0);
      const settled = Math.max(0, Math.min(total, Number(loan.settledAmount) || 0));
      const remaining = Math.round((total - settled) * 100) / 100;
      const completed = remaining <= 0;
      const pct = total > 0 ? Math.round((settled / total) * 100) : 100;
      let daysUntil = null;
      if (loan.dueDate) {
        daysUntil = Math.round((new Date(loan.dueDate + 'T12:00:00') - new Date(todayIso + 'T12:00:00')) / 86400000);
      }
      return Object.assign({}, loan, {
        direction: loan.direction === 'borrowed' ? 'borrowed' : 'lent',
        totalAmount: total,
        settledAmount: settled,
        remainingAmount: remaining,
        completed,
        progressPct: pct,
        daysUntil,
        overdue: !completed && daysUntil != null && daysUntil < 0
      });
    }).sort((a, b) => Number(a.completed) - Number(b.completed) || (a.daysUntil ?? 999) - (b.daysUntil ?? 999));
  }

  function evaluatePawningsStatus(settings, referenceDate) {
    const cfg = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    const list = Array.isArray(cfg.pawnings) ? cfg.pawnings.filter((p) => p.active !== false) : [];
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const todayIso = toLocalDateKey(now);

    return list.map((p) => {
      const principal = Math.max(0, Number(p.principal) || 0);
      const principalPaid = Math.max(0, Math.min(principal, Number(p.principalPaid) || 0));
      const remainingPrincipal = Math.round((principal - principalPaid) * 100) / 100;
      const redeemed = !!p.redeemed || remainingPrincipal <= 0;
      const annualRate = Math.max(0, Number(p.annualRate) || 0);
      const monthlyRate = Math.round((annualRate / 12) * 100) / 100;
      const cycleMonths = Math.max(1, Number(p.cycleMonths) || 12);
      const pawnDate = p.pawnDate || todayIso;
      const dueDate = p.dueDate || addMonthsToDateKey(pawnDate, cycleMonths);
      const interestStartDate = p.interestStartDate || pawnDate;
      const interestPaid = Math.max(0, Number(p.interestPaid) || 0);

      const daysSinceInterest = redeemed ? 0 : Math.max(0, diffDateKeys(todayIso, interestStartDate));
      const dailyInterest = redeemed ? 0 : Math.round(((remainingPrincipal * (annualRate / 100)) / 365) * 100) / 100;
      const monthlyInterest = redeemed ? 0 : Math.round(((remainingPrincipal * (annualRate / 100)) / 12) * 100) / 100;
      const accruedInterest = redeemed ? 0 : Math.round(((remainingPrincipal * (annualRate / 100) * daysSinceInterest) / 365) * 100) / 100;
      const totalToRedeem = redeemed ? 0 : Math.round((remainingPrincipal + accruedInterest) * 100) / 100;

      const cycleTotalDays = Math.max(1, diffDateKeys(dueDate, pawnDate));
      const cycleElapsedDays = Math.max(0, Math.min(cycleTotalDays, diffDateKeys(todayIso, pawnDate)));
      const cycleProgressPct = redeemed ? 100 : Math.round((cycleElapsedDays / cycleTotalDays) * 100);
      const daysUntil = redeemed ? null : diffDateKeys(dueDate, todayIso);
      const overdue = !redeemed && daysUntil != null && daysUntil < 0;
      const dueSoon = !redeemed && daysUntil != null && daysUntil >= 0 && daysUntil <= 14;

      return Object.assign({}, p, {
        principal,
        principalPaid,
        remainingPrincipal,
        redeemed,
        annualRate,
        monthlyRate,
        cycleMonths,
        pawnDate,
        dueDate,
        interestStartDate,
        interestPaid,
        daysSinceInterest,
        dailyInterest,
        monthlyInterest,
        accruedInterest,
        totalToRedeem,
        cycleTotalDays,
        cycleElapsedDays,
        cycleProgressPct,
        daysUntil,
        overdue,
        dueSoon
      });
    }).sort((a, b) => Number(a.redeemed) - Number(b.redeemed) || (a.daysUntil ?? 9999) - (b.daysUntil ?? 9999));
  }

  function evaluateReminders(summary, settings, referenceDate) {
    const cfg = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    const notif = Object.assign({}, DEFAULT_SETTINGS.notifications, cfg.notifications || {});
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const todayDay = now.getDate();
    const todayIso = toLocalDateKey(now);
    const mKey = summary.monthKey || toMonthKey(now);
    const items = [];

    // 1. Credit Card Due Date Reminder
    const ccWindow = Number(notif.ccDueReminderDays != null ? notif.ccDueReminderDays : 3);
    const ccDueAmt = summary.ccDueThisMonth != null ? summary.ccDueThisMonth : summary.ccNetUsed;
    if (cfg.hasCreditCard !== false && summary.ccLimit > 0 && ccDueAmt > 0 && summary.ccDaysToDue <= ccWindow) {
      items.push({
        id: 'rem_cc_due',
        kind: 'credit_card',
        urgent: summary.ccDaysToDue === 0,
        daysUntil: summary.ccDaysToDue,
        title: summary.ccDaysToDue === 0 ? 'Credit Card Payment Due Today' : `Credit Card Due in ${summary.ccDaysToDue}d`,
        detail: `${cfg.creditCardName || 'Credit Card'} · ${formatMoney(ccDueAmt, cfg.currency)} due (Day ${summary.ccDueDay})`,
        actionType: 'pay_cc'
      });
    }

    // 2. Koko / Installment Reminders
    const kokoWindow = Number(notif.kokoReminderDays != null ? notif.kokoReminderDays : 2);
    for (const k of (summary.kokoStatus || [])) {
      if (k.completed || k.paidThisMonth) continue;
      if (k.overdue || (k.daysUntil != null && k.daysUntil <= kokoWindow)) {
        items.push({
          id: 'rem_koko_' + k.id,
          refId: k.id,
          kind: 'koko',
          urgent: k.overdue || k.daysUntil === 0,
          daysUntil: k.daysUntil,
          title: k.overdue
            ? `${k.provider || 'Koko'} Overdue: ${k.name}`
            : k.daysUntil === 0
            ? `${k.provider || 'Koko'} Due Today: ${k.name}`
            : `${k.provider || 'Koko'} in ${k.daysUntil}d: ${k.name}`,
          detail: `Installment ${k.paidInstallments + 1}/${k.totalInstallments} · ${formatMoney(k.monthlyAmount, cfg.currency)}`,
          actionType: 'pay_koko'
        });
      }
    }

    // 3. Recurring Bill Reminders
    const billWindow = Number(notif.billReminderDays != null ? notif.billReminderDays : 2);
    for (const b of (summary.recurringStatus || [])) {
      if (b.paid) continue;
      if (b.overdue || (b.daysUntil != null && b.daysUntil <= billWindow)) {
        items.push({
          id: 'rem_bill_' + b.id,
          refId: b.id,
          kind: 'bill',
          urgent: b.overdue || b.daysUntil === 0,
          daysUntil: b.daysUntil,
          title: b.overdue
            ? `Bill Overdue: ${b.name}`
            : b.daysUntil === 0
            ? `Bill Due Today: ${b.name}`
            : `Bill in ${b.daysUntil}d: ${b.name}`,
          detail: `${formatMoney(b.amount, cfg.currency)} · Due Day ${b.dueDay}`,
          actionType: 'pay_bill'
        });
      }
    }

    // 3b. Lending & Borrowing Due Reminders
    for (const loan of (summary.loansStatus || [])) {
      if (loan.completed || loan.daysUntil == null) continue;
      if (loan.overdue || loan.daysUntil <= 3) {
        const isBorrowed = loan.direction === 'borrowed';
        items.push({
          id: 'rem_loan_' + loan.id,
          refId: loan.id,
          kind: 'loan',
          urgent: loan.overdue || loan.daysUntil === 0,
          daysUntil: loan.daysUntil,
          title: isBorrowed
            ? (loan.overdue ? `Repay Overdue: ${loan.person}` : loan.daysUntil === 0 ? `Repay Today: ${loan.person}` : `Repay ${loan.person} in ${loan.daysUntil}d`)
            : (loan.overdue ? `Collect Overdue: ${loan.person}` : loan.daysUntil === 0 ? `Collect Today: ${loan.person}` : `Collect from ${loan.person} in ${loan.daysUntil}d`),
          detail: `${isBorrowed ? 'I owe' : 'Owed to me'} · ${formatMoney(loan.remainingAmount, cfg.currency)} (${loan.dueDate})`,
          actionType: 'pay_loan'
        });
      }
    }

    // 3c. Pawning Cycle Due Reminders (14-day safety window!)
    for (const pawn of (summary.pawningsStatus || [])) {
      if (pawn.redeemed || pawn.daysUntil == null) continue;
      if (pawn.overdue || pawn.daysUntil <= 14) {
        const inst = pawn.institution ? `${pawn.institution} · ` : '';
        items.push({
          id: 'rem_pawn_' + pawn.id,
          refId: pawn.id,
          kind: 'pawn',
          urgent: pawn.overdue || pawn.daysUntil <= 3,
          daysUntil: pawn.daysUntil,
          title: pawn.overdue
            ? `Pawn Overdue: ${pawn.item}`
            : pawn.daysUntil === 0
            ? `Pawn Cycle Ends Today: ${pawn.item}`
            : `Pawn Due in ${pawn.daysUntil}d: ${pawn.item}`,
          detail: `${inst}Principal ${formatMoney(pawn.remainingPrincipal, cfg.currency)} · Interest ${formatMoney(pawn.accruedInterest, cfg.currency)}`,
          actionType: 'pay_pawn'
        });
      }
    }

    // 4. Custom User Reminders (cycle-aware for salaryDay 25th -> 24th & custom overrides!)
    const sDay = normalizeSalaryDay(cfg.salaryDay);
    const bounds = getCycleBounds(mKey, sDay, cfg.cycleStartOverrides);
    const customList = Array.isArray(cfg.reminders) ? cfg.reminders.filter((r) => r.active !== false) : [];
    for (const r of customList) {
      if (r.repeat === 'once') {
        if (r.done) continue;
        if (r.onceDate) {
          const diffDays = diffDateKeys(r.onceDate, todayIso);
          if (diffDays <= 3) {
            items.push({
              id: 'rem_custom_' + r.id,
              refId: r.id,
              kind: 'custom',
              urgent: diffDays <= 0,
              daysUntil: diffDays,
              title: r.title,
              detail: (diffDays < 0 ? 'Overdue · ' : diffDays === 0 ? 'Today · ' : `In ${diffDays}d · `) + (r.note || r.onceDate),
              actionType: 'done_reminder'
            });
          }
        }
      } else {
        if (r.doneMonth === mKey) continue;
        const dueDay = Number(r.dueDay) || 1;
        const dueDateKey = resolveDueDateInCycle(bounds, dueDay);
        const diff = diffDateKeys(dueDateKey, todayIso);
        if (diff <= 3) {
          items.push({
            id: 'rem_custom_' + r.id,
            refId: r.id,
            kind: 'custom',
            urgent: diff <= 0,
            daysUntil: diff,
            title: r.title,
            detail: (diff < 0 ? 'Overdue · ' : diff === 0 ? 'Today · ' : `In ${diff}d · `) + (r.note || `Monthly day ${dueDay}`),
            actionType: 'done_reminder'
          });
        }
      }
    }

    return items.sort((a, b) => (a.daysUntil ?? 99) - (b.daysUntil ?? 99));
  }

  function calculateMonthlySummary(transactions, settings, monthKey, referenceDate) {
    const cfg = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const salaryDay = normalizeSalaryDay(cfg.salaryDay);
    const ov = cfg.cycleStartOverrides;
    const currentCycleKey = toCycleKey(now, salaryDay, ov);
    const mKey = monthKey || currentCycleKey;
    const bounds = getCycleBounds(mKey, salaryDay, ov);
    const daysInMonth = bounds.daysInCycle;
    const firstWeekday = bounds.firstWeekday;
    const todayKey = toLocalDateKey(now);

    const isCurrentMonth = currentCycleKey === mKey;
    const isPastMonth = mKey < currentCycleKey;
    let currentDay = 1;
    if (isCurrentMonth) {
      const idx = bounds.dates.findIndex((d) => d.dateKey === todayKey);
      currentDay = idx >= 0 ? idx + 1 : 1;
    } else if (isPastMonth) {
      currentDay = daysInMonth;
    }
    const daysRemaining = isCurrentMonth ? Math.max(1, daysInMonth - currentDay + 1) : (isPastMonth ? 0 : daysInMonth);

    const dateIndexMap = {};
    bounds.dates.forEach((d, idx) => { dateIndexMap[d.dateKey] = idx; });
    const cycleTx = filterTransactionsForCycle(transactions, mKey, salaryDay, ov);

    let totalDebit = 0; // Real money spent/paid from Spendable Cash (Income + Cash + CC Repayments)
    let totalCredit = 0;
    let spendableCredits = 0; // Incoming cash/bank credits that expand Spendable Remaining
    let ccRefundCredits = 0; // Credits/refunds posted back to the Credit Card (reduces CC balance, not cash)
    let totalTransfer = 0;
    let directBankSpend = 0;
    let cashSpend = 0;
    let ccSpend = 0; // Tracked ONLY against Credit Card limit & balance (not Spendable Cash!)
    let ccRegularPayments = 0; // Repayments toward regular CC balance
    let ccInstallmentPayments = 0; // Repayments toward CC Hold-Limit installments (hold already drops via paidInstallments++)
    let ccExternalPayments = 0; // Repayments made by someone else / external (restores CC limit WITHOUT deducting Spendable!)
    const ccRepaymentList = [];
    let todaySpend = 0;
    let todayCCSpend = 0;
    let needsReviewCount = 0;
    const byCategory = {}; // Spendable cash outflow breakdown (sums to totalDebit)
    const byCategoryExpenses = {}; // All purchase categories (Income + Cash + CC) for Category Caps
    const dailyTotals = new Array(daysInMonth).fill(0);
    const dailyCCTotals = new Array(daysInMonth).fill(0);

    function isCCPaymentTx(tx) {
      return (
        tx.paymentMethod === 'credit_card' ||
        tx.paymentMethod === 'external' ||
        tx.excludeFromSpendable === true ||
        tx.category === 'transfer' ||
        /credit\s*card|cc\s*bill|card\s*settlement|outstanding|repayment/i.test((tx.merchant || '') + ' ' + (tx.note || ''))
      );
    }

    function isExternalCCPayment(tx) {
      return tx.paymentMethod === 'external' || tx.excludeFromSpendable === true;
    }

    function addDayMetric(tx, amt) {
      const dk = toLocalDateKey(tx.date);
      const dayIdx = dateIndexMap[dk];
      if (dayIdx != null && dayIdx >= 0 && dayIdx < daysInMonth) dailyTotals[dayIdx] += amt;
      if (dk === todayKey) todaySpend += amt;
    }

    // Process chronologically (oldest -> newest) so Credit Card running balance never allows
    // an earlier CC repayment (e.g. paying a prior bill) to create negative credit that eats FUTURE CC swipes!
    const chronoTx = cycleTx
      .map((tx, idx) => ({ tx, idx, ts: new Date(tx.date).getTime() || 0 }))
      .sort((a, b) => a.ts - b.ts || a.idx - b.idx);

    const baseIncome = Number(cfg.monthlyIncome) || 0;
    const ccLimit = Number(cfg.creditCardLimit) || 0;
    const ccOpeningBalance = Number(cfg.creditCardOpeningBalance) || 0;
    let runningCC = ccOpeningBalance;
    let runningCycleCC = 0;

    for (const item of chronoTx) {
      const tx = item.tx;
      const amt = Number(tx.amount) || 0;
      if (tx.needsReview) needsReviewCount++;

      if (tx.type === 'debit') {
        const cat = tx.category || 'other';
        byCategoryExpenses[cat] = (byCategoryExpenses[cat] || 0) + amt;

        if (tx.paymentMethod === 'credit_card') {
          // Credit Card expense: tracked strictly in Credit Card balance/limit, NOT deducted from Spendable Cash!
          ccSpend += amt;
          runningCC = Math.round((runningCC + amt) * 100) / 100;
          runningCycleCC = Math.round((runningCycleCC + amt) * 100) / 100;
          const dk = toLocalDateKey(tx.date);
          const dayIdx = dateIndexMap[dk];
          if (dayIdx != null && dayIdx >= 0 && dayIdx < daysInMonth) dailyCCTotals[dayIdx] += amt;
          if (dk === todayKey) todayCCSpend += amt;
        } else {
          // Direct cash/income money spent out of hand
          totalDebit += amt;
          if (tx.paymentMethod === 'cash') cashSpend += amt;
          else directBankSpend += amt;
          byCategory[cat] = (byCategory[cat] || 0) + amt;
          addDayMetric(tx, amt);
        }
      } else if (tx.type === 'credit') {
        totalCredit += amt;
        if (tx.paymentMethod === 'credit_card') {
          // Credit Card refund / cashback: reduces CC balance & restores CC limit (does not inflate cash spendable)
          ccRefundCredits += amt;
          runningCC = Math.max(0, Math.round((runningCC - amt) * 100) / 100);
          runningCycleCC = Math.max(0, Math.round((runningCycleCC - amt) * 100) / 100);
        } else if (!tx.excludeFromSpendable) {
          // Manual/loan/voice/quick-add credits ALWAYS increase Spendable Remaining;
          // Bank SMS credits obey cfg.countExtraCreditsAsIncome (unless baseIncome is 0 or explicitly included)
          const countsAsSpendable =
            tx.includeInSpendable === true ||
            tx.source !== 'sms' ||
            !!cfg.countExtraCreditsAsIncome ||
            baseIncome === 0;
          if (countsAsSpendable) spendableCredits += amt;
        }
      } else if (tx.type === 'transfer') {
        totalTransfer += amt;
        if (isCCPaymentTx(tx)) {
          // Paying the Credit Card:
          // 1) Restores Credit Card limit down to 0 (regular payments reduce runningCC; installment releases already reduce ccInstallmentHeld)
          // 2) Deducts from Spendable Cash ONLY if paid by you (NOT when paid by someone else / external!)
          const external = isExternalCCPayment(tx);
          if (tx.ccInstallmentRelease) {
            ccInstallmentPayments += amt;
          } else {
            ccRegularPayments += amt;
            runningCC = Math.max(0, Math.round((runningCC - amt) * 100) / 100);
            runningCycleCC = Math.max(0, Math.round((runningCycleCC - amt) * 100) / 100);
          }
          ccRepaymentList.push(tx);
          if (external) {
            ccExternalPayments += amt;
          } else {
            totalDebit += amt;
            byCategory['transfer'] = (byCategory['transfer'] || 0) + amt;
            addDayMetric(tx, amt);
          }
        }
      }
    }
    ccRepaymentList.sort((a, b) => new Date(b.date) - new Date(a.date));

    const ccPayments = ccRegularPayments + ccInstallmentPayments;
    const ccMyPayments = Math.max(0, Math.round((ccPayments - ccExternalPayments) * 100) / 100);
    const bankSpend = directBankSpend + ccMyPayments;

    const effectiveIncome = Math.round((baseIncome + spendableCredits) * 100) / 100;
    const savingsGoal = Number(cfg.savingsGoal) || 0;
    const spendableBudget = Math.max(0, effectiveIncome - savingsGoal);

    const recurringStatus = evaluateRecurringStatus(cycleTx, cfg, mKey, now);
    const unpaidBillsTotal = recurringStatus
      .filter((b) => !b.paid)
      .reduce((acc, b) => acc + (Number(b.amount) || 0), 0);

    const kokoStatus = evaluateKokoStatus(cycleTx, cfg, mKey, now);
    const kokoUnpaidThisMonth = kokoStatus
      .filter((k) => !k.completed && !k.paidThisMonth)
      .reduce((acc, k) => acc + (Number(k.nextPaymentAmount || k.monthlyAmount) || 0), 0);
    const kokoTotalRemainingDebt = kokoStatus
      .filter((k) => !k.completed)
      .reduce((acc, k) => acc + (Number(k.remainingAmount) || 0), 0);
    const ccInstallmentHeld = kokoStatus
      .filter((k) => !k.completed && k.holdCCLimit)
      .reduce((acc, k) => acc + (Number(k.remainingAmount) || 0), 0);
    const ccInstallmentDueThisMonth = kokoStatus
      .filter((k) => !k.completed && k.holdCCLimit && !k.paidThisMonth)
      .reduce((acc, k) => acc + (Number(k.nextPaymentAmount || k.monthlyAmount) || 0), 0);

    const loansStatus = evaluateLoansStatus(cfg, now);
    const totalLentOutstanding = loansStatus
      .filter((l) => !l.completed && l.direction === 'lent')
      .reduce((acc, l) => acc + l.remainingAmount, 0);
    const totalBorrowedOutstanding = loansStatus
      .filter((l) => !l.completed && l.direction === 'borrowed')
      .reduce((acc, l) => acc + l.remainingAmount, 0);

    const pawningsStatus = evaluatePawningsStatus(cfg, now);
    const activePawnings = pawningsStatus.filter((p) => !p.redeemed);
    const totalPawnPrincipal = activePawnings.reduce((acc, p) => acc + p.remainingPrincipal, 0);
    const totalPawnAccruedInterest = activePawnings.reduce((acc, p) => acc + p.accruedInterest, 0);
    const totalPawnRedeemNow = Math.round((totalPawnPrincipal + totalPawnAccruedInterest) * 100) / 100;

    const committedRemaining = unpaidBillsTotal + kokoUnpaidThisMonth;
    const remainingBudget = spendableBudget - totalDebit;
    const freeToSpend = remainingBudget - committedRemaining;
    const netCashFlow = effectiveIncome - totalDebit;
    const savingsRatePct = effectiveIncome > 0
      ? Math.round(((effectiveIncome - totalDebit) / effectiveIncome) * 1000) / 10
      : 0;

    const avgDailySpend = currentDay > 0 ? totalDebit / currentDay : 0;
    const projectedMonthSpend = avgDailySpend * daysInMonth;
    // Compare projected spend against SPENDABLE budget (after locking away savings!) so savings stay protected
    const projectedSurplus = spendableBudget - projectedMonthSpend;
    const touchingSavings = savingsGoal > 0 && remainingBudget < 0;
    const savingsRemaining = Math.max(0, savingsGoal + Math.min(0, remainingBudget));

    const budgetUsedPct = spendableBudget > 0 ? Math.round((totalDebit / spendableBudget) * 1000) / 10 : 0;
    const monthElapsedPct = Math.round((currentDay / daysInMonth) * 1000) / 10;
    const expectedSpendByNow = spendableBudget > 0 ? (spendableBudget * currentDay) / daysInMonth : 0;
    const paceDelta = totalDebit - expectedSpendByNow;

    const safeDailySpend = daysRemaining > 0 ? Math.max(0, remainingBudget / daysRemaining) : 0;
    const idealDailySpend = spendableBudget / daysInMonth;

    let paceStatus = 'on_track';
    if (spendableBudget <= 0) paceStatus = 'unset';
    else if (remainingBudget < 0 || budgetUsedPct >= 100) paceStatus = 'over_budget';
    else if (paceDelta > idealDailySpend * 1.5 || budgetUsedPct >= 90) paceStatus = 'over_pace';
    else if (paceDelta > idealDailySpend * 0.35 || budgetUsedPct >= 75) paceStatus = 'watch';

    const ccCycleUnpaid = Math.max(0, runningCycleCC);
    const ccRegularUsed = Math.max(0, runningCC);
    const ccNetUsed = Math.max(0, ccRegularUsed + ccInstallmentHeld);
    const ccDueThisMonth = Math.max(0, ccRegularUsed + ccInstallmentDueThisMonth);
    const ccAvailable = Math.max(0, ccLimit - ccNetUsed);
    const ccUsedPct = ccLimit > 0 ? Math.round((ccNetUsed / ccLimit) * 1000) / 10 : 0;

    const ccDueDay = Number(cfg.creditCardDueDay) || 25;
    let ccDaysToDue = ccDueDay - now.getDate();
    if (ccDaysToDue < 0) ccDaysToDue += daysInMonth;

    let ccStatus = 'healthy';
    if (ccLimit <= 0) ccStatus = 'unset';
    else if (ccUsedPct >= 90) ccStatus = 'critical';
    else if (ccUsedPct >= 75) ccStatus = 'warning';
    else if (ccUsedPct >= 30) ccStatus = 'moderate';

    // Daily series + Heatmap levels (0..4) + No-Spend Day count
    const nonZeroDays = dailyTotals.slice(0, currentDay).filter((v) => v > 0);
    const maxDaySpend = nonZeroDays.length ? Math.max(...nonZeroDays) : 0;
    let noSpendDays = 0;

    const dailySeries = [];
    let running = 0;
    for (let i = 0; i < daysInMonth; i++) {
      const meta = bounds.dates[i];
      const cycleDay = i + 1;
      const spend = Math.round(dailyTotals[i] * 100) / 100;
      const dayCC = Math.round((dailyCCTotals[i] || 0) * 100) / 100;
      running += spend;
      const isFuture = cycleDay > currentDay;
      if (!isFuture && spend === 0 && (cfg.hasCreditCard === false || dayCC === 0)) noSpendDays++;

      let heatLevel = 0;
      if (!isFuture && spend > 0 && maxDaySpend > 0) {
        const ratio = spend / maxDaySpend;
        if (ratio >= 0.75) heatLevel = 4;
        else if (ratio >= 0.45) heatLevel = 3;
        else if (ratio >= 0.2) heatLevel = 2;
        else heatLevel = 1;
      }

      dailySeries.push({
        cycleDay,
        day: meta.dayOfMonth,
        monthShort: meta.monthShort,
        dateKey: meta.dateKey,
        spend,
        ccSpend: dayCC,
        cumulative: !isFuture ? Math.round(running * 100) / 100 : null,
        ideal: Math.round(((spendableBudget * cycleDay) / daysInMonth) * 100) / 100,
        heatLevel,
        isFuture,
        isMonthStart: i > 0 && meta.dayOfMonth === 1
      });
    }

    const summary = {
      monthKey: mKey,
      salaryDay,
      hasCustomBounds: bounds.hasCustomBounds,
      nextStartKey: bounds.nextStartKey,
      cycleStartKey: bounds.startKey,
      cycleEndKey: bounds.endKey,
      cycleShortLabel: bounds.shortLabel,
      cycleLongLabel: bounds.longLabel,
      daysInMonth,
      firstWeekday,
      currentDay,
      daysRemaining,
      monthElapsedPct,
      noSpendDays,
      baseIncome,
      effectiveIncome,
      savingsGoal,
      spendableBudget,
      totalDebit: Math.round(totalDebit * 100) / 100,
      totalCredit: Math.round(totalCredit * 100) / 100,
      spendableCredits: Math.round(spendableCredits * 100) / 100,
      ccRefundCredits: Math.round(ccRefundCredits * 100) / 100,
      totalTransfer: Math.round(totalTransfer * 100) / 100,
      directBankSpend: Math.round(directBankSpend * 100) / 100,
      bankSpend: Math.round(bankSpend * 100) / 100,
      cashSpend: Math.round(cashSpend * 100) / 100,
      ccSpend: Math.round(ccSpend * 100) / 100,
      ccPayments: Math.round(ccPayments * 100) / 100,
      ccMyPayments: Math.round(ccMyPayments * 100) / 100,
      ccExternalPayments: Math.round(ccExternalPayments * 100) / 100,
      ccRegularPayments: Math.round(ccRegularPayments * 100) / 100,
      ccInstallmentPayments: Math.round(ccInstallmentPayments * 100) / 100,
      ccOpeningBalance: Math.round(ccOpeningBalance * 100) / 100,
      todayCCSpend: Math.round(todayCCSpend * 100) / 100,
      ccRegularUsed: Math.round(ccRegularUsed * 100) / 100,
      ccCycleUnpaid: Math.round(ccCycleUnpaid * 100) / 100,
      ccInstallmentHeld: Math.round(ccInstallmentHeld * 100) / 100,
      ccInstallmentDueThisMonth: Math.round(ccInstallmentDueThisMonth * 100) / 100,
      ccDueThisMonth: Math.round(ccDueThisMonth * 100) / 100,
      ccNetUsed: Math.round(ccNetUsed * 100) / 100,
      ccRepayments: ccRepaymentList,
      ccLimit,
      ccAvailable: Math.round(ccAvailable * 100) / 100,
      ccUsedPct,
      ccStatus,
      ccDueDay,
      ccDaysToDue,
      remainingBudget: Math.round(remainingBudget * 100) / 100,
      unpaidBillsTotal: Math.round(unpaidBillsTotal * 100) / 100,
      kokoUnpaidThisMonth: Math.round(kokoUnpaidThisMonth * 100) / 100,
      kokoTotalRemainingDebt: Math.round(kokoTotalRemainingDebt * 100) / 100,
      committedRemaining: Math.round(committedRemaining * 100) / 100,
      freeToSpend: Math.round(freeToSpend * 100) / 100,
      netCashFlow: Math.round(netCashFlow * 100) / 100,
      savingsRatePct,
      touchingSavings,
      savingsRemaining: Math.round(savingsRemaining * 100) / 100,
      avgDailySpend: Math.round(avgDailySpend * 100) / 100,
      projectedMonthSpend: Math.round(projectedMonthSpend * 100) / 100,
      projectedSurplus: Math.round(projectedSurplus * 100) / 100,
      budgetUsedPct,
      expectedSpendByNow: Math.round(expectedSpendByNow * 100) / 100,
      paceDelta: Math.round(paceDelta * 100) / 100,
      safeDailySpend: Math.round(safeDailySpend * 100) / 100,
      idealDailySpend: Math.round(idealDailySpend * 100) / 100,
      todaySpend: Math.round(todaySpend * 100) / 100,
      paceStatus,
      needsReviewCount,
      byCategory,
      byCategoryExpenses,
      dailySeries,
      recurringStatus,
      kokoStatus,
      loansStatus,
      totalLentOutstanding: Math.round(totalLentOutstanding * 100) / 100,
      totalBorrowedOutstanding: Math.round(totalBorrowedOutstanding * 100) / 100,
      netLoanPosition: Math.round((totalLentOutstanding - totalBorrowedOutstanding) * 100) / 100,
      pawningsStatus,
      activePawnCount: activePawnings.length,
      totalPawnPrincipal: Math.round(totalPawnPrincipal * 100) / 100,
      totalPawnAccruedInterest: Math.round(totalPawnAccruedInterest * 100) / 100,
      totalPawnRedeemNow
    };

    summary.activeReminders = evaluateReminders(summary, cfg, now);
    return summary;
  }

  function evaluateAlerts(prevSummary, nextSummary, tx, settings) {
    const cfg = Object.assign({}, DEFAULT_SETTINGS, settings || {});
    const notifCfg = Object.assign({}, DEFAULT_SETTINGS.notifications, cfg.notifications || {});
    const alerts = [];
    if (!notifCfg.enabled) return alerts;

    const cur = cfg.currency != null ? cfg.currency : 'LKR ';

    if (nextSummary.spendableBudget > 0 && (tx.type === 'debit' || nextSummary.totalDebit > prevSummary.totalDebit)) {
      const thresholds = (notifCfg.budgetThresholds || [75, 90, 100]).slice().sort((a, b) => b - a);
      for (const th of thresholds) {
        if (prevSummary.budgetUsedPct < th && nextSummary.budgetUsedPct >= th) {
          alerts.push({
            level: th >= 100 ? 'critical' : th >= 90 ? 'high' : 'warning',
            title:
              th >= 100 && nextSummary.savingsGoal > 0
                ? 'Touching Your Savings Goal!'
                : th >= 100
                ? 'Spendable Budget Exceeded'
                : `Spendable Budget: ${th}% Used`,
            body:
              th >= 100 && nextSummary.savingsGoal > 0
                ? `Spent ${formatMoney(nextSummary.totalDebit, cur)} of ${formatMoney(nextSummary.spendableBudget, cur)} spendable budget. Further spending eats into your ${formatMoney(nextSummary.savingsGoal, cur)} savings.`
                : `Spent ${formatMoney(nextSummary.totalDebit, cur)} of ${formatMoney(nextSummary.spendableBudget, cur)} spendable (${nextSummary.budgetUsedPct}%). Safe daily: ${formatMoney(nextSummary.safeDailySpend, cur)}.`
          });
          break;
        }
      }
    }

    if (cfg.hasCreditCard !== false && nextSummary.ccLimit > 0 && tx.type === 'debit' && tx.paymentMethod === 'credit_card') {
      const ccThresholds = (notifCfg.ccThresholds || [30, 75, 90]).slice().sort((a, b) => b - a);
      for (const th of ccThresholds) {
        if (prevSummary.ccUsedPct < th && nextSummary.ccUsedPct >= th) {
          alerts.push({
            level: th >= 90 ? 'critical' : th >= 75 ? 'high' : 'info',
            title: th >= 90 ? 'Credit Card Near Limit' : `Credit Card at ${th}% Limit`,
            body: `Used ${formatMoney(nextSummary.ccNetUsed, cur)} of ${formatMoney(nextSummary.ccLimit, cur)} (${nextSummary.ccUsedPct}%). Available: ${formatMoney(nextSummary.ccAvailable, cur)}.`
          });
          break;
        }
      }
    }

    if (notifCfg.onEverySms) {
      const sign = tx.type === 'credit' ? '+' : tx.type === 'transfer' ? '⇄ ' : '-';
      const methodLabel = tx.paymentMethod === 'credit_card'
        ? 'Credit Card'
        : tx.paymentMethod === 'external' || tx.excludeFromSpendable
        ? 'Someone Else'
        : tx.paymentMethod === 'cash'
        ? 'Cash'
        : 'Income';
      const title = `${sign}${formatMoney(tx.amount, cur)} · ${tx.merchant}`;
      const parts = [methodLabel];
      if (tx.type === 'debit' && tx.paymentMethod === 'credit_card') {
        if (nextSummary.ccLimit > 0) {
          parts.push(`CC Used: ${formatMoney(nextSummary.ccNetUsed, cur)} (${nextSummary.ccUsedPct}%)`);
          parts.push(`Avail: ${formatMoney(nextSummary.ccAvailable, cur)}`);
        }
      } else {
        if (nextSummary.spendableBudget > 0) {
          parts.push(`Spendable Left: ${formatMoney(nextSummary.remainingBudget, cur)}`);
          parts.push(`Daily: ${formatMoney(nextSummary.safeDailySpend, cur)}`);
        }
        if (tx.type === 'transfer' && nextSummary.ccLimit > 0) {
          parts.push(`CC Avail: ${formatMoney(nextSummary.ccAvailable, cur)}`);
        }
      }
      alerts.push({ level: 'standard', title, body: parts.join(' · ') });
    }

    return alerts;
  }

  function calculateHourlySeries(transactions, dateKey, referenceDate) {
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const todayKey = toLocalDateKey(now);
    const targetKey = dateKey || todayKey;
    const isToday = targetKey === todayKey;
    const isFutureDay = targetKey > todayKey;
    const currentHour = isFutureDay ? -1 : isToday ? now.getHours() : 23;

    const buckets = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      spend: 0,
      ccSpend: 0,
      count: 0,
      topMerchant: '',
      topAmt: 0
    }));

    for (const tx of (transactions || [])) {
      if (toLocalDateKey(tx.date) !== targetKey) continue;
      const amt = Number(tx.amount) || 0;
      if (amt <= 0) continue;

      let countsCash = false;
      let countsCC = false;
      if (tx.type === 'debit' && tx.paymentMethod === 'credit_card') {
        countsCC = true;
      } else if (tx.type === 'debit') {
        countsCash = true;
      } else if (tx.type === 'transfer') {
        const isExternal = tx.paymentMethod === 'external' || tx.excludeFromSpendable === true;
        const isCCPayment =
          tx.paymentMethod === 'credit_card' ||
          tx.category === 'transfer' ||
          /credit\s*card|cc\s*bill|card\s*settlement|outstanding|repayment/i.test((tx.merchant || '') + ' ' + (tx.note || ''));
        if (isCCPayment && !isExternal) countsCash = true;
      }
      if (!countsCash && !countsCC) continue;

      const d = new Date(tx.date);
      const h = isNaN(d.getTime()) ? 12 : d.getHours();
      const b = buckets[h];
      if (countsCash) b.spend += amt;
      if (countsCC) b.ccSpend += amt;
      b.count++;
      if (amt >= b.topAmt) {
        b.topAmt = amt;
        b.topMerchant = tx.merchant || '';
      }
    }

    let running = 0;
    const hours = buckets.map((b) => {
      const spend = Math.round(b.spend * 100) / 100;
      const ccSpend = Math.round(b.ccSpend * 100) / 100;
      const isFuture = isFutureDay || (isToday && b.hour > currentHour);
      if (!isFuture) running = Math.round((running + spend) * 100) / 100;
      const h12 = b.hour % 12 === 0 ? 12 : b.hour % 12;
      const ampm = b.hour < 12 ? 'AM' : 'PM';
      const shortLabel = b.hour === 0 ? '12a' : b.hour === 12 ? '12p' : b.hour === 6 ? '6a' : b.hour === 18 ? '6p' : b.hour === 23 ? '11p' : String(b.hour);
      return {
        hour: b.hour,
        shortLabel,
        longLabel: `${h12} ${ampm}`,
        spend,
        ccSpend,
        cumulative: isFuture ? null : running,
        count: b.count,
        topMerchant: b.topMerchant,
        isFuture
      };
    });

    return {
      dateKey: targetKey,
      isToday,
      isFutureDay,
      currentHour,
      dayTotal: Math.round(running * 100) / 100,
      hours
    };
  }

  function calculateHourEvents(transactions, dateKey, hour, includeCC, referenceDate) {
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const todayKey = toLocalDateKey(now);
    const targetKey = dateKey || todayKey;
    const targetHour = Math.max(0, Math.min(23, parseInt(hour, 10) || 0));
    const allowCC = includeCC !== false;

    const h12 = targetHour % 12 === 0 ? 12 : targetHour % 12;
    const ampm = targetHour < 12 ? 'AM' : 'PM';
    const shortAmp = targetHour < 12 ? 'a' : 'p';
    const nextHour = (targetHour + 1) % 24;
    const nextH12 = nextHour % 12 === 0 ? 12 : nextHour % 12;
    const nextShortAmp = nextHour < 12 ? 'a' : 'p';

    const rawEvents = [];
    for (const tx of (transactions || [])) {
      if (toLocalDateKey(tx.date) !== targetKey) continue;
      const d = new Date(tx.date);
      if (isNaN(d.getTime()) || d.getHours() !== targetHour) continue;
      const amt = Number(tx.amount) || 0;
      if (amt <= 0) continue;

      const isCC = tx.type === 'debit' && tx.paymentMethod === 'credit_card';
      const isExternal = tx.paymentMethod === 'external' || tx.excludeFromSpendable === true;
      if (tx.type === 'credit') continue;
      if (tx.type === 'transfer' && isExternal) continue;
      if (isCC && !allowCC) continue;

      const minute = d.getMinutes();
      const mm = pad2(minute);
      rawEvents.push({
        id: tx.id,
        minute,
        ts: d.getTime(),
        timeShort: `${h12}:${mm}`,
        timeLabel: `${h12}:${mm} ${ampm}`,
        amount: Math.round(amt * 100) / 100,
        merchant: tx.merchant || 'Entry',
        paymentMethod: tx.paymentMethod || 'bank',
        type: tx.type,
        isCC
      });
    }

    rawEvents.sort((a, b) => a.minute - b.minute || a.ts - b.ts);

    let running = 0;
    const events = rawEvents.map((ev) => {
      running = Math.round((running + ev.amount) * 100) / 100;
      return Object.assign({}, ev, { cumulative: running });
    });

    return {
      dateKey: targetKey,
      hour: targetHour,
      hourLabel: `${h12} ${ampm}`,
      hourShort: `${h12}${shortAmp}`,
      startLabel: `${h12}:00${shortAmp}`,
      endLabel: `${nextH12}:00${nextShortAmp}`,
      hourTotal: Math.round(running * 100) / 100,
      events
    };
  }

  const ExpenseEngine = {
    DEFAULT_CATEGORIES,
    DEFAULT_SETTINGS,
    toMonthKey,
    toLocalDateKey,
    shiftMonthKey,
    normalizeSalaryDay,
    toCycleKey,
    getCycleBounds,
    getDefaultCycleStart,
    addMonthsToDateKey,
    resolveDueDateInCycle,
    filterTransactionsForCycle,
    formatMoney,
    formatAmountInput,
    parseAmountInput,
    isSpamOrOtp,
    parseSms,
    parseVoicePhrase,
    buildDedupeHash,
    evaluateRecurringStatus,
    evaluateKokoStatus,
    evaluateLoansStatus,
    evaluatePawningsStatus,
    evaluateReminders,
    calculateMonthlySummary,
    calculateHourlySeries,
    calculateHourEvents,
    evaluateAlerts
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExpenseEngine;
  } else {
    root.ExpenseEngine = ExpenseEngine;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

const { merchantKey } = require("./categories");

const DAY_MS = 86400000;
const AVG_MONTH_DAYS = 30.44;

const toUTC = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const monthKey = (y, m) => `${y}-${String(m).padStart(2, "0")}`;
const dayOf = (date) => +date.slice(8, 10);
const sum = (arr) => arr.reduce((s, t) => s + Number(t.amount), 0);
const round = (n) => Math.round(n);

function shiftMonth(y, m, delta) {
  const idx = y * 12 + (m - 1) + delta;
  return [Math.floor(idx / 12), (idx % 12) + 1];
}

function median(values) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function addDays(date, days) {
  const d = new Date(toUTC(date) + Math.round(days) * DAY_MS);
  return d.toISOString().slice(0, 10);
}

const txKey = (t) => `${t.type}|${merchantKey(t.description || "") || `cat:${t.category}`}`;

function detectRecurring(historyMonths, current, today) {
  const stats = new Map();
  historyMonths.forEach((h, idx) => {
    const totals = new Map();
    h.list.forEach((t) => {
      if (!t.description) return;
      const k = txKey(t);
      const cur = totals.get(k) || { amount: 0, count: 0, day: dayOf(t.date), name: t.description, type: t.type, category: t.category };
      cur.amount += Number(t.amount);
      cur.count += 1;
      totals.set(k, cur);
    });
    totals.forEach((v, k) => {
      const s = stats.get(k) || { months: [], amounts: [], days: [], counts: [], name: v.name, type: v.type, category: v.category };
      s.counts.push(v.count);
      s.months.push(idx);
      s.amounts.push(v.amount);
      s.days.push(v.day);
      stats.set(k, s);
    });
  });

  const currentKeys = new Set(current.filter((t) => t.description).map(txKey));
  const H = historyMonths.length;
  const result = [];
  stats.forEach((s, k) => {
    const seen = s.months.length + (H === 1 && currentKeys.has(k) ? 1 : 0);
    if (seen < 2) return;
    if (Math.max(...s.counts) > 2) return;
    const amounts = s.amounts;
    const med = median(amounts);
    const spread = med > 0 ? Math.max(...amounts.map((a) => Math.abs(a - med) / med)) : 1;
    if (spread > 0.35 && amounts.length >= 2) return;
    if (s.type === "expense" && med < 1000) return;
    result.push({ key: k, name: s.name, type: s.type, category: s.category, amount: med, day: Math.round(median(s.days)) });
  });
  return result;
}

function computeInsights(transactions, goal, today) {
  const tx = (transactions || []).filter((t) => t.date && Number(t.amount) > 0);
  const y = +today.slice(0, 4);
  const m = +today.slice(5, 7);
  const d = +today.slice(8, 10);
  const D = daysInMonth(y, m);
  const curKey = monthKey(y, m);
  const monthStart = `${curKey}-01`;
  const [py, pm] = shiftMonth(y, m, -1);
  const prevKey = monthKey(py, pm);
  const prevDays = daysInMonth(py, pm);
  const daysLeft = Math.max(0, D - d);

  const inMonth = (key) => tx.filter((t) => t.date.startsWith(key));
  const exp = (list) => list.filter((t) => t.type === "expense");
  const inc = (list) => list.filter((t) => t.type === "income");

  const cur = inMonth(curKey).filter((t) => dayOf(t.date) <= d);
  const prev = inMonth(prevKey);
  const prevSame = prev.filter((t) => dayOf(t.date) <= Math.min(d, prevDays));

  const firstDate = tx.length ? tx.reduce((a, t) => (t.date < a ? t.date : a), tx[0].date) : null;
  const historyMonths = [1, 2, 3]
    .map((k) => {
      const [hy, hm] = shiftMonth(y, m, -k);
      const key = monthKey(hy, hm);
      const days = daysInMonth(hy, hm);
      const covered = firstDate && firstDate <= `${key}-05`;
      return { key, days, list: inMonth(key), covered };
    })
    .filter((h) => h.covered && h.list.length > 0);
  const H = historyMonths.length;

  const recurring = detectRecurring(historyMonths, cur, today);
  const recurringKeys = new Set(recurring.map((r) => r.key));
  const isRecurring = (t) => t.description && recurringKeys.has(txKey(t));

  const variable = (list) => exp(list).filter((t) => !isRecurring(t));

  const histVariable = historyMonths.flatMap((h) => variable(h.list));
  const typicalTicket = median(histVariable.map((t) => Number(t.amount)));
  const avgMonthVariable = H ? sum(histVariable) / H : 0;
  const oneOffLimit = H ? Math.max(typicalTicket * 8, avgMonthVariable * 0.2, 20000) : Infinity;
  const isOneOff = (t) => Number(t.amount) > oneOffLimit;

  const spentMTD = sum(exp(cur));
  const incomeMTD = sum(inc(cur));
  const variableMTD = sum(variable(cur));
  const routineMTD = sum(variable(cur).filter((t) => !isOneOff(t)));
  const oneOffMTD = variableMTD - routineMTD;

  const prevVariableSame = sum(variable(prevSame));
  const prevSamePeriodSpent = sum(exp(prevSame));
  const prevMonthSpent = sum(exp(prev));
  const changePct = prevVariableSame > 0 ? ((variableMTD - prevVariableSame) / prevVariableSame) * 100 : null;

  const histDailyRates = historyMonths.map((h) => sum(variable(h.list).filter((t) => !isOneOff(t))) / h.days);
  const historyRate = H ? histDailyRates.reduce((a, b) => a + b, 0) / H : null;
  const currentRate = routineMTD / d;
  const w = historyRate === null ? 1 : Math.min(1, Math.max(0.15, d / D));
  const dailyRate = historyRate === null ? currentRate : w * currentRate + (1 - w) * historyRate;

  const pending = (type) =>
    recurring
      .filter((r) => r.type === type)
      .map((r) => {
        const paid = sum(cur.filter((t) => txKey(t) === r.key));
        const left = Math.max(0, r.amount - paid);
        return { name: r.name, category: r.category, amount: round(left), day: r.day, expected: round(r.amount), paid: round(paid) };
      })
      .filter((r) => r.amount > 0 && r.amount >= r.expected * 0.2);

  const upcomingExpenses = daysLeft > 0 ? pending("expense") : [];
  const upcomingIncome = daysLeft > 0 ? pending("income") : [];
  const upcomingExpenseTotal = upcomingExpenses.reduce((s, r) => s + r.amount, 0);
  const upcomingIncomeTotal = upcomingIncome.reduce((s, r) => s + r.amount, 0);

  const projectedSpend = spentMTD + dailyRate * daysLeft + upcomingExpenseTotal;

  const hasRecurringIncome = recurring.some((r) => r.type === "income");
  const histIncome = historyMonths.map((h) => sum(inc(h.list)));
  let expectedIncome = incomeMTD + upcomingIncomeTotal;
  if (!hasRecurringIncome && H) expectedIncome = Math.max(incomeMTD, median(histIncome));
  const projectedLeftover = expectedIncome - projectedSpend;

  const byCat = (list) =>
    variable(list).reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + Number(t.amount);
      return acc;
    }, {});
  const curCats = byCat(cur);
  const prevCats = byCat(prevSame);
  const categoryChanges = Object.keys({ ...curCats, ...prevCats })
    .map((c) => ({
      category: c,
      current: round(curCats[c] || 0),
      previous: round(prevCats[c] || 0),
      diff: round((curCats[c] || 0) - (prevCats[c] || 0)),
    }))
    .sort((a, b) => b.diff - a.diff);
  const allCats = exp(cur).reduce((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + Number(t.amount);
    return acc;
  }, {});
  const topCategory = Object.entries(allCats).sort((a, b) => b[1] - a[1])[0] || null;

  const histNet = historyMonths.map((h) => sum(inc(h.list)) - sum(exp(h.list)));
  const monthlySavings = H ? (histNet.reduce((a, b) => a + b, 0) + projectedLeftover) / (H + 1) : projectedLeftover;

  let goalStats = null;
  let requiredThisMonth = 0;
  if (goal) {
    const start = String(goal.start_date).slice(0, 10);
    const deadline = String(goal.deadline).slice(0, 10);
    const net = (list) => sum(inc(list)) - sum(exp(list));
    const sinceStart = tx.filter((t) => t.date >= start && t.date <= today);
    const beforeMonth = sinceStart.filter((t) => t.date < monthStart);

    const target = Number(goal.target_amount);
    const startAmount = Number(goal.start_amount || 0);
    const saved = startAmount + net(sinceStart);
    const savedBeforeMonth = startAmount + net(beforeMonth);
    const remainingBeforeMonth = Math.max(0, target - savedBeforeMonth);
    const remaining = Math.max(0, target - Math.max(0, saved));

    const from = start > monthStart ? start : monthStart;
    const daysToDeadline = Math.max(0, (toUTC(deadline) - toUTC(today)) / DAY_MS);
    const monthsFromMonthStart = Math.max((toUTC(deadline) - toUTC(from)) / DAY_MS / AVG_MONTH_DAYS, (D - dayOf(from) + 1) / AVG_MONTH_DAYS);
    const requiredPerMonth = remainingBeforeMonth / monthsFromMonthStart;
    const shareOfMonth = start > monthStart ? (D - dayOf(start) + 1) / D : 1;
    requiredThisMonth = Math.min(remainingBeforeMonth, requiredPerMonth * shareOfMonth);

    const gapThisMonth = projectedLeftover - requiredThisMonth;
    const monthContribution = start > monthStart ? projectedLeftover * shareOfMonth : projectedLeftover;
    const savedAtMonthEnd = savedBeforeMonth + monthContribution;

    const fullMonthsAfter = Math.max(0, (daysToDeadline - daysLeft) / AVG_MONTH_DAYS);
    const pace = Math.max(0, monthlySavings);
    const projectedAtDeadline = Math.max(0, savedAtMonthEnd + pace * fullMonthsAfter);
    const monthEnd = `${curKey}-${String(D).padStart(2, "0")}`;

    let etaDate = null;
    if (saved >= target) etaDate = today;
    else if (savedAtMonthEnd >= target) etaDate = monthEnd;
    else if (pace > 0) etaDate = addDays(monthEnd, ((target - Math.max(0, savedAtMonthEnd)) / pace) * AVG_MONTH_DAYS);

    let status = "on_track";
    if (saved >= target) status = "done";
    else if (daysToDeadline <= 0) status = "overdue";
    else if (projectedAtDeadline < target) status = projectedAtDeadline >= target * 0.9 ? "at_risk" : "off_track";
    else if (gapThisMonth < 0) status = "at_risk";

    goalStats = {
      title: goal.title,
      target: round(target),
      saved: round(Math.max(0, saved)),
      progressPct: target > 0 ? Math.max(0, Math.min(100, (saved / target) * 100)) : 0,
      remaining: round(remaining),
      deadline,
      daysToDeadline: Math.round(daysToDeadline),
      requiredPerMonth: round(requiredPerMonth),
      requiredThisMonth: round(requiredThisMonth),
      gapThisMonth: round(gapThisMonth),
      monthlySavings: round(monthlySavings),
      projectedAtDeadline: round(projectedAtDeadline),
      etaDate,
      reachable: projectedAtDeadline >= target,
      status,
    };
  }

  const freeMoney = expectedIncome - requiredThisMonth - spentMTD - upcomingExpenseTotal;
  const dailyLimit = daysLeft > 0 ? freeMoney / daysLeft : 0;
  const dailyFree = daysLeft > 0 ? (expectedIncome - spentMTD - upcomingExpenseTotal) / daysLeft : 0;

  let status = "ok";
  if (goalStats) status = goalStats.status;
  else if (projectedLeftover < 0) status = "off_track";
  else if (changePct !== null && changePct > 15) status = "at_risk";

  const cumulative = (list, days) => {
    const perDay = new Array(days + 1).fill(0);
    exp(list).forEach((t) => {
      perDay[dayOf(t.date)] += Number(t.amount);
    });
    let acc = 0;
    return perDay.slice(1).map((v) => (acc += v));
  };
  const curCum = cumulative(cur, D);
  const prevCum = cumulative(prev, prevDays);
  const series = Array.from({ length: D }, (_, i) => {
    const day = i + 1;
    let projection = null;
    if (day >= d) {
      const due = upcomingExpenses.filter((r) => Math.max(r.day, d + 1) <= day).reduce((s, r) => s + r.amount, 0);
      const overdue = day === D ? upcomingExpenses.filter((r) => r.day > D).reduce((s, r) => s + r.amount, 0) : 0;
      projection = spentMTD + dailyRate * (day - d) + due + overdue;
    }
    return {
      day,
      current: day <= d ? round(curCum[i]) : null,
      previous: day <= prevDays ? round(prevCum[i]) : null,
      projection: projection !== null ? round(projection) : null,
    };
  });

  const confidence = H >= 2 ? "high" : H === 1 ? "medium" : "low";

  return {
    today,
    month: curKey,
    dayOfMonth: d,
    daysInMonth: D,
    daysLeft,
    spentMTD: round(spentMTD),
    incomeMTD: round(incomeMTD),
    variableMTD: round(variableMTD),
    oneOffMTD: round(oneOffMTD),
    prevSamePeriodSpent: round(prevSamePeriodSpent),
    prevVariableSame: round(prevVariableSame),
    prevMonthSpent: round(prevMonthSpent),
    changePct: changePct === null ? null : Math.round(changePct),
    avgDailySpend: round(dailyRate),
    dailyRate: round(dailyRate),
    projectedSpend: round(projectedSpend),
    expectedIncome: round(expectedIncome),
    projectedLeftover: round(projectedLeftover),
    dailyLimit: round(dailyLimit),
    dailyFree: round(dailyFree),
    upcomingExpenses,
    upcomingIncome,
    upcomingExpenseTotal: round(upcomingExpenseTotal),
    upcomingIncomeTotal: round(upcomingIncomeTotal),
    historyMonths: H,
    confidence,
    topCategory: topCategory ? { category: topCategory[0], amount: round(topCategory[1]) } : null,
    categoryChanges: categoryChanges.slice(0, 5),
    goal: goalStats,
    status,
    hasData: tx.length > 0,
    series,
  };
}

const CAT_RU = {
  food: "кафе и доставку", groceries: "продукты", transport: "транспорт", shopping: "покупки",
  utilities: "коммуналку и связь", health: "здоровье", entertainment: "развлечения", education: "учёбу",
  beauty: "красоту", transfers: "переводы", cash: "наличные", other: "другое",
};
const CAT_EN = {
  food: "eating out", groceries: "groceries", transport: "transport", shopping: "shopping",
  utilities: "bills", health: "health", entertainment: "entertainment", education: "education",
  beauty: "beauty", transfers: "transfers", cash: "cash", other: "other",
};

const fmt = (n) => `${String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0")}\u00a0₸`;
const MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fmtDate = (date, en) => {
  const dd = +date.slice(8, 10);
  const mm = +date.slice(5, 7) - 1;
  return en ? `${MONTHS_EN[mm]} ${dd}, ${date.slice(0, 4)}` : `${dd} ${MONTHS_GEN[mm]} ${date.slice(0, 4)}`;
};

function templateMessage(s, lang = "ru") {
  const en = lang === "en";
  const cat = (c) => (en ? CAT_EN : CAT_RU)[c] || c;
  if (!s.hasData) {
    return en
      ? "No data yet. Import a Kaspi or Halyk statement — your spending will be sorted into categories and you'll see a forecast."
      : "Пока нет данных. Загрузи выписку Kaspi или Halyk — траты разложатся по категориям, и появится прогноз.";
  }
  const parts = [];

  if (s.changePct !== null) {
    const more = s.changePct > 0;
    parts.push(en
      ? `Everyday spending this month is ${fmt(s.variableMTD)} — ${Math.abs(s.changePct)}% ${more ? "more" : "less"} than in the same days last month.`
      : `Повседневные траты за ${s.dayOfMonth} дн. — ${fmt(s.variableMTD)}, на ${Math.abs(s.changePct)}% ${more ? "больше" : "меньше"}, чем за те же дни прошлого месяца.`);
  } else {
    parts.push(en ? `This month you've spent ${fmt(s.spentMTD)}.` : `С начала месяца потрачено ${fmt(s.spentMTD)}.`);
  }

  const upcoming = s.upcomingExpenseTotal > 0
    ? (en ? ` including regular payments still due (${fmt(s.upcomingExpenseTotal)})` : ` с учётом регулярных платежей впереди (${fmt(s.upcomingExpenseTotal)})`)
    : "";
  parts.push(s.projectedLeftover >= 0
    ? (en ? `Forecast${upcoming}: about ${fmt(s.projectedLeftover)} left at the end of the month.`
          : `Прогноз${upcoming}: к концу месяца останется около ${fmt(s.projectedLeftover)}.`)
    : (en ? `Forecast${upcoming}: about ${fmt(s.projectedLeftover)} short by the end of the month.`
          : `Прогноз${upcoming}: к концу месяца не хватит около ${fmt(s.projectedLeftover)}.`));

  const g = s.goal;
  if (g) {
    if (g.status === "done") {
      parts.push(en ? `Goal «${g.title}» is reached.` : `Цель «${g.title}» достигнута.`);
    } else if (g.status === "overdue") {
      parts.push(en ? `The deadline for «${g.title}» has passed, ${fmt(g.remaining)} left.` : `Срок цели «${g.title}» прошёл, осталось ${fmt(g.remaining)}.`);
    } else if (g.reachable) {
      parts.push(en
        ? `At this pace you'll reach «${g.title}» on time${g.etaDate ? ` — around ${fmtDate(g.etaDate, true)}` : ""}.`
        : `При таком темпе цель «${g.title}» будет достигнута в срок${g.etaDate ? ` — примерно к ${fmtDate(g.etaDate, false)}` : ""}.`);
    } else if (g.etaDate) {
      parts.push(en
        ? `At this pace «${g.title}» will be reached around ${fmtDate(g.etaDate, true)}, later than planned. To make it, save about ${fmt(g.requiredPerMonth)} a month.`
        : `При таком темпе «${g.title}» получится примерно к ${fmtDate(g.etaDate, false)} — позже срока. Чтобы успеть, нужно откладывать около ${fmt(g.requiredPerMonth)} в месяц.`);
    } else {
      parts.push(en
        ? `Right now you're not saving towards «${g.title}». To make it on time, set aside about ${fmt(g.requiredPerMonth)} a month.`
        : `Сейчас денег на «${g.title}» не остаётся. Чтобы успеть к сроку, нужно откладывать около ${fmt(g.requiredPerMonth)} в месяц.`);
    }
  }

  const grow = s.categoryChanges.find((c) => c.diff > 0);
  if (s.status !== "ok" && s.status !== "on_track" && s.status !== "done") {
    if (grow) {
      parts.push(en ? `Biggest growth is in ${cat(grow.category)} (+${fmt(grow.diff)}).` : `Сильнее всего выросли траты на ${cat(grow.category)} (+${fmt(grow.diff)}).`);
    }
    if (s.daysLeft > 0) {
      parts.push(s.dailyLimit > 0
        ? (en ? `To stay on plan, keep daily spending under ${fmt(s.dailyLimit)}.`
              : `Чтобы уложиться в план, тратить не больше ${fmt(s.dailyLimit)} в день.`)
        : (en ? "This month's free money is already used up — only essentials until the month ends."
              : "Свободные деньги этого месяца уже израсходованы — до конца месяца только самое необходимое."));
    }
  }
  return parts.join(" ");
}

module.exports = { computeInsights, templateMessage, daysInMonth, detectRecurring };

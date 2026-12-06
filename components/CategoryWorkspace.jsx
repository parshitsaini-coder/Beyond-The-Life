"use client";
import { useMemo } from "react";
import { motion } from "framer-motion";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Target, CalendarClock, Droplets, Wallet, ArrowUpCircle, ArrowDownCircle, ChevronRight, Flame } from "lucide-react";
import { normalizeWater } from "@/components/WaterReminder";
import GoalsHub from "@/components/GoalsHub";
import DailyHub from "@/components/DailyHub";
import WaterHub from "@/components/WaterHub";
import MoneyHub from "@/components/MoneyHub";

/* Desktop category screen — opened from the left sidebar (Goals / Daily Works / Water / Money).
   Top: a plain-language summary line, four stat tiles and a 14-day chart (the "analysis").
   Below: the REAL live widgets for that category (the same widgetsMap entries the dashboard
   grid uses, so every edit still saves through the existing state — nothing duplicated).
   Everything here is derived from existing state; no schema change. */

const DARK_BAR = "#2b2b2b";
const LIGHT_BAR = "#d3d3d3";
const inr = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");
const pad2 = (n) => String(n).padStart(2, "0");
const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function lastDays(n) {
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    out.push({ iso: isoOf(d), label: `${d.getDate()}/${d.getMonth() + 1}` });
  }
  return out;
}
const countDone = (list) => (Array.isArray(list) ? list.filter((g) => g && g.done).length : 0);
const len = (list) => (Array.isArray(list) ? list.length : 0);

function StatTile({ label, value, hint, panelStyle }) {
  return (
    <div style={{ ...panelStyle, borderRadius: 18, padding: "12px 14px", minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.65 }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.15, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{value}</div>
      {hint ? <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 3 }}>{hint}</div> : null}
    </div>
  );
}

function ChartPanel({ title, sub, data, bars, panelStyle, unit = "", stacked = false, domain }) {
  return (
    <div style={{ ...panelStyle, borderRadius: 20, padding: "14px 16px 8px", display: "flex", flexDirection: "column", minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ fontSize: 13, fontWeight: 800 }}>{title}</div>
        <div style={{ display: "flex", gap: 12, fontSize: 10.5, fontWeight: 600, opacity: 0.75 }}>
          {bars.map((b) => (
            <span key={b.key} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <i style={{ width: 9, height: 9, borderRadius: 3, background: b.color, display: "inline-block" }} />{b.name}
            </span>
          ))}
        </div>
      </div>
      {sub ? <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 2 }}>{sub}</div> : null}
      <div style={{ height: 210, marginTop: 8 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -18 }} barCategoryGap={stacked ? "22%" : "18%"}>
            <CartesianGrid stroke="rgba(128,128,128,0.18)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={1} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} domain={domain} width={44} />
            <Tooltip
              cursor={{ fill: "rgba(128,128,128,0.12)" }}
              contentStyle={{ fontSize: 11, borderRadius: 10, border: "none", boxShadow: "0 6px 18px rgba(0,0,0,0.18)" }}
              formatter={(v, name) => [`${v}${unit}`, name]}
            />
            {bars.map((b, i) => (
              <Bar
                key={b.key} dataKey={b.key} name={b.name} fill={b.color} stackId={stacked ? "s" : undefined}
                radius={stacked ? (i === bars.length - 1 ? [6, 6, 0, 0] : 0) : [5, 5, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default function CategoryWorkspace({ cat, state, widgets, panelStyle, onOpenTab, onOpenMoneyModal }) {
  const model = useMemo(() => {
    const days = lastDays(14);
    const today = days[days.length - 1].iso;

    if (cat === "goals") {
      const dDone = countDone(state.dailyGoals), dAll = len(state.dailyGoals);
      const eDone = countDone(state.extryGoals), eAll = len(state.extryGoals);
      const hist = state.completionHistory || {};
      return {
        title: "Goals", icon: Target,
        summary: dAll + eAll === 0
          ? "No goals yet. Add one in Daily Goals below."
          : `${dDone + eDone} of ${dAll + eAll} goals done today. Keep the streak going.`,
        stats: [
          { label: "Daily Goals", value: `${dDone}/${dAll}`, hint: "done today" },
          { label: "Extry Goals", value: `${eDone}/${eAll}`, hint: "done today" },
          { label: "Day streak", value: `${state.streak || 0}`, hint: "days in a row" },
          { label: "Life Big Goals", value: `${len(state.bigGoals)}`, hint: `${len(state.lifeRules)} life rules` },
        ],
        chart: {
          title: "Goal completion, last 14 days", sub: "Share of daily + extry goals finished each day",
          data: days.map((d) => { const v = Math.round(hist[d.iso] || 0); return { label: d.label, done: v, left: 100 - v }; }),
          bars: [{ key: "done", name: "Done", color: DARK_BAR }, { key: "left", name: "Left", color: LIGHT_BAR }],
          unit: "%", stacked: true, domain: [0, 100],
        },
        widgets: [["dailyGoals", 470], ["extryGoals", 470], ["bigGoals", 380], ["lifeRules", 380]],
      };
    }

    if (cat === "daily") {
      const tt = Array.isArray(state.timeTable) ? state.timeTable : [];
      const done = tt.filter((t) => t.done).length;
      const hist = state.widgetHistory?.timeTable || {};
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const toMin = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
      const next = tt.filter((t) => !t.done && toMin(t.time) >= nowMin).sort((a, b) => toMin(a.time) - toMin(b.time))[0];
      const pending = tt.length - done;
      return {
        title: "Daily Works", icon: CalendarClock,
        summary: tt.length === 0
          ? "Your time table is empty. Add a time slot below."
          : pending === 0 ? "Every item on today's time table is done." : `${pending} item${pending === 1 ? "" : "s"} left on today's time table.`,
        stats: [
          { label: "Time Table", value: `${done}/${tt.length}`, hint: "done today" },
          { label: "Streak", value: `${state.widgetStreaks?.timeTable || 0}`, hint: "days in a row" },
          { label: "Up next", value: next ? next.time : "None", hint: next ? String(next.text || "").slice(0, 24) : "Nothing left today" },
          { label: "Alarms set", value: `${len(state.clockAlarms)}`, hint: "Clock & Alarm" },
        ],
        chart: {
          title: "Time Table completion, last 14 days", sub: "Share of scheduled items finished each day",
          data: days.map((d) => { const v = Math.round(hist[d.iso] || 0); return { label: d.label, done: v, left: 100 - v }; }),
          bars: [{ key: "done", name: "Done", color: DARK_BAR }, { key: "left", name: "Left", color: LIGHT_BAR }],
          unit: "%", stacked: true, domain: [0, 100],
        },
        widgets: [["timeTable", 520], ["calendar", 420], ["clock", 420], ["focusTimer", 420]],
      };
    }

    if (cat === "water") {
      const w = normalizeWater(state.water);
      const ml = (iso) => w.log[iso]?.ml || 0;
      const todayMl = ml(today);
      const last7 = days.slice(-7);
      const avg = Math.round(last7.reduce((s, d) => s + ml(d.iso), 0) / 7);
      let run = 0;
      for (let i = days.length - 1; i >= 0; i--) { if (ml(days[i].iso) >= w.goalMl) run++; else if (i === days.length - 1) continue; else break; }
      const left = Math.max(0, w.goalMl - todayMl);
      return {
        title: "Water", icon: Droplets,
        summary: left === 0 ? "Today's water goal is done." : `${left} ml to go for today's goal of ${w.goalMl} ml.`,
        stats: [
          { label: "Today", value: `${todayMl} ml`, hint: `${Math.round((todayMl / w.goalMl) * 100)}% of goal` },
          { label: "Glasses", value: `${Math.floor(todayMl / w.glassMl)}`, hint: `${w.glassMl} ml each` },
          { label: "7-day average", value: `${avg} ml`, hint: "per day" },
          { label: "Goal streak", value: `${run}`, hint: "days at goal" },
        ],
        chart: {
          title: "Water intake, last 14 days", sub: `Daily goal ${w.goalMl} ml`,
          data: days.map((d) => { const v = ml(d.iso); return { label: d.label, drunk: v, short: Math.max(0, w.goalMl - v) }; }),
          bars: [{ key: "drunk", name: "Drunk", color: "#2f8fd1" }, { key: "short", name: "Short of goal", color: LIGHT_BAR }],
          unit: " ml", stacked: true,
        },
        widgets: [["water", 560]],
      };
    }

    // money
    const mh = state.moneyHistory || {};
    const e = (iso) => mh[iso]?.earn || 0;
    const s = (iso) => mh[iso]?.spend || 0;
    const earn = state.totalEarnLife || 0, spend = state.totalSpendLife || 0;
    return {
      title: "Money", icon: Wallet,
      summary: `Earned ${inr(e(today))} and spent ${inr(s(today))} today.`,
      stats: [
        { label: "Total earned", value: inr(earn), hint: "all time" },
        { label: "Total spent", value: inr(spend), hint: "all time" },
        { label: "Balance", value: inr(earn - spend), hint: "earned minus spent" },
        { label: "Entries", value: `${len(state.moneyEntries)}`, hint: "in Money Management" },
      ],
      chart: {
        title: "Earned vs spent, last 14 days", sub: "Daily totals in rupees",
        data: days.map((d) => ({ label: d.label, earn: e(d.iso), spend: s(d.iso) })),
        bars: [{ key: "earn", name: "Earned", color: DARK_BAR }, { key: "spend", name: "Spent", color: LIGHT_BAR }],
        unit: "",
      },
      widgets: [["earnMoney", 560], ["analyticsSummary", 330]],
    };
  }, [cat, state]);

  // Goals tab has its own fully animated screen (GoalsHub); other categories keep the layout below.
  if (cat === "goals") return <GoalsHub state={state} widgets={widgets} panelStyle={panelStyle} onOpenTab={onOpenTab} />;
  // Daily Works also has its own animated screen (DailyHub).
  if (cat === "daily") return <DailyHub state={state} widgets={widgets} panelStyle={panelStyle} onOpenTab={onOpenTab} />;

  // Water also has its own animated screen (WaterHub): pinned Drink Water widget + live analytics.
  if (cat === "water") return <WaterHub state={state} widgets={widgets} panelStyle={panelStyle} onOpenTab={onOpenTab} />;

  // Money also has its own animated screen (MoneyHub): new Add-money panel + real Earn/Spend widget + full analytics.
  if (cat === "money") return <MoneyHub state={state} widgets={widgets} panelStyle={panelStyle} onOpenTab={onOpenTab} onOpenMoneyModal={onOpenMoneyModal} />;

  const Icon = model.icon;
  const btn = {
    display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 999, cursor: "pointer",
    fontSize: 12, fontWeight: 700, border: "1px solid rgba(128,128,128,0.35)", background: "rgba(255,255,255,0.5)", color: "inherit",
  };

  return (
    <motion.div
      key={cat}
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }}
      className="btl-scroll"
      style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", paddingRight: 4, paddingBottom: 12 }}
    >
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "4px 0 14px" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Icon size={26} strokeWidth={2.1} />
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: -0.8 }}>{model.title}</h1>
            {cat === "goals" && (state.streak || 0) > 0 && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 800, opacity: 0.8 }}><Flame size={15} />{state.streak}</span>
            )}
          </div>
          <p style={{ margin: "6px 0 0", fontSize: 13, opacity: 0.7, maxWidth: 520 }}>{model.summary}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {cat === "money" && (
            <>
              <button type="button" style={btn} onClick={() => onOpenMoneyModal("earn")}><ArrowUpCircle size={14} />Add earning</button>
              <button type="button" style={btn} onClick={() => onOpenMoneyModal("spend")}><ArrowDownCircle size={14} />Add spending</button>
              <button type="button" style={btn} onClick={() => onOpenTab("money")}>Money Management<ChevronRight size={14} /></button>
            </>
          )}
          {cat !== "money" && (
            <button type="button" style={btn} onClick={() => onOpenTab("analytics")}>Full analytics<ChevronRight size={14} /></button>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(280px, 1fr) minmax(320px, 1.7fr)", gap: 12, marginBottom: 14, alignItems: "stretch" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignContent: "start" }}>
          {model.stats.map((st) => <StatTile key={st.label} {...st} panelStyle={panelStyle} />)}
        </div>
        <ChartPanel {...model.chart} panelStyle={panelStyle} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 12 }}>
        {model.widgets.map(([id, h]) => (
          <div key={id} style={{ height: h, minWidth: 0, minHeight: 0 }}>{widgets[id]}</div>
        ))}
      </div>
    </motion.div>
  );
}

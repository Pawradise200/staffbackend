const { useState, useEffect, useRef } = React;
const APP_VERSION = "v2026-12-12a";
let PW_KEY = "";
async function pwApi(action, params = {}) {
  const qs = new URLSearchParams();
  qs.set("action", action);
  if (PW_KEY) qs.set("key", PW_KEY);
  Object.keys(params).forEach((k) => {
    if (params[k] !== void 0 && params[k] !== null) qs.set(k, params[k]);
  });
  const res = await fetch(window.APPS_SCRIPT_URL + "?" + qs.toString(), { method: "GET", redirect: "follow" });
  if (!res.ok) throw new Error("網絡錯誤 " + res.status);
  return res.json();
}
async function pwUploadProof(params, file) {
  const data = await new Promise((resolve, reject) => {
    if (file.type === "application/pdf") {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).split(",")[1]);
      fr.onerror = reject;
      fr.readAsDataURL(file);
      return;
    }
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.82).split(",")[1]);
    };
    img.onerror = reject;
    img.src = url;
  });
  const res = await fetch(window.APPS_SCRIPT_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "leaveProofUpload", key: PW_KEY, mime: file.type === "application/pdf" ? "application/pdf" : "image/jpeg", data, ...params })
  });
  return res.json();
}
const isoToday = () => {
  const d = /* @__PURE__ */ new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};
const isoAddDays = (iso, n) => {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(y, m - 1, d + n);
  return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
};
const isoDays = (a, b) => {
  const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 864e5) + 1;
};
async function pwWrite(action, params, revert, onErr) {
  const show = onErr || function(m) {
    window.alert(m);
  };
  try {
    const r = await pwApi(action, params);
    if (!r || r.ok === false) {
      if (revert) revert();
      const raw = r && r.error || "儲存失敗";
      show(/未授權/.test(raw) ? "授權過期：請撳「🔒 鎖定」後重新輸入管理密碼，再試一次（今次未寫入，畫面已還原）" : raw + "（未寫入，畫面已還原）");
      return false;
    }
    return true;
  } catch (e) {
    if (revert) revert();
    show("網絡錯誤：" + (e.message || e) + "（未寫入，畫面已還原）");
    return false;
  }
}
function currentMonth() {
  const d = /* @__PURE__ */ new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
function monthLabelShort(m) {
  return parseInt(m.split("-")[1]) + "月";
}
const FIRST_MONTH = "2026-05";
function monthOptions() {
  const out = [];
  const cur = currentMonth();
  let [y, m] = FIRST_MONTH.split("-").map(Number);
  const [cy, cm] = cur.split("-").map(Number);
  if (cy < y || cy === y && cm < m) return [FIRST_MONTH];
  while (y < cy || y === cy && m <= cm) {
    out.push(y + "-" + String(m).padStart(2, "0"));
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out.reverse();
}
function monthLabelFull(m) {
  const p = m.split("-");
  return p[0] + " 年 " + parseInt(p[1]) + " 月";
}
const HEADCOUNT = 3;
const TRIAL_NEW_STUDENT_FEE = 499;
const TARGETS = { hotelThreshold: 2e5, academyThreshold: 5e4, renewalTier: 5, packageGoal: 12 };
const CC_MARKETING_BONUS = 2200;
const ROLE_KPIS = {
  junior: { label: "初級寵物照顧員", items: [
    { id: "j1", text: "客戶有效合理投訴 ≤ 1 次 (因疏忽照顧 / 未跟足規則造成意外受傷;以團隊計算)", weight: 30, team: true },
    { id: "j2", text: "操作錯誤:混亂食物藥物、錯誤執拾 / 遺漏物品、CCTV 邀請遺留 / 錯誤 ≤ 3 次 (以團隊計算)", weight: 20, team: true },
    { id: "j3", text: "每日每位客戶收到 > 5 條相片 / 影片 (以團隊計算)", weight: 20, team: true },
    { id: "j4", text: "完成指定環境及犬隻清潔流程;客戶衛生投訴 ≤ 2 且 突擊巡查不合格 ≤ 1 (標準checklist+相片為準,3項以上唔妥先算1次)", weight: 20, team: false },
    { id: "j5", text: "保持儀容整潔、穿着整齊制服", weight: 10, team: false }
  ] },
  senior: { label: "高級寵物照顧員", items: [
    { id: "s1", text: "客戶有效合理投訴 ≤ 1 次 (因疏忽照顧 / 未跟足規則造成意外受傷;以團隊計算)", weight: 30, team: true },
    { id: "s2", text: "操作錯誤:混亂食物藥物、錯誤執拾 / 遺漏物品、CCTV 邀請遺留 / 錯誤 ≤ 3 次 (以團隊計算)", weight: 20, team: true },
    { id: "s3", text: "每日每位客戶收到 > 5 條相片 / 影片 (以團隊計算)", weight: 20, team: true },
    { id: "s4", text: "完成指定環境及犬隻清潔流程;客戶衛生投訴 ≤ 2 且 突擊巡查不合格 ≤ 1 (標準checklist+相片為準,3項以上唔妥先算1次)", weight: 20, team: false },
    { id: "s5", text: "培訓團隊,確保團隊中初級寵物照顧員 KPI 達 80 分以上", weight: 10, team: false }
  ] },
  tutor: { label: "學院部初級導師", items: [
    { id: "t1", text: "客戶有效投訴 ≤ 1 次 (對應到負責人=個人計;指向課堂整體=團隊計;以書面客訴記錄為準)", weight: 20, team: false },
    { id: "t2", text: "課堂安全零事故 (狗隻受傷 / 走失 / 分組不當致衝突,以事故記錄為準)", weight: 20, team: false },
    { id: "t3", text: "漏斗跟進:Leads 追蹤表紅色格當月 0 宗 (逾期跟進計到期日當值學院導師;Club 資格未填、達標未邀請、得知渠道及其他必填欄漏填計負責人) + 漏開 ≤ 1 宗 + 線上查詢即日回覆率 ≥ 90%;Leads 追蹤表「每週對數」自動計,詳見 SOP-302 §五", weight: 15, team: false },
    { id: "t4", text: "評估報告當日交付家長 (報告 + 行為評級),評估表正本當日存檔", weight: 15, team: false },
    { id: "t5", text: "學員記錄每堂更新 (出席 / 進度 / 評級),錯漏 ≤ 2", weight: 10, team: false },
    { id: "t6", text: "家長溝通:每學員每堂發送 ≥ 5 條影片 + 手冊填寫 (有助教時由助教拍攝、導師篩選指導質素)", weight: 10, team: false },
    { id: "t7", text: "場地器材清潔:完成指定清潔流程;突擊巡查不合格 ≤ 1 (標準checklist+相片為準)", weight: 10, team: false }
  ] },
  assistant: { label: "學院部助教", items: [
    { id: "a1", text: "客戶有效投訴 ≤ 1 次 (對應到負責人=個人計;指向課堂整體=團隊計)", weight: 20, team: false },
    { id: "a2", text: "課堂安全零事故 (協助控場、狗隻交接無錯漏)", weight: 25, team: false },
    { id: "a3", text: "課堂執行:器材 / 場地預備 100% 完成 (課前 checklist 為準),錯漏 ≤ 2", weight: 15, team: false },
    { id: "a4", text: "影片拍攝:每學員每堂 ≥ 5 條影片交齊畀導師篩選 + 出席記錄齊", weight: 20, team: false },
    { id: "a5", text: "場地器材清潔:完成指定清潔流程;突擊巡查不合格 ≤ 1 (標準checklist+相片為準)", weight: 15, team: false },
    { id: "a6", text: "保持儀容整潔、穿着整齊制服", weight: 5, team: false }
  ] },
  marketing: { label: "內容創作及市場推廣專員", items: [
    { id: "c1", text: "新生查詢數:本月經內容帶入之新生查詢達本月設定目標(須經專屬關鍵字或連結歸因)", weight: 30 },
    { id: "c2", text: "內容質素:當月出街內容按各型主指標(流量型分享率/人設型收藏率/銷售型該條帶入查詢)達本月門檻之條數比例,達本月設定水平", weight: 30 },
    { id: "c3", text: "產量與合規:三個準時——星期五前提交下星期腳本、星期四下午六時前交齊素材包、星期一預約發佈當星期內容、出街後下一個工作日填 IG 連結及片長;規格違規不超上限", weight: 20 },
    { id: "c4", text: "數據紀律與分析:第七日填數100%齊全;上星期每條片於星期一會議前填好覆盤一句(做得好及要改善各引一個數字);週報每星期填齊三欄(三盞燈、卡住位、一句覆盤);Leads 追蹤表由 Marketing 開行而未派導師嘅 IG/Facebook/小紅書查詢,得知渠道漏填當月 0 宗 (SOP-302 §五)", weight: 20 }
  ] },
  frontdesk: { label: "前台", items: [
    { id: "f1", text: "招待客戶有效投訴 ≤ 1 人", weight: 30, team: false },
    { id: "f2", text: "線上訊息於同一工作天辦公時間內必須回覆", weight: 20, team: false },
    { id: "f3", text: "每日行程編排 / 套票整理 / 文件準備 / 課堂預約 100% 完成,錯誤 ≤ 3 個", weight: 20, team: false },
    { id: "f4", text: "完成指定環境清潔流程;衛生投訴 ≤ 2 次", weight: 20, team: false },
    { id: "f5", text: "保持儀容整潔、穿着制服", weight: 10, team: false }
  ] },
  manager: { label: "店長", items: [
    { id: "m1", text: "每月完成團隊保底業績 (寵物酒店 ≥ $200,000 ＋ 社交學院 ≥ $50,000)", weight: 25, team: true },
    { id: "m2", text: "客戶有效投訴 ≤ 1 人 (全店)", weight: 15, team: true },
    { id: "m3", text: "每月加入的新客戶 ≥ 20 個", weight: 15, team: true },
    { id: "m4", text: "每月購買的套票 ≥ 12 個", weight: 15, team: true },
    { id: "m5", text: "漏斗入口:返工日查詢即日入表;輪流派單公平 (月結接單數差 ≤ 2);督導導師逾期跟進清零;學期尾派續報/升班跟進名單", weight: 15, team: false },
    { id: "m6", text: "數據準確:CRM 收入記錄返工日當日入齊、假期收款返工首日補齊 (日期填實際收款日;人手項目:接送/美容/套票/學期費/試堂/差額;服務類型標準字眼+電話正確);成交即日入 KPI 評核;月度數據 3 號前 (假期順延);對數差異 >15% 能解釋;15 號同員工過 KPI 進度", weight: 15, team: false }
  ] }
};
const PARTS_META = {
  fixed: { label: "固定獎金", icon: "📅", color: "var(--pw-gold)" },
  hotel: { label: "酒店部", icon: "🏨", color: "var(--pw-navy)" },
  newcmm: { label: "學院新生", icon: "🎓", color: "var(--pw-cat-sniff)" },
  renew: { label: "舊生續報", icon: "🔄", color: "var(--pw-cat-puzzle)" },
  mgrtier: { label: "門店業績佣金", icon: "🏪", color: "var(--pw-navy)" },
  base: { label: "底薪", icon: "💼", color: "var(--pw-navy)" },
  kpibonus: { label: "KPI 獎金", icon: "⭐", color: "var(--pw-gold)" },
  club: { label: "會籍獎金", icon: "🐾", color: "var(--pw-cat-sniff)" },
  referral: { label: "轉介學院", icon: "🔗", color: "var(--pw-cat-puzzle)" }
};
const MGR_TIERS = [{ min: 32e4, amt: 5800 }, { min: 42e4, amt: 7800 }, { min: 52e4, amt: 9800 }, { min: 62e4, amt: 11800 }];
function managerTier(revenue) {
  let cur = { min: 0, amt: 0, index: -1 };
  MGR_TIERS.forEach((t, i) => {
    if (revenue >= t.min) cur = { ...t, index: i };
  });
  const next = MGR_TIERS[cur.index + 1] || null;
  return { amt: cur.amt, tierMin: cur.min, next, index: cur.index };
}
const RATES_ACADEMY = [
  { label: "學院新生 · S1", rate: "$500 / 隻", note: "個人歸成交者 · 學院月收入 ≥ $50k 先派" },
  { label: "學院新生 · S2", rate: "$300 / 隻", note: "個人歸成交者 · 學院月收入 ≥ $50k 先派" },
  { label: "學院新生 · S1+S2", rate: "$900 / 隻", note: "個人歸成交者 · 鼓勵 upsell" },
  { label: "舊生續報 · 單 S1", rate: "$900 / 個入池", note: "按職級分:初級導師 2/5 · 不設個人佣(2026 年 11 月起)" },
  { label: "舊生續報 · 單 S2(包括升班)", rate: "$500 / 個入池", note: "S2 由管理層任教 · 按職級分(2026 年 11 月起)" },
  { label: "舊生續報 · S1+S2", rate: "$1,500 / 個入池", note: "按職級分 · 每隻狗每次續報只計一項(2026 年 11 月起)" },
  { label: "試堂", rate: "不設佣金", note: "屬流量功勞" },
  { label: "Calm Explorer Club 入會", rate: "$100 / $200 / $350 入池", note: "Light / Active / Ultimate · 按職級分(同續報池,分母 5) · 完成三堂觀察期後發 · 2026 年 8–9 月 ×1.5" },
  { label: "Club 續會分成", rate: "$20 / $45 / $60 每月入池", note: "每位在會會員按方案計 · 由訂閱起始月起算,每位上限 6 個月" }
];
const RATES_HOTEL = [
  { label: "酒店部佣金池", rate: "12% ÷ 3 (編制)", note: "超出 $200,000 門檻部分 · 業績 = 寄宿 + 日托 + 基本美容(不含星級美容) · 空缺位份額預留" },
  { label: "轉介學院課程", rate: "$180 / 隻入池", note: "入酒店轉介池,按編制分母 3 分(空缺預留) · 按轉化計唔按派券計 · 一隻狗一次為限 · 受學院 $50k 門檻 · 2026 年 8–9 月 ×1.5($270)" },
  { label: "全部佣金", rate: "× KPI 完成率", note: "91分↑ 100% · 81–90 按分數 · 71–80 半數 · 70↓ 不發" }
];
const ACAD_W = { senior: 3, junior: 2, assistant: 1 };
const ACAD_WEIGHT_TOTAL = 5;
const HOTEL_SEATS = 3;
const CLUB_TIERS = {
  light: { key: "light", label: "Light", fee: 499, bonus: 100, renew: 20, color: "var(--pw-cat-sniff)" },
  active: { key: "active", label: "Active", fee: 1199, bonus: 200, renew: 45, color: "var(--pw-cat-puzzle)" },
  ultimate: { key: "ultimate", label: "Ultimate", fee: 1499, bonus: 350, renew: 60, color: "var(--pw-gold)" }
};
const CLUB_RENEW_MONTHS = 6;
function monthsBetween(a, b) {
  if (!a || !b) return -1;
  const [y1, m1] = a.split("-").map(Number), [y2, m2] = b.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}
const PROMO_MONTHS = ["2026-08"];
const PROMO_RATE = 1.5;
function promoBoost(month) {
  return PROMO_MONTHS.includes(month) ? PROMO_RATE : 1;
}
function roleKpi(role) {
  return ROLE_KPIS[role] || ROLE_KPIS.frontdesk;
}
function buildScorecard(role, failIds = []) {
  return roleKpi(role).items.map((it) => ({ ...it, pass: !failIds.includes(it.id) }));
}
function kpiRoleOf(staff) {
  if (!staff) return "frontdesk";
  if (staff.role === "manager") return "manager";
  if (staff.dept === "academy") return staff.acadRank === "assistant" ? "assistant" : "tutor";
  return staff.role;
}
function payoutRatio(score, { override = false, overrideReason = "", roleKey = "" } = {}) {
  if (override) return { ratio: 0, band: "失格", reason: overrideReason || "缺勤 / 紀律 / 安全事故" };
  if (roleKey === "marketing") {
    if (score >= 50) return { ratio: score / 100, band: "按分數比例" };
    return { ratio: 0, band: "不發放" };
  }
  if (score >= 91) return { ratio: 1, band: "滿額" };
  if (score >= 81) return { ratio: score / 100, band: "按完成率" };
  if (score >= 71) return { ratio: 0.5, band: "半額" };
  return { ratio: 0, band: "不發放" };
}
function scorecardTotal(items) {
  return items.reduce((a, it) => a + (it.pass ? it.weight : 0), 0);
}
const RENEW_RATE = { s1: 900, s2: 500, combo: 1500 };
function renewPoolOf(renewals, renewS2, renewCombo) {
  const s1 = Math.max(0, (renewals || 0) - (renewS2 || 0) - (renewCombo || 0));
  return s1 * RENEW_RATE.s1 + (renewS2 || 0) * RENEW_RATE.s2 + (renewCombo || 0) * RENEW_RATE.combo;
}
function calc({ attendance, trialConv = 0, s1New = 0, s2New = 0, comboNew = 0, newStudents, renewals, renewS2 = 0, renewCombo = 0, hotelRevenue, academyRevenue = null, acadWeight = 0, acadWeightTotal = 0, headcount = HEADCOUNT, dept = "", hotelReferrals = 0, monthKey = "" }) {
  const fixedOk = true;
  const fixed = 0;
  const hotelOver = Math.max(0, hotelRevenue - TARGETS.hotelThreshold);
  const hotel = dept === "academy" ? 0 : hotelOver * 0.12 / HOTEL_SEATS;
  const acadGateOk = academyRevenue == null ? true : academyRevenue >= TARGETS.academyThreshold;
  const rawNewcmm = s1New * 500 + s2New * 300 + comboNew * 900;
  const newcmm = acadGateOk ? rawNewcmm : 0;
  const nStudents = newStudents != null ? newStudents : trialConv + s1New + s2New + comboNew;
  const renewPool = renewPoolOf(renewals, renewS2, renewCombo);
  const renewShare = dept === "hotel" || acadWeight <= 0 ? 0 : acadWeight / ACAD_WEIGHT_TOTAL;
  const rawRenew = renewPool * renewShare;
  const renew = acadGateOk ? rawRenew : 0;
  const referralUnit = 180 * promoBoost(monthKey);
  const rawReferral = dept === "academy" ? 0 : hotelReferrals * referralUnit / HOTEL_SEATS;
  const referral = acadGateOk ? rawReferral : 0;
  const projectCommission = hotel + newcmm + renew + referral;
  const total = fixed + projectCommission;
  return {
    fixed,
    fixedOk,
    hotel,
    hotelOver,
    hotelRevenue,
    newcmm,
    rawNewcmm,
    acadGateOk,
    academyRevenue,
    newStudents: nStudents,
    trialConv,
    s1New,
    s2New,
    comboNew,
    renew,
    rawRenew,
    renewals,
    renewS2,
    renewCombo,
    renewPool,
    referral,
    rawReferral,
    hotelReferrals,
    referralUnit,
    projectCommission,
    total,
    attendance,
    attendanceNeed: Math.max(0, 4 - attendance),
    parts: [{ key: "fixed", value: fixed }, { key: "hotel", value: hotel }, { key: "newcmm", value: newcmm }, { key: "renew", value: renew }, { key: "referral", value: referral }]
  };
}
function calcManager({ attendance, storeRevenue, hotelRevenue, academyRevenue, s1New = 0, s2New = 0, comboNew = 0 }) {
  const fixedOk = true;
  const fixed = 0;
  const tier = managerTier(storeRevenue);
  const tierAmt = tier.amt;
  const acadGateOk = academyRevenue == null ? true : academyRevenue >= TARGETS.academyThreshold;
  const newcmm = acadGateOk ? s1New * 500 + s2New * 300 + comboNew * 900 : 0;
  const projectCommission = tierAmt + newcmm;
  const total = fixed + projectCommission;
  return {
    isManager: true,
    fixed,
    fixedOk,
    storeRevenue,
    hotelRevenue,
    academyRevenue,
    tierAmt,
    tierMin: tier.tierMin,
    tierNext: tier.next,
    tierIndex: tier.index,
    projectCommission,
    total,
    newcmm,
    acadGateOk,
    s1New,
    s2New,
    comboNew,
    attendance,
    attendanceNeed: Math.max(0, 4 - attendance),
    parts: [{ key: "fixed", value: fixed }, { key: "mgrtier", value: tierAmt }, { key: "newcmm", value: newcmm }]
  };
}
function calcFrontdesk() {
  const baseSalary = 16e3, kpiBonus = 2e3, total = baseSalary + kpiBonus;
  return {
    isFrontdesk: true,
    baseSalary,
    kpiBonus,
    baseFixed: baseSalary,
    projectCommission: kpiBonus,
    total,
    fixed: 0,
    fixedOk: true,
    attendance: 99,
    attendanceNeed: 0,
    parts: [{ key: "base", value: baseSalary, noKpi: true }, { key: "kpibonus", value: kpiBonus }]
  };
}
function calcMarketing() {
  const bonus = CC_MARKETING_BONUS;
  return {
    isMarketing: true,
    kpiBonus: bonus,
    baseFixed: 0,
    projectCommission: bonus,
    total: bonus,
    fixed: 0,
    fixedOk: true,
    attendance: 99,
    attendanceNeed: 0,
    parts: [{ key: "kpibonus", value: bonus }]
  };
}
function applyKpi(calcResult, score, opts = {}) {
  const { ratio, band, reason } = payoutRatio(score, opts);
  const baseFixed = calcResult.baseFixed || 0;
  const kpiBase = calcResult.total - baseFixed;
  const actualTotal = baseFixed + kpiBase * ratio;
  const actualProject = calcResult.projectCommission * ratio;
  const deducted = kpiBase - kpiBase * ratio;
  const actualParts = calcResult.parts.map((p) => p.noKpi ? { ...p } : { ...p, value: p.value * ratio });
  return { score, ratio, band, reason, actualProject, deducted, actualTotal, actualParts, fixedActual: calcResult.fixed * ratio };
}
function hotelForCommission(team) {
  return (team.hotelRevenue || 0) + (team.groomBasic || 0);
}
function storeRevenueOf(team) {
  return hotelForCommission(team) + (team.academyRevenue || 0) + (team.groomStar || 0) + (team.pickup || 0);
}
function fullResult(staff, team, overrides = {}) {
  const att = overrides.attendance != null ? overrides.attendance : staff.attendance;
  const c = staff.role === "manager" ? calcManager({ attendance: att, storeRevenue: storeRevenueOf(team), hotelRevenue: hotelForCommission(team), academyRevenue: team.academyRevenue, s1New: staff.s1New || 0, s2New: staff.s2New || 0, comboNew: staff.comboNew || 0 }) : staff.role === "frontdesk" ? calcFrontdesk() : kpiRoleOf(staff) === "marketing" ? calcMarketing() : calc({ attendance: att, trialConv: team.trialConv || 0, s1New: staff.s1New != null ? staff.s1New : team.s1New || 0, s2New: staff.s2New != null ? staff.s2New : team.s2New || 0, comboNew: staff.comboNew != null ? staff.comboNew : team.comboNew || 0, renewals: team.renewals, renewS2: team.renewS2 || 0, renewCombo: team.renewCombo || 0, hotelRevenue: hotelForCommission(team), academyRevenue: team.academyRevenue, acadWeight: ACAD_W[staff.acadRank] || 0, acadWeightTotal: team.acadWeightTotal || 0, headcount: team.headcount || HEADCOUNT, dept: staff.dept || "", hotelReferrals: team.hotelReferrals || 0, monthKey: team.monthKey || "" });
  const items = overrides.scorecard || buildScorecard(kpiRoleOf(staff), staff.kpiFail || []);
  const score = scorecardTotal(items);
  const lateLeave = overrides.lateLeave != null ? overrides.lateLeave : staff.lateLeave || 0;
  const dogEscape = overrides.dogEscape != null ? overrides.dogEscape : team.dogEscape || false;
  let override = false, overrideReason = "";
  const isMktgRole = kpiRoleOf(staff) === "marketing";
  if (!isMktgRole) {
    if (dogEscape) {
      override = true;
      overrideReason = "團隊發生走失狗狗事故";
    } else if (lateLeave >= 3) {
      override = true;
      overrideReason = `當月累積遲到 / 無假紙或無通知缺勤 ${lateLeave} 次 (3 次或以上)`;
    }
  }
  const commGated = staff.commStart && team.monthKey && team.monthKey < staff.commStart;
  if (commGated) {
    override = true;
    overrideReason = "入職首月 (佣金由第二個月起計)";
  }
  const kpi = applyKpi(c, score, { override, overrideReason, roleKey: kpiRoleOf(staff) });
  if (commGated) kpi.deducted = 0;
  return { calc: c, items, kpi, lateLeave, dogEscape };
}
function clubJoinPool(noms, month) {
  const raw = (noms || []).filter((n) => n.status === "subscribed" && n.tier).filter((n) => !n.since || n.since === month).reduce((a, n) => a + CLUB_TIERS[n.tier].bonus, 0);
  return raw * promoBoost(month);
}
function clubRenewPool(noms, month) {
  return (noms || []).filter((n) => n.status === "subscribed" && n.tier && n.since).filter((n) => {
    const d = monthsBetween(n.since, month);
    return d >= 1 && d < CLUB_RENEW_MONTHS;
  }).reduce((a, n) => a + (CLUB_TIERS[n.tier].renew || 0), 0);
}
function clubPoolTotal(noms, month) {
  return clubJoinPool(noms, month) + clubRenewPool(noms, month);
}
function clubBonusFor(staff, noms, month) {
  if (!staff || staff.dept === "hotel" || staff.role === "manager") return 0;
  if (staff.commStart && month < staff.commStart) return 0;
  const w = ACAD_W[staff.acadRank] || 0;
  if (w <= 0) return 0;
  return clubPoolTotal(noms, month) * (w / ACAD_WEIGHT_TOTAL);
}
const money = (n) => "HK$" + Math.round(n).toLocaleString("en-US");
const moneyPlain = (n) => Math.round(n).toLocaleString("en-US");
const SHIFTS = {
  early: { label: "早更", time: "08:30–16:30", hrs: 8 },
  mid: { label: "午更", time: "12:30–20:30", hrs: 8 },
  full: { label: "全日更", time: "08:30–20:30", hrs: 12 },
  off: { label: "休息", time: "", hrs: 0 }
};
const POSITIONS = {
  academyA: { label: "學院IC", cls: "academy" },
  // 初級導師
  academyB: { label: "學院B位", cls: "academy" },
  // 初級導師
  assist: { label: "學院C位（助教）", cls: "academy" },
  hotelA: { label: "酒店IC", cls: "hotelA" },
  hotelB: { label: "酒店B位", cls: "hotelB" },
  hotelC: { label: "酒店C位", cls: "hotelC" },
  academy: { label: "學院", cls: "academy" },
  // 舊資料(未細分前)相容顯示
  reception: { label: "前台", cls: "reception" }
  // 舊資料相容,已不再喺選單
};
const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
const fmtIsoMD = (iso) => {
  const p = (iso || "").split("-");
  return p.length === 3 ? `${+p[1]}月${+p[2]}日` : iso;
};
function buildWeekDays(week, wi, currentWeekIdx, todayDow) {
  const shifts = week && week.shifts || [];
  return WEEKDAYS.map((wd, i) => {
    const r = shifts[i] || ["off", null];
    const key = r[0] || "off";
    const isPh = key === "off" && r[1] === "ph";
    const sh = isPh ? { label: "補假", time: "", hrs: 0 } : SHIFTS[key] || SHIFTS.off;
    const posKey = isPh ? null : r[1] || null;
    return {
      weekday: wd,
      date: week.dates[i],
      today: wi === currentWeekIdx && i === todayDow,
      shiftKey: key,
      label: sh.label,
      time: sh.time,
      off: key === "off",
      pos: posKey ? POSITIONS[posKey] : null,
      posKey
    };
  });
}
function weekSummary(week) {
  const shifts = week && week.shifts || [];
  return {
    workDays: shifts.filter((r) => r && r[0] && r[0] !== "off").length,
    weekHours: shifts.reduce((a, r) => a + ((r && SHIFTS[r[0]] ? SHIFTS[r[0]].hrs : 0) || 0), 0)
  };
}
function DonutChart({ parts, total, size = 188, stroke = 24, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = total > 0 ? 0.012 * c : 0;
  let acc = 0;
  const segs = parts.filter((p) => p.value > 0).map((p) => {
    const frac = p.value / total;
    const seg = { key: p.key, color: PARTS_META[p.key].color, len: Math.max(0, frac * c - gap), offset: -acc * c };
    acc += frac;
    return seg;
  });
  return /* @__PURE__ */ React.createElement("div", { style: { position: "relative", width: size, height: size } }, /* @__PURE__ */ React.createElement("svg", { width: size, height: size, style: { transform: "rotate(-90deg)", display: "block" } }, /* @__PURE__ */ React.createElement("circle", { cx: size / 2, cy: size / 2, r, fill: "none", stroke: "var(--pw-cream-deep)", strokeWidth: stroke }), segs.map((s) => /* @__PURE__ */ React.createElement(
    "circle",
    {
      key: s.key,
      cx: size / 2,
      cy: size / 2,
      r,
      fill: "none",
      stroke: s.color,
      strokeWidth: stroke,
      strokeDasharray: `${s.len} ${c - s.len}`,
      strokeDashoffset: s.offset,
      style: { transition: "stroke-dasharray .7s ease, stroke-dashoffset .7s ease" }
    }
  ))), /* @__PURE__ */ React.createElement("div", { style: { position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } }, children));
}
function PayoutLedger({ calc: calc2, kpi, isMktg }) {
  const full = kpi.ratio >= 1;
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-ledger" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-led-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-led-lbl" }, isMktg ? "本月表現獎金 (上限)" : "計算佣金 (固定＋項目)"), /* @__PURE__ */ React.createElement("span", { className: "pwd-led-val" }, money(calc2.total))), /* @__PURE__ */ React.createElement("div", { className: "pwd-led-row mul" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-led-lbl" }, "× KPI 發放比例"), /* @__PURE__ */ React.createElement("span", { className: "pwd-led-ratio " + (full ? "full" : kpi.ratio > 0 ? "mid" : "zero") }, Math.round(kpi.ratio * 100), "%")), /* @__PURE__ */ React.createElement("div", { className: "pwd-led-row total" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-led-lbl" }, "實際領取"), /* @__PURE__ */ React.createElement("span", { className: "pwd-led-val" }, money(kpi.actualTotal))));
}
function KpiCard({ role, items, score, kpi, editable, onToggle }) {
  const roleLabel = roleKpi(role).label;
  const tone = kpi.ratio >= 1 ? "full" : kpi.ratio > 0 ? "mid" : "zero";
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-kpi" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "KPI 計分卡 · ", roleLabel), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-band" }, "發放比例 ", /* @__PURE__ */ React.createElement("b", { className: "r-" + tone }, Math.round(kpi.ratio * 100), "%"), " · ", kpi.band)), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-score r-" + tone }, /* @__PURE__ */ React.createElement("span", { className: "n" }, score), /* @__PURE__ */ React.createElement("span", { className: "d" }, "分"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-meter" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-meter-fill", style: { width: score + "%" } }), /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-meter-mark", style: { left: "91%" } })), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-scale" }, /* @__PURE__ */ React.createElement("span", null, "0"), /* @__PURE__ */ React.createElement("span", { style: { marginLeft: "auto" } }, "91 滿額 →"), /* @__PURE__ */ React.createElement("span", null, "100")), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-items" }, items.map((it) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: it.id,
      className: "pwd-kpi-item" + (it.pass ? " pass" : " fail") + (editable ? " edit" : ""),
      onClick: editable ? () => onToggle(it.id) : void 0,
      disabled: !editable
    },
    /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-check" }, it.pass ? "✓" : "✕"),
    /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-text" }, it.text, it.team && /* @__PURE__ */ React.createElement("em", { className: "pwd-kpi-team" }, "團隊")),
    /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-w" }, it.weight)
  ))), editable && /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-hint" }, "點項目切換達標 / 未達標 — 即時影響發放比例"));
}
function YearEndPool({ deducted }) {
  if (deducted < 1) return null;
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-pool" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-pool-ico" }, "🏆"), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-pool-t" }, money(deducted), " 已撥入年終花紅獎池"), /* @__PURE__ */ React.createElement("div", { className: "pwd-pool-s" }, "因 KPI 未滿額而扣起的提成不會消失 — 全年達標可按平均 KPI 取回")));
}
function FrontdeskGoal({ kpi, score }) {
  const bands = [{ min: 91, pct: 100 }, { min: 81, pct: 90 }, { min: 71, pct: 50 }, { min: 0, pct: 0 }];
  const curMin = score >= 91 ? 91 : score >= 81 ? 81 : score >= 71 ? 71 : 0;
  const bonus = Math.round(2e3 * kpi.ratio);
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-cur" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-lbl" }, "本月 KPI 分數"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-rev" }, score, " ", /* @__PURE__ */ React.createElement("span", { style: { fontSize: 15 } }, "分"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-amt" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-amt-num" }, money(bonus)), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-amt-sub" }, "本月 KPI 獎金"))), score < 91 && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-next" }, "KPI 達 ", /* @__PURE__ */ React.createElement("b", null, "91 分"), " → 獎金全額發放 ", /* @__PURE__ */ React.createElement("b", null, "HK$2,000"), "(現時 +", money(2e3 - bonus), " 空間)"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-ladder" }, bands.map((b, i) => {
    const isCur = b.min === curMin;
    return /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-mgrgoal-step" + (score >= b.min ? " hit" : "") + (isCur ? " cur" : "") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-node" }, score >= b.min ? "✓" : ""), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-min" }, b.min === 0 ? "70 分以下" : b.min + " 分以上"), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-amt" }, b.min === 81 ? "按 % 發放" : money(2e3 * b.pct / 100)), isCur && /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-tag" }, "現時"));
  })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot" }, "底薪 HK$16,000 為固定收入,不受 KPI 影響"));
}
function MarketingGoal({ kpi, score }) {
  const bands = [100, 80, 70, 60, 50, 0];
  const curMin = bands.find((b) => score >= b);
  const bonus = Math.round(CC_MARKETING_BONUS * kpi.ratio);
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-cur" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-lbl" }, "本月 KPI 分數"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-rev" }, score, " ", /* @__PURE__ */ React.createElement("span", { style: { fontSize: 15 } }, "分"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-amt" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-amt-num" }, money(bonus)), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-amt-sub" }, "本月表現獎金"))), score < 100 && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-next" }, "四項 KPI 全數達標(100 分)→ 表現獎金全額 ", /* @__PURE__ */ React.createElement("b", null, money(CC_MARKETING_BONUS)), "(現時 +", money(CC_MARKETING_BONUS - bonus), " 空間)"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-ladder" }, bands.map((b) => {
    const isCur = b === curMin;
    return /* @__PURE__ */ React.createElement("div", { key: b, className: "pwd-mgrgoal-step" + (score >= b && b > 0 ? " hit" : "") + (isCur ? " cur" : "") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-node" }, score >= b && b > 0 ? "✓" : ""), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-min" }, b === 0 ? "低於 50 分" : b + " 分"), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-amt" }, b === 0 ? "不發放" : money(CC_MARKETING_BONUS * b / 100)), isCur && /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-tag" }, "現時"));
  })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot" }, "發放比例 ＝ KPI 分數(例:70 分發 70%);50 分以下不予發放。底薪固定,不受 KPI 影響。"));
}
function ManagerGoal({ calc: calc2 }) {
  const rev = calc2.storeRevenue;
  const next = calc2.tierNext;
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-cur" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-lbl" }, "本月門店總業績 (酒店+學院+美容+接送)"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-rev" }, money(rev))), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-amt" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-amt-num" }, money(calc2.tierAmt)), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-amt-sub" }, "本級佣金"))), next && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-next" }, "再衝 ", /* @__PURE__ */ React.createElement("b", null, money(next.min - rev)), " 業績 → 佣金升至 ", /* @__PURE__ */ React.createElement("b", null, money(next.amt)), "(+", money(next.amt - calc2.tierAmt), ")"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-ladder" }, MGR_TIERS.map((t, i) => {
    const hit = rev >= t.min;
    const isCur = i === calc2.tierIndex;
    return /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-mgrgoal-step" + (hit ? " hit" : "") + (isCur ? " cur" : "") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-node" }, hit ? "✓" : ""), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-min" }, money(t.min)), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-amt" }, money(t.amt)), isCur && /* @__PURE__ */ React.createElement("span", { className: "pwd-mgrgoal-step-tag" }, "現時"));
  })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot" }, "學院交付獎金 HK$2,000 已併入各級階梯金額"));
}
function GoalUnlock({ team, calc: calc2, role, dept }) {
  const T = TARGETS;
  const perTen = Math.round(1200 / HOTEL_SEATS);
  const isAcad = dept === "academy";
  const goals = [];
  if (role === "manager" || !isAcad) goals.push(
    { icon: "🏨", scope: "團隊", label: "酒店業績達門檻 (含基本美容)", cur: calc2.hotelRevenue, target: T.hotelThreshold, fmt: money, reward: "解鎖酒店 12% 佣金池", hit: calc2.hotelRevenue >= T.hotelThreshold, hint: "每多 HK$10,000 業績 ≈ 每人 +HK$" + perTen }
  );
  if (role === "manager" || isAcad) goals.push(
    { icon: "🎓", scope: "團隊", label: "學院業績達門檻", cur: team.academyRevenue || 0, target: T.academyThreshold, fmt: money, reward: "解鎖學院佣金 (新生 + 舊生續報)", hit: (team.academyRevenue || 0) >= T.academyThreshold, hint: "達標後:新生每隻 S1 $500 / S2 $300 / S1+S2 $900;舊生續報入池 單 S1 $900 / 單 S2 $500 / S1+S2 $1,500" }
  );
  if (role === "manager") {
    goals.push({ icon: "🔄", scope: "店長", label: "套票銷售目標", cur: team.packages, target: T.packageGoal, fmt: (n) => n + " 個", reward: "店長 KPI 項目 (套票不另計佣)", hit: team.packages >= T.packageGoal });
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-goals" }, goals.map((g, i) => {
    const pct = g.noTarget ? 100 : g.hit ? 100 : 0;
    return /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-goal" + (g.hit || g.noTarget ? " hit" : "") }, /* @__PURE__ */ React.createElement("div", { className: "pwd-goal-ico" }, g.hit || g.noTarget ? "✓" : i + 1), /* @__PURE__ */ React.createElement("div", { className: "pwd-goal-mid" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-goal-top" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-goal-label" }, g.label), /* @__PURE__ */ React.createElement("span", { className: "pwd-goal-scope s-" + (g.scope === "個人" ? "me" : g.scope === "店長" ? "mgr" : "team") }, g.scope)), /* @__PURE__ */ React.createElement("div", { className: "pwd-goal-bar" }, /* @__PURE__ */ React.createElement("div", { style: { width: pct + "%" }, className: g.hit || g.noTarget ? "hit" : "" })), /* @__PURE__ */ React.createElement("div", { className: "pwd-goal-foot" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-goal-num" }, g.noTarget ? g.fmt(g.cur) : /* @__PURE__ */ React.createElement(React.Fragment, null, g.hit ? "✓ 已達門檻" : "未達門檻", " ", /* @__PURE__ */ React.createElement("i", null, "目標 ", g.fmt(g.target)))), /* @__PURE__ */ React.createElement("span", { className: "pwd-goal-reward" + (g.hit || g.noTarget ? " on" : "") }, g.noTarget ? "" : g.hit ? "✓ " : "", g.reward)), g.hint && /* @__PURE__ */ React.createElement("div", { className: "pwd-goal-hint" }, g.hint)));
  }));
}
function RateTable({ role, dept }) {
  const [open, setOpen] = useState(false);
  const isMgr = role === "manager", isFd = role === "frontdesk";
  const rows = isMgr ? [
    { label: "門店業績 ≥ $320,000", rate: "HK$5,800", note: "酒店 + 學院 總業績 · 已含學院交付獎" },
    { label: "門店業績 ≥ $420,000", rate: "HK$7,800", note: "" },
    { label: "門店業績 ≥ $520,000", rate: "HK$9,800", note: "" },
    { label: "門店業績 ≥ $620,000", rate: "HK$11,800", note: "" }
  ] : isFd ? [
    { label: "固定底薪", rate: "HK$16,000", note: "每月固定,不受 KPI 影響" },
    { label: "KPI 獎金 · 91 分以上", rate: "HK$2,000", note: "全額發放" },
    { label: "KPI 獎金 · 81–90 分", rate: "按完成率", note: "獎金 × KPI %" },
    { label: "KPI 獎金 · 71–80 分", rate: "HK$1,000", note: "半額" },
    { label: "KPI 獎金 · 70 分以下", rate: "HK$0", note: "不發放" }
  ] : dept === "academy" ? RATES_ACADEMY : RATES_HOTEL;
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-rate" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-rate-head", onClick: () => setOpen((o) => !o) }, /* @__PURE__ */ React.createElement("span", null, isMgr ? "店長佣金制度" : isFd ? "前台薪酬制度" : "佣金率參考表"), /* @__PURE__ */ React.createElement("span", { className: "pwd-rate-arr" + (open ? " open" : "") }, "⌄")), /* @__PURE__ */ React.createElement("div", { className: "pwd-rate-body", style: { maxHeight: open ? 460 : 0 } }, rows.map((r, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-rate-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-rate-lbl" }, r.label), /* @__PURE__ */ React.createElement("span", { className: "pwd-rate-rate" }, r.rate), r.note && /* @__PURE__ */ React.createElement("span", { className: "pwd-rate-note" }, r.note)))));
}
function KpiClauses({ lateLeave, dogEscape }) {
  const lateTriggered = lateLeave >= 3;
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-clauses" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-clauses-head" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-clauses-ico" }, "⚠"), /* @__PURE__ */ React.createElement("span", null, "KPI 特別否決條款 — 任何一項觸發,當月 KPI 直接為 0")), /* @__PURE__ */ React.createElement("div", { className: "pwd-clause" + (lateTriggered ? " hit" : "") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-clause-dot" }), /* @__PURE__ */ React.createElement("div", { className: "pwd-clause-text" }, /* @__PURE__ */ React.createElement("b", null, "當月累積遲到、無假紙或無通知缺勤 3 次或以上"), /* @__PURE__ */ React.createElement("span", { className: "pwd-clause-sub" }, "個人 · 本月已累積 ", lateLeave, " 次")), /* @__PURE__ */ React.createElement("span", { className: "pwd-clause-tag" + (lateTriggered ? " hit" : "") }, lateTriggered ? "已觸發" : `尚餘 ${Math.max(0, 3 - lateLeave)} 次`)), /* @__PURE__ */ React.createElement("div", { className: "pwd-clause" + (dogEscape ? " hit" : "") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-clause-dot" }), /* @__PURE__ */ React.createElement("div", { className: "pwd-clause-text" }, /* @__PURE__ */ React.createElement("b", null, "狗狗走失 (狗狗單獨離開店舖範圍)"), /* @__PURE__ */ React.createElement("span", { className: "pwd-clause-sub" }, "團隊 · 全店所有人 KPI 為 0")), /* @__PURE__ */ React.createElement("span", { className: "pwd-clause-tag" + (dogEscape ? " hit" : "") }, dogEscape ? "已觸發" : "本月正常")));
}
function Stepper({ value, onChange, min = 0, suffix = "隻", hint }) {
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-step-field" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-step-btn", onClick: () => onChange(Math.max(min, value - 1)) }, "−"), /* @__PURE__ */ React.createElement("div", { className: "pwd-step-mid" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-step-num" }, value, /* @__PURE__ */ React.createElement("span", { className: "pwd-step-suf" }, suffix)), hint && /* @__PURE__ */ React.createElement("div", { className: "pwd-step-hint" }, hint)), /* @__PURE__ */ React.createElement("button", { className: "pwd-step-btn", onClick: () => onChange(value + 1) }, "+"));
}
function AttendanceDots({ days, editable, onChange, max = 8 }) {
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-dots" }, Array.from({ length: max }, (_, i) => i + 1).map((n) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: n,
      className: "pwd-dot" + (n <= days ? " on" : "") + (editable ? " edit" : ""),
      onClick: editable ? () => onChange(n === days ? n - 1 : n) : void 0,
      disabled: !editable
    },
    n
  )));
}
function Login({ onLogin }) {
  const [name, setName] = useState("");
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    if (e) e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await pwApi("login", { name: name.trim(), id: id.trim(), month: currentMonth() });
      if (!res.ok) {
        setError(res.error || "登入失敗,請重試");
        setBusy(false);
        return;
      }
      onLogin(res);
    } catch (err) {
      setError("連線失敗,請檢查網絡後重試");
      setBusy(false);
    }
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-login" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-login-top" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-login-crest" }, /* @__PURE__ */ React.createElement("img", { src: "pawradise-logo-full.png", alt: "Pawradise" })), /* @__PURE__ */ React.createElement("div", { className: "pwd-login-sub" }, "員工後台管理系統")), /* @__PURE__ */ React.createElement("form", { className: "pwd-login-card", onSubmit: submit }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow", style: { textAlign: "center" } }, "員工登入"), /* @__PURE__ */ React.createElement("label", { className: "pwd-field" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-field-lbl" }, "全名"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "pwd-input",
      type: "text",
      autoComplete: "off",
      placeholder: "請輸入你的全名",
      value: name,
      onChange: (e) => {
        setName(e.target.value);
        setError("");
      }
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "pwd-field" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-field-lbl" }, "身份證英文字＋頭 4 位數字"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "pwd-input",
      type: "password",
      autoComplete: "off",
      placeholder: "例如 A1234",
      value: id,
      onChange: (e) => {
        setId(e.target.value);
        setError("");
      }
    }
  )), error && /* @__PURE__ */ React.createElement("div", { className: "pwd-login-err" }, error), /* @__PURE__ */ React.createElement("button", { type: "submit", className: "pwd-login-btn", disabled: !name.trim() || !id.trim() || busy }, busy ? "登入中…" : "登入")), /* @__PURE__ */ React.createElement("div", { className: "pwd-login-foot" }, "Pawradise · 毛孩社交學院 · ", APP_VERSION));
}
function TrialCard({ staff, slots, bookings, done, onBook, onCancel, s1Full }) {
  const [sel, setSel] = useState("");
  const [dog, setDog] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [customerType, setCustomerType] = useState("new");
  const [ownerName, setOwnerName] = useState("");
  const [payMethod, setPayMethod] = useState("現金");
  const [look, setLook] = useState(null);
  useEffect(() => {
    const digits = phone.replace(/\D/g, "").replace(/^(00)?852/, "");
    if (digits.length !== 8) {
      setLook(null);
      return;
    }
    let alive = true;
    pwApi("trialLookup", { phone: digits }).then((r) => {
      if (alive) setLook(r && r.ok ? r : null);
    });
    return () => {
      alive = false;
    };
  }, [phone]);
  const lookDog = look && look.dogs ? look.dogs.find((d) => d.dog.toLowerCase() === dog.trim().toLowerCase()) : null;
  const needOwner = !(look && look.owner);
  const list = slots || [];
  const totalLeft = (slots || []).reduce((a, s) => a + (customerType === "hotel" ? s.hotelRemaining || 0 : s.remaining), 0);
  const mine = bookings || [];
  const doneList = done || [];
  const isNew = customerType === "new";
  const isHotel = customerType === "hotel";
  const leftOf = (s) => isHotel ? s.hotelRemaining || 0 : s.remaining;
  function switchType(t) {
    setCustomerType(t);
    setMsg("");
    if (t !== "hotel" && (payMethod === "酒店預約已付" || payMethod === "退房時收")) setPayMethod("現金");
    const cur = (slots || []).find((x) => x.id === sel);
    if (cur && (t === "hotel" ? cur.hotelRemaining || 0 : cur.remaining) <= 0) setSel("");
  }
  const selSlot = (slots || []).find((x) => x.id === sel);
  const newBlocked = isNew && s1Full;
  const canSubmit = sel && dog.trim() && phone.trim() && payMethod && !busy && !newBlocked && (!needOwner || ownerName.trim());
  const [s1q, setS1q] = useState(null);
  const payOk = ["現金", "轉賬"].indexOf(payMethod) !== -1;
  async function checkoutCollect(b) {
    if (!payOk) {
      window.alert("請先喺上面揀付款方式（現金或轉賬）");
      return;
    }
    if (!window.confirm(b.dog + "：家長唔報學期，確認已收所有「退房時收」單堂費（" + payMethod + "）？\n如家長報學期，請改用下面「寄宿轉 S1」，唔使另收單堂費。")) return;
    try {
      const r = await pwApi("hotelCollect", { phone: b.phone, dog: b.dog, payMethod });
      setMsg(r && r.ok ? "已收 $" + r.total + "（" + r.count + " 堂）並記入收入記錄。" : r && r.error || "收款失敗");
    } catch (e) {
      setMsg("收款失敗：" + e.message);
    }
  }
  async function s1Quote() {
    if (!phone.trim() || !dog.trim()) {
      setMsg("請先輸入家長電話並撳選狗狗");
      return;
    }
    try {
      const r = await pwApi("hotelToS1Quote", { phone: phone.trim(), dog: dog.trim() });
      if (!r || r.ok === false) {
        setS1q(null);
        setMsg(/未授權/.test(r && r.error || "") ? "寄宿轉 S1 要先喺「員工管理」輸入管理密碼解鎖" : r && r.error || "計算失敗");
        return;
      }
      setS1q(r);
      setMsg("");
    } catch (e) {
      setMsg("計算失敗：" + e.message);
    }
  }
  async function s1Save() {
    if (!s1q || !payOk) {
      window.alert("請先揀付款方式（現金或轉賬）");
      return;
    }
    if (!window.confirm(dog.trim() + "：確認已收補款 $" + s1q.topUp + "（" + payMethod + "）並轉為 S1 學生？")) return;
    try {
      const r = await pwApi("hotelToS1Save", { phone: phone.trim(), dog: dog.trim(), pay: payMethod });
      if (!r || r.ok === false) {
        setMsg(r && r.error || "入數失敗");
        return;
      }
      setMsg("已入補款 $" + r.topUp + "。" + (r.baseNote || "") + (r.warn ? " " + r.warn : ""));
      setS1q(null);
    } catch (e) {
      setMsg("入數失敗：" + e.message);
    }
  }
  async function submit() {
    if (!canSubmit) return;
    if (look && look.dogs && look.dogs.length > 0 && !lookDog && !window.confirm("此電話已有：" + look.dogs.map((d) => d.dog).join("、") + "。\n「" + dog.trim() + "」確定是另一隻新狗狗？\n如屬同一隻，請按「取消」，再按上方的舊狗名。")) return;
    setBusy(true);
    setMsg("");
    const r = await onBook({
      classId: sel,
      dogName: dog.trim(),
      phone: phone.trim(),
      customerType,
      ownerName: isNew || isHotel ? ownerName.trim() : "",
      payMethod: isNew || isHotel ? payMethod : ""
    });
    setBusy(false);
    if (r && r.ok === false) {
      setMsg(r.error || "登記失敗");
      return;
    }
    setSel("");
    setDog("");
    setPhone("");
    setOwnerName("");
    setLook(null);
    setMsg(isHotel && payMethod === "退房時收" ? "已留位（退房時收 $" + (r && r.fee) + "，已標「待收款」，退房前一日會出現喺待處理）。記得即刻 WhatsApp 發確認訊息畀家長。" : isHotel && payMethod === "酒店預約已付" ? "已留位（酒店預約已付，冇再入收入記錄）。記得即刻 WhatsApp 發確認訊息畀家長。" : isHotel ? `已留位＋已記 $${r && r.fee}（${r && r.first ? "首次試堂" : "加堂"}）入收入記錄。記得即刻 WhatsApp 發確認訊息畀家長。` : isNew ? `已留位＋已記 $${TRIAL_NEW_STUDENT_FEE} 入收入記錄。記得即刻 WhatsApp 發確認訊息畀家長。` : "已留位。記得即刻 WhatsApp 發確認訊息畀家長。");
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "試堂登記"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-sub" }, "一日體驗 · 名額以下方卡片為準")), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-earned" }, "未來仲有", /* @__PURE__ */ React.createElement("b", null, totalLeft))), list.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 12 } }, "未來 45 日暫時未有幼稚園日，或課堂名額表未更新。"), list.length > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-days" }, list.map((s) => {
    const full = leftOf(s) <= 0;
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        key: s.id,
        className: "pwd-tr-day" + (sel === s.id ? " sel" : "") + (full ? " full" : ""),
        onClick: () => {
          if (!full) setSel(sel === s.id ? "" : s.id);
        }
      },
      /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-day-d" }, s.date.slice(5).replace("-", "/")),
      /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-day-w" }, s.time || ""),
      /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-day-r " + (full ? "no" : "ok") }, full ? "已滿" : "尚餘 " + leftOf(s))
    );
  })), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-form" }, /* @__PURE__ */ React.createElement("select", { className: "pwd-monthsel", value: customerType, onChange: (e) => switchType(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "new" }, "🆕 新生試堂（$", TRIAL_NEW_STUDENT_FEE, "）"), /* @__PURE__ */ React.createElement("option", { value: "hotel" }, "🏨 酒店住客（首次 $", TRIAL_NEW_STUDENT_FEE, "／加堂 $622）")), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", type: "tel", inputMode: "tel", placeholder: "① 家長電話（8 位）", value: phone, onChange: (e) => setPhone(e.target.value) }), /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", placeholder: "② 狗狗名稱（或撳下面）", value: dog, onChange: (e) => setDog(e.target.value) })), look && look.dogs && look.dogs.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-days", style: { marginTop: 8 } }, look.dogs.map((d) => /* @__PURE__ */ React.createElement(
    "div",
    {
      key: d.dog,
      className: "pwd-tr-day" + (dog.trim().toLowerCase() === d.dog.toLowerCase() ? " sel" : "") + (d.fee == null ? " full" : ""),
      onClick: () => {
        setDog(d.dog);
        switchType(d.trialUsed || d.hotel ? "hotel" : "new");
      }
    },
    /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-day-d" }, d.dog),
    /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-day-r " + (d.fee == null ? "no" : "ok") }, d.fee == null ? "未能報" : "$" + d.fee)
  ))), look && look.owner && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "家長：", look.owner, "（自動帶出）"), lookDog && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: lookDog.fee == null ? "var(--pw-danger)" : "var(--pw-navy-deep)" } }, lookDog.dog, "：", lookDog.status), newBlocked && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-danger)" } }, "幼稚園（S1）學位已滿（已計算已登記的新生試堂），暫停新生試堂。請為家長登記候補名單，有學位時再安排試堂。"), (isNew || isHotel) && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row" }, needOwner && /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", placeholder: "家長姓名（新客先要填）", value: ownerName, onChange: (e) => setOwnerName(e.target.value) }), /* @__PURE__ */ React.createElement("select", { className: "pwd-monthsel", value: payMethod, onChange: (e) => setPayMethod(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "現金" }, "現金"), /* @__PURE__ */ React.createElement("option", { value: "轉賬" }, "轉賬"), isHotel && /* @__PURE__ */ React.createElement("option", { value: "退房時收" }, "退房時收（$622 單堂，先留位）"), isHotel && /* @__PURE__ */ React.createElement("option", { value: "酒店預約已付" }, "酒店預約已付（只留位，唔再入數）"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, isHotel ? /* @__PURE__ */ React.createElement(React.Fragment, null, "酒店住客每日最多 2 個：先用學生位，學生位滿咗就用試堂位（同新生共用）。每隻狗只有一次 $", TRIAL_NEW_STUDENT_FEE, " 試堂（含入學評估）；之後每日 $622，要安全風險評估通過先可以報。", /* @__PURE__ */ React.createElement("b", null, "收咗錢先提交"), "，然後即刻 WhatsApp 發確認訊息。") : isNew ? /* @__PURE__ */ React.createElement(React.Fragment, null, "揀好日子 → 入齊資料同已收嘅 $", TRIAL_NEW_STUDENT_FEE, " → 提交（會自動記入收入記錄），", /* @__PURE__ */ React.createElement("b", null, "然後即刻 WhatsApp 發確認訊息"), "。") : /* @__PURE__ */ React.createElement(React.Fragment, null, "揀好日子 → 入名 → 提交，", /* @__PURE__ */ React.createElement("b", null, "然後即刻 WhatsApp 發確認訊息"), "（見《體驗邀請與確認訊息範本》訊息二）。口頭講完唔入呢度，等於冇留位。")), msg && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, msg), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, sel ? "已揀 " + (selSlot || {}).label + (isHotel && selSlot ? (selSlot.studentFree || 0) > 0 ? "（用學生位）" : "（用試堂位）" : "") : "請先揀一日"), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", disabled: !canSubmit, onClick: submit }, busy ? "登記中…" : "確認留位")))), mine.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-list" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-club-list-lbl" }, "即將到來嘅試堂 (", mine.length, ")"), mine.map((b) => /* @__PURE__ */ React.createElement("div", { key: b.id, className: "pwd-tr-item" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-item-i" }, /* @__PURE__ */ React.createElement("b", null, b.dog, b.phone ? /* @__PURE__ */ React.createElement("span", { className: "pwd-club-nom-owner" }, " · ", b.phone) : null), /* @__PURE__ */ React.createElement("span", null, b.label, /待收款/.test(b.note || "") ? " · 退房時收" : /酒店預約待確認/.test(b.note || "") ? " · 酒店預約未確認" : "")), /待收款/.test(b.note || "") && /* @__PURE__ */ React.createElement("button", { className: "pwd-tr-x", onClick: () => checkoutCollect(b) }, "退房收款"), /* @__PURE__ */ React.createElement("button", { className: "pwd-tr-x", onClick: () => {
    if (window.confirm(b.dog + " 已直接入學？確定後會騰出試堂名額，試堂數照計。")) onCancel(b.id, "enroll");
  } }, "轉入學"), /* @__PURE__ */ React.createElement("button", { className: "pwd-tr-x", onClick: () => onCancel(b.id) }, "取消")))), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-list" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-club-list-lbl" }, "🎓 寄宿轉 S1（退房 48 小時內）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "用上面嘅電話同狗狗計算：$5,599 減寄宿期間已付堂費（$499 試堂及已付 $622 全數抵扣）。「退房時收」嘅單堂唔使另收，直接計入已上堂數。"), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, s1q ? "已付 $" + s1q.paid + "・已上 " + s1q.lessons + " 堂 → 補 $" + s1q.topUp + "，餘 " + s1q.left + " 堂" + (s1q.expired ? "（已過期限 " + s1q.deadline + "）" : "（期限 " + s1q.deadline + "）") : "尚未計算"), !s1q && /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", onClick: s1Quote }, "計算補款"), s1q && !s1q.expired && /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", onClick: s1Save }, "確認收取 $", s1q.topUp))), doneList.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-list" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-club-list-lbl" }, "最近完成嘅試堂 · 14 日內 (", doneList.length, ")"), doneList.map((d) => /* @__PURE__ */ React.createElement("div", { key: d.id, className: "pwd-tr-item" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-item-i" }, /* @__PURE__ */ React.createElement("b", null, d.dog, d.phone ? /* @__PURE__ */ React.createElement("span", { className: "pwd-club-nom-owner" }, " · ", d.phone) : null), /* @__PURE__ */ React.createElement("span", null, d.label)))), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "試堂後跟進喺 Leads 追蹤表做（跟進日已自動排到試堂翌日），呢度只係畀你見返試咗邊幾隻。")));
}
function ClubCard({ staff, noms, month, bonus, onSubmit }) {
  const mine = noms.filter((n) => n.staffId == staff.id);
  const boosted = promoBoost(month) > 1;
  const [open, setOpen] = useState(false);
  const [dog, setDog] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const STATUS = {
    pending: { label: "待店長審批", cls: "pending" },
    approved: { label: "已確認資格 · 待主人訂閱", cls: "approved" },
    subscribed: { label: "已成功訂閱", cls: "subscribed" },
    rejected: { label: "未獲批准", cls: "rejected" }
  };
  async function submit() {
    if (!dog.trim() || busy) return;
    setBusy(true);
    await onSubmit({ dogName: dog.trim(), phone: phone.trim() });
    setDog("");
    setPhone("");
    setOpen(false);
    setBusy(false);
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block pwd-club" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-club-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "Calm Explorer Club"), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-sub" }, "提名達 A 級嘅狗狗 · 店長確認入會資格後,家長自行揀方案", boosted ? " · 8–9 月獎金 ×1.5" : "")), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-earned" }, "我分得", /* @__PURE__ */ React.createElement("b", null, money(bonus || 0)))), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-tiers" }, Object.values(CLUB_TIERS).map((t) => /* @__PURE__ */ React.createElement("div", { key: t.key, className: "pwd-club-tier" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-club-tier-dot", style: { background: t.color } }), /* @__PURE__ */ React.createElement("span", { className: "pwd-club-tier-name" }, t.label), /* @__PURE__ */ React.createElement("span", { className: "pwd-club-tier-fee" }, "$", t.fee, "/月"), /* @__PURE__ */ React.createElement("span", { className: "pwd-club-tier-bonus" }, "入會 $", Math.round(t.bonus * promoBoost(month))), /* @__PURE__ */ React.createElement("span", { className: "pwd-club-tier-fee" }, "續會 $", t.renew, "/月 × 6")))), !open && /* @__PURE__ */ React.createElement("button", { className: "pwd-club-add", onClick: () => setOpen(true) }, "＋ 提名狗狗"), open && /* @__PURE__ */ React.createElement("div", { className: "pwd-club-form" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-club-frow" }, /* @__PURE__ */ React.createElement("input", { className: "pwd-club-input", placeholder: "狗狗名稱", value: dog, onChange: (e) => setDog(e.target.value) }), /* @__PURE__ */ React.createElement("input", { className: "pwd-club-input", type: "tel", inputMode: "tel", placeholder: "聯絡電話", value: phone, onChange: (e) => setPhone(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-hint" }, "提名前先確認狗狗評估達 A 級或以上 · 店長會確認入會資格 · 獎金入團隊池,按職級分"), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-swap-cancel", onClick: () => setOpen(false) }, "取消"), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", disabled: !dog.trim() || busy, onClick: submit }, busy ? "提交中…" : "提交提名"))), mine.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-club-list" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-club-list-lbl" }, "我的提名 (", mine.length, ")"), mine.map((n) => {
    const t = n.tier ? CLUB_TIERS[n.tier] : null;
    const st = STATUS[n.status] || STATUS.pending;
    return /* @__PURE__ */ React.createElement("div", { key: n.id, className: "pwd-club-nom" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-club-nom-dot", style: { background: t ? t.color : "var(--pw-cream-deep)" } }), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-nom-info" }, /* @__PURE__ */ React.createElement("b", null, n.dog, n.phone ? /* @__PURE__ */ React.createElement("span", { className: "pwd-club-nom-owner" }, "· ", n.phone) : null), /* @__PURE__ */ React.createElement("span", null, t ? `${t.label} · $${t.fee}/月 · 入池 $${Math.round(t.bonus * promoBoost(month))}` : "待店長確認入會資格")), /* @__PURE__ */ React.createElement("span", { className: "pwd-club-status " + st.cls }, st.label));
  })));
}
function CommissionHistory({ history, current, monthLabel, isMktg }) {
  const data = [...history, { m: monthLabel, v: Math.round(current), now: true }];
  let run = 0;
  const pts = data.map((d) => {
    run += d.v;
    return { m: d.m, cum: run, now: d.now };
  });
  const cumulative = run;
  const avg = Math.round(cumulative / data.length);
  const W = 320, H = 132, padX = 14, padTop = 16, padBot = 24;
  const maxCum = pts[pts.length - 1].cum || 1;
  const x = (i) => padX + (W - padX * 2) * (i / Math.max(1, pts.length - 1));
  const y = (v) => padTop + (H - padTop - padBot) * (1 - v / maxCum);
  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i).toFixed(1)} ${y(p.cum).toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${x(pts.length - 1).toFixed(1)} ${H - padBot} L ${x(0).toFixed(1)} ${H - padBot} Z`;
  const last = pts[pts.length - 1];
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "本年累計", isMktg ? "表現獎金" : "佣金"), /* @__PURE__ */ React.createElement("div", { className: "pwd-hist-cum" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-hist-cum-num" }, /* @__PURE__ */ React.createElement("span", { className: "cur" }, "HK$"), moneyPlain(cumulative)), /* @__PURE__ */ React.createElement("span", { className: "pwd-hist-cum-sub" }, "2026 年至今 · 平均每月 ", money(avg))), /* @__PURE__ */ React.createElement("div", { className: "pwd-hist-linewrap" }, /* @__PURE__ */ React.createElement("svg", { viewBox: `0 0 ${W} ${H}`, className: "pwd-hist-svg", preserveAspectRatio: "none" }, /* @__PURE__ */ React.createElement("defs", null, /* @__PURE__ */ React.createElement("linearGradient", { id: "histFill", x1: "0", y1: "0", x2: "0", y2: "1" }, /* @__PURE__ */ React.createElement("stop", { offset: "0%", stopColor: "var(--pw-gold)", stopOpacity: "0.32" }), /* @__PURE__ */ React.createElement("stop", { offset: "100%", stopColor: "var(--pw-gold)", stopOpacity: "0.02" }))), /* @__PURE__ */ React.createElement("path", { d: areaPath, fill: "url(#histFill)" }), /* @__PURE__ */ React.createElement("path", { d: linePath, fill: "none", stroke: "var(--pw-gold-deep)", strokeWidth: "2.5", strokeLinecap: "round", strokeLinejoin: "round" }), pts.map((p, i) => /* @__PURE__ */ React.createElement("g", { key: i }, /* @__PURE__ */ React.createElement("circle", { cx: x(i), cy: y(p.cum), r: p.now ? 5 : 3.5, fill: p.now ? "var(--pw-gold-deep)" : "var(--pw-paper)", stroke: "var(--pw-gold-deep)", strokeWidth: "2" }), /* @__PURE__ */ React.createElement("text", { x: x(i), y: H - 8, textAnchor: "middle", className: "pwd-hist-x" + (p.now ? " now" : "") }, p.m))), /* @__PURE__ */ React.createElement("text", { x: x(pts.length - 1), y: y(last.cum) - 11, textAnchor: "end", className: "pwd-hist-peak" }, money(last.cum)))), /* @__PURE__ */ React.createElement("div", { className: "pwd-hist-note" }, "持續達標,多勞多得,累積越滾越大 🎯"));
}
function IndividualView({ staff, calc: calc2, items, kpi, team, lateLeave, dogEscape, clubNoms, trialSlots, trialBookings, trialDone, history, month, monthLabel, onClubSubmit, onTrialBook, onTrialCancel }) {
  const clubBonus = clubBonusFor(staff, clubNoms, month) * kpi.ratio;
  const actualTotal = kpi.actualTotal + clubBonus;
  const actualParts = clubBonus > 0 ? [...kpi.actualParts, { key: "club", value: clubBonus }] : kpi.actualParts;
  const pctOf = (v) => actualTotal > 0 ? Math.round(v / actualTotal * 100) : 0;
  const score = scorecardTotal(items);
  const isMgr = calc2.isManager, isFd = calc2.isFrontdesk, isMktg = calc2.isMarketing;
  const newDetail = calc2.acadGateOk === false ? `學院未達 $50k 門檻 · 學院佣暫不計` : `S1 ${calc2.s1New || 0}·S2 ${calc2.s2New || 0}·S1+S2 ${calc2.comboNew || 0}(個人,歸成交者)`;
  const renewDetail = calc2.acadGateOk === false ? `學院總業績 < $50k 門檻 · 暫不計` : `團隊 ${calc2.renewals} 個(單 S1 ${Math.max(0, (calc2.renewals || 0) - (calc2.renewS2 || 0) - (calc2.renewCombo || 0))}·單 S2 ${calc2.renewS2 || 0}·S1+S2 ${calc2.renewCombo || 0}) · 入池 ${money(calc2.renewPool || 0)} · 按職級固定分母分`;
  const hotelDetail = calc2.hotelOver > 0 ? "已達門檻 · 超出部分 12% 入池 ÷ 編制 3" : "未達門檻 $200k";
  const compRowsBase = isMgr ? [
    { pk: "mgrtier", value: kpi.actualParts[1].value, detail: calc2.tierAmt > 0 ? `門店業績 ${money(calc2.storeRevenue)} · 達 ${money(calc2.tierMin)} 級 (已含學院交付獎)` : `門店業績 ${money(calc2.storeRevenue)} · 未達 $320k` },
    ...calc2.s1New || calc2.s2New || calc2.comboNew ? [{ pk: "newcmm", value: kpi.actualParts[2].value, detail: calc2.acadGateOk === false ? "學院未達 $50k 門檻 · 學院佣暫不計" : `S1 ${calc2.s1New || 0}·S2 ${calc2.s2New || 0}·S1+S2 ${calc2.comboNew || 0}(個人,歸成交者)` }] : []
  ] : isMktg ? [{ pk: "kpibonus", label: "本月表現獎金", value: kpi.actualParts[0].value, detail: `KPI ${score} 分 · 發放 ${Math.round(kpi.ratio * 100)}%` }] : isFd ? [
    { pk: "base", value: kpi.actualParts[0].value, detail: "每月固定底薪 · 不受 KPI 影響" },
    { pk: "kpibonus", value: kpi.actualParts[1].value, detail: `KPI ${score} 分 · 發放 ${Math.round(kpi.ratio * 100)}%` }
  ] : staff.dept === "academy" ? [
    { pk: "newcmm", value: kpi.actualParts[2].value, detail: staff.acadRank === "assistant" ? "個人銷售佣 · 升初級導師後解鎖" : newDetail },
    { pk: "renew", value: kpi.actualParts[3].value, detail: renewDetail }
  ] : [
    { pk: "hotel", value: kpi.actualParts[1].value, detail: hotelDetail },
    ...calc2.referral > 0 ? [{ pk: "referral", value: kpi.actualParts[4].value, detail: `成功轉介 ${calc2.hotelReferrals} 隻 · $${calc2.referralUnit || 180}/隻入池 ÷ 編制 3` + (promoBoost(team.monthKey) > 1 ? " · 限期 ×1.5" : "") }] : []
  ];
  const subscribedCount = clubNoms.filter((n) => n.staffId == staff.id && n.status === "subscribed").length;
  const teamSubscribed = clubNoms.filter((n) => n.status === "subscribed").length;
  const clubDetail = `團隊 ${teamSubscribed} 個入會(我提名 ${subscribedCount} 個) · 按職級固定分母分` + (promoBoost(month) > 1 ? " · 限期 ×1.5" : "");
  const compRows = clubBonus > 0 ? [...compRowsBase, { pk: "club", value: clubBonus, detail: clubDetail }] : compRowsBase;
  return /* @__PURE__ */ React.createElement(React.Fragment, null, kpi.ratio === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-warn" }, "KPI ", kpi.reason ? kpi.reason : isMktg ? "未達 50 分" : "未達 71 分", " — ", isFd ? "本月 KPI 獎金暫不發放 (底薪不受影響)" : isMktg ? "本月表現獎金暫不發放 (底薪不受影響)" : "本月佣金暫不發放"), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-heroA" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, staff.name, " · ", roleKpi(kpiRoleOf(staff)).label, " · 本月實際", isFd ? "收入" : "領取"), /* @__PURE__ */ React.createElement(DonutChart, { parts: actualParts, total: actualTotal }, /* @__PURE__ */ React.createElement("div", { className: "pwd-ring-num" }, /* @__PURE__ */ React.createElement("span", { className: "cur" }, "HK$"), moneyPlain(actualTotal)), /* @__PURE__ */ React.createElement("div", { className: "pwd-ring-sub" }, "本月預計")), isFd ? /* @__PURE__ */ React.createElement("div", { className: "pwd-fixed " + (kpi.ratio >= 1 ? "on" : "off") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-fixed-dot" }), kpi.ratio >= 1 ? "KPI 獎金 HK$2,000 全額發放" : `KPI ${score} 分 · 獎金發放 ${Math.round(kpi.ratio * 100)}%`) : null, /* @__PURE__ */ React.createElement("div", { className: "pwd-comp" }, compRows.map((r) => {
    const meta = PARTS_META[r.pk];
    return /* @__PURE__ */ React.createElement("div", { key: r.pk, className: "pwd-comp-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-comp-dot", style: { background: meta.color } }), /* @__PURE__ */ React.createElement("span", { className: "pwd-comp-main" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-comp-label" }, r.label || meta.label), /* @__PURE__ */ React.createElement("span", { className: "pwd-comp-detail" }, r.detail)), /* @__PURE__ */ React.createElement("span", { className: "pwd-comp-pct" }, pctOf(r.value), "%"), /* @__PURE__ */ React.createElement("span", { className: "pwd-comp-amt" }, money(r.value)));
  }))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, isFd || isMktg ? "KPI 獎金達成" : "目標達成 · 解鎖更高佣金"), isMgr ? /* @__PURE__ */ React.createElement(ManagerGoal, { calc: calc2 }) : isFd ? /* @__PURE__ */ React.createElement(FrontdeskGoal, { calc: calc2, kpi, score }) : isMktg ? /* @__PURE__ */ React.createElement(MarketingGoal, { kpi, score }) : /* @__PURE__ */ React.createElement(GoalUnlock, { team, calc: calc2, role: staff.role, dept: staff.dept })), /* @__PURE__ */ React.createElement(CommissionHistory, { history, current: actualTotal, monthLabel, isMktg }), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-divider" }, /* @__PURE__ */ React.createElement("span", null, "KPI 結算 · 月底由", isMktg ? "管理層" : "店長", "評核")), /* @__PURE__ */ React.createElement(KpiCard, { role: kpiRoleOf(staff), items, score, kpi, editable: false }), !isMktg && /* @__PURE__ */ React.createElement(KpiClauses, { lateLeave, dogEscape }), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "計算 → KPI → 實際領取"), /* @__PURE__ */ React.createElement(PayoutLedger, { calc: calc2, kpi, isMktg })), !isMktg && /* @__PURE__ */ React.createElement(RateTable, { role: staff.role, dept: staff.dept }));
}
function DutyRoster({ staff, weeks, currentWeekIdx, todayDow, leave, leaveRecords, longLeave, leaveStats, comp, coworkers, onSwap, onLongLeave }) {
  const [weekIndex, setWeekIndex] = useState(currentWeekIdx);
  const [swapOpen, setSwapOpen] = useState(false);
  const [swapDone, setSwapDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const [llOpen, setLlOpen] = useState(false);
  const [llType, setLlType] = useState("年假");
  const [llStart, setLlStart] = useState("");
  const [llEnd, setLlEnd] = useState("");
  const [llNote, setLlNote] = useState("");
  const [llBusy, setLlBusy] = useState(false);
  const [llMsg, setLlMsg] = useState(null);
  async function sendLongLeave() {
    if (!llStart || !llEnd) return;
    if (llEnd < llStart) {
      setLlMsg({ ok: false, text: "結束日期早過開始日期" });
      return;
    }
    const t0 = isoToday();
    if (llType === "事假" && llStart < isoAddDays(t0, 7)) {
      setLlMsg({ ok: false, text: "事假須最少提前 7 日申請。突發事情請最遲開工前 2 小時直接通知店長本人。" });
      return;
    }
    if (isoDays(llStart, llEnd) >= 3 && llStart < isoAddDays(t0, 30)) {
      setLlMsg({ ok: false, text: "連續 3 日或以上的假期須最少提前一個月申請。如有特殊情況，請直接與店長商討。" });
      return;
    }
    setLlBusy(true);
    setLlMsg(null);
    const r = await onLongLeave({ start: llStart, end: llEnd, type: llType, note: llNote });
    setLlBusy(false);
    if (r && r.ok) {
      setLlMsg({ ok: true, text: "已提交，等候管理層批核。批准後會自動記入你的請假記錄。" });
      setLlStart("");
      setLlEnd("");
      setLlNote("");
      setLlOpen(false);
    } else {
      setLlMsg({ ok: false, text: r && r.error ? r.error : "提交失敗，請再試一次" });
    }
  }
  const [view, setView] = useState("mine");
  const [teamData, setTeamData] = useState(null);
  const [teamLoading, setTeamLoading] = useState(false);
  const week = weeks[weekIndex] || weeks[currentWeekIdx];
  const days = buildWeekDays(week, weekIndex, currentWeekIdx, todayDow);
  const sum = weekSummary(week);
  const isCurrent = weekIndex === currentWeekIdx;
  const tag = isCurrent ? "本週" : weekIndex < currentWeekIdx ? "過去" : "未來";
  const curWeek = weeks[currentWeekIdx];
  const myShifts = buildWeekDays(curWeek, currentWeekIdx, currentWeekIdx, todayDow).map((d, i) => ({ ...d, i })).filter((d) => !d.off && d.i >= todayDow);
  useEffect(() => {
    if (view !== "team") return;
    if (teamData && teamData.weekStart === week.weekStart) return;
    let cancelled = false;
    setTeamLoading(true);
    pwApi("teamRoster", { weekStart: week.weekStart }).then((res) => {
      if (!cancelled && res.ok) setTeamData(res);
    }).finally(() => {
      if (!cancelled) setTeamLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [view, week.weekStart]);
  const teamDays = teamData && teamData.weekStart === week.weekStart ? teamData.days : null;
  async function requestSwap(s) {
    if (busy) return;
    setBusy(true);
    const dateStr = `${curWeek.weekStart.slice(0, 7)}-${String(s.date).padStart(2, "0")}`;
    await onSwap({ date: dateStr, shift: `${s.label} ${s.time}` });
    setSwapDone(`${s.date}日 (${s.weekday}) ${s.label}`);
    setSwapOpen(false);
    setBusy(false);
  }
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-roster-head" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-roster-nav" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-wk-btn", disabled: weekIndex <= 0, onClick: () => setWeekIndex(weekIndex - 1) }, "‹"), /* @__PURE__ */ React.createElement("div", { className: "pwd-roster-weekbox" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-roster-week" }, week.label), /* @__PURE__ */ React.createElement("div", { className: "pwd-roster-tag" }, tag)), /* @__PURE__ */ React.createElement("button", { className: "pwd-wk-btn", disabled: weekIndex >= weeks.length - 1, onClick: () => setWeekIndex(weekIndex + 1) }, "›")), !isCurrent && /* @__PURE__ */ React.createElement("button", { className: "pwd-wk-today", onClick: () => setWeekIndex(currentWeekIdx) }, "回本週")), /* @__PURE__ */ React.createElement("div", { className: "pwd-roster-sum" }, /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("b", null, sum.workDays), " 更"), /* @__PURE__ */ React.createElement("span", { className: "dot" }, "·"), /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("b", null, sum.weekHours), " 時")), /* @__PURE__ */ React.createElement("div", { className: "pwd-view-toggle" }, /* @__PURE__ */ React.createElement("button", { className: view === "mine" ? "on" : "", onClick: () => setView("mine") }, "我的"), /* @__PURE__ */ React.createElement("button", { className: view === "team" ? "on" : "", onClick: () => setView("team") }, "全隊")), view === "mine" && /* @__PURE__ */ React.createElement("div", { className: "pwd-duty" }, days.map((d, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-duty-row" + (d.today ? " today" : "") + (d.off ? " off" : "") }, /* @__PURE__ */ React.createElement("div", { className: "pwd-duty-date" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-wd" }, d.weekday), /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-num" }, d.date)), /* @__PURE__ */ React.createElement("div", { className: "pwd-duty-info" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-shift" }, d.label), d.pos && /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-pos sh-" + d.pos.cls }, d.pos.label)), /* @__PURE__ */ React.createElement("div", { className: "pwd-duty-right" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-time" }, d.time || "—"), d.today && /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-now" }, "今天"))))), view === "team" && /* @__PURE__ */ React.createElement("div", { className: "pwd-duty" }, days.map((d, i) => {
    const people = teamDays ? teamDays[i] : [];
    return /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-duty-row" + (d.today ? " today" : "") + (!teamLoading && people.length === 0 ? " off" : "") }, /* @__PURE__ */ React.createElement("div", { className: "pwd-duty-date" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-wd" }, d.weekday), /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-num" }, d.date)), /* @__PURE__ */ React.createElement("div", { className: "pwd-duty-team-people" }, teamLoading && !teamDays && /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-team-empty" }, "載入中…"), teamDays && people.length === 0 && /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-team-empty" }, "今日冇人返工"), teamDays && people.map((c, ci) => /* @__PURE__ */ React.createElement("span", { key: ci, className: "pwd-coworker" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-coworker-ava" }, c.initial), c.name, c.posKey && POSITIONS[c.posKey] ? " · " + POSITIONS[c.posKey].label : ""))), d.today && /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-now" }, "今天"));
  })), isCurrent && coworkers.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-coworkers" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-coworkers-lbl" }, "今天同更"), /* @__PURE__ */ React.createElement("div", { className: "pwd-coworkers-list" }, coworkers.map((c, i) => /* @__PURE__ */ React.createElement("span", { key: i, className: "pwd-coworker" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-coworker-ava" }, c.initial), c.name, " · ", c.pos))))), false, /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-swap-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "請假記錄"), /* @__PURE__ */ React.createElement("div", { className: "pwd-leave-by-inline" }, "由店長登記"))), leaveRecords.length > 0 ? /* @__PURE__ */ React.createElement("div", { className: "pwd-larec" }, leaveRecords.map((rec, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-larec-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-type t-" + rec.type }, rec.type), /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-date" }, rec.date), rec.proof === "未交" && /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status rejected" }, "待交醫生證明書")))) : /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty", style: { marginTop: 12 } }, "本月暫無請假記錄"), (leaveStats || comp) && staff.role !== "marketing" && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 12 } }, leaveStats && /* @__PURE__ */ React.createElement(React.Fragment, null, "今年事假：", leaveStats.personalYear, " / ", leaveStats.personalCap, " 日"), comp && /* @__PURE__ */ React.createElement(React.Fragment, null, leaveStats ? " · " : "", "補鐘結餘：", comp.balance, " 小時"), comp && comp.expiring && comp.expiring.length > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("br", null), "⚠️ ", comp.expiring.map((x) => `${x.hours} 小時於 ${x.expiry} 到期`).join("、"), "，請與店長安排使用")), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 14 } }, !llOpen && /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", style: { width: "100%" }, onClick: () => {
    setLlOpen(true);
    setLlMsg(null);
  } }, "＋ 申請請假（", staff.role === "marketing" ? "年假／恩恤假" : "年假／事假／恩恤假", "，交管理層批核）"), llOpen && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "申請請假"), staff.role !== "marketing" && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 6 } }, "病假或突發事情：最遲開工前 2 小時直接致電或 WhatsApp 店長本人，毋須在此申請。"), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-types", style: { marginTop: 10 } }, (staff.role === "marketing" ? ["年假", "恩恤假"] : ["年假", "事假", "恩恤假"]).map((t) => /* @__PURE__ */ React.createElement("button", { key: t, className: "pwd-la-chip" + (llType === t ? " on" : ""), onClick: () => setLlType(t) }, t))), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-daterow" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-la-datelbl" }, "開始日期"), /* @__PURE__ */ React.createElement("input", { className: "pwd-la-date", type: "date", value: llStart, onChange: (e) => setLlStart(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-daterow" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-la-datelbl" }, "結束日期"), /* @__PURE__ */ React.createElement("input", { className: "pwd-la-date", type: "date", value: llEnd, onChange: (e) => setLlEnd(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-frow", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("input", { className: "pwd-club-input", placeholder: "備註（可留空，例：回鄉）", value: llNote, onChange: (e) => setLlNote(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 10 } }, "提交前請先與店長確認該段日子的人手安排。提交後由管理層批核，顯示「已批准」才算成功。"), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-frow", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("button", { className: "pwd-swap-cancel", style: { flex: 1 }, onClick: () => {
    setLlOpen(false);
    setLlMsg(null);
  } }, "取消"), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", style: { flex: 2 }, disabled: !llStart || !llEnd || llBusy, onClick: sendLongLeave }, llBusy ? "提交中…" : "提交申請"))), llMsg && /* @__PURE__ */ React.createElement("div", { className: llMsg.ok ? "pwd-mgrgoal-foot" : "pwd-warn", style: { marginTop: 10 } }, llMsg.text)), longLeave && longLeave.length > 0 && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "我的請假申請"), /* @__PURE__ */ React.createElement("div", { className: "pwd-larec", style: { marginTop: 8 } }, longLeave.map((r) => {
    const f = (iso) => {
      const p = (iso || "").split("-");
      return p.length === 3 ? `${+p[1]}月${+p[2]}日` : iso;
    };
    return /* @__PURE__ */ React.createElement("div", { key: r.id, className: "pwd-larec-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-type t-" + r.type }, r.type), /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-date" }, f(r.start), " – ", f(r.end)), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status " + r.status }, r.status === "approved" ? "已批准" : r.status === "rejected" ? "未獲批准" : "待管理層批核"));
  })))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-leave-head" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "假期 / 結餘"), /* @__PURE__ */ React.createElement("span", { className: "pwd-leave-by" }, "系統自動計算")), /* @__PURE__ */ React.createElement("div", { className: "pwd-ph" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-lbl" }, "待放公眾假期"), leave.ph && leave.ph.length ? /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-list" }, leave.ph.map((p, i) => /* @__PURE__ */ React.createElement("span", { key: i, className: "pwd-ph-chip" }, "🎌 ", p.name, " · ", p.date, p.deadline ? ` · 須於 ${fmtIsoMD(p.deadline)}前補假` : "", p.deadline && p.deadline < isoToday() ? " ⚠️" : ""))) : /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty" }, "暫無待放公眾假期")), /* @__PURE__ */ React.createElement("div", { className: "pwd-leave-grid", style: { gridTemplateColumns: "1fr 1fr" } }, [{ key: "annual", lbl: "尚餘年假" }, { key: "sick", lbl: "累積有薪病假" }].map((c) => /* @__PURE__ */ React.createElement("div", { key: c.key, className: "pwd-leave-cell" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-leave-cell-lbl" }, c.lbl), /* @__PURE__ */ React.createElement("div", { className: "pwd-leave-val big" }, leave[c.key], /* @__PURE__ */ React.createElement("i", null, "日"))))), /* @__PURE__ */ React.createElement(AnnualDue, { due: leave.annualDue })), /* @__PURE__ */ React.createElement("div", { className: "pwd-foot" }, "更表如有調動,以店長公佈為準"));
}
const MGR_AREAS = [
  { key: "ops", label: "營運數據" },
  { key: "kpi", label: "KPI 評核" },
  { key: "club", label: "會籍提名" },
  // [2026-11-09] 換更審批已拎走（員工頁已無換更申請）
  { key: "leave", label: "請假假期" },
  { key: "roster", label: "排更" },
  { key: "clean", label: "清潔檢查" }
  // [2026-11-06 Erica 定] 管理層評核移走：只喺「管理層總覽」做；店長後台只放管理員工嘅項目
];
function datesFromWeekStart(weekStart) {
  const [y, m, d] = weekStart.split("-").map(Number);
  const base = new Date(y, m - 1, d);
  return WEEKDAYS.map((_, i) => {
    const dd = new Date(base);
    dd.setDate(base.getDate() + i);
    return dd.getDate();
  });
}
function parseYMD(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function fmtYMD(dt) {
  return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
}
function mondayOf(dt) {
  const dow = (dt.getDay() + 6) % 7;
  const m = new Date(dt);
  m.setDate(dt.getDate() - dow);
  return m;
}
function shiftWeekStart(ws, deltaWeeks) {
  const m = parseYMD(ws);
  m.setDate(m.getDate() + deltaWeeks * 7);
  return fmtYMD(m);
}
function firstWeekStartOfMonth(month) {
  const [y, mo] = month.split("-").map(Number);
  return fmtYMD(mondayOf(new Date(y, mo - 1, 1)));
}
function weekRangeLabel(ws) {
  const b = parseYMD(ws), e = new Date(b);
  e.setDate(b.getDate() + 6);
  const bM = b.getMonth() + 1, eM = e.getMonth() + 1;
  return bM === eM ? `${bM}月 ${b.getDate()}–${e.getDate()}日` : `${bM}月${b.getDate()}日 – ${eM}月${e.getDate()}日`;
}
const DEFAULT_WEEK = () => [["off", null], ["off", null], ["off", null], ["off", null], ["off", null], ["off", null], ["off", null]];
function normWeek(arr) {
  const w = (Array.isArray(arr) ? arr : []).map((r) => Array.isArray(r) ? r.slice() : ["off", null]);
  while (w.length < 7) w.push(["off", null]);
  return w.slice(0, 7);
}
function SaveBtn({ onSave, label = "儲存到 Google Sheet" }) {
  const [state, setState] = useState("idle");
  const [errMsg, setErrMsg] = useState("");
  async function go() {
    setState("saving");
    try {
      const r = await onSave();
      if (r && r.ok === false) {
        const raw = r.error || "";
        setErrMsg(/未授權/.test(raw) ? "授權過期:請撳右上「🔒 鎖定」後重新輸入管理密碼,再儲存一次" : "儲存失敗:" + (raw || "請重試"));
        setState("err");
        setTimeout(() => setState("idle"), 6e3);
      } else {
        setState("saved");
        setTimeout(() => setState("idle"), 2500);
      }
    } catch (e) {
      setErrMsg("網絡錯誤,請檢查連線後重試");
      setState("err");
      setTimeout(() => setState("idle"), 6e3);
    }
  }
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-savebtn", disabled: state === "saving", onClick: go }, state === "saving" ? "儲存中…" : state === "saved" ? "✓ 已儲存" : label), state === "err" && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-saved", style: { color: "var(--pw-danger)" } }, errMsg));
}
function MoneyField({ label, value, onChange, note }) {
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 14 } }, /* @__PURE__ */ React.createElement("label", null, label), /* @__PURE__ */ React.createElement("div", { className: "pwd-money-input" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-money-cur" }, "HK$"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "pwd-money-field",
      type: "text",
      inputMode: "numeric",
      value: (value || 0).toLocaleString("en-US"),
      onChange: (e) => onChange(Math.max(0, +e.target.value.replace(/[^0-9]/g, "") || 0))
    }
  )), note && /* @__PURE__ */ React.createElement("div", { className: "pwd-money-note" }, note));
}
function MgrOps({ month, mgrData }) {
  const [team, setTeam] = useState(() => ({ ...mgrData.team, academyItems: { ...mgrData.team.academyItems } }));
  const set = (k, v) => setTeam((t) => ({ ...t, [k]: v }));
  const ACAD = [
    { key: "trial", label: "試堂" },
    { key: "s1", label: "S1" },
    { key: "s2", label: "S2" },
    { key: "combo", label: "S1+S2" },
    { key: "monthlyFee", label: "月費" }
  ];
  const acad = team.academyItems || { trial: 0, s1: 0, s2: 0, combo: 0, monthlyFee: 0 };
  const setAcad = (key, val) => {
    const next = { ...acad, [key]: val };
    const sum = ACAD.reduce((a, it) => a + (next[it.key] || 0), 0);
    setTeam((t) => ({ ...t, academyItems: next, academyRevenue: sum }));
  };
  const acadTotal = ACAD.reduce((a, it) => a + (acad[it.key] || 0), 0);
  const renewS2 = team.renewS2 || 0, renewCombo = team.renewCombo || 0;
  const renewS1 = Math.max(0, (team.renewals || 0) - renewS2 - renewCombo);
  const setRenew = (a, b, c) => setTeam((t) => ({ ...t, renewals: a + b + c, renewS2: b, renewCombo: c }));
  const poolStaff = mgrData.staffList.filter((s) => s.role !== "manager" && s.role !== "frontdesk" && s.role !== "marketing" && s.dept !== "academy");
  const acadWeightTotal = ACAD_WEIGHT_TOTAL;
  const teamForCalc = { ...team, academyRevenue: acadTotal, acadWeightTotal, headcount: poolStaff.length || HEADCOUNT };
  const storeRev = storeRevenueOf(teamForCalc);
  const previewTotal = mgrData.staffList.filter((s) => s.role !== "owner").reduce((a, s) => {
    const k = mgrData.allKpi[s.id] || { kpiFail: [], lateLeave: 0 };
    const att = mgrData.allAttendance && mgrData.allAttendance[s.id] != null ? mgrData.allAttendance[s.id] : 0;
    const sales = mgrData.allSales && mgrData.allSales[s.id] || {};
    const { kpi } = fullResult({ ...s, ...sales, attendance: att, kpiFail: k.kpiFail, lateLeave: k.lateLeave }, teamForCalc);
    return a + kpi.actualTotal + clubBonusFor(s, mgrData.allNoms, team.monthKey || "") * kpi.ratio;
  }, 0);
  const [autoBusy, setAutoBusy] = useState(false);
  const [autoMsg, setAutoMsg] = useState("");
  async function autoFill() {
    if (!window.confirm("按收入記錄重新計算 " + month + " 的業績？\n酒店、學院、接送、美容、套票及其他金額將被覆寫；新生數、舊生續報、酒店轉介及狗狗走失保持不變。")) return;
    setAutoBusy(true);
    setAutoMsg("");
    try {
      const r = await pwApi("opsAutoFill", { month });
      if (!r || r.ok === false) {
        setAutoMsg(r && r.error || "計算失敗");
      } else {
        const x = r.result;
        setTeam((t) => ({
          ...t,
          hotelRevenue: x.hotelRevenue,
          academyRevenue: x.academyRevenue,
          academyItems: { trial: x.trial, s1: x.s1, s2: x.s2, combo: x.combo, monthlyFee: x.monthlyFee },
          pickup: x.pickup,
          groomBasic: x.groomBasic,
          groomStar: x.groomStar,
          packageRevenue: x.packageRevenue,
          packages: x.packages,
          other: x.other
        }));
        const others = Object.keys(x.otherSvcs || {});
        setAutoMsg("✓ 已按 " + x.rows + " 筆收入記錄計算並儲存。" + (others.length ? "未能分類而計入「G. 其他」：" + others.join("、") + "。" : ""));
      }
    } catch (e) {
      setAutoMsg("網絡錯誤：" + (e.message || e));
    }
    setAutoBusy(false);
  }
  function save() {
    return pwApi("saveOps", {
      month,
      hotelRevenue: team.hotelRevenue,
      academyRevenue: acadTotal,
      trial: acad.trial || 0,
      s1: acad.s1 || 0,
      s2: acad.s2 || 0,
      combo: acad.combo || 0,
      monthlyFee: acad.monthlyFee || 0,
      // [2026-12-07] 新生數量＝全店新生（包括直接報名）；學費收入入數時自動 +1，呢度可人手更正。
      //   舊寫法用 team.s1New 等（team 冇呢啲欄）→ 每次儲存都會將新生數量覆寫成 0。
      newStudents: team.newStudents || 0,
      renewals: team.renewals,
      renewS2: team.renewS2 || 0,
      renewCombo: team.renewCombo || 0,
      s1New: team.s1New || 0,
      s2New: team.s2New || 0,
      comboNew: team.comboNew || 0,
      pickup: team.pickup || 0,
      groomBasic: team.groomBasic || 0,
      groomStar: team.groomStar || 0,
      packageRevenue: team.packageRevenue || 0,
      packages: team.packages,
      other: team.other || 0,
      dogEscape: team.dogEscape ? "true" : "false",
      hotelReferrals: team.hotelReferrals || 0
    });
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-stack" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "📊 按收入記錄自動計算"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "系統每月 1 日及 3 日自動計算上月業績，15 日計算當月至今進度。用套票付款的金額亦計入各項業績；取消及退款自動扣減。新生數、舊生續報、酒店轉介及狗狗走失仍須店長填寫。店長只須確保收入記錄齊全。"), autoMsg && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, autoMsg), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, month), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", disabled: autoBusy, onClick: autoFill }, autoBusy ? "計算中…" : "按收入記錄重新計算"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "A. 酒店總業績 (含基本美容,計佣)"), /* @__PURE__ */ React.createElement(
    MoneyField,
    {
      label: "酒店總業績",
      value: team.hotelRevenue,
      onChange: (v) => set("hotelRevenue", v),
      note: "門檻 HK$200,000 · 超出 12% 為照顧員酒店佣金池"
    }
  ), /* @__PURE__ */ React.createElement(
    MoneyField,
    {
      label: "D. 基本美容總業績",
      value: team.groomBasic,
      onChange: (v) => set("groomBasic", v),
      note: "歸納入酒店總業績一齊計佣"
    }
  ), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-storerow" }, /* @__PURE__ */ React.createElement("span", null, "酒店計佣基數 (酒店 + 基本美容)"), /* @__PURE__ */ React.createElement("b", null, money(hotelForCommission(team))))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "B. 學院總業績 · 分項輸入"), /* @__PURE__ */ React.createElement("div", { className: "pwd-acad-items" }, ACAD.map((it) => /* @__PURE__ */ React.createElement("div", { key: it.key, className: "pwd-acad-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-acad-lbl" }, it.label), /* @__PURE__ */ React.createElement("div", { className: "pwd-acad-input" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-acad-cur" }, "HK$"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "text",
      inputMode: "numeric",
      value: (acad[it.key] || 0).toLocaleString("en-US"),
      onChange: (e) => setAcad(it.key, Math.max(0, +e.target.value.replace(/[^0-9]/g, "") || 0))
    }
  )))), /* @__PURE__ */ React.createElement("div", { className: "pwd-acad-sum" }, /* @__PURE__ */ React.createElement("span", null, "學院總業績合計"), /* @__PURE__ */ React.createElement("b", null, money(acadTotal))), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-storerow", style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("span", null, "學院 $50,000 收入門檻"), /* @__PURE__ */ React.createElement("b", { style: { color: acadTotal >= TARGETS.academyThreshold ? "#2e7d32" : "#c0392b" } }, acadTotal >= TARGETS.academyThreshold ? "✓ 已過 · 派學院佣" : `差 ${money(TARGETS.academyThreshold - acadTotal)} · 學院佣暫 $0`))), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 14 } }, /* @__PURE__ */ React.createElement("label", null, "舊生續報 · 單 S1"), /* @__PURE__ */ React.createElement(Stepper, { value: renewS1, suffix: "個", hint: "$900／個入池 · 學費收入入數時自動計", onChange: (v) => setRenew(v, renewS2, renewCombo) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("label", null, "舊生續報 · 單 S2（包括升班）"), /* @__PURE__ */ React.createElement(Stepper, { value: renewS2, suffix: "個", hint: "$500／個入池", onChange: (v) => setRenew(renewS1, v, renewCombo) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("label", null, "舊生續報 · S1+S2"), /* @__PURE__ */ React.createElement(Stepper, { value: renewCombo, suffix: "個", hint: "$1,500／個入池 · 同月續 S1 又升讀 S2 計一個", onChange: (v) => setRenew(renewS1, renewS2, v) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-storerow", style: { marginTop: 8 } }, /* @__PURE__ */ React.createElement("span", null, "續報合共 ", team.renewals || 0, " 個 · 入佣金池"), /* @__PURE__ */ React.createElement("b", null, money(renewPoolOf(team.renewals, renewS2, renewCombo)))), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("label", null, "酒店轉介成功報讀學院"), /* @__PURE__ */ React.createElement(Stepper, { value: team.hotelReferrals || 0, suffix: "隻", hint: "$180／隻入酒店轉介池 ÷ 編制 3 · 按轉化計,派券唔計", onChange: (v) => set("hotelReferrals", v) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("label", null, "學院新生總數（全店，包括直接報名）"), /* @__PURE__ */ React.createElement(Stepper, { value: team.newStudents || 0, suffix: "隻", hint: "學費收入入數時自動計算，可人手更正", onChange: (v) => set("newStudents", v) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-storerow", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("span", null, "有銷售佣金的新生（各員工「KPI 評核」加總）"), /* @__PURE__ */ React.createElement("b", null, Object.values(mgrData.allSales || {}).reduce((a, s) => a + (s.s1New || 0) + (s.s2New || 0) + (s.comboNew || 0), 0), " 隻"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "其他業績線"), /* @__PURE__ */ React.createElement(MoneyField, { label: "C. 接送總業績", value: team.pickup, onChange: (v) => set("pickup", v), note: "計入店長業績 · 不分員工佣金" }), /* @__PURE__ */ React.createElement(MoneyField, { label: "E. 星級美容總業績", value: team.groomStar, onChange: (v) => set("groomStar", v), note: "計入店長業績 · 不分員工佣金" }), /* @__PURE__ */ React.createElement(MoneyField, { label: "F. 套票總業績", value: team.packageRevenue, onChange: (v) => set("packageRevenue", v), note: "公司現金流 · 不計入任何佣金" }), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("label", null, "套票數量 (店長 KPI)"), /* @__PURE__ */ React.createElement(Stepper, { value: team.packages, suffix: "個", hint: "目標 ≥ 12", onChange: (v) => set("packages", v) })), /* @__PURE__ */ React.createElement(MoneyField, { label: "G. 其他", value: team.other, onChange: (v) => set("other", v), note: "只記錄 · 不計入佣金" })), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-mgr-preview" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "門店總業績 · 店長佣金基準"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-preview-num" }, money(storeRev)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-preview-sub" }, "酒店 + 學院 + 基本美容 + 星級美容 + 接送(套票、其他除外)")), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-mgr-danger" + (team.dogEscape ? " on" : "") }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-danger-text" }, /* @__PURE__ */ React.createElement("b", null, "走失狗狗事故"), /* @__PURE__ */ React.createElement("span", null, "開啟 → 本月團隊全員 KPI 直接為 0")), /* @__PURE__ */ React.createElement("button", { className: "pwd-toggle" + (team.dogEscape ? " on" : ""), onClick: () => set("dogEscape", !team.dogEscape) }, /* @__PURE__ */ React.createElement("span", { className: "pwd-toggle-knob" }))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-mgr-preview" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "團隊本月實際領取合計 (預覽)"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-preview-num" }, money(previewTotal)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-preview-sub" }, "已計入各人 KPI 發放")), /* @__PURE__ */ React.createElement(SaveBtn, { onSave: save }));
}
function MgrKpi({ month, mgrData }) {
  const list = mgrData.staffList.filter((s) => s.role !== "manager" && s.role !== "marketing" && s.role !== "owner");
  const [sel, setSel] = useState(list[0] ? list[0].id : null);
  const staff = list.find((s) => s.id == sel);
  const k0 = mgrData.allKpi[sel] || { kpiFail: [], lateLeave: 0 };
  const [fail, setFail] = useState(() => k0.kpiFail.slice());
  const [lateLeave, setLate] = useState(k0.lateLeave || 0);
  const sl0 = mgrData.allSales && mgrData.allSales[sel] || {};
  const [sales, setSales] = useState(() => ({ s1New: sl0.s1New || 0, s2New: sl0.s2New || 0, comboNew: sl0.comboNew || 0 }));
  const [acadRank, setAcadRank] = useState(staff.acadRank || "junior");
  const att = mgrData.allAttendance && mgrData.allAttendance[sel] != null ? mgrData.allAttendance[sel] : 0;
  function reseed(id) {
    const k = mgrData.allKpi[id] || { kpiFail: [], lateLeave: 0 };
    const sl = mgrData.allSales && mgrData.allSales[id] || {};
    const st = list.find((s) => s.id == id) || {};
    setSel(id);
    setFail(k.kpiFail.slice());
    setLate(k.lateLeave || 0);
    setSales({ s1New: sl.s1New || 0, s2New: sl.s2New || 0, comboNew: sl.comboNew || 0 });
    setAcadRank(st.acadRank || "junior");
  }
  const items = buildScorecard(kpiRoleOf(staff), fail);
  const poolStaff = list.filter((s) => s.role !== "frontdesk" && s.role !== "marketing" && s.dept !== "academy");
  const acadWeightTotal = ACAD_WEIGHT_TOTAL;
  const { calc: calc2, kpi } = fullResult({ ...staff, ...sales, acadRank, attendance: att, kpiFail: fail, lateLeave }, { ...mgrData.team, acadWeightTotal, headcount: poolStaff.length || HEADCOUNT }, { scorecard: items, lateLeave });
  const score = scorecardTotal(items);
  const tone = kpi.ratio >= 1 ? "full" : kpi.ratio > 0 ? "mid" : "zero";
  const toggle = (id) => setFail((f) => f.includes(id) ? f.filter((x) => x !== id) : [...f, id]);
  function save() {
    return pwApi("saveKpi", { month, staffId: sel, lateLeave, kpiFail: fail.join(","), s1New: sales.s1New, s2New: sales.s2New, comboNew: sales.comboNew, acadRank: staff.dept === "hotel" ? "" : acadRank });
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-stack" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-people" }, list.map((s) => /* @__PURE__ */ React.createElement("button", { key: s.id, className: "pwd-mgr-person" + (sel == s.id ? " on" : ""), onClick: () => reseed(s.id) }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-person-ava" }, s.initial), s.name))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, roleKpi(kpiRoleOf(staff)).label, " · KPI 評核"), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-band" }, "發放比例 ", /* @__PURE__ */ React.createElement("b", { className: "r-" + tone }, Math.round(kpi.ratio * 100), "%"), " · ", kpi.band)), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-score r-" + tone }, /* @__PURE__ */ React.createElement("span", { className: "n" }, score), /* @__PURE__ */ React.createElement("span", { className: "d" }, "分"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-items" }, items.map((it) => /* @__PURE__ */ React.createElement("button", { key: it.id, className: "pwd-kpi-item edit" + (it.pass ? " pass" : " fail"), onClick: () => toggle(it.id) }, /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-check" }, it.pass ? "✓" : "✕"), /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-text" }, it.text, it.team && /* @__PURE__ */ React.createElement("em", { className: "pwd-kpi-team" }, "團隊")), /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-w" }, it.weight))))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-mgr-late" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-late-row" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("b", null, "當月遲到 / 無假紙或無通知缺勤次數"), /* @__PURE__ */ React.createElement("span", null, "3 次或以上 → KPI 直接為 0（有醫生紙的病假不計）")), /* @__PURE__ */ React.createElement(Stepper, { value: lateLeave, suffix: "次", onChange: setLate })), mgrData.allLeaveStats && mgrData.allLeaveStats[sel] && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 10 } }, "系統按請假記錄計：", /* @__PURE__ */ React.createElement("b", null, mgrData.allLeaveStats[sel].kpiAuto), " 次", mgrData.allLeaveStats[sel].flags.filter((f) => f.kpi).map((f, i) => /* @__PURE__ */ React.createElement("span", { key: i }, /* @__PURE__ */ React.createElement("br", null), "· ", f.date, " ", f.type, "：", f.kpiWhy)), mgrData.allLeaveStats[sel].kpiAuto !== lateLeave && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement("button", { className: "pwd-swap-toggle", style: { marginTop: 6 }, onClick: () => setLate(mgrData.allLeaveStats[sel].kpiAuto) }, "套用系統計數"))), lateLeave >= 3 && /* @__PURE__ */ React.createElement("div", { className: "pwd-warn", style: { marginTop: 12 } }, "已達 3 次 — ", staff.name, " 本月 KPI 將為 0")), staff.role !== "frontdesk" && /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, staff.name, " · 學院新生銷售(個人歸成交者)"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-fieldgrid" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field" }, /* @__PURE__ */ React.createElement("label", null, "S1"), /* @__PURE__ */ React.createElement(Stepper, { value: sales.s1New, suffix: "隻", hint: "$500", onChange: (v) => setSales((s) => ({ ...s, s1New: v })) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field" }, /* @__PURE__ */ React.createElement("label", null, "S2"), /* @__PURE__ */ React.createElement(Stepper, { value: sales.s2New, suffix: "隻", hint: "$300", onChange: (v) => setSales((s) => ({ ...s, s2New: v })) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field" }, /* @__PURE__ */ React.createElement("label", null, "S1+S2"), /* @__PURE__ */ React.createElement(Stepper, { value: sales.comboNew, suffix: "隻", hint: "$900", onChange: (v) => setSales((s) => ({ ...s, comboNew: v })) }))), staff.dept !== "hotel" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow", style: { marginTop: 14 } }, "學院職級(舊生續報池按職級分)"), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-tierconfirm" }, [["assistant", "助教"], ["junior", "初級導師"], ["senior", "資深導師"]].map(([v, l]) => /* @__PURE__ */ React.createElement("button", { key: v, className: "pwd-club-tierconfirm-btn", style: acadRank === v ? { background: "var(--pw-navy)", color: "#fff" } : {}, onClick: () => setAcadRank(v) }, l))))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-mgr-result" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, staff.name, " 本月實際領取"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-result-num" }, money(kpi.actualTotal)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-result-sub" }, "計算 ", money(calc2.total), " × ", Math.round(kpi.ratio * 100), "% 發放")), /* @__PURE__ */ React.createElement(SaveBtn, { onSave: save, label: `儲存 ${staff.name} 的評核` }));
}
function MgrSwap({ mgrData }) {
  const nameOf = (id) => {
    const s = mgrData.staffList.find((x) => x.id == id);
    return s ? s.name : id;
  };
  const initOf = (id) => {
    const s = mgrData.staffList.find((x) => x.id == id);
    return s ? s.initial : "?";
  };
  const [reqs, setReqs] = useState(() => mgrData.allSwaps.map((r) => ({ ...r })));
  async function act(id, status) {
    const prev = reqs.find((r) => r.id === id);
    setReqs((rs) => rs.map((r) => r.id === id ? { ...r, status } : r));
    await pwWrite(
      "approveSwap",
      { swapId: id, status },
      () => setReqs((rs) => rs.map((r) => r.id === id ? { ...r, status: prev ? prev.status : "pending" } : r))
    );
  }
  const pending = reqs.filter((r) => r.status === "pending");
  const done = reqs.filter((r) => r.status !== "pending");
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-stack" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "待審批 (", pending.length, ")"), pending.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty", style: { marginTop: 12 } }, "沒有待審批的換更申請") : /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swaps" }, pending.map((r) => /* @__PURE__ */ React.createElement("div", { key: r.id, className: "pwd-mgr-swap" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-top" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-ava" }, initOf(r.staffId)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-info" }, /* @__PURE__ */ React.createElement("b", null, nameOf(r.staffId), " · ", r.date), /* @__PURE__ */ React.createElement("span", null, r.shift, r.note ? " · " + r.note : ""))), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-acts" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-btn-reject", onClick: () => act(r.id, "rejected") }, "拒絕"), /* @__PURE__ */ React.createElement("button", { className: "pwd-btn-approve", onClick: () => act(r.id, "approved") }, "批准")))))), done.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "已處理"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swaps" }, done.map((r) => /* @__PURE__ */ React.createElement("div", { key: r.id, className: "pwd-mgr-swap done" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-ava" }, initOf(r.staffId)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-info" }, /* @__PURE__ */ React.createElement("b", null, nameOf(r.staffId), " · ", r.date), /* @__PURE__ */ React.createElement("span", null, r.shift)), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status " + r.status }, r.status === "approved" ? "已批准" : "已拒絕"))))));
}
function AnnualDue({ due }) {
  if (!due || !(due.days > 0)) return null;
  const soon = due.deadline <= isoAddDays(isoToday(), 90);
  const [y, m, d] = due.deadline.split("-");
  return /* @__PURE__ */ React.createElement("div", { className: soon ? "pwd-warn" : "pwd-mgrgoal-foot", style: { marginTop: 10 } }, soon ? "⚠️ " : "", "其中 ", due.days, " 日年假須於 ", y, " 年 ", +m, " 月 ", +d, " 日前放完");
}
const PROOF_T = ["病假", "恩恤假", "工傷病假"], NOTICE_T = ["病假", "突發事假"];
function MgrLeave({ month, mgrData, roles }) {
  const list = roles ? mgrData.staffList.filter((s) => roles.includes(s.role)) : mgrData.staffList.filter((s) => s.role !== "owner" && s.role !== "marketing" && s.role !== "manager");
  const [sel, setSel] = useState(list[0] ? list[0].id : null);
  const staff = list.find((s) => s.id == sel);
  const b0 = mgrData.allLeaveBal[sel] || { annual: 0, statutory: 0, sick: 0 };
  const [bal, setBal] = useState({ annual: b0.annual, statutory: b0.statutory, sick: b0.sick });
  const [recs, setRecs] = useState(() => (mgrData.allLeaveRec[sel] || []).slice());
  const [type, setType] = useState("病假");
  const [date, setDate] = useState("");
  const [notice, setNotice] = useState("準時");
  const [proof, setProof] = useState("未交");
  const [upBusy, setUpBusy] = useState("");
  const st0 = mgrData.allLeaveStats && mgrData.allLeaveStats[sel] || null;
  const [comp, setComp] = useState(() => mgrData.allComp && mgrData.allComp[sel] || { balance: 0, expiring: [], recent: [] });
  const [cDir, setCDir] = useState("取得");
  const [cDate, setCDate] = useState("");
  const [cHours, setCHours] = useState("");
  const [cNote, setCNote] = useState("");
  const [phs, setPhs] = useState(() => (mgrData.allPH && mgrData.allPH[sel] || []).slice());
  const [phName, setPhName] = useState("");
  const [phDate, setPhDate] = useState("");
  const [llReqs, setLlReqs] = useState(() => (mgrData.allLongLeave || []).map((r) => ({ ...r })));
  const [llType, setLlType] = useState("年假");
  const [llStart, setLlStart] = useState("");
  const [llEnd, setLlEnd] = useState("");
  const [llNote, setLlNote] = useState("");
  const [err, setErr] = useState("");
  function reseed(id) {
    const b = mgrData.allLeaveBal[id] || { annual: 0, statutory: 0, sick: 0 };
    setSel(id);
    setBal({ annual: b.annual, statutory: b.statutory, sick: b.sick });
    setRecs((mgrData.allLeaveRec[id] || []).slice());
    setDate("");
    setPhs((mgrData.allPH && mgrData.allPH[id] || []).slice());
    setPhName("");
    setPhDate("");
    setErr("");
    setComp(mgrData.allComp && mgrData.allComp[id] || { balance: 0, expiring: [], recent: [] });
    setCDate("");
    setCHours("");
    setCNote("");
    setLlStart("");
    setLlEnd("");
    setLlNote("");
  }
  async function write(action, params, revert) {
    setErr("");
    return pwWrite(action, params, revert, setErr);
  }
  const adj = (k, d) => setBal((b) => ({ ...b, [k]: Math.max(0, +(b[k] + d).toFixed(1)) }));
  const fmtDate = (iso) => {
    const [, m, d] = iso.split("-");
    return `${+m}月${+d}日`;
  };
  function saveBal() {
    return pwApi("saveLeave", { month, staffId: sel, annual: bal.annual, statutory: bal.statutory, sick: bal.sick });
  }
  async function addRec() {
    if (!date) return;
    const ds = fmtDate(date), t = type, keep = date;
    const pf = PROOF_T.includes(t) ? proof : "", nt = NOTICE_T.includes(t) ? notice : "";
    setRecs((r) => [...r, { date: ds, type: t, proof: pf, notice: nt }]);
    setDate("");
    await write(
      "addLeaveRec",
      { month, staffId: sel, date: ds, type: t, proof: pf, notice: nt },
      () => {
        setRecs((r) => r.filter((x) => !(x.date === ds && x.type === t)));
        setDate(keep);
      }
    );
  }
  async function delRec(rec, i) {
    setRecs((r) => r.filter((_, j) => j !== i));
    await write(
      "deleteLeaveRec",
      { month, staffId: sel, date: rec.date, type: rec.type },
      () => setRecs((r) => {
        const c = r.slice();
        c.splice(i, 0, rec);
        return c;
      })
    );
  }
  async function markProof(rec, i) {
    setRecs((r) => r.map((x, j) => j === i ? { ...x, proof: "已交" } : x));
    await write(
      "leaveProofSet",
      { month, staffId: sel, date: rec.date, type: rec.type, proof: "已交" },
      () => setRecs((r) => r.map((x, j) => j === i ? { ...x, proof: "未交" } : x))
    );
  }
  async function uploadProof(rec, i, file) {
    if (!file) return;
    setUpBusy(rec.date + rec.type);
    setErr("");
    try {
      const r = await pwUploadProof({ month, staffId: sel, date: rec.date, type: rec.type }, file);
      if (r && r.ok) setRecs((rs) => rs.map((x, j) => j === i ? { ...x, proof: "已交", link: r.link } : x));
      else setErr((r && r.error || "上載失敗") + "（未上載）");
    } catch (e) {
      setErr("上載失敗：網絡錯誤，請再試一次");
    }
    setUpBusy("");
  }
  async function addComp() {
    const h = Number(cHours);
    if (!cDate || !(h > 0)) return;
    setErr("");
    try {
      const r = await pwApi("compAdd", { staffId: sel, date: cDate, hours: cDir === "使用" ? -h : h, note: cNote.trim() });
      if (r && r.ok) {
        setComp(r.summary);
        setCDate("");
        setCHours("");
        setCNote("");
      } else setErr(/未授權/.test(r && r.error || "") ? "授權過期：請撳「🔒 鎖定」後重新輸入管理密碼，再試一次" : (r && r.error || "儲存失敗") + "（未寫入）");
    } catch (e) {
      setErr("儲存失敗：網絡錯誤（未寫入）");
    }
  }
  async function delComp(en) {
    if (!window.confirm("確認刪除 " + en.date + " " + (en.hours > 0 ? "+" : "") + en.hours + " 小時？")) return;
    try {
      const r = await pwApi("compDelete", { staffId: sel, id: en.id });
      if (r && r.ok) setComp(r.summary);
      else setErr((r && r.error || "刪除失敗") + "（未刪除）");
    } catch (e) {
      setErr("刪除失敗：網絡錯誤");
    }
  }
  async function addLongLeave() {
    if (!llStart || !llEnd) return;
    if (llEnd < llStart) {
      setErr("結束日期早過開始日期");
      return;
    }
    const req = { id: "tmp-" + Date.now(), staffId: sel, start: llStart, end: llEnd, type: llType, note: llNote.trim(), status: "pending" };
    const keepS = llStart, keepE = llEnd, keepN = llNote;
    setLlReqs((r) => [...r, req]);
    setLlStart("");
    setLlEnd("");
    setLlNote("");
    await write(
      "longLeaveAdd",
      { staffId: sel, start: req.start, end: req.end, type: req.type, note: req.note },
      () => {
        setLlReqs((r) => r.filter((x) => x.id !== req.id));
        setLlStart(keepS);
        setLlEnd(keepE);
        setLlNote(keepN);
      }
    );
  }
  async function addPH() {
    if (!phName.trim() || !phDate) return;
    const nm = phName.trim(), ds = fmtDate(phDate), keep = phDate;
    setPhs((p) => [...p, { month: phDate.slice(0, 7), name: nm, date: ds, deadline: isoAddDays(phDate, 60), usedOn: "" }]);
    setPhName("");
    setPhDate("");
    await write(
      "addPH",
      { month: phDate.slice(0, 7), staffId: sel, name: nm, date: ds },
      // [2026-11-08] 年月跟假期日子
      () => {
        setPhs((p) => p.filter((x) => !(x.name === nm && x.date === ds)));
        setPhName(nm);
        setPhDate(keep);
      }
    );
  }
  async function delPH(p, i) {
    const who = staff ? staff.name : "該員工";
    if (!window.confirm("確認刪除 " + who + " 嘅「" + p.name + " " + p.date + "」？\n\n只限入錯時使用。已補假請在排更揀「補假」，系統會自動抵銷。")) return;
    setPhs((arr) => arr.filter((_, j) => j !== i));
    await write(
      "deletePH",
      { month: p.month || month, staffId: sel, name: p.name, date: p.date },
      () => setPhs((arr) => {
        const c = arr.slice();
        c.splice(i, 0, p);
        return c;
      })
    );
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-stack" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-people" }, list.map((s) => /* @__PURE__ */ React.createElement("button", { key: s.id, className: "pwd-mgr-person" + (sel == s.id ? " on" : ""), onClick: () => reseed(s.id) }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-person-ava" }, s.initial), s.name))), err && /* @__PURE__ */ React.createElement("div", { className: "pwd-warn" }, "⚠️ ", err), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, staff.name, " · 假期結餘（系統自動計算）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-leave-grid", style: { gridTemplateColumns: "1fr 1fr" } }, [{ key: "annual", lbl: "尚餘年假", step: 1 }, { key: "sick", lbl: "累積有薪病假", step: 0.5 }].map((c) => /* @__PURE__ */ React.createElement("div", { key: c.key, className: "pwd-leave-cell" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-leave-cell-lbl" }, c.lbl), (mgrData.allLeaveBal[sel] || {})[c.key + "Auto"] ? /* @__PURE__ */ React.createElement("div", { className: "pwd-leave-edit", style: { justifyContent: "center" } }, /* @__PURE__ */ React.createElement("span", { className: "pwd-leave-val" }, (mgrData.allLeaveBal[sel] || {})[c.key], /* @__PURE__ */ React.createElement("i", null, "日"))) : /* @__PURE__ */ React.createElement("div", { className: "pwd-leave-edit" }, /* @__PURE__ */ React.createElement("button", { onClick: () => adj(c.key, -c.step) }, "−"), /* @__PURE__ */ React.createElement("span", { className: "pwd-leave-val" }, bal[c.key], /* @__PURE__ */ React.createElement("i", null, "日")), /* @__PURE__ */ React.createElement("button", { onClick: () => adj(c.key, c.step) }, "＋"))))), /* @__PURE__ */ React.createElement(AnnualDue, { due: (mgrData.allLeaveBal[sel] || {}).annualDue }), (mgrData.allLeaveBal[sel] || {}).sickAuto && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 10 } }, "由系統按入職日期自動計算。年假：每滿一年按《僱傭條例》加應得日數，已批的年假自動扣減。累積有薪病假：首 12 個月每月 2 日，其後每月 4 日，上限 120 日；已放的有薪病假自動扣減。"), !((mgrData.allLeaveBal[sel] || {}).sickAuto && (mgrData.allLeaveBal[sel] || {}).annualAuto) && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 14 } }, /* @__PURE__ */ React.createElement(SaveBtn, { onSave: saveBal, label: "儲存結餘" }))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "出勤記錄（", roles ? "管理層" : "店長", "登記）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 6 } }, "病假、突發事假、工傷病假、遲到及無通知缺勤由店長在此登記。年假、事假及恩恤假由同事於「請假申請」提交，批准後自動記錄。"), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-types", style: { marginTop: 12, flexWrap: "wrap" } }, ["病假", "突發事假", "工傷病假", "遲到", "無通知缺勤"].map((t) => /* @__PURE__ */ React.createElement("button", { key: t, className: "pwd-la-chip" + (type === t ? " on" : ""), style: { flex: "0 0 auto", padding: "8px 13px" }, onClick: () => setType(t) }, t))), NOTICE_T.includes(type) && /* @__PURE__ */ React.createElement("div", { className: "pwd-la-types", style: { marginTop: 10, flexWrap: "wrap" } }, [["準時", "準時通知"], ["遲或無通知", "遲通知／無通知"]].map(([v, l]) => /* @__PURE__ */ React.createElement("button", { key: v, className: "pwd-la-chip" + (notice === v ? " on" : ""), style: { padding: "8px 6px" }, onClick: () => setNotice(v) }, l))), PROOF_T.includes(type) && /* @__PURE__ */ React.createElement("div", { className: "pwd-la-types", style: { marginTop: 10 } }, [["未交", "證明未交"], ["已交", "證明已交"]].map(([v, l]) => /* @__PURE__ */ React.createElement("button", { key: v, className: "pwd-la-chip" + (proof === v ? " on" : ""), style: { padding: "8px 6px" }, onClick: () => setProof(v) }, l))), st0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 10 } }, "今年事假已用 ", st0.personalYear, " / ", st0.personalCap, " 日 · 本月計入 KPI ", st0.kpiAuto, " 次（重新整理後更新）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-daterow" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-la-datelbl" }, "請假日期"), /* @__PURE__ */ React.createElement("input", { className: "pwd-la-date", type: "date", value: date, onChange: (e) => setDate(e.target.value) })), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", style: { marginTop: 12, width: "100%" }, disabled: !date, onClick: addRec }, "＋ 為 ", staff.name, " 登記", date ? ` ${fmtDate(date)} ` : "", type), /* @__PURE__ */ React.createElement("div", { className: "pwd-larec", style: { marginTop: 14 } }, recs.map((rec, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-larec-row", style: { flexWrap: "wrap", rowGap: 8 } }, /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-type t-" + rec.type }, rec.type), /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-date", style: { whiteSpace: "nowrap" } }, rec.date), rec.notice === "遲或無通知" && /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status rejected" }, "遲或無通知"), rec.proof === "未交" && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "pwd-swap-toggle", style: { whiteSpace: "nowrap" }, onClick: () => markProof(rec, i) }, "已交"), /* @__PURE__ */ React.createElement("label", { className: "pwd-swap-toggle", style: { cursor: "pointer", whiteSpace: "nowrap" } }, upBusy === rec.date + rec.type ? "上載中…" : "拍照上載", /* @__PURE__ */ React.createElement("input", { type: "file", accept: "image/*,application/pdf", style: { display: "none" }, disabled: !!upBusy, onChange: (e) => uploadProof(rec, i, e.target.files[0]) }))), rec.proof === "已交" && (rec.link ? /* @__PURE__ */ React.createElement("a", { className: "pwd-mgr-swap-status approved", href: rec.link, target: "_blank", rel: "noopener" }, "證明 ↗") : /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status approved" }, "證明已交")), /* @__PURE__ */ React.createElement("button", { className: "pwd-larec-del", style: { marginLeft: "auto" }, onClick: () => delRec(rec, i) }, "✕"))))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, staff.name, " · 補鐘記錄"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 8 } }, "結餘 ", /* @__PURE__ */ React.createElement("b", null, comp.balance), " 小時", comp.expiring && comp.expiring.length > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, " · ⚠️ ", comp.expiring.map((x) => `${x.hours} 小時於 ${x.expiry} 到期`).join("、"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-types", style: { marginTop: 10 } }, [["取得", "取得"], ["使用", "使用"]].map(([v, l]) => /* @__PURE__ */ React.createElement("button", { key: v, className: "pwd-la-chip" + (cDir === v ? " on" : ""), onClick: () => setCDir(v) }, l))), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-daterow" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-la-datelbl" }, "日期"), /* @__PURE__ */ React.createElement("input", { className: "pwd-la-date", type: "date", value: cDate, onChange: (e) => setCDate(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-frow", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("input", { className: "pwd-club-input", type: "number", min: "0.5", step: "0.5", placeholder: "小時", value: cHours, onChange: (e) => setCHours(e.target.value), style: { maxWidth: 90 } }), /* @__PURE__ */ React.createElement("input", { className: "pwd-club-input", placeholder: cDir === "取得" ? "說明（例：頂更、OT）" : "說明（例：提早 2 小時下班）", value: cNote, onChange: (e) => setCNote(e.target.value) })), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", style: { marginTop: 12, width: "100%" }, disabled: !cDate || !(Number(cHours) > 0), onClick: addComp }, "＋ 為 ", staff.name, " 記錄", cDir, "補鐘", cHours ? ` ${cHours} 小時` : ""), /* @__PURE__ */ React.createElement("div", { className: "pwd-larec", style: { marginTop: 14 } }, (comp.recent || []).map((en) => /* @__PURE__ */ React.createElement("div", { key: en.id, className: "pwd-larec-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status " + (en.hours > 0 ? "approved" : "pending") }, en.hours > 0 ? "+" : "", en.hours, " 小時"), /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-date" }, fmtDate(en.date), " ", en.note), /* @__PURE__ */ React.createElement("button", { className: "pwd-larec-del", onClick: () => delComp(en) }, "✕"))), (!comp.recent || comp.recent.length === 0) && /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty" }, "未有補鐘記錄"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "請假申請（年假／事假／恩恤假，交管理層批核）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-types", style: { marginTop: 12 } }, ["年假", "事假", "恩恤假"].map((t) => /* @__PURE__ */ React.createElement("button", { key: t, className: "pwd-la-chip" + (llType === t ? " on" : ""), onClick: () => setLlType(t) }, t))), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-daterow" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-la-datelbl" }, "開始日期"), /* @__PURE__ */ React.createElement("input", { className: "pwd-la-date", type: "date", value: llStart, onChange: (e) => setLlStart(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-la-daterow" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-la-datelbl" }, "結束日期"), /* @__PURE__ */ React.createElement("input", { className: "pwd-la-date", type: "date", value: llEnd, onChange: (e) => setLlEnd(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-frow", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("input", { className: "pwd-club-input", placeholder: "備註 (可留空, 例: 回鄉)", value: llNote, onChange: (e) => setLlNote(e.target.value) })), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", style: { marginTop: 12, width: "100%" }, disabled: !llStart || !llEnd, onClick: addLongLeave }, "＋ 為 ", staff.name, " 提交請假申請"), /* @__PURE__ */ React.createElement("div", { className: "pwd-larec", style: { marginTop: 14 } }, llReqs.filter((r) => r.staffId == sel).map((r) => /* @__PURE__ */ React.createElement("div", { key: r.id, className: "pwd-larec-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-type t-" + r.type }, r.type), /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-date" }, fmtDate(r.start), " – ", fmtDate(r.end)), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status " + r.status }, r.status === "approved" ? "已批准" : r.status === "rejected" ? "未獲批准" : "待管理層批核"))), llReqs.filter((r) => r.staffId == sel).length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty" }, "未有請假申請"))), false);
}
function MgrRoster({ mgrData }) {
  const list = mgrData.staffList;
  const [sel, setSel] = useState(list[0] ? list[0].id : null);
  const [weekStart, setWeekStart] = useState(() => mgrData.weekStart);
  const [shifts, setShifts] = useState(() => weekStart === mgrData.weekStart && mgrData.allRosters[sel] ? normWeek(mgrData.allRosters[sel]) : null);
  const [savedShifts, setSavedShifts] = useState(() => weekStart === mgrData.weekStart && mgrData.allRosters[sel] ? normWeek(mgrData.allRosters[sel]) : DEFAULT_WEEK());
  const [loading, setLoading] = useState(false);
  const SHIFT_CYCLE = ["early", "mid", "full", "off", "ph"];
  const SHIFT_LABEL = { early: "早更", mid: "午更", full: "全日更", off: "休息", ph: "補假" };
  const POS_LABEL = { academyA: "學院IC", academyB: "學院B位", assist: "學院C位（助教）", hotelA: "酒店IC", hotelB: "酒店B位", hotelC: "酒店C位", academy: "學院", reception: "前台" };
  useEffect(() => {
    let active = true;
    setLoading(true);
    pwApi("rosterWeek", { staffId: sel, weekStart }).then((res) => {
      if (!active) return;
      const w = res && res.ok ? normWeek(res.shifts) : DEFAULT_WEEK();
      setShifts(w);
      setSavedShifts(w);
      setLoading(false);
    }).catch(() => {
      if (active) {
        setShifts(DEFAULT_WEEK());
        setSavedShifts(DEFAULT_WEEK());
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [sel, weekStart]);
  const cur = normWeek(shifts || DEFAULT_WEEK());
  const dates = datesFromWeekStart(weekStart);
  const setDay = (i, shift, pos) => {
    setShifts((prev) => {
      const next = normWeek(prev || DEFAULT_WEEK());
      next[i] = shift === "ph" ? ["off", "ph"] : [shift, shift === "off" ? null : pos];
      return next;
    });
  };
  async function save() {
    const missing = WEEKDAYS.filter((wd, i) => cur[i] && cur[i][0] !== "off" && !cur[i][1]);
    if (missing.length) return { ok: false, error: "星期" + missing.join("、") + " 未揀崗位" };
    const r = await pwApi("saveRoster", { weekStart, staffId: sel, shifts: JSON.stringify(cur) });
    if (r && r.ok !== false) setSavedShifts(cur);
    return r;
  }
  const unsaved = JSON.stringify(cur) !== JSON.stringify(savedShifts);
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-stack" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-people" }, list.map((s) => /* @__PURE__ */ React.createElement("button", { key: s.id, className: "pwd-mgr-person" + (sel == s.id ? " on" : ""), onClick: () => setSel(s.id) }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-person-ava" }, s.initial), s.name))), unsaved && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-rostersave", style: { color: "var(--pw-gold-deep)", fontWeight: 800 } }, "⚠ 未發佈 — 記得撳下面「發佈本週排更」先會存入系統"), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-roster-weeknav" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-weeknav-btn", onClick: () => setWeekStart((w) => shiftWeekStart(w, -1)) }, "◀ 上週"), /* @__PURE__ */ React.createElement("div", { className: "pwd-weeknav-label" }, weekRangeLabel(weekStart)), /* @__PURE__ */ React.createElement("button", { className: "pwd-weeknav-btn", onClick: () => setWeekStart((w) => shiftWeekStart(w, 1)) }, "下週 ▶")), loading ? /* @__PURE__ */ React.createElement("div", { className: "pwd-loading-txt", style: { color: "var(--pw-ink-mute)", padding: "20px 0" } }, "載入更表…") : /* @__PURE__ */ React.createElement("div", { className: "pwd-duty", style: { marginTop: 14 } }, WEEKDAYS.map((wd, i) => {
    const r = cur[i] || ["off", null];
    const off = r[0] === "off";
    return /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-duty-row" + (off ? " off" : "") }, /* @__PURE__ */ React.createElement("div", { className: "pwd-duty-date" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-wd" }, wd), /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-num" }, dates[i])), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-selwrap" }, /* @__PURE__ */ React.createElement("select", { className: "pwd-mgr-sel", value: off && r[1] === "ph" ? "ph" : r[0], onChange: (e) => setDay(i, e.target.value, r[1] === "ph" ? null : r[1]) }, SHIFT_CYCLE.map((k) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, SHIFT_LABEL[k])))), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-selwrap" }, /* @__PURE__ */ React.createElement("select", { className: "pwd-mgr-sel pos" + (r[1] ? " sh-" + (POSITIONS[r[1]] && POSITIONS[r[1]].cls || r[1]) : ""), value: r[1] || "", disabled: off, onChange: (e) => setDay(i, r[0], e.target.value || null) }, off ? /* @__PURE__ */ React.createElement("option", { value: "" }, "—") : [
      /* @__PURE__ */ React.createElement("option", { key: "none", value: "" }, "未定崗"),
      ...["academyA", "academyB", "assist", "hotelA", "hotelB", "hotelC"].map((k) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, POS_LABEL[k]))
    ])));
  }))), /* @__PURE__ */ React.createElement(SaveBtn, { onSave: save, label: "發佈本週排更" }), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-rostersave" }, "發佈後員工即時看到"), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, (list.find((x) => x.id == sel) || {}).name, " · 公眾假期補假"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 6 } }, "法定假日當日返工或適逢休息日，系統自動記為欠一日（11 月 1 日起的假期）。補假當日在上面揀「補假」，系統自動抵銷最早一日。須於假期前後 60 日內補假。"), /* @__PURE__ */ React.createElement("div", { className: "pwd-larec", style: { marginTop: 12 } }, (mgrData.allPH && mgrData.allPH[sel] || []).map((p, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-larec-row", style: { flexWrap: "wrap", rowGap: 6 } }, /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-type" }, "🎌 ", p.name), /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-date" }, p.date), p.usedOn ? /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status approved", style: { marginLeft: "auto" } }, "已補 ", fmtIsoMD(p.usedOn)) : /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status " + (p.deadline < isoToday() ? "rejected" : "pending"), style: { marginLeft: "auto" } }, p.deadline < isoToday() ? "⚠️ 已過期限" : `待補 · ${fmtIsoMD(p.deadline)}前`))), !(mgrData.allPH && mgrData.allPH[sel] || []).length && /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty" }, "暫無欠補的公眾假期")), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 8 } }, "發佈更表後，重新載入頁面更新。")));
}
function MgrClub({ mgrData }) {
  const nameOf = (id) => {
    const s = mgrData.staffList.find((x) => x.id == id);
    return s ? s.name : id;
  };
  const initOf = (id) => {
    const s = mgrData.staffList.find((x) => x.id == id);
    return s ? s.initial : "?";
  };
  const [noms, setNoms] = useState(() => mgrData.allNoms.map((n) => ({ ...n })));
  const revertNom = (id, prev) => () => setNoms((l) => l.map((n) => n.id === id ? { ...n, ...prev } : n));
  async function set(id, status) {
    const p = noms.find((n) => n.id === id) || {};
    setNoms((l) => l.map((n) => n.id === id ? { ...n, status } : n));
    await pwWrite("approveNom", { nomId: id, status }, revertNom(id, { status: p.status, tier: p.tier }));
  }
  async function setTier(id, tier) {
    const p = noms.find((n) => n.id === id) || {};
    setNoms((l) => l.map((n) => n.id === id ? { ...n, tier, status: "subscribed" } : n));
    await pwWrite("approveNom", { nomId: id, tier, status: "subscribed" }, revertNom(id, { status: p.status, tier: p.tier }));
  }
  const pending = noms.filter((n) => n.status === "pending");
  const approved = noms.filter((n) => n.status === "approved");
  const closed = noms.filter((n) => n.status === "subscribed" || n.status === "rejected");
  const totalBonus = noms.filter((n) => n.status === "subscribed" && n.tier).reduce((a, n) => a + CLUB_TIERS[n.tier].bonus, 0);
  const NomLine = ({ n }) => {
    const t = n.tier ? CLUB_TIERS[n.tier] : null;
    return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-top" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-ava" }, initOf(n.staffId)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-info" }, /* @__PURE__ */ React.createElement("b", null, n.dog, t ? /* @__PURE__ */ React.createElement(React.Fragment, null, " · ", t.label) : ""), /* @__PURE__ */ React.createElement("span", null, "提名人 ", nameOf(n.staffId), n.phone ? ` · 電話 ${n.phone}` : "")));
  };
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-stack" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-mgr-preview" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "本月會籍佣金"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-preview-num" }, "待定"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-preview-sub" }, "已成功訂閱 ", noms.filter((n) => n.status === "subscribed").length, " 個 · 佣金待收集 1–2 個月數據後安排")), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "待審批提名 (", pending.length, ")"), pending.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty", style: { marginTop: 12 } }, "沒有待審批的提名") : /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swaps" }, pending.map((n) => /* @__PURE__ */ React.createElement("div", { key: n.id, className: "pwd-mgr-swap" }, /* @__PURE__ */ React.createElement(NomLine, { n }), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-acts" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-btn-reject", onClick: () => set(n.id, "rejected") }, "拒絕"), /* @__PURE__ */ React.createElement("button", { className: "pwd-btn-approve", onClick: () => set(n.id, "approved") }, "批准提名")))))), approved.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "已批准 · 待客戶訂閱 (", approved.length, ")"), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-mgr-hint" }, "主人訂閱後揀選對應方案記錄；會籍佣金待收集 1–2 個月數據後安排"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swaps" }, approved.map((n) => /* @__PURE__ */ React.createElement("div", { key: n.id, className: "pwd-mgr-swap" }, /* @__PURE__ */ React.createElement(NomLine, { n }), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-tierconfirm" }, Object.values(CLUB_TIERS).map((t) => /* @__PURE__ */ React.createElement("button", { key: t.key, className: "pwd-club-tierconfirm-btn", onClick: () => setTier(n.id, t.key) }, t.label, /* @__PURE__ */ React.createElement("i", null, "$", t.fee, "/月")))), /* @__PURE__ */ React.createElement("button", { className: "pwd-club-mgr-cancel", onClick: () => set(n.id, "rejected") }, "取消提名"))))), closed.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "已處理"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swaps" }, closed.map((n) => {
    const t = n.tier ? CLUB_TIERS[n.tier] : null;
    return /* @__PURE__ */ React.createElement("div", { key: n.id, className: "pwd-mgr-swap done" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-ava" }, initOf(n.staffId)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-info" }, /* @__PURE__ */ React.createElement("b", null, n.dog, t ? ` · ${t.label}` : ""), /* @__PURE__ */ React.createElement("span", null, nameOf(n.staffId), n.phone ? ` · ${n.phone}` : "")), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status " + (n.status === "subscribed" ? "approved" : "rejected") }, n.status === "subscribed" && t ? `已訂閱 · ${t.label}` : "已拒絕"));
  }))));
}
function ManagerGate({ onUnlock, action = "verifyMgr", title = "團隊管理 · 需要管理密碼", sub = "高敏感操作 · 請輸入只有店長／管理層知道的管理密碼" }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const LEN = 6;
  async function check(code) {
    setBusy(true);
    try {
      const res = await pwApi(action, { passcode: code });
      if (res.ok) {
        PW_KEY = code;
        onUnlock();
        try {
          localStorage.setItem("pw_mgr_key", code);
        } catch (e) {
        }
      } else {
        setErr(true);
        setPin("");
      }
    } catch (e) {
      setErr(true);
      setPin("");
    }
    setBusy(false);
  }
  function tap(d) {
    if (busy) return;
    if (d === "del") {
      setErr(false);
      return setPin((p) => p.slice(0, -1));
    }
    if (pin.length >= LEN) return;
    const next = pin + d;
    setErr(false);
    setPin(next);
    if (next.length === LEN) setTimeout(() => check(next), 150);
  }
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgate" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgate-lock" }, "🔒"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgate-title" }, title), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgate-sub" }, sub), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgate-dots" + (err ? " err" : "") }, Array.from({ length: LEN }).map((_, i) => /* @__PURE__ */ React.createElement("span", { key: i, className: "pwd-mgrgate-dot" + (pin.length > i ? " on" : "") }))), err && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgate-err" }, "密碼錯誤,請重試"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgate-keypad" }, keys.map((k, i) => k === "" ? /* @__PURE__ */ React.createElement("span", { key: i }) : /* @__PURE__ */ React.createElement("button", { key: i, className: "pwd-mgrgate-key" + (k === "del" ? " del" : ""), onClick: () => tap(k) }, k === "del" ? "⌫" : k))));
}
const WAITLIST_DEPTS = { S1: "幼稚園 (S1)", ULTIMATE: "Ultimate Explorer" };
const WAITLIST_STATUS_FLOW = ["候補中", "已邀請", "已加入", "已謝絕"];
function QuotaBar({ label, data, unitLabel, capped }) {
  const pct = capped ? Math.min(100, Math.round(data.active / data.quota * 100)) : null;
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow", style: { marginTop: 18 } }, label), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-result-num", style: { marginTop: 6, fontSize: capped ? void 0 : 22 } }, capped ? `${data.active} / ${data.quota}` : `${data.active} ${unitLabel || ""}`), capped && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-roster-sum", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("span", null, data.full ? "🔴 已滿，新登記請落候補" : `尚餘 ${data.remaining} 個位`)), /* @__PURE__ */ React.createElement("div", { style: { height: 8, background: "var(--pw-cream-deep)", borderRadius: 999, marginTop: 12, overflow: "hidden" } }, /* @__PURE__ */ React.createElement("div", { style: { height: "100%", width: pct + "%", background: data.full ? "#C0524A" : "var(--pw-navy)", transition: "width .3s" } }))));
}
function SeatStatusCard({ status }) {
  if (!status) return null;
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement(QuotaBar, { label: "幼稚園 (S1) 學位", data: status.s1, capped: true }), status.s1.pendingTrials > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 6 } }, "尚餘學位已扣除 ", status.s1.pendingTrials, " 個已登記、未上的新生試堂。"), /* @__PURE__ */ React.createElement(QuotaBar, { label: "Ultimate Explorer 會籍", data: status.ultimate, capped: true }), /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow", style: { marginTop: 18 } }, "Calm Explorer Club（全部層級）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-result-num", style: { marginTop: 6, fontSize: 22 } }, status.club.members, " 位會員"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 6 } }, "Light / Active Explorer 暫時不設上限。"));
}
function WaitlistAddForm({ staffId, onAdded }) {
  const [dept, setDept] = useState("S1");
  const [dogName, setDogName] = useState("");
  const [phone, setPhone] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [district, setDistrict] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function submit() {
    if (!dogName.trim() || busy) return;
    setBusy(true);
    setMsg("");
    const r = await pwApi("waitlistAdd", { dept, dogName: dogName.trim(), phone: phone.trim(), ownerName: ownerName.trim(), district: district.trim(), note: note.trim(), staffId });
    setBusy(false);
    if (r && r.ok) {
      setDogName("");
      setPhone("");
      setOwnerName("");
      setDistrict("");
      setNote("");
      setMsg("已加入候補名單。");
      onAdded();
    } else setMsg(r && r.error || "登記失敗");
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "新增候補登記"), /* @__PURE__ */ React.createElement("div", { className: "pwd-view-toggle", style: { marginTop: 10 } }, Object.keys(WAITLIST_DEPTS).map((k) => /* @__PURE__ */ React.createElement("button", { key: k, className: dept === k ? "on" : "", onClick: () => setDept(k) }, WAITLIST_DEPTS[k]))), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", placeholder: "狗狗名稱", value: dogName, onChange: (e) => setDogName(e.target.value) }), /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", type: "tel", inputMode: "tel", placeholder: "家長電話", value: phone, onChange: (e) => setPhone(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row" }, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", placeholder: "家長姓名", value: ownerName, onChange: (e) => setOwnerName(e.target.value) }), /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", placeholder: "地區（填具體地點，例：太古城／將軍澳，唔好淨係填港島／九龍／新界）", value: district, onChange: (e) => setDistrict(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row" }, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", placeholder: "備註（可留空）", value: note, onChange: (e) => setNote(e.target.value) })), msg && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, msg), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, " "), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", disabled: !dogName.trim() || busy, onClick: submit }, busy ? "登記中…" : "加入候補")));
}
const WAITLIST_DEPT_CLS = { S1: "sh-academy", ULTIMATE: "sh-hotelC" };
function DeptBadge({ dept }) {
  return /* @__PURE__ */ React.createElement("span", { className: "pwd-duty-pos " + (WAITLIST_DEPT_CLS[dept] || "sh-academy") }, WAITLIST_DEPTS[dept] || dept);
}
function WaitlistTable({ items, onUpdate, onDelete }) {
  if (!items) return null;
  const active = items.filter((x) => x.status === "候補中" || x.status === "已邀請");
  const done = items.filter((x) => x.status === "已加入" || x.status === "已謝絕");
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "候補名單（", active.length, "）· 按登記次序排"), active.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 8 } }, "暫時冇人候補。"), active.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-list", style: { marginTop: 4 } }, active.map((x) => /* @__PURE__ */ React.createElement("div", { key: x.id, className: "pwd-tr-item" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-item-i" }, /* @__PURE__ */ React.createElement("b", null, /* @__PURE__ */ React.createElement(DeptBadge, { dept: x.dept }), " ", x.dog, x.phone ? /* @__PURE__ */ React.createElement("span", { className: "pwd-club-nom-owner" }, " · ", x.phone) : null), /* @__PURE__ */ React.createElement("span", null, x.owner || "（未填家長姓名）", x.district ? " · " + x.district : "", " · ", x.status, x.note ? " · " + x.note : "")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" } }, x.status === "候補中" && /* @__PURE__ */ React.createElement("button", { className: "pwd-tr-x", onClick: () => onUpdate(x.id, "已邀請") }, "已邀請"), /* @__PURE__ */ React.createElement("button", { className: "pwd-tr-x", onClick: () => onUpdate(x.id, "已加入") }, "已加入"), /* @__PURE__ */ React.createElement("button", { className: "pwd-tr-x", onClick: () => onUpdate(x.id, "已謝絕") }, "謝絕"), /* @__PURE__ */ React.createElement("button", { className: "pwd-tr-x", onClick: () => onDelete(x.id) }, "刪除"))))), done.length > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow", style: { marginTop: 18 } }, "歷史（", done.length, "）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-list" }, done.map((x) => /* @__PURE__ */ React.createElement("div", { key: x.id, className: "pwd-tr-item" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-item-i" }, /* @__PURE__ */ React.createElement("b", null, /* @__PURE__ */ React.createElement(DeptBadge, { dept: x.dept }), " ", x.dog), /* @__PURE__ */ React.createElement("span", null, x.status)), /* @__PURE__ */ React.createElement("button", { className: "pwd-tr-x", onClick: () => onDelete(x.id) }, "刪除"))))));
}
function SeatsPanel({ staffId, staff, dash, month, clubBonus, onTrialBook, onTrialCancel, onClubSubmit }) {
  const [status, setStatus] = useState(null);
  const [items, setItems] = useState(null);
  async function loadAll() {
    const [s, w] = await Promise.all([pwApi("seatStatus", {}), pwApi("waitlistList", {})]);
    if (s && s.ok) setStatus(s);
    else setStatus(null);
    if (w && w.ok) setItems(w.items);
    else setItems([]);
  }
  useEffect(() => {
    loadAll();
  }, []);
  async function updateStatus(id, newStatus) {
    const ok = await pwWrite("waitlistUpdate", { id, status: newStatus });
    if (ok) loadAll();
  }
  async function deleteEntry(id) {
    const ok = await pwWrite("waitlistDelete", { id });
    if (ok) loadAll();
  }
  if (!status && !items) return /* @__PURE__ */ React.createElement("div", { className: "pwd-loading", style: { minHeight: 200, background: "transparent" } }, /* @__PURE__ */ React.createElement("div", { className: "pwd-spinner" }), /* @__PURE__ */ React.createElement("div", { className: "pwd-loading-txt", style: { color: "var(--pw-ink-mute)" } }, "資料下載中，請稍候片刻"));
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(SeatStatusCard, { status }), staff && dash && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
    TrialCard,
    {
      staff,
      slots: dash.trialSlots,
      bookings: dash.trialBookings,
      done: dash.trialDone,
      onBook: onTrialBook,
      onCancel: onTrialCancel,
      s1Full: !!(status && status.s1 && status.s1.full)
    }
  ), /* @__PURE__ */ React.createElement(ClubCard, { staff, noms: dash.clubNoms, month, bonus: clubBonus, onSubmit: onClubSubmit })), /* @__PURE__ */ React.createElement(WaitlistAddForm, { staffId, onAdded: loadAll }), /* @__PURE__ */ React.createElement(WaitlistTable, { items, onUpdate: updateStatus, onDelete: deleteEntry }));
}
function OwnerKpiEditor({ month, mgrData, person, onSaved }) {
  const role = kpiRoleOf(person);
  const isMktg = role === "marketing";
  const k0 = mgrData.allKpi[person.id] || { kpiFail: [], lateLeave: 0 };
  const [fail, setFail] = useState(() => k0.kpiFail.slice());
  const [lateLeave, setLate] = useState(k0.lateLeave || 0);
  const att = mgrData.allAttendance && mgrData.allAttendance[person.id] != null ? mgrData.allAttendance[person.id] : 0;
  const items = buildScorecard(role, fail);
  const { calc: calc2, kpi } = fullResult({ ...person, attendance: att, kpiFail: fail, lateLeave }, mgrData.team, { scorecard: items, lateLeave });
  const score = scorecardTotal(items);
  const tone = kpi.ratio >= 1 ? "full" : kpi.ratio > 0 ? "mid" : "zero";
  const toggle = (id) => setFail((f) => f.includes(id) ? f.filter((x) => x !== id) : [...f, id]);
  async function save() {
    const r = await pwApi("saveKpi", { month, staffId: person.id, lateLeave, kpiFail: fail.join(",") });
    if (r && r.ok !== false && onSaved) {
      try {
        await onSaved();
      } catch (e) {
      }
    }
    return r;
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-stack" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-banner" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-banner-ico" }, "🔑"), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("b", null, "管理層評核"), /* @__PURE__ */ React.createElement("span", null, person.name, " · ", roleKpi(role).label))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, roleKpi(role).label, " KPI 評核"), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-band" }, "發放比例 ", /* @__PURE__ */ React.createElement("b", { className: "r-" + tone }, Math.round(kpi.ratio * 100), "%"), " · ", kpi.band)), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-score r-" + tone }, /* @__PURE__ */ React.createElement("span", { className: "n" }, score), /* @__PURE__ */ React.createElement("span", { className: "d" }, "分"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-kpi-items" }, items.map((it) => /* @__PURE__ */ React.createElement("button", { key: it.id, className: "pwd-kpi-item edit" + (it.pass ? " pass" : " fail"), onClick: () => toggle(it.id) }, /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-check" }, it.pass ? "✓" : "✕"), /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-text" }, it.text, it.team && /* @__PURE__ */ React.createElement("em", { className: "pwd-kpi-team" }, "團隊")), /* @__PURE__ */ React.createElement("span", { className: "pwd-kpi-w" }, it.weight))))), !isMktg && /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-mgr-late" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-late-row" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("b", null, "當月遲到 / 無假紙或無通知缺勤次數"), /* @__PURE__ */ React.createElement("span", null, "3 次或以上 → KPI 直接為 0（有醫生紙的病假不計）")), /* @__PURE__ */ React.createElement(Stepper, { value: lateLeave, suffix: "次", onChange: setLate })), lateLeave > 3 && /* @__PURE__ */ React.createElement("div", { className: "pwd-warn", style: { marginTop: 12 } }, "已超過 3 次 — ", person.name, " 本月 KPI 將為 0")), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-mgr-result" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, person.name, " 本月實際領取"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-result-num" }, money(kpi.actualTotal)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-result-sub" }, isMktg ? "表現獎金" : "店長佣金", " ", money(calc2.total), " × ", Math.round(kpi.ratio * 100), "% 發放")), /* @__PURE__ */ React.createElement(SaveBtn, { onSave: save, label: `儲存 ${person.name} 的評核` }));
}
function MgrOwnerKpi({ month, mgrData, onSaved }) {
  const [unlocked, setUnlocked] = useState(false);
  const targets = mgrData.staffList.filter((s) => s.role === "manager" || s.role === "marketing");
  const [sel, setSel] = useState(targets[0] ? targets[0].id : null);
  if (!targets.length) return /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty", style: { marginTop: 20 } }, "未有需要管理層評核的員工");
  if (!unlocked) return /* @__PURE__ */ React.createElement(ManagerGate, { action: "verifyOwner", title: "管理層評核 · 需要管理層密碼", sub: "店長及內容與流量部 KPI 只可由管理層評核 · 請輸入管理層密碼", onUnlock: () => setUnlocked(true) });
  const person = targets.find((s) => s.id == sel) || targets[0];
  return /* @__PURE__ */ React.createElement(React.Fragment, null, targets.length > 1 && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-nav", style: { marginBottom: 12 } }, targets.map((t) => /* @__PURE__ */ React.createElement("button", { key: t.id, className: "pwd-mgr-navbtn" + (t.id == person.id ? " on" : ""), onClick: () => setSel(t.id) }, t.name))), /* @__PURE__ */ React.createElement(OwnerKpiEditor, { key: person.id, month, mgrData, person, onSaved }));
}
function OwnerDeptRevenue({ team }) {
  const rows = [
    { label: "酒店業績", val: team.hotelRevenue || 0 },
    { label: "學院業績", val: team.academyRevenue || 0 },
    { label: "基本美容", val: team.groomBasic || 0 },
    { label: "星級美容", val: team.groomStar || 0 },
    { label: "接送", val: team.pickup || 0 },
    { label: "套票", val: team.packageRevenue || 0 },
    { label: "其他", val: team.other || 0 }
  ];
  const total = rows.reduce((a, r) => a + r.val, 0);
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, team.month, " 各部門業績"), /* @__PURE__ */ React.createElement("div", { className: "pwd-ledger", style: { marginTop: 8 } }, rows.map((r) => /* @__PURE__ */ React.createElement("div", { key: r.label, className: "pwd-led-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-led-lbl" }, r.label), /* @__PURE__ */ React.createElement("span", { className: "pwd-led-val" }, money(r.val)))), /* @__PURE__ */ React.createElement("div", { className: "pwd-led-row total" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-led-lbl" }, "合計"), /* @__PURE__ */ React.createElement("span", { className: "pwd-led-val" }, money(total)))));
}
function OwnerCommissionTable({ mgrData }) {
  const team = mgrData.team;
  const poolStaff = mgrData.staffList.filter((s) => s.role !== "manager" && s.role !== "frontdesk" && s.role !== "owner" && s.role !== "marketing" && s.dept !== "academy");
  const teamForCalc = { ...team, acadWeightTotal: ACAD_WEIGHT_TOTAL, headcount: poolStaff.length || HEADCOUNT };
  const rows = mgrData.staffList.filter((s) => s.role !== "owner").map((s) => {
    const k = mgrData.allKpi[s.id] || { kpiFail: [], lateLeave: 0 };
    const att = mgrData.allAttendance && mgrData.allAttendance[s.id] != null ? mgrData.allAttendance[s.id] : 0;
    const sales = mgrData.allSales && mgrData.allSales[s.id] || {};
    const { kpi } = fullResult({ ...s, ...sales, attendance: att, kpiFail: k.kpiFail, lateLeave: k.lateLeave }, teamForCalc);
    const club = clubBonusFor(s, mgrData.allNoms, team.monthKey || "") * kpi.ratio;
    return { name: s.name, role: s.role, amt: kpi.actualTotal + club };
  }).sort((a, b) => b.amt - a.amt);
  const total = rows.reduce((a, r) => a + r.amt, 0);
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, team.month, " 員工佣金（預估，實際以月結為準）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-ledger", style: { marginTop: 8 } }, rows.map((r) => /* @__PURE__ */ React.createElement("div", { key: r.name, className: "pwd-led-row" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-led-lbl" }, r.name, r.role === "manager" ? " · 店長" : ""), /* @__PURE__ */ React.createElement("span", { className: "pwd-led-val" }, money(r.amt)))), /* @__PURE__ */ React.createElement("div", { className: "pwd-led-row total" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-led-lbl" }, "合計"), /* @__PURE__ */ React.createElement("span", { className: "pwd-led-val" }, money(total)))));
}
function NewTrialProgressCard({ p, isCurrentMonth }) {
  if (!p) return null;
  const left = Math.max(0, p.target - p.done - p.upcoming);
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "本月新生試堂進度"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-sub" }, "招生日＋平日試堂一併計 · 已取消不計")), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-earned" }, /* @__PURE__ */ React.createElement("b", null, p.done), " / ", p.target)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-next" }, "已上 ", /* @__PURE__ */ React.createElement("b", null, p.done), " 組 · 已預約未上 ", /* @__PURE__ */ React.createElement("b", null, p.upcoming), " 組", isCurrentMonth && /* @__PURE__ */ React.createElement(React.Fragment, null, " · 尚差 ", /* @__PURE__ */ React.createElement("b", null, left), " 組 · 剩 ", /* @__PURE__ */ React.createElement("b", null, p.daysLeft), " 日")), isCurrentMonth && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot" }, "上月同期：", p.prevSameDay, " 組"));
}
function OwnerTrialSummary({ slots, bookings, done }) {
  const upcoming = bookings || [];
  const doneList = done || [];
  const totalLeft = (slots || []).reduce((a, s) => a + s.remaining, 0);
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "試堂登記"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-sub" }, "唯讀摘要 · 登記/取消喺員工個人頁做")), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-earned" }, "未來仲有", /* @__PURE__ */ React.createElement("b", null, totalLeft))), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-list" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-club-list-lbl" }, "即將到來嘅試堂 (", upcoming.length, ")"), upcoming.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "暫時冇未來試堂登記。"), upcoming.map((b) => /* @__PURE__ */ React.createElement("div", { key: b.id, className: "pwd-tr-item" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-item-i" }, /* @__PURE__ */ React.createElement("b", null, b.dog, b.phone ? /* @__PURE__ */ React.createElement("span", { className: "pwd-club-nom-owner" }, " · ", b.phone) : null), /* @__PURE__ */ React.createElement("span", null, b.label))))), doneList.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-list" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-club-list-lbl" }, "最近完成嘅試堂 · 14 日內 (", doneList.length, ")"), doneList.map((d) => /* @__PURE__ */ React.createElement("div", { key: d.id, className: "pwd-tr-item" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-item-i" }, /* @__PURE__ */ React.createElement("b", null, d.dog, d.phone ? /* @__PURE__ */ React.createElement("span", { className: "pwd-club-nom-owner" }, " · ", d.phone) : null), /* @__PURE__ */ React.createElement("span", null, d.label))))));
}
function OwnerLongLeave({ mgrData }) {
  const nameOf = (id) => {
    const s = mgrData.staffList.find((x) => x.id == id);
    return s ? s.name : id;
  };
  const initOf = (id) => {
    const s = mgrData.staffList.find((x) => x.id == id);
    return s ? s.initial : "?";
  };
  const fmtD = (iso) => {
    const p = (iso || "").split("-");
    return p.length === 3 ? `${+p[1]}月${+p[2]}日` : iso;
  };
  const [reqs, setReqs] = useState(() => (mgrData.allLongLeave || []).map((r) => ({ ...r })));
  async function act(id, status) {
    const prev = reqs.find((r) => r.id === id);
    setReqs((rs) => rs.map((r) => r.id === id ? { ...r, status } : r));
    await pwWrite(
      "longLeaveApprove",
      { reqId: id, status },
      () => setReqs((rs) => rs.map((r) => r.id === id ? { ...r, status: prev ? prev.status : "pending" } : r))
    );
  }
  const pending = reqs.filter((r) => r.status === "pending");
  const done = reqs.filter((r) => r.status !== "pending");
  const overlapOf = (r) => reqs.filter((o) => o.id !== r.id && o.staffId != r.staffId && (o.status === "approved" || o.status === "pending") && !(o.start > r.end || o.end < r.start));
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "請假申請批核 (", pending.length, ")"), pending.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty", style: { marginTop: 12 } }, "沒有待批核的請假申請") : /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swaps" }, pending.map((r) => /* @__PURE__ */ React.createElement("div", { key: r.id, className: "pwd-mgr-swap" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-top" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-ava" }, initOf(r.staffId)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-info" }, /* @__PURE__ */ React.createElement("b", null, nameOf(r.staffId), " · ", r.type), /* @__PURE__ */ React.createElement("span", null, fmtD(r.start), " – ", fmtD(r.end), r.note ? " · " + r.note : ""))), overlapOf(r).length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-warn", style: { marginTop: 8, marginBottom: 8 } }, "⚠️ 同期已有請假：", overlapOf(r).map((o) => `${nameOf(o.staffId)} ${fmtD(o.start)}–${fmtD(o.end)}${o.status === "pending" ? "（待批核）" : ""}`).join("、")), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-acts" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-btn-reject", onClick: () => act(r.id, "rejected") }, "拒絕"), /* @__PURE__ */ React.createElement("button", { className: "pwd-btn-approve", onClick: () => act(r.id, "approved") }, "批准"))))), done.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swaps", style: { marginTop: 14 } }, done.map((r) => /* @__PURE__ */ React.createElement("div", { key: r.id, className: "pwd-mgr-swap done" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-ava" }, initOf(r.staffId)), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-swap-info" }, /* @__PURE__ */ React.createElement("b", null, nameOf(r.staffId), " · ", r.type), /* @__PURE__ */ React.createElement("span", null, fmtD(r.start), " – ", fmtD(r.end))), /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status " + r.status }, r.status === "approved" ? "已批准" : "已拒絕")))));
}
function OwnerKpiEntry({ month, mgrData, onPick }) {
  const targets = mgrData.staffList.filter((s) => s.role === "manager" || s.role === "marketing");
  if (!targets.length) return null;
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "KPI 評核 · 店長與內容及市場推廣專員"), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-nav" }, targets.map((t) => {
    const k0 = mgrData.allKpi[t.id] || { kpiFail: [], lateLeave: 0 };
    const att = mgrData.allAttendance && mgrData.allAttendance[t.id] != null ? mgrData.allAttendance[t.id] : 0;
    const items = buildScorecard(kpiRoleOf(t), k0.kpiFail);
    const { kpi } = fullResult(
      { ...t, attendance: att, kpiFail: k0.kpiFail, lateLeave: k0.lateLeave || 0 },
      mgrData.team,
      { scorecard: items, lateLeave: k0.lateLeave || 0 }
    );
    return /* @__PURE__ */ React.createElement("button", { key: t.id, className: "pwd-mgr-navbtn", onClick: () => onPick(t.id) }, t.name, " · ", scorecardTotal(items), " 分 · ", Math.round(kpi.ratio * 100), "%");
  })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot" }, "按員工進入評核。此兩個崗位的 KPI 只由管理層評核，員工管理頁看不到。"));
}
function OwnerOverview({ month, dash, mgrUnlocked, mgrData, onUnlock, onSaved, view = "perf" }) {
  const [evalId, setEvalId] = useState(null);
  if (!mgrUnlocked) return /* @__PURE__ */ React.createElement(ManagerGate, { action: "verifyOwner", title: "管理層頁面 · 需要管理層密碼", sub: "請輸入管理層密碼", onUnlock });
  if (!mgrData) return /* @__PURE__ */ React.createElement("div", { className: "pwd-loading", style: { minHeight: 200, background: "transparent" } }, /* @__PURE__ */ React.createElement("div", { className: "pwd-spinner" }), /* @__PURE__ */ React.createElement("div", { className: "pwd-loading-txt", style: { color: "var(--pw-ink-mute)" } }, "資料下載中，請稍候片刻"));
  const person = evalId != null ? mgrData.staffList.find((s) => s.id == evalId) : null;
  if (person) {
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-nav" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-navbtn on", onClick: () => setEvalId(null) }, "‹ 返回員工管理")), /* @__PURE__ */ React.createElement(OwnerKpiEditor, { key: person.id, month, mgrData, person, onSaved }), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgrgoal-foot", style: { marginTop: 10 } }, "儲存後返回總覽，數字會在下次載入管理數據時更新。"));
  }
  if (view === "staff") return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(OwnerKpiEntry, { month, mgrData, onPick: setEvalId }), /* @__PURE__ */ React.createElement(OwnerLongLeave, { mgrData }), /* @__PURE__ */ React.createElement(MgrLeave, { month, mgrData, roles: ["manager", "marketing"] }));
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(OwnerDeptRevenue, { team: mgrData.team }), /* @__PURE__ */ React.createElement(OwnerCommissionTable, { mgrData }), /* @__PURE__ */ React.createElement(NewTrialProgressCard, { p: dash.trialProgress, isCurrentMonth: month === currentMonth() }), /* @__PURE__ */ React.createElement(OwnerTrialSummary, { slots: dash.trialSlots, bookings: dash.trialBookings, done: dash.trialDone }));
}
const CLEAN_CHECKLISTS = {
  "酒店部": { icon: "🏨", hint: "於下午時段突擊檢查 · 不作預先通知", groups: [
    { name: "A. 房間", hint: "隨機抽查 3 間，優先抽查當日有狗隻入住之房間", items: [
      ["房間地面", "無毛髮、無污漬水漬"],
      ["房間玻璃", "無鼻印指印水印（濕布後乾布抹淨）"],
      ["房間排泄物", "房內無任何排泄物殘留"]
    ] },
    { name: "B. 天台", hint: "狗隻如廁區", items: [
      ["天台地面", "已沖洗，無排泄物殘留"],
      ["水喉", "使用後放置於盤內"]
    ] },
    { name: "C. 廚房／餐具", items: [
      ["食碗", "已清洗並疊放整齊，無殘渣油漬"],
      ["備餐位", "檯面乾淨，無隔夜食物"],
      ["雪櫃", "無存放過期食物"]
    ] },
    { name: "D. 公共位", items: [
      ["尿板", "已清洗，無尿垢、無異味"],
      ["水碗", "盛有清水，碗身無黏滑感、無殘渣"],
      ["器材用品", "使用後歸回原位，無散落"],
      ["活動區地面", "乾淨無毛髮、無水漬"],
      ["公眾地方地面", "𨋢口、樓梯等地面乾淨，無毛髮"],
      ["氣味", "無明顯異味"],
      ["垃圾", "已傾倒，無滿溢並已套袋"],
      ["拖地水", "已傾倒及更換，無過夜污水"]
    ] }
  ] },
  "學院部": { icon: "🎓", hint: "於晚間下課後時段突擊檢查 · 不作預先通知", groups: [
    { name: "A. 課室", items: [
      ["課室地面", "無毛髮、無尿漬水漬"],
      ["課室氣味", "課室中央停留 5 秒，無明顯異味"]
    ] },
    { name: "B. 教具", hint: "隨機抽查 3 件，以狗隻會以口接觸者為優先", items: [
      ["教具衛生", "無食物殘渣、無異味、無黏漬"],
      ["物資收納", "所有物資根據標籤收納妥當"],
      ["教具水碗", "盛有清水，碗身無黏滑感、無殘渣"]
    ] },
    { name: "C. 休息區", hint: "包括休息房間，標準與酒店部相同", items: [
      ["休息區地面", "無毛髮、無污漬水漬"],
      ["休息區玻璃", "無鼻印指印水印"],
      ["休息區排泄物", "無任何排泄物殘留"]
    ] },
    { name: "D. 設備", items: [
      ["圍欄／分隔板", "穩固無鬆動，表面乾淨無污跡"],
      ["16樓雪櫃", "內外乾淨，無存放過期食物"]
    ] },
    { name: "E. 學校門口", items: [
      // [2026-09-06 老闆定] 唔查「無垃圾」——晚間垃圾會暫放防煙門側等收，屬正常運作
      ["學校門口", "地面無毛髮毛球"]
    ] }
  ] }
};
function MgrCleanCheck() {
  const [dept, setDept] = useState("酒店部");
  const [marks, setMarks] = useState({});
  const [inspector, setInspector] = useState("");
  const [onDuty, setOnDuty] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [records, setRecords] = useState(null);
  const [openId, setOpenId] = useState(null);
  async function loadRecords() {
    try {
      const r = await pwApi("cleanCheckList");
      if (r.ok) setRecords(r.items);
    } catch (e) {
    }
  }
  useEffect(() => {
    loadRecords();
  }, []);
  const conf = CLEAN_CHECKLISTS[dept];
  const allItems = conf.groups.flatMap((gr) => gr.items.map((it) => it[0]));
  const filled = allItems.filter((k) => marks[k]).length;
  const failCount = allItems.filter((k) => marks[k] === "✗").length;
  const isFail = failCount > 3;
  const allFilled = filled === allItems.length;
  function setMark(k, v) {
    setSavedMsg("");
    setMarks((m) => ({ ...m, [k]: m[k] === v ? "" : v }));
  }
  function switchDept(d) {
    if (d === dept) return;
    if (filled > 0 && !window.confirm("切換部門將清除未提交之選項，確定？")) return;
    setDept(d);
    setMarks({});
    setSavedMsg("");
  }
  async function submit() {
    if (!inspector.trim()) {
      window.alert("請輸入檢查人");
      return;
    }
    if (!allFilled) {
      window.alert("尚有 " + (allItems.length - filled) + " 項未填");
      return;
    }
    const payload = {};
    allItems.forEach((k) => {
      payload[k] = marks[k];
    });
    setSaving(true);
    const ok = await pwWrite("cleanCheckSave", {
      dept,
      inspector: inspector.trim(),
      onDuty: onDuty.trim(),
      items: JSON.stringify(payload),
      note: note.trim()
    });
    setSaving(false);
    if (ok) {
      setSavedMsg("✓ 已記錄：" + dept + " " + (isFail ? "不合格" : "合格") + "（✗ " + failCount + " 項）" + (failCount > 0 ? " · 所有 ✗ 項目須於 24 小時內改善並拍照回報" : ""));
      setMarks({});
      setNote("");
      loadRecords();
    }
  }
  const curMonth = currentMonth();
  const monthRecs = (records || []).filter((r) => String(r.time).slice(0, 7) === curMonth);
  const failThisMonth = (d) => monthRecs.filter((r) => r.dept === d && r.result === "不合格").length;
  const mondayStr = cleanCheckMondayStr();
  const weekMissing = records === null ? [] : ["酒店部", "學院部"].filter((d) => !records.some((r) => r.dept === d && String(r.time).slice(0, 10) >= mondayStr));
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "🧹 清潔突擊檢查"), records !== null && (weekMissing.length > 0 ? /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-week warn" }, "⚠️ 本週尚未檢查：", weekMissing.join("、"), "（每部門每星期至少一次）") : /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-week done" }, "✓ 本週兩部門已完成檢查")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", gap: 8, marginTop: 12 } }, ["酒店部", "學院部"].map((d) => /* @__PURE__ */ React.createElement("button", { key: d, className: "pwd-cc-deptbtn" + (dept === d ? " on" : ""), onClick: () => switchDept(d) }, CLEAN_CHECKLISTS[d].icon, " ", d))), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("span", { className: "pwd-cc-std" }, conf.hint, " · ✗ 超過 3 項即為不合格")), conf.groups.map((gr) => /* @__PURE__ */ React.createElement("div", { key: gr.name, className: "pwd-cc-group" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-grouphead" }, gr.name, gr.hint && /* @__PURE__ */ React.createElement("span", { className: "pwd-cc-grouphint" }, gr.hint)), gr.items.map(([k, std]) => /* @__PURE__ */ React.createElement("div", { key: k, className: "pwd-cc-item" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-label" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-name" }, k), /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-std" }, std)), /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-marks" }, /* @__PURE__ */ React.createElement("button", { className: "pwd-cc-markbtn" + (marks[k] === "✓" ? " ok" : ""), onClick: () => setMark(k, "✓") }, "✓"), /* @__PURE__ */ React.createElement("button", { className: "pwd-cc-markbtn" + (marks[k] === "✗" ? " bad" : ""), onClick: () => setMark(k, "✗") }, "✗"), /* @__PURE__ */ React.createElement("button", { className: "pwd-cc-markbtn" + (marks[k] === "N/A" ? " na" : ""), onClick: () => setMark(k, "N/A") }, "N/A")))))), /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-summary" + (isFail ? " fail" : " pass") }, /* @__PURE__ */ React.createElement("span", null, "已填 ", filled, "/", allItems.length, " · ✗ ", failCount, " 項"), /* @__PURE__ */ React.createElement("span", null, allFilled ? isFail ? "不合格" : "合格" : "未完成")), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 14 } }, /* @__PURE__ */ React.createElement("label", null, "檢查人 ", /* @__PURE__ */ React.createElement("b", null, "*")), /* @__PURE__ */ React.createElement("input", { className: "pwd-input", type: "text", autoComplete: "off", placeholder: "請輸入檢查人姓名", value: inspector, onChange: (e) => setInspector(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("label", null, "當值員工／導師"), /* @__PURE__ */ React.createElement("input", { className: "pwd-input", type: "text", autoComplete: "off", placeholder: "當日負責清潔之員工", value: onDuty, onChange: (e) => setOnDuty(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-field", style: { marginTop: 12 } }, /* @__PURE__ */ React.createElement("label", null, "備註（不達標詳情／改善期限）"), /* @__PURE__ */ React.createElement("input", { className: "pwd-input", type: "text", autoComplete: "off", placeholder: "選填", value: note, onChange: (e) => setNote(e.target.value) })), /* @__PURE__ */ React.createElement("div", { style: { marginTop: 14 } }, savedMsg && /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-saved", style: { marginBottom: 8 } }, savedMsg), /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-savebtn", disabled: saving, onClick: submit }, saving ? "提交中…" : "提交檢查記錄"))), /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block", style: { marginTop: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "📋 檢查記錄"), /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-std", style: { marginTop: 8 } }, "本月不合格：🏨 ", failThisMonth("酒店部"), " 次 · 🎓 ", failThisMonth("學院部"), " 次（KPI 目標：每部門 ≤ 1）· 點擊記錄可查看逐項結果"), records === null && /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-std", style: { marginTop: 10 } }, "資料下載中，請稍候片刻"), records !== null && records.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-std", style: { marginTop: 10 } }, "暫無記錄"), (records || []).map((r) => /* @__PURE__ */ React.createElement(React.Fragment, { key: r.id }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-rec", onClick: () => setOpenId(openId === r.id ? null : r.id) }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-recmain" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-name" }, r.dept, " · ", String(r.time).slice(0, 16).replace("T", " ")), /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-std" }, "檢查人 ", r.inspector, r.onDuty ? " · 當值 " + r.onDuty : "", r.failItems ? " · ✗：" + r.failItems : "")), /* @__PURE__ */ React.createElement("span", { className: "pwd-cc-rectag" + (r.result === "不合格" ? " fail" : " pass") }, r.result, r.failCount > 0 ? " ✗" + r.failCount : "")), openId === r.id && /* @__PURE__ */ React.createElement(CleanCheckMarks, { marks: r.marks })))));
}
function cleanCheckMondayStr() {
  const d = /* @__PURE__ */ new Date();
  const mon = new Date(d.getTime() - (d.getDay() + 6) % 7 * 864e5);
  return mon.getFullYear() + "-" + String(mon.getMonth() + 1).padStart(2, "0") + "-" + String(mon.getDate()).padStart(2, "0");
}
function CleanCheckMarks({ marks }) {
  const keys = Object.keys(marks || {});
  if (!keys.length) return /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-detail" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-std" }, "此記錄無逐項資料"));
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-detail" }, keys.map((k) => /* @__PURE__ */ React.createElement("div", { key: k, className: "pwd-cc-drow" }, /* @__PURE__ */ React.createElement("span", null, k), /* @__PURE__ */ React.createElement("span", { className: marks[k] === "✓" ? "m-ok" : marks[k] === "✗" ? "m-bad" : "m-na" }, marks[k]))));
}
function MgrCleanReminder() {
  const [missing, setMissing] = useState(null);
  useEffect(() => {
    pwApi("cleanCheckList").then((r) => {
      if (!r.ok) return;
      const mon = cleanCheckMondayStr();
      setMissing(["酒店部", "學院部"].filter((d) => !r.items.some((x) => x.dept === d && String(x.time).slice(0, 10) >= mon)));
    }).catch(() => {
    });
  }, []);
  if (!missing || missing.length === 0) return null;
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-week warn" }, "⚠️ 本週尚未進行清潔突擊檢查：", missing.join("、"), "（每部門每星期至少一次）· 請到「清潔檢查」分頁完成");
}
function CleanCheckSummary() {
  const [records, setRecords] = useState(null);
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    pwApi("cleanCheckList").then((r) => {
      if (r.ok) setRecords(r.items);
    }).catch(() => {
    });
  }, []);
  if (!records || records.length === 0) return null;
  const curMonth = currentMonth();
  const monthRecs = records.filter((r) => String(r.time).slice(0, 7) === curMonth);
  const failOf = (d) => monthRecs.filter((r) => r.dept === d && r.result === "不合格").length;
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "🧹 清潔突擊檢查 · 部門結果"), /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-std" }, "本月不合格：🏨 酒店部 ", failOf("酒店部"), " 次 · 🎓 學院部 ", failOf("學院部"), " 次（KPI 目標：每部門 ≤ 1）· 點擊記錄可查看逐項結果"), records.slice(0, 5).map((r) => /* @__PURE__ */ React.createElement(React.Fragment, { key: r.id }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-rec", onClick: () => setOpenId(openId === r.id ? null : r.id) }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-recmain" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-name" }, r.dept, " · ", String(r.time).slice(0, 16).replace("T", " ")), r.failItems && /* @__PURE__ */ React.createElement("div", { className: "pwd-cc-std" }, "✗：", r.failItems, "（須於 24 小時內改善）")), /* @__PURE__ */ React.createElement("span", { className: "pwd-cc-rectag" + (r.result === "不合格" ? " fail" : " pass") }, r.result, r.failCount > 0 ? " ✗" + r.failCount : "")), openId === r.id && /* @__PURE__ */ React.createElement(CleanCheckMarks, { marks: r.marks }))));
}
const TUITION_LOW = 1e3, TUITION_HIGH = 15e3;
const TUITION_COMM_TEXT = { seller: "個人銷售佣金（歸銷售導師）", none: "不設銷售佣金", pool: "入導師佣金池", club: "按會籍提名計算（入會獎金及續會分成）" };
function tuitionDayDiff(a, b) {
  return Math.round((/* @__PURE__ */ new Date(b + "T00:00:00") - /* @__PURE__ */ new Date(a + "T00:00:00")) / 864e5);
}
function tuitionCatsAt(sel, date) {
  if (!sel || !sel.cats) return [];
  const td = sel.trialDate || "";
  const gap = td ? tuitionDayDiff(td, date) : null;
  return sel.cats.map((c) => {
    if (c.key !== "S1_TRIAL_NOW" && c.key !== "S1_TRIAL_48") return c;
    const inWin = td && (c.key === "S1_TRIAL_NOW" ? gap === 0 : gap >= 0 && gap <= 2);
    const ok = !sel.hasS1 && !sel.hasS2 && !!inWin;
    const why = sel.hasS1 || sel.hasS2 ? "已有學期記錄" : !td ? "沒有試堂記錄" : c.key === "S1_TRIAL_NOW" ? "須於試堂當日即場報名（試堂日 " + td + "）" : "已超過試堂後 48 小時（試堂日 " + td + "）";
    return Object.assign({}, c, { ok, why: ok ? "" : why });
  });
}
function MgrTuition() {
  const [list, setList] = useState(null);
  const [types, setTypes] = useState({});
  const [pays, setPays] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const [type, setType] = useState("");
  const [amount, setAmount] = useState("");
  const [pay, setPay] = useState("");
  const [seller, setSeller] = useState("");
  const [date, setDate] = useState((/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [hist, setHist] = useState(null);
  const [welcome, setWelcome] = useState(null);
  async function load() {
    try {
      const r = await pwApi("tuitionStudents");
      if (r.ok) {
        setList(r.items);
        setTypes(r.types || {});
        setPays(r.pays || []);
        setSellers(r.sellers || []);
      } else setErr(r.error || "學生名單載入失敗");
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e));
    }
  }
  useEffect(() => {
    load();
  }, []);
  const qq = q.trim().toLowerCase();
  const hits = !list || !qq ? [] : list.filter(
    (s) => s.dog.toLowerCase().indexOf(qq) >= 0 || s.owner.toLowerCase().indexOf(qq) >= 0 || s.phone.replace(/\D/g, "").indexOf(qq.replace(/\D/g, "") || "§") >= 0
  ).slice(0, 8);
  const cats = tuitionCatsAt(sel, date);
  const cat = cats.filter((c) => c.key === type)[0] || null;
  const amt = Number(amount);
  const needSeller = !!(cat && cat.comm === "seller");
  const canSubmit = sel && cat && cat.ok && amt > 0 && pay && (!needSeller || seller) && !busy;
  function chooseType(c) {
    if (!c || !c.ok) return;
    setType(c.key);
    setAmount(c.price > 0 ? String(c.price) : "");
    if (c.comm !== "seller") setSeller("");
  }
  useEffect(() => {
    if (!sel || !type) return;
    const cs = tuitionCatsAt(sel, date);
    const cur = cs.filter((c) => c.key === type)[0];
    if (cur && !cur.ok) {
      const f = cs.filter((c) => c.ok)[0];
      if (f) chooseType(f);
      else setType("");
    }
  }, [date]);
  async function loadHist(s) {
    setHist(null);
    try {
      const r = await pwApi("tuitionHistory", { phone: s.phone, dog: s.dog });
      setHist(r && r.ok ? r.items : []);
    } catch (e) {
      setHist([]);
    }
  }
  function pick(s) {
    setSel(s);
    setQ("");
    setMsg("");
    setErr("");
    setWelcome(null);
    setSeller("");
    loadHist(s);
    const cs = tuitionCatsAt(s, date);
    const sug = cs.filter((c) => c.key === s.suggest && c.ok)[0] || cs.filter((c) => c.ok)[0];
    if (sug) {
      setType(sug.key);
      setAmount(sug.price > 0 ? String(sug.price) : "");
    } else {
      setType("");
      setAmount("");
    }
  }
  function reset() {
    setSel(null);
    setType("");
    setAmount("");
    setPay("");
    setSeller("");
    setHist(null);
  }
  async function copyWelcome(w) {
    const text = "您好！" + w.dog + "的「學院學生專屬頁」已經開通了 🎓\n\n👉 " + w.url + "\n\n這是您的專屬私人連結 🔗，打開後可以看到：\n🪪 狗狗證：班別、社交分級、學期有效期\n🎖️ 校褸披肩：日後在課堂及活動取得的勳章，會在這裏一枚一枚亮起\n📅 已預約的課堂及出席進度\n\n🗓️ 課堂日曆已經出爐，現在就可以預約！校內通告亦會公布學校舉辦的不同活動，歡迎踴躍參加 ✨\n\n📲 以後預約課堂，在專屬頁按「預約課堂」即可；有任何疑問，亦可以直接按「聯絡導師」WhatsApp 我們。\n📷 還可以在狗狗證上載靚相！\n\n兩個小提示：\n1️⃣ 第一次打開需要等幾秒載入，屬正常情況\n2️⃣ 建議「加入主畫面」，之後一按即開，毋須登入\n\n📱 加入主畫面方法：\niOS：用 Safari 打開連結 → 按底部「分享」⬆️ →「加入主畫面」\nAndroid：用 Chrome 打開連結 → 按右上角「⋮」→「加到主畫面」\n\n如果在 WhatsApp 內直接打開了，請先按右上角，選「用 Safari／Chrome 開啟」，再按上面步驟操作 💛";
    try {
      await navigator.clipboard.writeText(text);
      setWelcome(Object.assign({}, w, { copied: true }));
    } catch (e) {
      window.prompt("請長按複製以下訊息：", text);
    }
  }
  async function cancelTuition(h) {
    const label = h.svc.replace("學院學期費", "");
    if (!window.confirm("確定取消 " + sel.dog + " 的 " + h.date + " " + label + " 續報（$" + Number(h.amount).toLocaleString() + "，套票）？\n\n系統會：退回套票 $" + Number(h.amount).toLocaleString() + "、扣返續報加的堂數、有效期還原至上一期。\n此操作不可復原。")) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const r = await pwApi("tuitionCancel", { row: h.row, phone: sel.phone, dog: sel.dog });
      if (!r || r.ok === false) setErr(r && r.error || "取消失敗");
      else {
        setMsg("✓ 已取消續報：" + sel.dog + " 套票退回 $" + Number(r.refund).toLocaleString() + "，" + r.level + " 扣返 " + r.lessons + " 堂。" + (r.expiry || ""));
        reset();
        load();
      }
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e) + "。請先查核收入記錄，切勿重複取消。");
    }
    setBusy(false);
  }
  async function submit(force) {
    if (!canSubmit) return;
    if (!force && (amt < TUITION_LOW || amt > TUITION_HIGH) && !window.confirm("金額 $" + amt.toLocaleString() + (amt < TUITION_LOW ? " 低於 $" + TUITION_LOW.toLocaleString() : " 高於 $" + TUITION_HIGH.toLocaleString()) + "，請確認金額無誤。")) return;
    setBusy(true);
    setMsg("");
    setErr("");
    setWelcome(null);
    try {
      const r = await pwApi("tuitionSave", { phone: sel.phone, dog: sel.dog, type, amount: amt, pay, date, seller: needSeller ? seller : "", force: force ? "1" : "" });
      if (r && r.ok === false && r.dup) {
        setBusy(false);
        if (window.confirm(r.error)) return submit(true);
        return;
      }
      if (!r || r.ok === false) {
        setErr(r && r.error || "儲存失敗（未寫入）");
      } else if (!r.synced) {
        setErr(r.warn + (r.kpiNote ? "\n" + r.kpiNote : ""));
        reset();
        load();
      } else {
        setMsg("✓ 已記錄：" + sel.dog + " " + (types[type] || type) + " $" + amt.toLocaleString() + "（" + pay + "）。堂數及有效期已自動更新。" + (r.kpiNote ? "\n佣金：" + r.kpiNote : "") + (r.studentErr ? "\n⚠️ 學生專屬頁連結未能產生（" + r.studentErr + "），請通知管理層。" : ""));
        if (r.studentNew && r.studentUrl) setWelcome({ dog: sel.dog, url: r.studentUrl, copied: false });
        reset();
        load();
      }
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e) + "。請先於收入記錄查核是否已寫入，切勿立即重新輸入。");
    }
    setBusy(false);
  }
  const blocked = cats.filter((c) => !c.ok && c.comm !== "club");
  const catBtn = (c) => /* @__PURE__ */ React.createElement("button", { key: c.key, className: "pwd-tuit-cat" + (type === c.key ? " on" : "") + (c.ok ? "" : " off"), disabled: !c.ok, onClick: () => chooseType(c) }, /* @__PURE__ */ React.createElement("b", null, c.label), /* @__PURE__ */ React.createElement("span", null, c.comm === "club" ? (c.lessons === "無限" ? "無限堂" : "每月 " + c.lessons + " 堂") + " · $" + Number(c.price).toLocaleString() + "/月" : c.lessons + " 堂 · " + (c.price > 0 ? "$" + Number(c.price).toLocaleString() : "跟原價")));
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "💰 學費收入"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "選擇學生 → 選擇報名類別或月費 → 確認實收金額 → 選擇付款方式（如需要，選擇銷售導師）。系統將自動寫入收入記錄、增加堂數、計算有效期及佣金歸屬，毋須另行人手輸入。"), err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-danger)", whiteSpace: "pre-line" } }, err), msg && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)", whiteSpace: "pre-line" } }, msg), welcome && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, "🎓 ", welcome.dog, " 是新生，專屬頁已開通。請今晚將歡迎訊息 WhatsApp 給家長：", " ", /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", onClick: () => copyWelcome(welcome) }, welcome.copied ? "✓ 已複製" : "📋 複製歡迎訊息")), list === null && !err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "學生名單載入中…"), !sel && list !== null && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", style: { width: "100%", marginTop: 10 }, placeholder: "搜尋狗名／家長／電話", value: q, onChange: (e) => setQ(e.target.value) }), hits.map((s) => /* @__PURE__ */ React.createElement("button", { key: s.phone + s.dog, className: "pwd-mgr-navbtn", style: { display: "block", width: "100%", textAlign: "left", marginTop: 6 }, onClick: () => pick(s) }, /* @__PURE__ */ React.createElement("b", null, s.dog), " · ", s.owner, " · ", s.phone)), qq && hits.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "找不到相關記錄。新生須先建立客戶資料，方可輸入學費。")), sel && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("b", null, sel.dog), "（", sel.owner, " · ", sel.phone, "）", /* @__PURE__ */ React.createElement("br", null), "S1 尚餘 ", sel.s1Left, "／", sel.s1Total, " 堂", sel.expiry ? " · 到期 " + sel.expiry : "", sel.s2Total > 0 ? " · S2 尚餘 " + sel.s2Left + "／" + sel.s2Total : "", /* @__PURE__ */ React.createElement("br", null), "上一次學費：", sel.last ? sel.last.date + " " + sel.last.svc + " $" + Number(sel.last.amount).toLocaleString() : "沒有記錄", /* @__PURE__ */ React.createElement("br", null), "試堂：", sel.trialDate || "沒有記錄", " ", /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-lock", onClick: reset }, "更換學生")), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-sub", style: { marginTop: 6 } }, "學期（系統已按記錄預選）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tuit-cats" }, cats.filter((c) => c.comm !== "club").map(catBtn)), sel.oldClub ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-sub" }, "月費 · 舊版（舊會員）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tuit-cats" }, cats.filter((c) => c.group === "clubOld").map(catBtn))) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-sub" }, "月費 · 新版（2026 年 11 月起）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tuit-cats" }, cats.filter((c) => c.group === "club").map(catBtn))), blocked.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-sub", style: { whiteSpace: "pre-line" } }, "以下灰色選項不適用：\n" + blocked.map((c) => "· " + c.label + "：" + c.why).join("\n")), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", type: "number", inputMode: "decimal", placeholder: "實收金額 $", value: amount, onChange: (e) => setAmount(e.target.value) }), /* @__PURE__ */ React.createElement("select", { className: "pwd-monthsel", value: pay, onChange: (e) => setPay(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "付款方式"), pays.map((x) => /* @__PURE__ */ React.createElement("option", { key: x, value: x }, x)))), cat && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-sub" }, cat.key === "S1_TRIAL_NOW" || cat.key === "S1_TRIAL_48" ? "已自動填入（$5,599 扣減試堂費 $499），可修改。" : cat.key === "S12_RENEW" ? sel.s1Orig > 0 ? "已自動填入 S1 原價（" + sel.s1OrigDate + " $" + Number(sel.s1Orig).toLocaleString() + "）＋ S2 $5,599，可修改。" : "找不到第一次報讀 S1 金額，請人手輸入（S1 原價＋S2 $5,599）。" : cat.key === "S1_RENEW" ? sel.s1Orig > 0 ? "已自動填入首次報讀的原價（" + sel.s1OrigDate + " $" + Number(sel.s1Orig).toLocaleString() + "），可修改。" : "找不到第一次報讀金額，請人手輸入原價。" : cat.comm === "club" ? "已按月費級別自動填入，可修改。月費毋須選擇銷售導師，佣金按會籍提名計算。" : "已按類別自動填入，可修改。"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row" }, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", type: "date", value: date, onChange: (e) => setDate(e.target.value) }), /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, "繳費日期")), needSeller && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row" }, /* @__PURE__ */ React.createElement("select", { className: "pwd-monthsel", value: seller, onChange: (e) => setSeller(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "銷售導師（必填）"), sellers.map((x) => /* @__PURE__ */ React.createElement("option", { key: x.id, value: x.id }, x.name)))), amt > 0 && (amt < TUITION_LOW || amt > TUITION_HIGH) && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-danger)" } }, "⚠️ 金額 $", amt.toLocaleString(), " 與一般收費差距較大，請再次核對"), cat && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, /* @__PURE__ */ React.createElement("b", null, "將寫入："), cat.svc, " $", amt > 0 ? amt.toLocaleString() : "—", /* @__PURE__ */ React.createElement("br", null), cat.comm === "club" ? (cat.lessons === "無限" ? "每月無限堂" : "每月 " + cat.lessons + " 堂") + "（會員配額由店長開會員時設定）" : cat.key === "S12_NEW" ? "S1 +10 堂（含送 1 堂）、S2 +4 堂 · 有效期由第一堂起計 3 個月" : cat.key === "S12_RENEW" ? "S1 尚餘 +9 堂（續報，新一期有效期自動計）、S2 尚餘 +4 堂（升讀）" : (cat.svc.indexOf("S2") >= 0 ? "S2" : "S1") + " 尚餘 +" + cat.lessons + " 堂 · 有效期由第一堂起計 3 個月", /* @__PURE__ */ React.createElement("br", null), "佣金：", TUITION_COMM_TEXT[cat.comm]), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, cat ? cat.svc : "請選擇報名類別"), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", disabled: !canSubmit, onClick: () => submit(false) }, busy ? "處理中…" : "確認記錄")), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 14 } }, /* @__PURE__ */ React.createElement("b", null, "學費記錄"), "：只限以套票付款的續報可以取消（退回套票）；其他付款方式不設退款，如有特殊情況交管理層。"), hist === null && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "載入中…"), hist && hist.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "沒有學費記錄"), hist && hist.map((h) => /* @__PURE__ */ React.createElement("div", { key: h.row, className: "pwd-tr-row", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, h.date, " ", h.svc.replace("學院學期費", ""), " $", Number(h.amount).toLocaleString(), "（", h.pay, "）"), h.canCancel ? /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-lock", disabled: busy, onClick: () => cancelTuition(h) }, "取消續報") : /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, h.reason)))));
}
const UNIFORM_SIZES = ["S", "M", "L", "XL", "特大"];
function MgrUniform() {
  const [list, setList] = useState(null);
  const [pays, setPays] = useState([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const [size, setSize] = useState("");
  const [pay, setPay] = useState("");
  const [date, setDate] = useState((/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  async function load() {
    try {
      const r = await pwApi("tuitionStudents");
      if (r.ok) {
        setList(r.items);
        setPays(r.pays || []);
      } else setErr(r.error || "學生名單載入失敗");
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e));
    }
  }
  useEffect(() => {
    load();
  }, []);
  const qq = q.trim().toLowerCase();
  const hits = !list || !qq ? [] : list.filter(
    (s) => s.dog.toLowerCase().indexOf(qq) >= 0 || s.owner.toLowerCase().indexOf(qq) >= 0 || s.phone.replace(/\D/g, "").indexOf(qq.replace(/\D/g, "") || "§") >= 0
  ).slice(0, 8);
  const canSubmit = sel && size && pay && !busy;
  function pick(s) {
    setSel(s);
    setQ("");
    setMsg("");
    setErr("");
  }
  function reset() {
    setSel(null);
    setSize("");
    setPay("");
  }
  async function submit(force) {
    if (!canSubmit) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const r = await pwApi("uniformSave", { phone: sel.phone, dog: sel.dog, size, pay, date, force: force ? "1" : "" });
      if (r && r.ok === false && r.dup) {
        setBusy(false);
        if (window.confirm(r.error)) return submit(true);
        return;
      }
      if (!r || r.ok === false) setErr(r && r.error || "儲存失敗（未寫入）");
      else if (!r.synced) {
        setErr(r.warn);
        reset();
      } else {
        setMsg("✓ 已記錄：" + sel.dog + " 校服 " + size + " 碼 $380（" + pay + "）。");
        reset();
      }
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e) + "。請先於收入記錄查核是否已寫入，切勿立即重新輸入。");
    }
    setBusy(false);
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "👔 校服收入"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "每套 $380（校服連校褸，附名牌）。選擇學生 → 選擇尺碼 → 選擇付款方式。學費請於上方「學費收入」另行輸入，不可合併。"), err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-danger)" } }, err), msg && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, msg), list === null && !err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "學生名單載入中…"), !sel && list !== null && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", style: { width: "100%", marginTop: 10 }, placeholder: "搜尋狗名／家長／電話", value: q, onChange: (e) => setQ(e.target.value) }), hits.map((s) => /* @__PURE__ */ React.createElement("button", { key: s.phone + s.dog, className: "pwd-mgr-navbtn", style: { display: "block", width: "100%", textAlign: "left", marginTop: 6 }, onClick: () => pick(s) }, /* @__PURE__ */ React.createElement("b", null, s.dog), " · ", s.owner, " · ", s.phone)), qq && hits.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "找不到相關記錄。新生須先建立客戶資料。")), sel && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("b", null, sel.dog), "（", sel.owner, " · ", sel.phone, "）", " ", /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-lock", onClick: reset }, "更換學生")), /* @__PURE__ */ React.createElement("div", { className: "pwd-view-toggle", style: { marginTop: 10 } }, UNIFORM_SIZES.map((k) => /* @__PURE__ */ React.createElement("button", { key: k, className: size === k ? "on" : "", onClick: () => setSize(k) }, k))), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("select", { className: "pwd-monthsel", value: pay, onChange: (e) => setPay(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "付款方式"), pays.map((x) => /* @__PURE__ */ React.createElement("option", { key: x, value: x }, x))), /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", type: "date", value: date, onChange: (e) => setDate(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, size ? "校服 " + size + " 碼 · $380" : "請選擇尺碼"), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", disabled: !canSubmit, onClick: () => submit(false) }, busy ? "處理中…" : "確認記錄"))));
}
const SVC_INCOME_TYPES = ["基本美容", "星級美容", "接送服務", "星級美容（單剪指甲）"];
const SVC_NAIL = "星級美容（單剪指甲）";
const SVC_INCOME_PAYS = ["轉賬", "信用卡", "現金", "套票"];
function MgrProxyBooking({ staffName }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [link, setLink] = useState("");
  async function open() {
    setErr("");
    setMsg("");
    setLink("");
    const w = window.open("", "_blank");
    setBusy(true);
    try {
      const r = await pwApi("staffBookingLink", { staff: staffName || "" });
      if (!r || !r.ok) {
        if (w) w.close();
        const raw = r && r.error || "未能開啟代客預約";
        setErr(/未授權/.test(raw) ? "授權過期：請撳「🔒 鎖定」後重新輸入管理密碼，再試一次。" : raw);
        return;
      }
      setLink(r.url);
      if (w) {
        w.location.href = r.url;
        setMsg("已於新分頁開啟代客預約頁（" + (r.ttlMin || 30) + " 分鐘內有效）。");
      } else setMsg("瀏覽器擋咗彈出視窗，請撳下面連結開啟（" + (r.ttlMin || 30) + " 分鐘內有效）。");
    } catch (e) {
      if (w) w.close();
      setErr("網絡錯誤：" + (e.message || e));
    } finally {
      setBusy(false);
    }
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "🏨 代客預約（酒店）"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "店長可代家長預約酒店，例如年長家長、VIP 客戶，或家長以 WhatsApp 交代要求時。開啟後於預約頁輸入家長電話，毋須家長驗證碼即可帶出資料。", /* @__PURE__ */ React.createElement("b", null, "電郵須保留客戶記錄上的電郵"), "（家長要更改電郵，交管理層處理）；條款及緊急授權書須先向家長讀出並取得同意才可剔選。 預約會記錄由你代預約，其後按平常流程收款及確認。", /* @__PURE__ */ React.createElement("b", null, "不可將連結轉發給任何人。")), err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-danger)" } }, err), msg && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, msg), link && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, /* @__PURE__ */ React.createElement("a", { href: link, target: "_blank", rel: "noopener" }, "開啟代客預約頁")), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", style: { marginTop: 10 }, disabled: busy, onClick: open }, busy ? "開啟中…" : "開始代客預約"));
}
function MgrServiceIncome() {
  const [list, setList] = useState(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const [svc, setSvc] = useState("");
  const [amount, setAmount] = useState("");
  const [pay, setPay] = useState("");
  const [date, setDate] = useState((/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  async function load() {
    try {
      const r = await pwApi("packageCustomers");
      if (r.ok) setList(r.items);
      else setErr(r.error || "客戶名單載入失敗");
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e));
    }
  }
  useEffect(() => {
    load();
  }, []);
  const qq = q.trim().toLowerCase();
  const hits = !list || !qq ? [] : list.filter(
    (s) => s.dog.toLowerCase().indexOf(qq) >= 0 || s.owner.toLowerCase().indexOf(qq) >= 0 || s.phone.replace(/\D/g, "").indexOf(qq.replace(/\D/g, "") || "§") >= 0
  ).slice(0, 8);
  const amt = Number(amount);
  const canSubmit = sel && svc && amt > 0 && pay && !busy;
  function pick(s) {
    setSel(s);
    setQ("");
    setMsg("");
    setErr("");
  }
  function reset() {
    setSel(null);
    setSvc("");
    setAmount("");
    setPay("");
  }
  async function submit(force) {
    if (!canSubmit) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const r = await pwApi("serviceIncomeSave", { phone: sel.phone, dog: sel.dog, svc, amount: String(amt), pay, date, force: force ? "1" : "" });
      if (r && r.ok === false && r.dup) {
        setBusy(false);
        if (window.confirm(r.error)) return submit(true);
        return;
      }
      if (!r || r.ok === false) setErr(r && r.error || "儲存失敗（未寫入）");
      else if (!r.synced) {
        setErr(r.warn);
        reset();
      } else {
        setMsg("✓ 已記錄：" + sel.dog + " " + svc + " $" + amt + "（" + pay + "）。");
        reset();
      }
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e) + "。請先於收入記錄查核是否已寫入，切勿立即重新輸入。");
    }
    setBusy(false);
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "✂️ 美容／接送收入"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "只輸入未經網上預約的美容或接送。網上預約已包括的美容／接送費用已計入預約，請勿重複輸入。"), err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-danger)" } }, err), msg && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, msg), list === null && !err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "客戶名單載入中…"), !sel && list !== null && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", style: { width: "100%", marginTop: 10 }, placeholder: "搜尋狗名／家長／電話", value: q, onChange: (e) => setQ(e.target.value) }), hits.map((s) => /* @__PURE__ */ React.createElement("button", { key: s.phone + s.dog, className: "pwd-mgr-navbtn", style: { display: "block", width: "100%", textAlign: "left", marginTop: 6 }, onClick: () => pick(s) }, /* @__PURE__ */ React.createElement("b", null, s.dog), " · ", s.owner, " · ", s.phone)), qq && hits.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "找不到相關記錄。請先建立客戶資料。")), sel && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("b", null, sel.dog), "（", sel.owner, " · ", sel.phone, "）", " ", /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-lock", onClick: reset }, "更換客人")), /* @__PURE__ */ React.createElement("div", { className: "pwd-view-toggle", style: { marginTop: 10 } }, SVC_INCOME_TYPES.map((k) => /* @__PURE__ */ React.createElement("button", { key: k, className: svc === k ? "on" : "", onClick: () => {
    setSvc(k);
    if (k === SVC_NAIL) setAmount("100");
  } }, k === SVC_NAIL ? "單剪指甲" : k))), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", type: "number", inputMode: "decimal", min: "0", placeholder: "金額 $", value: amount, onChange: (e) => setAmount(e.target.value) }), /* @__PURE__ */ React.createElement("select", { className: "pwd-monthsel", value: pay, onChange: (e) => setPay(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "付款方式"), SVC_INCOME_PAYS.map((x) => /* @__PURE__ */ React.createElement("option", { key: x, value: x }, x))), /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", type: "date", value: date, onChange: (e) => setDate(e.target.value) })), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, svc ? svc + (amt > 0 ? " · $" + amt : " · 請輸入金額") : "請選擇服務"), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", disabled: !canSubmit, onClick: () => submit(false) }, busy ? "處理中…" : "確認記錄"))));
}
function MgrOverchargeRefund({ staffName }) {
  const [list, setList] = useState(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const [items, setItems] = useState(null);
  const [bal, setBal] = useState(null);
  const [item, setItem] = useState(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const authMsg = (raw) => /未授權/.test(raw) ? "授權過期：請撳「🔒 鎖定」後重新輸入管理密碼，再試一次。" : raw;
  useEffect(() => {
    (async () => {
      try {
        const r = await pwApi("packageCustomers");
        if (r.ok) setList(r.items);
        else setErr(authMsg(r.error || "客戶名單載入失敗"));
      } catch (e) {
        setErr("網絡錯誤：" + (e.message || e));
      }
    })();
  }, []);
  const qq = q.trim().toLowerCase();
  const hits = !list || !qq ? [] : list.filter(
    (s) => s.dog.toLowerCase().indexOf(qq) >= 0 || s.owner.toLowerCase().indexOf(qq) >= 0 || s.phone.replace(/\D/g, "").indexOf(qq.replace(/\D/g, "") || "§") >= 0
  ).slice(0, 8);
  async function loadItems(s) {
    setItems(null);
    setBal(null);
    setItem(null);
    try {
      const r = await pwApi("overchargeItems", { phone: s.phone, dog: s.dog });
      if (!r || r.ok === false) {
        setErr(authMsg(r && r.error || "未能讀取收費記錄"));
        setItems([]);
        return;
      }
      setItems(r.items || []);
      setBal({ balance: r.balance || 0, expiry: r.expiry || "" });
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e));
      setItems([]);
    }
  }
  function pick(s) {
    setSel(s);
    setQ("");
    setMsg("");
    setErr("");
    setAmount("");
    setReason("");
    loadItems(s);
  }
  function reset() {
    setSel(null);
    setItems(null);
    setBal(null);
    setItem(null);
    setAmount("");
    setReason("");
  }
  const amt = Number(amount);
  const canSubmit = sel && item && amt > 0 && amt <= item.refundable && reason.trim() && !busy;
  async function submit() {
    if (!canSubmit) return;
    if (!window.confirm("確定將 " + sel.dog + " 的 " + item.svc + "（" + item.ref + "）退回 $" + amt + " 轉為保留金額？\n此操作會寫入收入記錄，不能刪除。")) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const r = await pwApi("overchargeSave", { phone: sel.phone, ref: item.ref, svc: item.svc, amount: String(amt), reason: reason.trim(), staff: staffName || "" });
      if (!r || r.ok === false) setErr(authMsg(r && r.error || "儲存失敗（未寫入）"));
      else {
        const line = "✓ 已轉為保留金額：" + sel.dog + " $" + amt + "。現時保留金額 $" + (r.balance || 0) + (r.expiry ? "（最早 " + r.expiry + " 到期）" : "") + "。";
        if (r.warn) setErr(r.warn);
        else setMsg(line);
        const s = sel;
        setItem(null);
        setAmount("");
        setReason("");
        loadItems(s);
      }
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e) + "。請先於收入記錄查核是否已寫入，切勿立即重新輸入。");
    }
    setBusy(false);
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "↩️ 多收退回保留金額"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "服務完成後發現多收費用（例如多收接送費）時使用：款項不退現金，轉為家長的保留金額，", /* @__PURE__ */ React.createElement("b", null, "由原單付款日起 365 日內有效"), "，下次預約可用。取消預約毋須在此處理，系統會自動轉為保留金額。"), err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-danger)" } }, err), msg && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, msg), list === null && !err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "客戶名單載入中…"), !sel && list !== null && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", style: { width: "100%", marginTop: 10 }, placeholder: "搜尋狗名／家長／電話", value: q, onChange: (e) => setQ(e.target.value) }), hits.map((s) => /* @__PURE__ */ React.createElement("button", { key: s.phone + s.dog, className: "pwd-mgr-navbtn", style: { display: "block", width: "100%", textAlign: "left", marginTop: 6 }, onClick: () => pick(s) }, /* @__PURE__ */ React.createElement("b", null, s.dog), " · ", s.owner, " · ", s.phone)), qq && hits.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "找不到相關記錄。")), sel && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("b", null, sel.dog), "（", sel.owner, " · ", sel.phone, "）", " ", /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-lock", onClick: reset }, "更換客人"), bal && /* @__PURE__ */ React.createElement("span", null, " ", "· 現時保留金額 $", bal.balance, bal.expiry ? "（最早 " + bal.expiry + " 到期）" : "")), items === null && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "收費記錄載入中…"), items && items.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "過去 365 日沒有可退回的收費記錄。"), items && items.length > 0 && !item && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 6 } }, "選擇多收的收費項目："), items.map((it) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: it.ref + it.svc,
      className: "pwd-mgr-navbtn",
      disabled: !(it.refundable > 0),
      style: { display: "block", width: "100%", textAlign: "left", marginTop: 6, opacity: it.refundable > 0 ? 1 : 0.5 },
      onClick: () => {
        setItem(it);
        setAmount("");
      }
    },
    it.date,
    " · ",
    /* @__PURE__ */ React.createElement("b", null, it.svc),
    " $",
    it.paid,
    " · ",
    it.ref,
    it.dog && it.dog !== sel.dog ? " · " + it.dog : "",
    it.refunded > 0 ? " · 已退回 $" + it.refunded : ""
  ))), item && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 10 } }, item.date, " · ", /* @__PURE__ */ React.createElement("b", null, item.svc), " $", item.paid, "（", item.ref, "）· 最多可退 $", item.refundable, " ", /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-lock", onClick: () => setItem(null) }, "更換項目")), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", type: "number", inputMode: "decimal", min: "0", max: item.refundable, placeholder: "退回金額 $", value: amount, onChange: (e) => setAmount(e.target.value) }), /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", style: { flex: 2 }, maxLength: 100, placeholder: "原因（例：多收一程接送費）", value: reason, onChange: (e) => setReason(e.target.value) })), amt > item.refundable && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-danger)" } }, "超過可退金額 $", item.refundable), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, amt > 0 ? "轉為保留金額 $" + amt : "請輸入退回金額"), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", disabled: !canSubmit, onClick: submit }, busy ? "處理中…" : "確認退回")))));
}
function MgrPackageSale() {
  const [list, setList] = useState(null);
  const [plans, setPlans] = useState({});
  const [pays, setPays] = useState([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const [plan, setPlan] = useState("");
  const [pay, setPay] = useState("");
  const [date, setDate] = useState((/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  async function load() {
    try {
      const r = await pwApi("packageCustomers");
      if (r.ok) {
        setList(r.items);
        setPlans(r.plans || {});
        setPays(r.pays || []);
      } else setErr(r.error || "客人名單載入失敗");
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e));
    }
  }
  useEffect(() => {
    load();
  }, []);
  const qq = q.trim().toLowerCase();
  const hits = !list || !qq ? [] : list.filter(
    (s) => s.dog.toLowerCase().indexOf(qq) >= 0 || s.owner.toLowerCase().indexOf(qq) >= 0 || s.phone.replace(/\D/g, "").indexOf(qq.replace(/\D/g, "") || "§") >= 0
  ).slice(0, 8);
  const pl = plans[plan];
  const canSubmit = sel && pl && pay && !busy;
  function pick(s) {
    setSel(s);
    setQ("");
    setMsg("");
    setErr("");
  }
  function reset() {
    setSel(null);
    setPlan("");
    setPay("");
  }
  async function submit(force) {
    if (!canSubmit) return;
    if (!force && !window.confirm("確認套票購買：" + sel.dog + "（" + sel.owner + "）\n" + pl.label + "\n實收 $" + pl.price.toLocaleString() + "（" + pay + "）")) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const r = await pwApi("packageSave", { phone: sel.phone, dog: sel.dog, plan, pay, date, force: force ? "1" : "" });
      if (r && r.ok === false && r.dup) {
        setBusy(false);
        if (window.confirm(r.error)) return submit(true);
        return;
      }
      if (!r || r.ok === false) setErr(r && r.error || "儲存失敗（未寫入）");
      else if (!r.synced) {
        setErr(r.warn);
        reset();
        load();
      } else {
        setMsg("✓ 已記錄套票購買：" + sel.dog + " " + pl.label + "（" + pay + "）");
        reset();
        load();
      }
    } catch (e) {
      setErr("網絡錯誤：" + (e.message || e) + "。請先於收入記錄查核是否已寫入，切勿立即重新輸入。");
    }
    setBusy(false);
  }
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "🎫 套票收入"), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "選擇客人 → 選擇方案 → 選擇付款方式 → 輸入購買日期。金額及面值由系統按方案表填寫，套票餘額及有效期（購買日期起計兩年）自動更新，毋須另行人手輸入。方案表以外的特別安排，請交管理層處理。"), err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-danger)" } }, err), msg && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { color: "var(--pw-navy-deep)" } }, msg), list === null && !err && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "客人名單載入中…"), !sel && list !== null && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", style: { width: "100%", marginTop: 10 }, placeholder: "搜尋狗名／家長／電話", value: q, onChange: (e) => setQ(e.target.value) }), hits.map((s) => /* @__PURE__ */ React.createElement("button", { key: s.phone + s.dog, className: "pwd-mgr-navbtn", style: { display: "block", width: "100%", textAlign: "left", marginTop: 6 }, onClick: () => pick(s) }, /* @__PURE__ */ React.createElement("b", null, s.dog), " · ", s.owner, " · ", s.phone)), qq && hits.length === 0 && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "找不到相關記錄。新客須先建立客戶資料，方可購買套票。")), sel && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("b", null, sel.dog), "（", sel.owner, " · ", sel.phone, "）", /* @__PURE__ */ React.createElement("br", null), "現有套票：", sel.pkgTotal > 0 || sel.pkgLeft > 0 ? (sel.pkgType || "套票") + " · 餘額 $" + Number(sel.pkgLeft).toLocaleString() + (sel.pkgExpiry ? " · 到期 " + sel.pkgExpiry : "") : "沒有", " ", /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-lock", onClick: reset }, "更換客人")), /* @__PURE__ */ React.createElement("select", { className: "pwd-monthsel", style: { width: "100%", marginTop: 10 }, value: plan, onChange: (e) => setPlan(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "選擇套票方案"), Object.keys(plans).map((k) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, plans[k].label))), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row", style: { marginTop: 10 } }, /* @__PURE__ */ React.createElement("select", { className: "pwd-monthsel", value: pay, onChange: (e) => setPay(e.target.value) }, /* @__PURE__ */ React.createElement("option", { value: "" }, "付款方式"), pays.map((x) => /* @__PURE__ */ React.createElement("option", { key: x, value: x }, x)))), /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-row" }, /* @__PURE__ */ React.createElement("input", { className: "pwd-tr-input", type: "date", value: date, onChange: (e) => setDate(e.target.value) }), /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, "購買日期（有效期由此日起計兩年）")), pl && /* @__PURE__ */ React.createElement("div", { className: "pwd-tr-hint" }, "實收 ", /* @__PURE__ */ React.createElement("b", null, "$", pl.price.toLocaleString()), " · 套票面值 ", /* @__PURE__ */ React.createElement("b", null, "$", pl.face.toLocaleString()), sel.pkgLeft > 0 ? " · 購買後餘額約 $" + (Number(sel.pkgLeft) + pl.face).toLocaleString() : ""), /* @__PURE__ */ React.createElement("div", { className: "pwd-club-formacts" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tr-sub" }, pl ? pl.label : "請選擇方案"), /* @__PURE__ */ React.createElement("button", { className: "pwd-la-confirm", disabled: !canSubmit, onClick: () => submit(false) }, busy ? "處理中…" : "確認記錄"))));
}
function MgrTodo({ items }) {
  const [open, setOpen] = useState(false);
  const list = items || [];
  const urgent = list.filter((r) => /⚠️/.test(r[0])).length;
  const shown = open ? list : list.slice(0, 4);
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-card pwd-block", style: { marginBottom: 12 } }, /* @__PURE__ */ React.createElement("div", { className: "pwd-swap-head" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-eyebrow" }, "📋 待處理（", list.length, "）", urgent ? ` · ⚠️ ${urgent} 項已過期` : "")), list.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "pwd-ph-empty", style: { marginTop: 10 } }, "暫時冇待處理事項") : /* @__PURE__ */ React.createElement("div", { className: "pwd-larec", style: { marginTop: 10 } }, shown.map((r, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: "pwd-larec-row", style: { flexWrap: "wrap", rowGap: 4 } }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-swap-status " + (/⚠️/.test(r[0]) ? "rejected" : r[0] === "法例期限" ? "pending" : "approved") }, r[0]), /* @__PURE__ */ React.createElement("span", { className: "pwd-larec-date", style: { flex: 1, minWidth: 140 } }, r[2], " · ", r[1], r[3] ? "（" + r[3] + "）" : ""), /* @__PURE__ */ React.createElement("span", { style: { width: "100%", fontSize: 11, color: "var(--pw-ink-mute)" } }, "→ ", r[4]))), list.length > 4 && /* @__PURE__ */ React.createElement("button", { className: "pwd-swap-toggle", style: { marginTop: 6 }, onClick: () => setOpen((o) => !o) }, open ? "收起" : `顯示全部 ${list.length} 項`)));
}
function ManagerPanel({ month, unlocked, mgrData, onUnlock, onLock, area, onAreaChange, onSaved }) {
  if (!unlocked) return /* @__PURE__ */ React.createElement(ManagerGate, { onUnlock });
  if (!mgrData) return /* @__PURE__ */ React.createElement("div", { className: "pwd-loading", style: { minHeight: 200, background: "transparent" } }, /* @__PURE__ */ React.createElement("div", { className: "pwd-spinner" }), /* @__PURE__ */ React.createElement("div", { className: "pwd-loading-txt", style: { color: "var(--pw-ink-mute)" } }, "資料下載中，請稍候片刻"));
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-banner" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-mgr-banner-ico" }, "🛠"), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("b", null, "團隊管理"), /* @__PURE__ */ React.createElement("span", null, "店長專用 · 你的 KPI 由管理層評核")), /* @__PURE__ */ React.createElement("button", { className: "pwd-mgr-lock", onClick: onLock }, "🔒 鎖定")), /* @__PURE__ */ React.createElement(MgrCleanReminder, null), /* @__PURE__ */ React.createElement(MgrTodo, { items: mgrData.mgrTodo }), /* @__PURE__ */ React.createElement("div", { className: "pwd-mgr-nav" }, MGR_AREAS.map((a) => /* @__PURE__ */ React.createElement("button", { key: a.key, className: "pwd-mgr-navbtn" + (area === a.key ? " on" : ""), onClick: () => onAreaChange(a.key) }, a.label))), area === "ops" && /* @__PURE__ */ React.createElement(MgrOps, { month, mgrData }), area === "kpi" && /* @__PURE__ */ React.createElement(MgrKpi, { month, mgrData }), area === "club" && /* @__PURE__ */ React.createElement(MgrClub, { mgrData }), area === "swap" && /* @__PURE__ */ React.createElement(MgrSwap, { mgrData }), area === "leave" && /* @__PURE__ */ React.createElement(MgrLeave, { month, mgrData }), area === "roster" && /* @__PURE__ */ React.createElement(MgrRoster, { mgrData }), area === "clean" && /* @__PURE__ */ React.createElement(MgrCleanCheck, null));
}
function CommissionApp() {
  const [month, setMonth] = useState(currentMonth());
  const [screen, setScreen] = useState("login");
  const [errMsg, setErrMsg] = useState("");
  const [staff, setStaff] = useState(null);
  const [dash, setDash] = useState(null);
  const [tab, setTab] = useState("pay");
  const [mgrUnlocked, setMgrUnlocked] = useState(false);
  const [mgrData, setMgrData] = useState(null);
  const [mgrArea, setMgrArea] = useState("ops");
  const [refreshing, setRefreshing] = useState(false);
  function dashCacheKey(st) {
    return "pw_dash_" + st.id;
  }
  function readDashCache(st, m) {
    try {
      const c = JSON.parse(localStorage.getItem(dashCacheKey(st)) || "null");
      return c && c.month === m ? c.res : null;
    } catch (e) {
      return null;
    }
  }
  function writeDashCache(st, m, res) {
    try {
      localStorage.setItem(dashCacheKey(st), JSON.stringify({ month: m, res }));
    } catch (e) {
    }
  }
  async function loadDashboard(st, m = month) {
    const cached = readDashCache(st, m);
    if (cached) {
      setDash(cached);
      setStaff({ ...st, ...cached.staff });
      setScreen("dash");
      setRefreshing(true);
    } else setScreen("loading");
    try {
      const res = await pwApi("dashboard", { staffId: st.id, month: m });
      if (!res.ok) {
        if (!cached) {
          setErrMsg(res.error || "載入失敗");
          setScreen("error");
        }
        return;
      }
      setDash(res);
      setStaff({ ...st, ...res.staff });
      setScreen("dash");
      writeDashCache(st, m, res);
    } catch (e) {
      if (!cached) {
        setErrMsg("連線失敗,請檢查網絡");
        setScreen("error");
      }
    } finally {
      setRefreshing(false);
    }
  }
  async function changeMonth(m) {
    if (m === month) return;
    setMonth(m);
    if (!staff) return;
    if (staff.role === "manager" || staff.role === "owner") setMgrData(null);
    await loadDashboard(staff, m);
    if ((staff.role === "manager" || staff.role === "owner") && mgrUnlocked) {
      try {
        const res = await pwApi("managerData", { month: m });
        if (res.ok) setMgrData(res);
      } catch (e) {
      }
    }
  }
  useEffect(() => {
    const saved = localStorage.getItem("pw_staff");
    if (saved) {
      try {
        const st = JSON.parse(saved);
        if (st.role === "owner") setTab("owner");
        setStaff(st);
        loadDashboard(st);
        const mk = localStorage.getItem("pw_mgr_key");
        if (mk && (st.role === "manager" || st.role === "owner")) {
          PW_KEY = mk;
          setMgrUnlocked(true);
          pwApi("managerData", { month: currentMonth() }).then((r) => {
            if (r.ok) setMgrData(r);
          }).catch(() => {
          });
        }
      } catch (e) {
      }
    }
  }, []);
  function doLogin(res) {
    const st = res.staff;
    localStorage.setItem("pw_staff", JSON.stringify(st));
    setStaff(st);
    setTab(st.role === "owner" ? "owner" : "pay");
    setMonth(currentMonth());
    setMgrUnlocked(false);
    setMgrData(null);
    setDash(res);
    setScreen("dash");
    writeDashCache(st, currentMonth(), res);
  }
  function doLogout() {
    try {
      if (staff) localStorage.removeItem(dashCacheKey(staff));
    } catch (e) {
    }
    localStorage.removeItem("pw_staff");
    localStorage.removeItem("pw_mgr_key");
    PW_KEY = "";
    setStaff(null);
    setDash(null);
    setTab("pay");
    setMgrUnlocked(false);
    setMgrData(null);
    setScreen("login");
  }
  async function reloadDash() {
    if (staff) {
      const res = await pwApi("dashboard", { staffId: staff.id, month });
      if (res.ok) {
        setDash(res);
        writeDashCache(staff, month, res);
      }
    }
  }
  async function submitClub({ dogName, phone }) {
    const ok = await pwWrite("nominate", { staffId: staff.id, dogName, phone });
    if (ok) await reloadDash();
  }
  async function submitTrial({ classId, dogName, phone, customerType, ownerName, payMethod }) {
    const r = await pwApi("trialBook", { staffId: staff.id, classId, dogName, phone, customerType, ownerName, payMethod });
    await reloadDash();
    return r;
  }
  async function cancelTrial(trialId, mode) {
    try {
      const r = await pwApi("trialCancel", mode ? { trialId, mode } : { trialId });
      if (!r || r.ok === false) window.alert((r && r.error || "取消失敗") + "（未寫入）");
      else if (r.hotelMsg) window.alert(r.hotelMsg);
    } catch (e) {
      window.alert("取消失敗：" + e.message);
    }
    await reloadDash();
  }
  async function submitSwap({ date, shift }) {
    await pwWrite("swap", { staffId: staff.id, date, shift });
  }
  async function submitLongLeave({ start, end, type, note }) {
    const r = await pwApi("longLeaveAdd", { staffId: staff.id, start, end, type, note });
    if (r && r.ok) await reloadDash();
    return r;
  }
  async function reloadMgr() {
    try {
      const res = await pwApi("managerData", { month });
      if (res.ok) setMgrData(res);
    } catch (e) {
    }
  }
  async function unlockMgr() {
    setMgrUnlocked(true);
    try {
      const res = await pwApi("managerData", { month });
      if (res.ok) setMgrData(res);
    } catch (e) {
    }
  }
  if (screen === "login") return /* @__PURE__ */ React.createElement(Login, { onLogin: doLogin });
  if (screen === "loading") return /* @__PURE__ */ React.createElement("div", { className: "pwd-loading" }, /* @__PURE__ */ React.createElement("img", { src: "pawradise-logo-full.png", alt: "" }), /* @__PURE__ */ React.createElement("div", { className: "pwd-spinner" }), /* @__PURE__ */ React.createElement("div", { className: "pwd-loading-txt" }, "資料下載中，請稍候片刻"));
  if (screen === "error") return /* @__PURE__ */ React.createElement("div", { className: "pwd-login" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-login-top" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-login-crest" }, /* @__PURE__ */ React.createElement("img", { src: "pawradise-logo-full.png", alt: "" }))), /* @__PURE__ */ React.createElement("div", { className: "pwd-login-card" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-login-err" }, errMsg), /* @__PURE__ */ React.createElement("button", { className: "pwd-login-btn", onClick: () => staff ? loadDashboard(staff) : setScreen("login") }, "重試"), /* @__PURE__ */ React.createElement("button", { className: "pwd-swap-cancel", onClick: doLogout }, "返回登入")));
  const isManager = staff.role === "manager";
  const isOwner = staff.role === "owner";
  const team = dash.team;
  const staffForCalc = { ...staff, attendance: dash.staff.attendance, kpiFail: dash.kpiFail, lateLeave: dash.lateLeave };
  const { calc: calc2, items, kpi, lateLeave, dogEscape } = fullResult(staffForCalc, team);
  return /* @__PURE__ */ React.createElement("div", { className: "pwd-screen" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-header" }, /* @__PURE__ */ React.createElement("div", { className: "pwd-h-logo" }, /* @__PURE__ */ React.createElement("img", { src: "pawradise-logo.jpg", alt: "" })), /* @__PURE__ */ React.createElement("div", { className: "pwd-h-text" }, /* @__PURE__ */ React.createElement("h1", null, staff.name), /* @__PURE__ */ React.createElement("p", null, isManager ? "店長 · " : "", "Pawradise · ", team.month, refreshing ? " · 🔄 同步中" : "")), /* @__PURE__ */ React.createElement("button", { className: "pwd-h-logout", onClick: doLogout, title: "登出" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-h-ava" }, staff.initial))), /* @__PURE__ */ React.createElement("div", { className: "pwd-body" }, (tab === "pay" || tab === "owner" || tab === "ownerStaff" || tab === "mgr" && mgrArea !== "roster") && /* @__PURE__ */ React.createElement("div", { className: "pwd-monthbar" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-monthbar-lbl" }, "查看月份"), /* @__PURE__ */ React.createElement("select", { className: "pwd-monthsel", value: month, onChange: (e) => changeMonth(e.target.value) }, monthOptions().map((m) => /* @__PURE__ */ React.createElement("option", { key: m, value: m }, monthLabelFull(m), m === currentMonth() ? " · 本月" : "")))), tab === "pay" && !isOwner && /* @__PURE__ */ React.createElement(React.Fragment, null, staff.role !== "frontdesk" && kpiRoleOf(staff) !== "marketing" && /* @__PURE__ */ React.createElement("div", { className: "pwd-readout" }, /* @__PURE__ */ React.createElement("span", { className: "pwd-readout-tag" }, "本月實際"), isManager ? /* @__PURE__ */ React.createElement("span", null, "門店總業績 ", /* @__PURE__ */ React.createElement("b", null, money(storeRevenueOf(team)))) : /* @__PURE__ */ React.createElement("span", null, "新生 S1", /* @__PURE__ */ React.createElement("b", null, team.s1New || 0), "/S2", /* @__PURE__ */ React.createElement("b", null, team.s2New || 0), "/雙", /* @__PURE__ */ React.createElement("b", null, team.comboNew || 0), " · 續報 ", /* @__PURE__ */ React.createElement("b", null, team.renewals))), (isManager || kpiRoleOf(staff) === "marketing") && /* @__PURE__ */ React.createElement(NewTrialProgressCard, { p: dash.trialProgress, isCurrentMonth: month === currentMonth() }), /* @__PURE__ */ React.createElement(
    IndividualView,
    {
      staff,
      calc: calc2,
      items,
      kpi,
      team,
      lateLeave,
      dogEscape,
      clubNoms: dash.clubNoms,
      history: dash.history,
      trialSlots: dash.trialSlots,
      trialBookings: dash.trialBookings,
      trialDone: dash.trialDone,
      month,
      monthLabel: monthLabelShort(month),
      onClubSubmit: submitClub,
      onTrialBook: submitTrial,
      onTrialCancel: cancelTrial
    }
  ), kpiRoleOf(staff) !== "marketing" && /* @__PURE__ */ React.createElement(CleanCheckSummary, null), /* @__PURE__ */ React.createElement("div", { className: "pwd-foot" }, "佣金為預估值,實際以月結公佈為準 · 更新 ", team.updatedAt, " · ", APP_VERSION)), tab === "duty" && /* @__PURE__ */ React.createElement(
    DutyRoster,
    {
      staff,
      weeks: dash.weeks,
      currentWeekIdx: dash.currentWeekIdx,
      todayDow: dash.todayDow,
      leave: dash.leave,
      leaveRecords: dash.leaveRecords,
      longLeave: dash.longLeave,
      leaveStats: dash.leaveStats,
      comp: dash.comp,
      coworkers: dash.coworkers,
      onSwap: submitSwap,
      onLongLeave: submitLongLeave
    }
  ), tab === "mgr" && /* @__PURE__ */ React.createElement(
    ManagerPanel,
    {
      onSaved: reloadMgr,
      key: month,
      month,
      unlocked: mgrUnlocked,
      mgrData,
      area: mgrArea,
      onAreaChange: setMgrArea,
      onUnlock: unlockMgr,
      onLock: () => {
        setMgrUnlocked(false);
        localStorage.removeItem("pw_mgr_key");
        PW_KEY = "";
      }
    }
  ), tab === "owner" && /* @__PURE__ */ React.createElement(OwnerOverview, { month, dash, mgrUnlocked, mgrData, onUnlock: unlockMgr, onSaved: reloadMgr }), tab === "ownerStaff" && isOwner && /* @__PURE__ */ React.createElement(OwnerOverview, { view: "staff", month, dash, mgrUnlocked, mgrData, onUnlock: unlockMgr, onSaved: reloadMgr }), tab === "income" && (isManager || isOwner) && (mgrUnlocked ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(MgrProxyBooking, { staffName: staff && staff.name }), /* @__PURE__ */ React.createElement(MgrTuition, null), /* @__PURE__ */ React.createElement(MgrUniform, null), /* @__PURE__ */ React.createElement(MgrServiceIncome, null), /* @__PURE__ */ React.createElement(MgrOverchargeRefund, { staffName: staff && staff.name }), /* @__PURE__ */ React.createElement(MgrPackageSale, null)) : /* @__PURE__ */ React.createElement(
    ManagerGate,
    {
      onUnlock: unlockMgr,
      action: isOwner ? "verifyOwner" : "verifyMgr",
      title: "收入記錄 · 需要管理密碼",
      sub: "請輸入店長／管理層管理密碼"
    }
  )), tab === "seats" && /* @__PURE__ */ React.createElement(
    SeatsPanel,
    {
      staffId: staff.id,
      ...!isOwner && kpiRoleOf(staff) !== "marketing" ? {
        staff,
        dash,
        month,
        clubBonus: clubBonusFor(staff, dash.clubNoms, month) * kpi.ratio,
        onTrialBook: submitTrial,
        onTrialCancel: cancelTrial,
        onClubSubmit: submitClub
      } : {}
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "pwd-tabbar" }, !isOwner && /* @__PURE__ */ React.createElement("button", { className: "pwd-tabbtn" + (tab === "pay" ? " on" : ""), onClick: () => {
    setTab("pay");
    reloadDash();
  } }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tabbtn-ico" }, "💰"), /* @__PURE__ */ React.createElement("span", null, "我的佣金")), /* @__PURE__ */ React.createElement("button", { className: "pwd-tabbtn" + (tab === "duty" ? " on" : ""), onClick: () => {
    setTab("duty");
    reloadDash();
  } }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tabbtn-ico" }, "📅"), /* @__PURE__ */ React.createElement("span", null, "更表")), /* @__PURE__ */ React.createElement("button", { className: "pwd-tabbtn" + (tab === "seats" ? " on" : ""), onClick: () => setTab("seats") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tabbtn-ico" }, "🎓"), /* @__PURE__ */ React.createElement("span", null, "學位")), isManager && /* @__PURE__ */ React.createElement("button", { className: "pwd-tabbtn" + (tab === "mgr" ? " on" : ""), onClick: () => setTab("mgr") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tabbtn-ico" }, "🗂"), /* @__PURE__ */ React.createElement("span", null, "員工管理")), (isManager || isOwner) && /* @__PURE__ */ React.createElement("button", { className: "pwd-tabbtn" + (tab === "income" ? " on" : ""), onClick: () => setTab("income") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tabbtn-ico" }, "💳"), /* @__PURE__ */ React.createElement("span", null, "收入記錄")), isOwner && /* @__PURE__ */ React.createElement("button", { className: "pwd-tabbtn" + (tab === "ownerStaff" ? " on" : ""), onClick: () => setTab("ownerStaff") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tabbtn-ico" }, "🗂"), /* @__PURE__ */ React.createElement("span", null, "員工管理")), isOwner && /* @__PURE__ */ React.createElement("button", { className: "pwd-tabbtn" + (tab === "owner" ? " on" : ""), onClick: () => setTab("owner") }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tabbtn-ico" }, "📊"), /* @__PURE__ */ React.createElement("span", null, "業績總覽")), (staff.dept === "academy" || isManager || isOwner) && /* @__PURE__ */ React.createElement("button", { className: "pwd-tabbtn", onClick: () => {
    window.location.href = "progress-card.html";
  } }, /* @__PURE__ */ React.createElement("span", { className: "pwd-tabbtn-ico" }, "📝"), /* @__PURE__ */ React.createElement("span", null, "學期報告"))));
}
ReactDOM.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ React.createElement("div", { className: "pwd-app" }, /* @__PURE__ */ React.createElement(CommissionApp, null))
);

/* Lịch dạy cầu lông: giao diện */
(() => {
  const $ = s => document.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const grp = n => String(Math.round(Math.abs(+n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const money = n => ((+n || 0) < 0 ? '−' : '') + grp(n) + ' đ';
  const mil = n => ((+n || 0) / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr';
  const parseMoney = s => +String(s ?? '').replace(/\D/g, '') || 0;
  const sum = (a, f) => a.reduce((t, x) => t + (+f(x) || 0), 0);
  const first = n => String(n || '').trim().split(/\s+/).pop();
  const ini = n => (first(n)[0] || '?').toUpperCase();
  const { today, add, wd, hm, fmtH, DAYS, dayName, vn, vnShort, monday, parse, iso } = D8;
  const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const PMODE = { session: 'Theo buổi', hour: 'Theo giờ', month: 'Theo tháng', package: 'Gói N buổi (trả trước)' };
  const UNIT = { session: 'mỗi buổi', hour: 'mỗi giờ', month: 'mỗi tháng', package: 'trọn gói' };
  const ATT = { present: 'Có mặt', absent: 'Vắng' };
  const ymOf = d => d.slice(0, 7);
  const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m, 0)); };
  const addMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m - 1 + n, 1)).slice(0, 7); };
  const ymLabel = ym => `Tháng ${+ym.slice(5)}/${ym.slice(0, 4)}`;
  const nowH = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const phoneDigits = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('84')) d = '0' + d.slice(2); return d; };
  const zalo = p => `https://zalo.me/${phoneDigits(p)}`;
  const GEAR = '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>';

  const S = {
    role: null, tab: 'lich', cv: 'tuan', sel: today(), data: null, pub: null,
    hvF: 'all', q: '', hpM: ymOf(today()), hpF: 'all', tcR: 'month', bcG: 'month', bcR: 'year', bcFrom: '', bcTo: ''
  };
  let chart = null;

  /* ---------------- data ---------------- */
  async function reload() {
    if (S.role === 'teacher') {
      S.data = await Store.all();
      const D = S.data;
      D.st = D.settings[0] || { show_title: true, show_court: true, teacher_name: 'Giáo viên' };
      const map = t => new Map(D[t].map(x => [x.id, x]));
      S.ix = { courts: map('courts'), plans: map('plans'), students: map('students'), schedules: map('schedules'), charges: map('charges') };
      S.occ = new Map(D.occurrences.map(o => [o.schedule_id + '|' + o.date, o]));
      D.schedules.forEach(s => { s.start_time = (s.start_time || '00:00').slice(0, 5); });
      D.occurrences.forEach(o => { if (o.time) o.time = o.time.slice(0, 5); });
      S.led = null; S.vp = null; S.mf = new Map();
    } else {
      S.pub = await Store.publicData();
      S.pub.schedules.forEach(s => { s.start_time = (s.start_time || '00:00').slice(0, 5); });
      S.pocc = new Map(S.pub.occurrences.map(o => [o.schedule_id + '|' + o.date, o]));
    }
  }

  /* Title: what the teacher typed, otherwise the students' names. */
  function autoTitle(ids) {
    const n = (ids || []).map(id => first((S.ix.students.get(id) || {}).name)).filter(Boolean);
    if (!n.length) return 'Buổi tập';
    return n.length > 3 ? n.slice(0, 3).join(', ') + ' +' + (n.length - 3) : n.join(', ');
  }
  const titleOf = s => (s.title || '').trim() || autoTitle(s.student_ids);

  /* Every session between two dates, with overrides applied. */
  function instances(from, to, opts = {}) {
    const out = [];
    if (S.role === 'teacher') {
      for (const s of S.data.schedules) {
        for (const date of D8.expand(s, from, to)) {
          const o = S.occ.get(s.id + '|' + date);
          if (o && o.status === 'deleted') continue;
          const start = hm((o && o.time) || s.start_time);
          const court = S.ix.courts.get((o && o.court_id) || s.court_id);
          const i = { s, date, o, start, end: start + s.duration_min / 60, court, courtName: court ? court.name : '', off: !!(o && o.status === 'cancelled'), title: titleOf(s) };
          i.k = stateOf(i);
          out.push(i);
        }
      }
    } else {
      for (const s of S.pub.schedules) {
        for (const date of D8.expand(s, from, to)) {
          const o = S.pocc.get(s.id + '|' + date);
          if (o && (o.status === 'deleted' || o.status === 'cancelled')) continue;
          const start = hm((o && o.time) || s.start_time);
          out.push({ s, date, o, start, end: start + s.duration_min / 60, courtName: (o && o.court) || s.court || '', off: false, title: (s.title || '').trim() || 'Buổi tập', k: 'busy' });
        }
      }
    }
    if (opts.active) return out.filter(i => !i.off).sort(cmpI);
    return out.sort(cmpI);
  }
  const cmpI = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start;
  const isPast = i => i.date < today() || (i.date === today() && i.start <= nowH());
  /* Attendance: marked value, otherwise a session that has started counts as present. Old "excused" counts as absent. */
  /* An attendance entry is 'present' / 'absent', or { a, paid: date, amt, m } once the session is paid. */
  const attRaw = (o, sid) => { const v = o && o.attendance && o.attendance[sid]; return !v ? {} : typeof v === 'string' ? { a: v } : v; };
  const attOf = (i, sid) => { const a = attRaw(i.o, sid).a; if (a) return a === 'present' ? 'present' : 'absent'; return isPast(i) ? 'present' : null; };
  /* What the teacher actually ticked: 'present', 'absent' or null (not marked yet). */
  const markOf = (i, sid) => { const a = attRaw(i.o, sid).a; return a ? (a === 'present' ? 'present' : 'absent') : null; };
  const paidOf = (i, sid) => { const r = attRaw(i.o, sid); return r.paid ? r : null; };
  /* Calendar colour: up (not yet), pres (attended), abs (everyone absent), off (cancelled). */
  function stateOf(i) {
    if (i.off) return 'off';
    if (!isPast(i)) return 'up';
    if (!i.s.student_ids.length) return 'pres';
    const m = i.s.student_ids.map(id => markOf(i, id));
    if (m.includes('present')) return 'pres';
    return m.includes(null) ? 'wait' : 'abs';
  }

  /* ---------- tuition: attended sessions are charged, absences are not ---------- */
  function feeOf(i, st) {
    const s = i.s, plan = S.ix.plans.get(st.plan_id), h = i.end - i.start;
    let unit, price;
    if (s.fee_mode === 'custom' && s.fee_amount) { unit = s.fee_unit || 'session'; price = +s.fee_amount; }
    else if (plan) { unit = plan.mode; price = +(st.custom_fee || plan.price); }
    else return { unit: null, amount: 0 };
    if (unit === 'session') return { unit, amount: Math.round(price) };
    if (unit === 'hour') return { unit, amount: Math.round(price * h) };
    if (unit === 'month') return { unit, amount: Math.round(price), monthly: s.fee_mode === 'custom' ? s.id : 'plan' };
    return { unit, amount: 0 }; // package: prepaid, counted against the package
  }
  /* What one session costs one student: 0 when absent, inside a package, or when the monthly fee is already counted. */
  function dueOf(i, sid) {
    if (i.off || attOf(i, sid) === 'absent') return 0;
    const st = S.ix.students.get(sid); if (!st) return 0;
    const f = feeOf(i, st); if (!f.amount) return 0;
    if (f.monthly) {
      const ym = ymOf(i.date), k = sid + '|' + f.monthly + '|' + ym;
      if (!S.mf.has(k)) { const x = instances(ym + '-01', monthEnd(ym), { active: true }).find(j => j.s.student_ids.includes(sid) && attOf(j, sid) !== 'absent' && feeOf(j, st).monthly === f.monthly); S.mf.set(k, x ? x.s.id + '|' + x.date : ''); }
      if (S.mf.get(k) !== i.s.id + '|' + i.date) return 0;
    }
    return f.amount;
  }
  /* The session that carries the fee: itself, or for a monthly fee the month's first attended session. */
  function billOf(i, sid) {
    if (paidOf(i, sid) || dueOf(i, sid) > 0) return i;
    if (i.off || attOf(i, sid) === 'absent') return null;
    const st = S.ix.students.get(sid), f = st && feeOf(i, st);
    if (!f || !f.monthly) return null;
    const ref = S.mf.get(sid + '|' + f.monthly + '|' + ymOf(i.date)); if (!ref) return null;
    const [ssid, d] = ref.split('|');
    return instances(d, d).find(x => x.s.id === ssid) || null;
  }
  /* Students on a session who owe something for it, and how many of them have paid. */
  function payCount(i) {
    let n = 0, p = 0;
    for (const sid of i.s.student_ids) { const j = billOf(i, sid); if (j) { n++; if (paidOf(j, sid)) p++; } }
    return { n, p };
  }
  const payLine = (i, short) => {
    if (i.off) return ''; const { n, p } = payCount(i); if (!n) return '';
    if (short) return p === n ? '<i class="pb ok" title="Đã đóng">✓</i>' : p ? `<i class="pb part" title="Đã đóng ${p}/${n}">${p}/${n}</i>` : '<i class="pb no" title="Chưa đóng">₫</i>';
    return p === n ? '<span class="pl ok">✓ Đã đóng</span>' : p ? `<span class="pl part">Đã đóng ${p}/${n}</span>` : '<span class="pl no">Chưa đóng</span>';
  };
  /* Payments made by ticking "Đã đóng" on a session; they show up as income like any other. */
  function sessPays() {
    if (S.vp) return S.vp;
    const out = [];
    for (const o of S.data.occurrences) for (const [sid, v] of Object.entries(o.attendance || {})) {
      if (!v || !v.paid) continue;
      const s = S.ix.schedules.get(o.schedule_id);
      out.push({ id: 'v|' + o.schedule_id + '|' + o.date + '|' + sid, virtual: true, type: 'in', category: 'Học phí', amount: +v.amt || 0, date: v.paid, student_id: sid, method: v.m || '', note: `Buổi ${vnShort(o.date)}${s ? ' · ' + titleOf(s) : ''}`, schedule_id: o.schedule_id, odate: o.date, created_at: v.paid });
    }
    return (S.vp = out);
  }
  const allTx = () => S.data.transactions.concat(sessPays());
  async function setPaid(sid, date, stid, on, opts = {}) {
    const i = instances(date, date).find(x => x.s.id === sid); if (!i) return;
    const att = { ...((i.o && i.o.attendance) || {}) }, cur = attRaw(i.o, stid);
    if (on) att[stid] = { ...cur, paid: opts.date || today(), amt: dueOf(i, stid), m: opts.method || 'Tiền mặt' };
    else if (cur.a) att[stid] = cur.a; else delete att[stid];
    await Store.saveOcc({ schedule_id: sid, date, attendance: att });
  }
  const chargeLeft = c => c.amount - sum(S.data.transactions.filter(t => t.charge_id === c.id), t => t.amount);
  /* Everything a student has not paid yet, oldest first. */
  function unpaidItems(sid, upTo = today()) {
    const e = ledger().get(sid); if (!e) return [];
    const it = e.sessions.filter(x => x.amount > 0 && !x.paid && x.i.date <= upTo).map(x => ({ kind: 's', date: x.i.date, title: x.i.title, amount: x.amount, i: x.i }));
    e.charges.forEach(c => { const left = chargeLeft(c); if (left > 0) it.push({ kind: 'c', date: (c.due_date || c.created_at || today()).slice(0, 10), title: c.title, amount: left, c }); });
    return it.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }
  /* Ledger for every student since the first session, computed once per data load. */
  function ledger() {
    if (S.led) return S.led;
    const D = S.data, starts = D.schedules.map(s => s.start_date).sort();
    const all = starts.length ? instances(starts[0], today(), { active: true }).filter(isPast) : [];
    const L = new Map(D.students.map(st => [st.id, { sessions: [], charges: [], pays: [] }]));
    const seen = new Set();
    for (const i of all) for (const sid of i.s.student_ids) {
      const st = S.ix.students.get(sid), e = L.get(sid); if (!st || !e) continue;
      const a = attOf(i, sid);
      let amount = 0, f = { unit: null };
      if (a === 'present') {
        f = feeOf(i, st); amount = f.amount;
        if (f.monthly) { const k = sid + '|' + f.monthly + '|' + ymOf(i.date); if (seen.has(k)) amount = 0; else seen.add(k); }
      }
      e.sessions.push({ i, a, amount, unit: f.unit, paid: paidOf(i, sid) });
    }
    D.charges.forEach(c => { const e = L.get(c.student_id); if (e) e.charges.push(c); });
    allTx().filter(t => t.type === 'in' && t.student_id).forEach(t => { const e = L.get(t.student_id); if (e) e.pays.push(t); });
    for (const e of L.values()) {
      e.accrued = sum(e.sessions, x => x.amount) + sum(e.charges, c => c.amount);
      e.paid = sum(e.pays, t => t.amount);
      e.balance = e.accrued - e.paid;
    }
    return (S.led = L);
  }
  const studentDebt = sid => Math.max(0, (ledger().get(sid) || { balance: 0 }).balance);
  function monthOf(sid, ym) {
    const e = ledger().get(sid) || { sessions: [], charges: [], pays: [] }, f = ym + '-01', t = monthEnd(ym);
    const ses = e.sessions.filter(x => x.i.date >= f && x.i.date <= t);
    const ch = e.charges.filter(c => { const d = (c.created_at || c.due_date || '').slice(0, 10) || f; return c.period ? c.period === ym : d >= f && d <= t; });
    const pays = e.pays.filter(p => p.date >= f && p.date <= t);
    return { ses, ch, pays, n: ses.filter(x => x.a === 'present').length, abs: ses.filter(x => x.a === 'absent').length, fee: sum(ses, x => x.amount) + sum(ch, c => c.amount), paid: sum(pays, p => p.amount) };
  }
  function packageInfo(st) {
    const plan = S.ix.plans.get(st.plan_id);
    if (!plan || plan.mode !== 'package') return null;
    const ch = S.data.charges.filter(c => c.student_id === st.id && c.kind === 'package').sort((a, b) => (a.created_at || '') < (b.created_at || '') ? 1 : -1)[0];
    if (!ch) return { total: plan.sessions || 0, used: 0, left: null, none: true };
    const since = (ch.created_at || ch.due_date || today()).slice(0, 10);
    const used = (ledger().get(st.id) || { sessions: [] }).sessions.filter(x => x.i.date >= since && x.a === 'present' && x.unit === 'package').length;
    const total = ch.sessions || plan.sessions || 0;
    return { total, used, left: total - used };
  }
  const pkText = p => p.none ? 'chưa mua gói' : p.left < 0 ? `hết gói, học quá ${-p.left} buổi` : `gói còn ${p.left} buổi`;

  /* ---------------- sheet, toast, confirm ---------------- */
  function open(html, onSubmit) {
    const dr = $('#dr');
    dr.innerHTML = `<button class="x" data-act="close" aria-label="Đóng">×</button>` + html;
    dr.classList.add('on'); $('#ov').classList.add('on'); dr.scrollTop = 0;
    const f = dr.querySelector('form');
    if (f && onSubmit) f.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = f.querySelector('[type=submit]');
      const err = f.querySelector('.err');
      if (err) err.textContent = '';
      try { if (btn) btn.disabled = true; await onSubmit(new FormData(f), f); }
      catch (x) { if (err) err.textContent = x.message || String(x); else toast(x.message || String(x)); }
      finally { if (btn) btn.disabled = false; }
    });
  }
  function close() { $('#dr').classList.remove('on'); $('#ov').classList.remove('on'); if (S.dirty) { S.dirty = false; reload().then(render); } }
  function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
  function ask(title, text, choices) {
    open(`<h3>${esc(title)}</h3>${text ? `<p class="hint">${esc(text)}</p>` : ''}<div class="sv" style="flex-direction:column;margin-top:12px">${choices.map((c, i) => `<button class="btn w ${c.cls || ''}" data-choice="${i}">${esc(c.label)}</button>`).join('')}<button class="btn w" data-act="close">Thôi</button></div>`);
    $$('#dr [data-choice]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await choices[+b.dataset.choice].run(); } catch (x) { toast(x.message || String(x)); b.disabled = false; }
    }));
  }
  async function done(msg) { close(); await reload(); render(); if (msg) toast(msg); }

  /* ---------------- login ---------------- */
  function loginView() {
    $('#root').innerHTML = `<div class="login">
      <div class="lg-top">
        <svg width="72" height="72" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="25" r="6" fill="#f5c518"/><path d="M11 22 7 5h20l-4 17Z" fill="#fff"/><path d="M12 6l3 16M17 5v17M22 6l-3 16" stroke="#b3121b" stroke-width="1.3"/></svg>
        <h1>Lịch dạy cầu lông</h1><p>Quản lý lịch tập, học phí và thu chi</p>
      </div>
      <form class="lg-card" id="lgf" novalidate>
        <h2>Giáo viên đăng nhập</h2>
        ${Store.live ? '' : '<p class="note">Bản MVP: dữ liệu lưu trên trình duyệt của máy này.</p>'}
        <div class="f"><label for="lg-u">Tài khoản</label><input id="lg-u" name="u" autocomplete="username" autocapitalize="none" placeholder="Tên đăng nhập hoặc email"></div>
        <div class="f"><label for="lg-p">Mật khẩu</label><div class="pw"><input id="lg-p" name="p" type="password" autocomplete="current-password" placeholder="Mật khẩu">
          <button type="button" data-act="eye" aria-label="Hiện mật khẩu">${ic('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>')}</button></div></div>
        <p class="err" role="alert"></p>
        <button class="btn pri w" type="submit">Đăng nhập</button>
        <div class="lg-or"><span>hoặc</span></div>
        <button class="btn y w" type="button" data-act="student">Vào xem lịch với tư cách học viên</button>
        <p class="hint" style="text-align:center;margin:8px 0 0">Học viên không cần mật khẩu, chỉ xem được giờ, tên lớp và sân.</p>
      </form></div>`;
    const f = $('#lgf');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const err = f.querySelector('.err'); err.textContent = '';
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Đang đăng nhập…';
      try { await Store.signIn(f.u.value.trim(), f.p.value); await enter('teacher'); }
      catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = 'Đăng nhập'; }
    });
  }
  async function enter(role) {
    S.role = role; S.tab = 'lich'; S.cv = 'tuan'; S.sel = today();
    try { sessionStorage.setItem('lich_role', role); } catch { /* ignore */ }
    if (role === 'student' && location.hash !== '#hv') history.replaceState(null, '', '#hv');
    $('#root').innerHTML = '<div class="loading">Đang tải dữ liệu…</div>';
    try { await reload(); } catch (x) { $('#root').innerHTML = `<div class="loading"><div style="text-align:center;padding:20px"><p>Không tải được dữ liệu: ${esc(x.message)}</p><button class="btn pri" data-act="retry">Thử lại</button> <button class="btn" data-act="logout">Về trang đăng nhập</button></div></div>`; return; }
    shell(); render();
  }
  async function logout() {
    if (S.role === 'teacher') await Store.signOut();
    S.role = null; close();
    try { sessionStorage.removeItem('lich_role'); } catch { /* ignore */ }
    if (location.hash) history.replaceState(null, '', location.pathname);
    loginView();
  }

  /* ---------------- shell ---------------- */
  const TABS = [
    ['lich', 'Lịch', '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
    ['hv', 'Học viên', '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .7 3.2 2.5 3.6 5.2"/>'],
    ['hp', 'Học phí', '<rect x="2.5" y="6" width="19" height="13" rx="3"/><path d="M2.5 10h19M16 15h2"/>'],
    ['tc', 'Thu chi', '<path d="M7 20V5M3.5 8.5 7 5l3.5 3.5M17 4v15M13.5 15.5 17 19l3.5-3.5"/>'],
    ['bc', 'Báo cáo', '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>']];
  const TITLE = { lich: 'Lịch tập', hv: 'Học viên', hp: 'Học phí', tc: 'Thu chi', bc: 'Báo cáo', cd: 'Cài đặt' };
  function shell() {
    $('#root').innerHTML = `<div class="app"><header class="ah" id="ah"></header><main id="app"></main></div>
      <button class="fab" id="fab" data-act="fab" aria-label="Thêm">+</button><nav class="bn" id="bn"></nav>`;
  }
  function chrome() {
    const stu = S.role === 'student';
    const name = stu ? ((S.pub.settings && S.pub.settings.teacher_name) || 'Giáo viên') : '';
    $('#ah').innerHTML = `<div class="r1">${S.tab === 'cd' ? `<button class="ib" data-tab="lich" aria-label="Quay lại">‹</button>` : ''}
      <h2>${stu ? 'Lịch tập' : TITLE[S.tab]}${stu ? `<div class="sub">của ${esc(name)}</div>` : ''}</h2>
      ${Store.live ? '' : '<span class="demo">MVP</span>'}
      <span class="who">${stu ? 'Học viên' : 'Giáo viên'}</span>
      ${stu || S.tab === 'cd' ? '' : `<button class="ib" data-tab="cd" aria-label="Cài đặt">${ic(GEAR)}</button>`}
      <button class="ib" data-act="logout" aria-label="Đăng xuất" title="Đăng xuất">${ic('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/>')}</button></div>`;
    $('#bn').hidden = stu;
    $('#bn').innerHTML = TABS.map(([k, l, p]) => `<button data-tab="${k}" class="${k === S.tab ? 'on' : ''}">${ic(p)}${l}</button>`).join('');
    $('#fab').hidden = stu || S.tab === 'bc' || S.tab === 'cd';
  }
  function render() {
    if (!S.role) return;
    if (chart) { chart.destroy(); chart = null; }
    chrome();
    $('#app').innerHTML = (S.role === 'student' ? V.lich : V[S.tab])();
    if (S.tab === 'bc' && S.role === 'teacher') drawReport();
  }

  /* ---------------- calendar ---------------- */
  function lanes(list) { // side-by-side layout for overlapping sessions
    const ev = list.slice().sort((a, b) => a.start - b.start); let group = [], end = -1;
    const flush = () => { const cols = []; group.forEach(e => { let c = cols.findIndex(t => t <= e.start); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = e.end; e.lane = c; }); group.forEach(e => { e.lanes = cols.length; }); group = []; };
    ev.forEach(e => { if (e.start >= end) flush(); group.push(e); end = Math.max(end, e.end); });
    flush(); return ev;
  }
  function evEl(i, top, h, big) {
    const stu = S.role === 'student';
    const w = 100 / (i.lanes || 1), left = (i.lane || 0) * w;
    const sub = `${fmtH(i.start)}–${fmtH(i.end)}`;
    const inner = `<b>${esc(i.title)}</b><span>${sub}${i.courtName ? ' · ' + esc(big ? i.courtName : i.courtName.replace(/^Sân\s+/i, '')) : ''}</span>${big && !stu ? `<span>${esc(i.s.student_ids.map(id => (S.ix.students.get(id) || {}).name).filter(Boolean).join(', '))}</span>` : ''}${stu ? '' : payLine(i, !big)}`;
    const st = `top:${top}px;height:${Math.max(h, 18)}px;left:calc(${left}% + 1px);width:calc(${w}% - 3px)`;
    return stu ? `<div class="gev k-busy${big ? ' big' : ''}" style="${st}">${inner}</div>`
      : `<button class="gev k-${i.k}${big ? ' big' : ''}" data-act="occ" data-s="${i.s.id}" data-d="${i.date}" style="${st}">${inner}</button>`;
  }
  function timeGrid(dates, big) {
    const all = instances(dates[0], dates[dates.length - 1]);
    let H0 = 6, H1 = 22;
    all.forEach(i => { H0 = Math.min(H0, Math.floor(i.start)); H1 = Math.max(H1, Math.ceil(i.end)); });
    H1 = Math.min(24, H1);
    const PX = big ? 52 : 44, cols = `grid-template-columns:34px repeat(${dates.length},minmax(0,1fr))`, td = today();
    const nowH = new Date().getHours() + new Date().getMinutes() / 60;
    const head = `<div class="tgh" style="${cols}"><div></div>${dates.map(d => `<button class="dh2${d === td ? ' today' : ''}" data-act="day" data-d="${d}">${DAYS[wd(d)]}<b>${+d.slice(8)}</b></button>`).join('')}</div>`;
    const body = `<div class="tgb" style="${cols}"><div class="tcol">${Array.from({ length: H1 - H0 }, (_, k) => `<div style="height:${PX}px">${k ? (H0 + k) + 'h' : ''}</div>`).join('')}</div>
      ${dates.map(d => `<div class="gcol" data-act="slot" data-d="${d}" data-h0="${H0}" data-px="${PX}" style="height:${(H1 - H0) * PX}px;background-size:100% ${PX}px">${lanes(all.filter(i => i.date === d)).map(i => evEl(i, (i.start - H0) * PX + 1, (i.end - i.start) * PX - 3, big)).join('')}${d === td && nowH >= H0 && nowH <= H1 ? `<div class="now" style="top:${(nowH - H0) * PX}px"></div>` : ''}</div>`).join('')}</div>`;
    return `<div class="tg">${head}${body}</div>`;
  }
  function monthGrid() {
    const ym = ymOf(S.sel), f = ym + '-01', start = monday(f), last = monthEnd(ym), end = add(monday(last), 6);
    const all = instances(start, end), td = today(), cells = [];
    for (let d = start; d <= end; d = add(d, 1)) cells.push(d);
    return `<div class="mg"><div class="mgh">${DAYS.map(d => `<span>${d}</span>`).join('')}</div><div class="mgb">${cells.map(d => {
      const es = all.filter(i => i.date === d);
      return `<button class="mc${ymOf(d) !== ym ? ' mu' : ''}" data-act="day" data-d="${d}"><span class="dn2${d === td ? ' today' : ''}">${+d.slice(8)}</span>${es.slice(0, 3).map(i => `<i class="pill k-${i.k}" title="${fmtH(i.start)} ${esc(i.title)}">${S.role === 'student' && !i.s.title ? fmtH(i.start) : esc(i.title)}</i>`).join('')}${es.length > 3 ? `<i class="more">+${es.length - 3}</i>` : ''}</button>`;
    }).join('')}</div></div>`;
  }
  function agenda(d) {
    const stu = S.role === 'student', es = instances(d, d);
    if (!es.length) return `<div class="free">Không có buổi nào</div>`;
    return `<div class="ag">${es.map(i => {
      const sub = `${fmtH(i.start)}–${fmtH(i.end)}${i.courtName ? ' · ' + esc(i.courtName) : ''}`;
      const body = stu ? `<div class="li"><b>${esc(i.title)}</b><span class="hint">${sub}</span></div>`
        : `<button class="li c-${i.k}" data-act="occ" data-s="${i.s.id}" data-d="${i.date}"><b>${esc(i.title)}</b><span class="hint">${sub}${i.off ? ' · Đã huỷ' : ''}</span>${payLine(i)}
           <div class="av">${i.s.student_ids.slice(0, 6).map(id => `<span>${esc(ini((S.ix.students.get(id) || {}).name))}</span>`).join('')}${i.s.student_ids.length > 6 ? `<span>+${i.s.student_ids.length - 6}</span>` : ''}</div></button>`;
      return `<div class="t">${fmtH(i.start)}<small>${Math.round((i.end - i.start) * 60)}′</small></div>${body}`;
    }).join('')}</div>`;
  }

  const V = {};
  V.lich = () => {
    const stu = S.role === 'student', mon = monday(S.sel), wk = [0, 1, 2, 3, 4, 5, 6].map(i => add(mon, i));
    const wkT = `${vnShort(wk[0])} – ${vnShort(wk[6])}`;
    const title = { lb: wkT, ngay: `${dayName(S.sel)}, ${vn(S.sel)}`, tuan: wkT, thang: ymLabel(ymOf(S.sel)) }[S.cv];
    const views = [['lb', 'Lịch biểu'], ['ngay', 'Ngày'], ['tuan', 'Tuần'], ['thang', 'Tháng']];
    let body;
    if (S.cv === 'tuan') body = timeGrid(wk, false);
    else if (S.cv === 'ngay') body = timeGrid([S.sel], true);
    else if (S.cv === 'thang') body = monthGrid() + '<p class="hint">Bấm vào một ngày để mở lịch ngày đó.</p>';
    else body = wk.map(d => `<div class="dh"><b>${dayName(d)} ${vnShort(d)}</b>${d === today() ? '<span class="chip wait">Hôm nay</span>' : ''}</div>${agenda(d)}`).join('<div style="height:8px"></div>');
    const empty = !stu && !S.data.schedules.length ? `<div class="note">Chưa có lịch nào. Bấm nút <b>+</b> để thêm buổi tập đầu tiên, hoặc vào Cài đặt để thêm sân và gói học phí trước.</div>` : '';
    return `${empty}<div class="seg segw" style="margin-bottom:10px">${views.map(([k, l]) => `<button class="${k === S.cv ? 'on' : ''}" data-act="cv" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="cnav"><button class="ib2" data-act="nav" data-n="-1" aria-label="Trước">‹</button><b>${title}</b><button class="ib2" data-act="nav" data-n="1" aria-label="Sau">›</button><button class="btn sm" data-act="today">Hôm nay</button></div>
      ${body}
      ${stu ? '' : `<div class="legend"><span><i style="background:var(--e1)"></i>Chưa tới</span><span><i style="background:var(--ewait)"></i>Chưa điểm danh</span><span><i style="background:var(--e2)"></i>Có mặt</span><span><i style="background:var(--eabs)"></i>Vắng</span><span><i style="background:var(--mute)"></i>Đã huỷ</span>${S.cv === 'tuan' ? '<span><b class="pb ok" style="position:static">✓</b> Đã đóng</span><span><b class="pb no" style="position:static">₫</b> Chưa đóng</span>' : ''}<span>${S.cv === 'tuan' || S.cv === 'ngay' ? 'Giữ và kéo buổi tập để đổi giờ. ' : ''}Bấm vào ô trống để thêm buổi</span></div>`}`;
  };

  /* session detail: attendance, cancel, edit, delete */
  function occDetail(sid, date) {
    const s = S.ix.schedules.get(sid); if (!s) return;
    const i = instances(date, date).find(x => x.s.id === sid); if (!i) return;
    const o = i.o || {}, att = { ...(o.attendance || {}) };
    const studs = s.student_ids.map(id => S.ix.students.get(id)).filter(Boolean);
    const price = i.court ? i.court.price_per_hour * (i.end - i.start) : 0;
    const past = isPast(i);
    open(`<h3>${esc(i.title)}</h3>
      <div class="hint">${dayName(date)} ${vn(date)} · ${fmtH(i.start)}–${fmtH(i.end)}${i.courtName ? ' · ' + esc(i.courtName) : ''}</div>
      <div class="hint">${esc(D8.repeatText(s))}</div>
      ${i.off ? `<p><span class="chip g">Buổi này đã huỷ</span> ${esc(o.note || '')}</p>` : ''}
      <form>
      <div class="sec">Điểm danh (${studs.length} học viên)</div>
      ${studs.length ? studs.map(st => `<div class="att"><span>${esc(st.name)}${payBtn(i, st.id, 'occ')}</span><span class="seg" data-att="${st.id}">${Object.entries(ATT).map(([k, l]) => `<button type="button" class="${(markOf(i, st.id) || '') === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</span></div>`).join('') : '<p class="hint">Buổi này chưa có học viên.</p>'}
      <p class="hint">${past ? 'Có mặt thì tính học phí, vắng thì không tính. Buổi đã qua mà chưa điểm danh thì tạm tính tiền như có mặt.' : 'Buổi này chưa diễn ra, điểm danh khi học viên tới. Có mặt thì tính học phí, vắng thì không tính.'} Bấm <b>Chưa đóng</b> dưới tên để đánh dấu đã đóng tiền. Muốn học bù thì tạo một buổi mới.</p>
      <div class="f"><label for="o-n">Ghi chú buổi</label><input id="o-n" name="note" value="${esc(o.note || '')}"></div>
      ${price ? `<label class="chk"><input type="checkbox" name="rent"> Ghi khoản chi thuê sân ${money(price)}</label>` : ''}
      <p class="err"></p>
      <button class="btn pri w" type="submit">Lưu điểm danh</button></form>
      <div class="sec">Thao tác</div>
      <div class="sv"><button class="btn" data-act="editocc" data-s="${sid}" data-d="${date}">Sửa</button>
        <button class="btn" data-act="cancelocc" data-s="${sid}" data-d="${date}">${i.off ? 'Khôi phục buổi' : 'Huỷ buổi'}</button>
        <button class="btn dangr" data-act="delocc" data-s="${sid}" data-d="${date}">Xoá</button></div>`,
      async (fd) => {
        $$('#dr [data-att]').forEach(g => {
          const b = g.querySelector('.on'), id = g.dataset.att, cur = attRaw(o, id), v = b ? b.dataset.v : undefined;
          if (cur.paid) { att[id] = { ...cur, a: v }; if (!v) delete att[id].a; } else if (v) att[id] = v; else delete att[id];
        });
        await Store.saveOcc({ schedule_id: sid, date, attendance: att, note: fd.get('note') || '' });
        if (fd.get('rent')) await Store.insert('transactions', { type: 'out', category: 'Thuê sân', amount: Math.round(price), date, court_id: i.court.id, method: 'Tiền mặt', note: `${i.title} ${vnShort(date)}` });
        await done('Đã lưu điểm danh');
      });
  }

  /* create / edit schedule */
  function schedForm(s, ctx = {}) {
    const D = S.data, isNew = !s;
    const v = s ? { ...s } : { title: '', kind: 'group', court_id: (D.courts[0] || {}).id || '', student_ids: [], start_date: ctx.date || S.sel, start_time: ctx.time || '18:00', duration_min: 90, repeat: 'weekly', weekdays: [wd(ctx.date || S.sel)], interval_n: 1, end_type: 'never', end_date: '', end_count: '', fee_mode: 'plan', fee_amount: '', fee_unit: 'session', note: '', ...ctx.preset };
    if (ctx.occDate) { v.start_date = ctx.occDate; const o = S.occ.get(s.id + '|' + ctx.occDate); if (o && o.time) v.start_time = o.time; if (o && o.court_id) v.court_id = o.court_id; }
    const durs = [30, 45, 60, 75, 90, 105, 120, 150, 180];
    open(`<h3>${isNew ? 'Thêm buổi tập' : 'Sửa buổi tập'}</h3>
      <form autocomplete="off">
      <div class="f"><label for="s-t">Tên buổi / lớp (không bắt buộc)</label><input id="s-t" name="title" value="${esc(v.title)}" placeholder="Để trống sẽ lấy tên học viên"></div>
      <div class="f"><span class="lab">Học viên (${D.students.filter(x => x.active).length ? 'bấm để chọn' : 'chưa có, thêm ở tab Học viên'})</span><div class="picks" data-multi="students">${D.students.filter(x => x.active || v.student_ids.includes(x.id)).map(x => `<button type="button" class="${v.student_ids.includes(x.id) ? 'on' : ''}" data-v="${x.id}">${esc(x.name)}</button>`).join('')}</div></div>
      <div class="f"><label for="s-c">Sân</label><div class="sv cr"><select id="s-c" name="court_id" style="flex:1"><option value="">Chưa chọn</option>${D.courts.map(c => `<option value="${c.id}" ${c.id === v.court_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><button type="button" class="btn sm" id="c-add" aria-label="Thêm sân">＋ Sân</button><button type="button" class="btn sm dangr" id="c-del" aria-label="Xoá sân đang chọn">Xoá</button></div>
        <div class="cnew" id="c-new" hidden><div class="row"><div class="f"><label for="cn-n">Tên sân mới</label><input id="cn-n" placeholder="VD: Sân Kỳ Hoà"></div><div class="f"><label for="cn-p">Giá thuê / giờ (đ)</label><input id="cn-p" class="money" inputmode="numeric" placeholder="120 000"></div></div>
          <div class="f"><label for="cn-a">Địa chỉ (không bắt buộc)</label><input id="cn-a"></div>
          <div class="sv"><button type="button" class="btn sm pri" id="cn-ok">Thêm sân</button><button type="button" class="btn sm" id="cn-x">Huỷ</button></div></div>
        <span class="hint" id="c-msg"></span></div>
      <div class="row"><div class="f"><label for="s-d">${isNew ? 'Ngày bắt đầu' : 'Ngày'}</label><input id="s-d" type="date" name="start_date" required value="${v.start_date}"></div>
        <div class="f"><label for="s-h">Giờ bắt đầu</label><input id="s-h" type="time" name="start_time" required value="${v.start_time}"></div></div>
      <div class="row"><div class="f"><label for="s-l">Thời lượng (phút)</label><input id="s-l" name="duration_min" type="number" min="15" max="600" step="5" list="durs" required value="${v.duration_min}"><datalist id="durs">${durs.map(d => `<option value="${d}">`).join('')}</datalist></div>
        <div class="f"><label for="s-r">Lặp lại</label><select id="s-r" name="repeat">${[['none', 'Không lặp'], ['weekly', 'Hàng tuần'], ['ndays', 'Mỗi N ngày'], ['monthly_date', 'Hàng tháng (theo ngày)'], ['monthly_week', 'Hàng tháng (theo thứ)']].map(([k, l]) => `<option value="${k}" ${v.repeat === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="f" data-show="weekly"><span class="lab">Vào các thứ</span><div class="days" data-multi="weekdays">${DAYS.map((d, k) => `<button type="button" class="${(v.weekdays || []).includes(k) ? 'on' : ''}" data-v="${k}">${d}</button>`).join('')}</div></div>
      <div class="f" data-show="weekly ndays monthly_date monthly_week"><label for="s-i" id="s-il">Lặp mỗi</label><input id="s-i" name="interval_n" type="number" min="1" max="60" value="${v.interval_n || 1}"></div>
      <div class="row" data-show="weekly ndays monthly_date monthly_week"><div class="f"><label for="s-e">Kết thúc</label><select id="s-e" name="end_type">${[['never', 'Không kết thúc'], ['date', 'Đến ngày'], ['count', 'Sau số buổi']].map(([k, l]) => `<option value="${k}" ${v.end_type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="f" data-end="date"><label for="s-ed">Đến ngày</label><input id="s-ed" type="date" name="end_date" value="${v.end_date || ''}"></div>
        <div class="f" data-end="count"><label for="s-ec">Số buổi</label><input id="s-ec" type="number" min="1" name="end_count" value="${v.end_count || ''}"></div></div>
      <div class="f"><label for="s-p">Học phí áp dụng</label><select id="s-p" name="fee_mode"><option value="plan" ${v.fee_mode !== 'custom' ? 'selected' : ''}>Theo gói của từng học viên</option><option value="custom" ${v.fee_mode === 'custom' ? 'selected' : ''}>✎ Tự điền số tiền…</option></select><div class="fees" id="s-fl"></div></div>
      <div class="row" data-fee><div class="f"><label for="s-fa">Số tiền (đ)</label><input id="s-fa" name="fee_amount" class="money" inputmode="numeric" placeholder="500 000" value="${v.fee_amount ? grp(v.fee_amount) : ''}"></div>
        <div class="f"><label for="s-fu">Tính theo</label><select id="s-fu" name="fee_unit">${Object.entries(UNIT).map(([k, l]) => `<option value="${k}" ${v.fee_unit === k ? 'selected' : ''}>${l[0].toUpperCase() + l.slice(1)}</option>`).join('')}</select></div></div>
      <div class="f"><label for="s-n">Ghi chú</label><textarea id="s-n" name="note" rows="2">${esc(v.note || '')}</textarea></div>
      <p class="err"></p>
      <button class="btn pri w" type="submit">Lưu</button></form>`,
      async (fd, f) => {
        const sids = $$('#dr [data-multi="students"] .on').map(b => b.dataset.v);
        const row = {
          title: fd.get('title').trim(), kind: sids.length > 1 ? 'group' : '1-1', court_id: fd.get('court_id') || null,
          student_ids: sids,
          start_date: fd.get('start_date'), start_time: fd.get('start_time'), duration_min: +fd.get('duration_min') || 60,
          repeat: fd.get('repeat'), weekdays: $$('#dr [data-multi="weekdays"] .on').map(b => +b.dataset.v), interval_n: Math.max(1, +fd.get('interval_n') || 1),
          end_type: fd.get('repeat') === 'none' ? 'never' : fd.get('end_type'), end_date: fd.get('end_date') || null, end_count: +fd.get('end_count') || null,
          fee_mode: fd.get('fee_mode'), fee_amount: fd.get('fee_mode') === 'custom' ? parseMoney(fd.get('fee_amount')) : null, fee_unit: fd.get('fee_mode') === 'custom' ? fd.get('fee_unit') : null,
          note: fd.get('note') || ''
        };
        if (row.repeat === 'weekly' && !row.weekdays.length) throw new Error('Chọn ít nhất một thứ trong tuần.');
        if (row.end_type === 'date' && !row.end_date) throw new Error('Chọn ngày kết thúc.');
        if (row.end_type === 'count' && !row.end_count) throw new Error('Nhập số buổi.');
        if (row.fee_mode === 'custom' && !row.fee_amount) throw new Error('Nhập số tiền học phí.');
        if (isNew) { await Store.insert('schedules', row); return done('Đã thêm lịch'); }
        if (s.repeat === 'none' || !ctx.occDate) { await Store.update('schedules', s.id, { ...row, start_date: s.repeat === 'none' ? row.start_date : s.start_date }); return done('Đã lưu'); }
        const date = ctx.occDate;
        ask('Áp dụng thay đổi cho', 'Đây là lịch lặp lại.', [
          { label: 'Chỉ buổi này', run: async () => {
            if (row.start_date !== date || row.duration_min !== s.duration_min || row.title !== s.title || row.student_ids.join() !== s.student_ids.join()) {
              await Store.saveOcc({ schedule_id: s.id, date, status: 'deleted' });
              await Store.insert('schedules', { ...row, repeat: 'none', weekdays: [], end_type: 'never', end_date: null, end_count: null });
            } else await Store.saveOcc({ schedule_id: s.id, date, time: row.start_time, court_id: row.court_id });
            await done('Đã sửa buổi này');
          } },
          { label: 'Từ buổi này trở đi', run: async () => {
            if (date <= s.start_date) await Store.update('schedules', s.id, { ...row, start_date: s.start_date });
            else {
              await Store.update('schedules', s.id, { end_type: 'date', end_date: add(date, -1) });
              await Store.insert('schedules', { ...row, start_date: date, end_count: row.end_type === 'count' ? row.end_count : null });
            }
            await done('Đã sửa các buổi từ ' + vnShort(date));
          } },
          { label: 'Tất cả các buổi', run: async () => { await Store.update('schedules', s.id, { ...row, start_date: s.start_date }); await done('Đã sửa cả chuỗi'); } }]);
      });
    const f = $('#dr form');
    const sync = () => {
      const r = f.repeat.value;
      $$('#dr [data-show]').forEach(el => { el.hidden = !el.dataset.show.split(' ').includes(r); });
      $('#s-il').textContent = { weekly: 'Lặp mỗi (tuần)', ndays: 'Lặp mỗi (ngày)', monthly_date: 'Lặp mỗi (tháng)', monthly_week: 'Lặp mỗi (tháng)' }[r] || 'Lặp mỗi';
      if (r === 'ndays' && +f.interval_n.value === 1 && isNew) f.interval_n.value = 7;
      $$('#dr [data-end]').forEach(el => { el.hidden = el.dataset.end !== f.end_type.value; });
      $('#dr [data-fee]').hidden = f.fee_mode.value !== 'custom';
      feeList();
    };
    /* show what each chosen student pays under their own plan */
    const feeList = () => {
      const el = $('#s-fl'); if (f.fee_mode.value === 'custom') { el.innerHTML = ''; return; }
      const ids = $$('#dr [data-multi="students"] .on').map(b => b.dataset.v);
      el.innerHTML = ids.length ? ids.map(id => { const st = S.ix.students.get(id) || {}, pl = S.ix.plans.get(st.plan_id); return `<div><span>${esc(st.name)}</span><b>${pl ? `${money(st.custom_fee || pl.price)} ${UNIT[pl.mode]}` : '<span class="dn">chưa có gói</span>'}</b></div>`; }).join('') : '<span class="hint">Chọn học viên để xem học phí của từng người.</span>';
    };
    $('#dr [data-multi="students"]').addEventListener('click', () => setTimeout(feeList));
    f.addEventListener('change', sync); sync();
    // add / delete courts without leaving the form
    const csel = $('#s-c'), msg = t => { $('#c-msg').textContent = t || ''; };
    let delArm = null;
    $('#c-add').addEventListener('click', () => { $('#c-new').hidden = false; msg(); $('#cn-n').focus(); });
    $('#cn-x').addEventListener('click', () => { $('#c-new').hidden = true; });
    $('#cn-ok').addEventListener('click', async () => {
      const name = $('#cn-n').value.trim(); if (!name) { msg('Nhập tên sân.'); return; }
      const b = $('#cn-ok'); b.disabled = true;
      try {
        const c = await Store.insert('courts', { name, address: $('#cn-a').value.trim() || null, price_per_hour: parseMoney($('#cn-p').value) || 0 });
        S.data.courts.push(c); S.ix.courts.set(c.id, c);
        csel.insertAdjacentHTML('beforeend', `<option value="${c.id}">${esc(c.name)}</option>`); csel.value = c.id;
        $('#c-new').hidden = true; ['#cn-n', '#cn-p', '#cn-a'].forEach(k => { $(k).value = ''; }); msg('Đã thêm sân ' + name); S.dirty = true;
      } catch (x) { msg(x.message || String(x)); } finally { b.disabled = false; }
    });
    $('#c-del').addEventListener('click', async () => {
      const id = csel.value, c = S.ix.courts.get(id); if (!c) { msg('Chọn sân cần xoá trước.'); return; }
      if (delArm !== id) { delArm = id; const n = S.data.schedules.filter(x => x.court_id === id).length; msg(`Bấm Xoá lần nữa để xoá ${c.name}.${n ? ` ${n} lịch đang dùng sân này sẽ thành "chưa chọn sân".` : ''}`); return; }
      try {
        await Store.remove('courts', id); delArm = null;
        S.data.courts = S.data.courts.filter(x => x.id !== id); S.ix.courts.delete(id);
        csel.querySelector(`option[value="${id}"]`).remove(); csel.value = ''; msg('Đã xoá sân ' + c.name); S.dirty = true;
      } catch (x) { msg(x.message || String(x)); }
    });
    csel.addEventListener('change', () => { delArm = null; msg(); });
  }

  /* ---------------- students ---------------- */
  const phoneLinks = p => phoneDigits(p) ? `<span class="sv" style="margin-top:6px"><a class="btn sm" href="${esc(zalo(p))}" target="_blank" rel="noopener">${ic('<path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.6 8.6 0 0 1-4.2-1.1L3 20l1.2-4.9A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z"/>').replace('<svg', '<svg width="16" height="16" style="vertical-align:-3px;margin-right:4px"')}Zalo</a><a class="btn sm" href="tel:${esc(phoneDigits(p))}">Gọi</a></span>` : '';
  V.hv = () => {
    const D = S.data, q = S.q.toLowerCase(), ym = ymOf(today());
    const list = D.students.filter(s => (S.hvF === 'all' ? s.active : S.hvF === 'off' ? !s.active : studentDebt(s.id) > 0))
      .filter(s => !q || s.name.toLowerCase().includes(q) || phoneDigits(s.phone).includes(q.replace(/\D/g, '') || '§')).sort((a, b) => first(a.name).localeCompare(first(b.name), 'vi'));
    if (!D.students.length) return `<div class="empty">Chưa có học viên nào.<br>Bấm nút <b>+</b> để thêm học viên đầu tiên.</div>`;
    return `<input class="search" id="q" type="search" placeholder="Tìm tên hoặc số điện thoại" value="${esc(S.q)}">
      <div class="filt">${[['all', 'Đang học'], ['debt', 'Còn nợ'], ['off', 'Đã nghỉ']].map(([k, l]) => `<button class="${k === S.hvF ? 'on' : ''}" data-act="hvf" data-v="${k}">${l}</button>`).join('')}</div>
      ${list.length ? list.map(s => {
        const debt = studentDebt(s.id), plan = S.ix.plans.get(s.plan_id), pk = packageInfo(s), m = monthOf(s.id, ym);
        return `<button class="lc" data-act="student" data-id="${s.id}"><span class="ava">${esc(ini(s.name))}</span><span class="m"><b>${esc(s.name)}</b><span class="hint">${plan ? esc(plan.name) : 'Chưa chọn gói'} · ${m.n} buổi tháng này${pk ? ' · ' + pkText(pk) : ''}</span></span>
          <span class="rt">${debt ? `<b class="dn">${money(debt)}</b><br><span class="hint">còn nợ</span>` : '<span class="chip ok">Đủ</span>'}</span></button>`;
      }).join('') : '<div class="empty">Không có học viên phù hợp.</div>'}`;
  };
  function studentForm(s) {
    const D = S.data, v = s || { name: '', phone: '', plan_id: (D.plans[0] || {}).id || '', custom_fee: null, note: '', active: true };
    const vp = S.ix.plans.get(v.plan_id), cust = !!v.custom_fee || !D.plans.length;
    const cMode = vp && vp.mode !== 'package' ? vp.mode : 'session';
    open(`<h3>${s ? 'Sửa học viên' : 'Thêm học viên'}</h3><form autocomplete="off">
      <div class="f"><label for="h-n">Họ tên</label><input id="h-n" name="name" required value="${esc(v.name)}"></div>
      <div class="f"><label for="h-p">Số điện thoại (Zalo)</label><input id="h-p" name="phone" inputmode="tel" value="${esc(v.phone || '')}"></div>
      <div class="f"><label for="h-g">Học phí</label><select id="h-g" name="plan_id"><option value="">Chưa chọn</option>${D.plans.map(p => `<option value="${p.id}" ${!cust && p.id === v.plan_id ? 'selected' : ''}>${esc(p.name)} · ${money(p.price)} ${UNIT[p.mode]}</option>`).join('')}<option value="__c" ${cust ? 'selected' : ''}>✎ Tự điền số tiền…</option></select>
        <span class="hint">Chọn gói có sẵn, hoặc tự điền số tiền. Học 1-1 hay học nhóm thì tuỳ buổi bạn xếp trên lịch.</span></div>
      <div data-cust>
        <div class="f"><label for="h-f">Số tiền (đ)</label><input id="h-f" name="fee" class="money" inputmode="numeric" placeholder="VD: 280 000" value="${v.custom_fee ? grp(v.custom_fee) : ''}"></div>
        <div class="f"><span class="lab">Tính theo</span><div class="seg segw" data-pick="cmode">${[['session', 'Mỗi buổi'], ['hour', 'Mỗi giờ'], ['month', 'Mỗi tháng']].map(([k, l]) => `<button type="button" class="${k === cMode ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>
          <span class="hint">Số tiền này được lưu thành một gói học phí để dùng lại cho học viên khác.</span></div>
      </div>
      <div class="f"><label for="h-m">Ghi chú</label><textarea id="h-m" name="note" rows="2" placeholder="Trình độ, mục tiêu, tay thuận…">${esc(v.note || '')}</textarea></div>
      ${s ? `<label class="chk"><input type="checkbox" name="active" ${v.active ? 'checked' : ''}> Đang học</label>` : ''}
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>`,
      async fd => {
        const row = { name: fd.get('name').trim(), phone: fd.get('phone').trim(), plan_id: fd.get('plan_id') || null, custom_fee: null, note: fd.get('note') || '', active: s ? !!fd.get('active') : true };
        if (!row.name) throw new Error('Nhập họ tên.');
        if (row.plan_id === '__c') {
          const price = parseMoney(fd.get('fee')), mode = $('#dr [data-pick="cmode"] .on').dataset.v;
          if (!price) throw new Error('Nhập số tiền học phí.');
          const same = S.data.plans.find(p => p.mode === mode && +p.price === price);
          row.plan_id = same ? same.id : (await Store.insert('plans', { name: `${grp(price)} đ/${{ session: 'buổi', hour: 'giờ', month: 'tháng' }[mode]}`, mode, price, sessions: null })).id;
        }
        if (s) await Store.update('students', s.id, row); else await Store.insert('students', row);
        await done(s ? 'Đã lưu' : 'Đã thêm học viên');
      });
    const sync = () => { $('#dr [data-cust]').hidden = $('#h-g').value !== '__c'; };
    $('#h-g').addEventListener('change', () => { sync(); if ($('#h-g').value === '__c') $('#h-f').focus(); }); sync();
  }
  /* Paid / not paid toggle for one student on one session. */
  function payBtn(i, sid, back) {
    const j = billOf(i, sid); if (!j) return '';
    const pd = paidOf(j, sid), due = dueOf(j, sid), mo = j !== i ? `Tháng ${+i.date.slice(5, 7)} · ` : '';
    return `<br><button type="button" class="paytg ${pd ? 'on' : ''}" data-act="paid" data-s="${j.s.id}" data-d="${j.date}" data-st="${sid}" data-back="${back}" data-rs="${i.s.id}" data-rd="${i.date}">${mo}${pd ? `Đã đóng ${money(pd.amt)}` : `Chưa đóng · ${money(due)}`}</button>`;
  }
  const attChip = (i, sid) => { const a = markOf(i, sid); return a === 'present' ? '<span class="chip ok">Có mặt</span>' : a === 'absent' ? '<span class="chip debt">Vắng</span>' : `<span class="chip wait">${isPast(i) ? 'Chưa điểm danh' : 'Chưa tới'}</span>`; };
  function studentDetail(id) {
    const s = S.ix.students.get(id); if (!s) return;
    const plan = S.ix.plans.get(s.plan_id), debt = studentDebt(id), pk = packageInfo(s), bal = (ledger().get(id) || {}).balance || 0;
    const recent = instances(add(today(), -60), add(today(), 14), { active: true }).filter(i => i.s.student_ids.includes(id)).reverse();
    const m = monthOf(id, ymOf(today()));
    const scheds = S.data.schedules.filter(x => x.student_ids.includes(id) && (x.end_type !== 'date' || !x.end_date || x.end_date >= today()) && (x.repeat !== 'none' || x.start_date >= today()));
    const pays = allTx().filter(t => t.student_id === id && t.type === 'in').sort((a, b) => a.date < b.date ? 1 : -1);
    const fee = s.custom_fee || (plan && plan.price) || 0;
    open(`<h3>${esc(s.name)}</h3><div class="hint">${s.phone ? esc(s.phone) + ' · ' : ''}${plan ? esc(plan.name) : 'Chưa chọn gói'}${fee ? ' · ' + money(fee) : ''}${s.active ? '' : ' · Đã nghỉ'}</div>
      ${phoneLinks(s.phone)}
      ${s.note ? `<p class="hint">${esc(s.note)}</p>` : ''}
      <div class="kpis" style="margin-top:14px"><div class="card kpi"><div class="l">Tháng này</div><div class="v">${m.n} buổi</div><div class="s">${money(m.fee)}${m.abs ? ` · vắng ${m.abs}` : ''}</div></div>
        <div class="card kpi"><div class="l">${bal < 0 ? 'Trả trước' : 'Còn nợ'}</div><div class="v ${debt ? 'dn' : 'up'}">${money(Math.abs(bal))}</div></div>
        ${pk ? `<div class="card kpi"><div class="l">Gói buổi</div><div class="v">${pk.none ? 'Chưa mua' : `còn ${pk.left}/${pk.total}`}</div></div>` : ''}</div>
      <div class="sec">Lịch đang học</div>${scheds.length ? scheds.map(x => `<div class="att"><span><b>${esc(titleOf(x))}</b><br><span class="hint">${esc(D8.repeatText(x))} · ${x.start_time}</span></span></div>`).join('') : '<p class="hint">Chưa có lịch.</p>'}
      <div class="sec">Điểm danh</div>${recent.slice(0, 12).map(i => `<div class="att"><span>${vnShort(i.date)} · ${esc(i.title)}${payBtn(i, id, 'student')}</span>${attChip(i, id)}</div>`).join('') || '<p class="hint">Chưa có buổi nào.</p>'}
      <div class="sec">Đã đóng tiền</div>${pays.slice(0, 8).map(t => `<div class="att"><span>${vn(t.date)}${t.virtual ? ' · ' + esc(t.note) : t.method ? ' · ' + esc(t.method) : ''}</span><b>${money(t.amount)}</b></div>`).join('') || '<p class="hint">Chưa có.</p>'}
      <div class="sv" style="margin-top:16px"><button class="btn" data-act="editstudent" data-id="${id}">Sửa</button><button class="btn" data-act="pay" data-student="${id}">Đóng nhiều buổi</button><button class="btn" data-act="fee" data-id="${id}">Chi tiết học phí</button>
        <button class="btn dangr" data-act="delstudent" data-id="${id}">Xoá</button></div>`);
  }

  /* ---------------- tuition ---------------- */
  V.hp = () => {
    const D = S.data, ym = S.hpM, L = ledger();
    const rows = D.students.map(s => ({ s, m: monthOf(s.id, ym), bal: (L.get(s.id) || {}).balance || 0 })).filter(r => r.s.active || r.bal || r.m.fee || r.m.paid);
    const debtors = rows.filter(r => r.bal > 0);
    const list = rows.filter(r => S.hpF === 'all' || (S.hpF === 'debt' && r.bal > 0) || (S.hpF === 'paid' && r.bal <= 0)).sort((a, b) => b.bal - a.bal);
    const fee = sum(rows, r => r.m.fee), paid = sum(rows, r => r.m.paid);
    const lowPk = D.students.filter(s => s.active).map(s => [s, packageInfo(s)]).filter(([, p]) => p && (p.none || p.left <= 1));
    return `<div class="kpis"><div class="card kpi big"><div class="l">Tổng học phí còn nợ</div><div class="v">${money(sum(debtors, r => r.bal))}</div><div class="s">${debtors.length} học viên còn nợ</div></div></div>
      <div class="cnav"><button class="ib2" data-act="hpm" data-n="-1" aria-label="Tháng trước">‹</button><b>${ymLabel(ym)}</b><button class="ib2" data-act="hpm" data-n="1" aria-label="Tháng sau">›</button></div>
      <div class="kpis"><div class="card kpi"><div class="l">Học phí phát sinh</div><div class="v">${money(fee)}</div><div class="s">${sum(rows, r => r.m.n)} lượt có mặt</div></div><div class="card kpi"><div class="l">Đã thu trong tháng</div><div class="v up">${money(paid)}</div></div></div>
      <p class="hint" style="margin-top:-4px">Học phí tự cộng theo điểm danh: có mặt thì tính, vắng thì không. Khi học viên đóng tiền, bấm <b>Chưa đóng</b> ở từng buổi (trong lịch hoặc trang học viên) hoặc bấm <b>Đóng tiền</b> để đóng nhiều buổi một lần. Gói N buổi thì thêm khoản thu khi học viên mua gói.</p>
      ${lowPk.length ? `<div class="note"><b>Gói sắp hết buổi:</b> ${lowPk.map(([s, p]) => `${esc(s.name)} (${pkText(p)})`).join(', ')}</div>` : ''}
      <div class="sv" style="margin-bottom:12px"><div class="filt" style="flex:1;margin:0">${[['all', 'Tất cả'], ['debt', 'Còn nợ'], ['paid', 'Đã đủ']].map(([k, l]) => `<button class="${k === S.hpF ? 'on' : ''}" data-act="hpf" data-v="${k}">${l}</button>`).join('')}</div><button class="btn sm" data-act="charge">+ Khoản thu khác</button></div>
      ${list.length ? list.map(({ s, m, bal }) => `<div class="lc"><button class="m" style="border:0;background:none;text-align:left;padding:0;color:inherit" data-act="fee" data-id="${s.id}"><b>${esc(s.name)}</b><span class="hint">${m.n} buổi${m.abs ? `, vắng ${m.abs}` : ''} · ${money(m.fee)}${m.paid ? ` · đã đóng ${money(m.paid)}` : ''}</span><br>${bal > 0 ? '<span class="chip debt">Còn nợ</span>' : bal < 0 ? `<span class="chip ok">Trả trước ${money(-bal)}</span>` : '<span class="chip ok">Đã đủ</span>'}</button>
          <span class="rt">${bal > 0 ? `<b class="dn">${money(bal)}</b><div class="sv" style="justify-content:flex-end;margin-top:4px"><button class="btn sm" data-act="remind" data-id="${s.id}">Nhắc</button><button class="btn sm pri" data-act="pay" data-student="${s.id}">Đóng tiền</button></div>` : ''}</span></div>`).join('')
      : '<div class="empty">Chưa có học viên nào trong danh sách này.</div>'}`;
  };
  /* What a student owes for one month, session by session. */
  function feeDetail(sid, ym = S.hpM) {
    const s = S.ix.students.get(sid); if (!s) return;
    const m = monthOf(sid, ym), bal = (ledger().get(sid) || {}).balance || 0;
    open(`<h3>${esc(s.name)}</h3><div class="hint">Học phí ${ymLabel(ym).toLowerCase()}</div>
      <div class="kpis" style="margin-top:12px"><div class="card kpi"><div class="l">Phát sinh tháng</div><div class="v">${money(m.fee)}</div></div><div class="card kpi"><div class="l">${bal < 0 ? 'Trả trước (tổng)' : 'Còn nợ (tổng)'}</div><div class="v ${bal > 0 ? 'dn' : 'up'}">${money(Math.abs(bal))}</div></div></div>
      <div class="sec">Các buổi (${m.n} có mặt${m.abs ? `, ${m.abs} vắng` : ''})</div>
      ${m.ses.map(x => `<div class="att"><span>${vnShort(x.i.date)} · ${esc(x.i.title)}<br>${attChip(x.i, sid)}${x.unit === 'package' ? ' <span class="hint">trừ vào gói</span>' : x.unit === 'month' && x.a === 'present' && !x.amount ? ' <span class="hint">đã tính theo tháng</span>' : ''}${payBtn(x.i, sid, 'fee')}</span><b>${money(x.amount)}</b></div>`).join('') || '<p class="hint">Không có buổi nào đã diễn ra.</p>'}
      ${m.ch.length ? `<div class="sec">Khoản thu khác</div>${m.ch.map(c => `<button class="att" style="width:100%;border:0;border-bottom:1px solid var(--line);background:none;color:inherit;text-align:left" data-act="charge" data-id="${c.id}"><span>${esc(c.title)}</span><b>${money(c.amount)}</b></button>`).join('')}` : ''}
      ${m.pays.length ? `<div class="sec">Đã đóng trong tháng</div>${m.pays.map(t => `<div class="att"><span>${vn(t.date)}${t.virtual ? ' · ' + esc(t.note) : t.method ? ' · ' + esc(t.method) : ''}</span><b class="up">${money(t.amount)}</b></div>`).join('')}` : ''}
      <div class="sv" style="margin-top:16px"><button class="btn pri" data-act="pay" data-student="${sid}">Đóng nhiều buổi</button>${bal > 0 ? `<button class="btn" data-act="remind" data-id="${sid}">Nhắc</button>` : ''}<button class="btn" data-act="charge" data-student="${sid}">+ Khoản thu khác</button></div>`);
  }
  function chargeForm(c, sid) {
    const D = S.data, v = c || { student_id: sid || '', title: '', amount: '', due_date: today(), kind: 'normal', sessions: '', period: '' };
    open(`<h3>${c ? 'Khoản thu khác' : 'Thêm khoản thu khác'}</h3><p class="hint">Dùng cho khoản không tính theo buổi: mua gói N buổi, phí thi đấu, mua vợt hộ…</p><form autocomplete="off">
      <div class="f"><label for="c-s">Học viên</label><select id="c-s" name="student_id" required><option value="">Chọn học viên</option>${D.students.map(s => `<option value="${s.id}" ${s.id === v.student_id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
      <div class="f"><label for="c-k">Loại</label><select id="c-k" name="kind"><option value="normal" ${v.kind !== 'package' ? 'selected' : ''}>Khoản thu thường</option><option value="package" ${v.kind === 'package' ? 'selected' : ''}>Mua gói N buổi</option></select></div>
      <div class="f"><label for="c-t">Nội dung</label><input id="c-t" name="title" required value="${esc(v.title)}"></div>
      <div class="row"><div class="f"><label for="c-a">Số tiền (đ)</label><input id="c-a" name="amount" class="money" inputmode="numeric" required value="${v.amount ? grp(v.amount) : ''}" placeholder="500 000"></div>
        <div class="f"><label for="c-d">Ngày</label><input id="c-d" name="due_date" type="date" value="${v.due_date || today()}"></div></div>
      <div class="f" data-pk><label for="c-n">Số buổi trong gói</label><input id="c-n" name="sessions" type="number" min="1" value="${v.sessions || ''}"></div>
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>
      ${c ? `<button class="btn dangr w" style="margin-top:10px" data-act="delcharge" data-id="${c.id}">Xoá khoản thu</button>` : ''}`,
      async fd => {
        const d = fd.get('due_date') || today();
        const row = { student_id: fd.get('student_id'), kind: fd.get('kind'), title: fd.get('title').trim(), amount: parseMoney(fd.get('amount')), due_date: d, sessions: fd.get('kind') === 'package' ? (+fd.get('sessions') || null) : null, period: ymOf(d) };
        if (!row.student_id) throw new Error('Chọn học viên.');
        if (!row.title) throw new Error('Nhập nội dung.');
        if (!row.amount) throw new Error('Nhập số tiền.');
        if (row.kind === 'package' && !c) row.created_at = d + 'T00:00:00Z';
        if (c) await Store.update('charges', c.id, row); else await Store.insert('charges', row);
        await done('Đã lưu khoản thu');
      });
    const f = $('#dr form'), st = $('#c-s'), k = $('#c-k');
    const fill = () => {
      $('#dr [data-pk]').hidden = k.value !== 'package';
      const s = S.ix.students.get(st.value), p = s && S.ix.plans.get(s.plan_id);
      if (k.value === 'package' && p && p.mode === 'package' && !c) { f.title.value = p.name; f.amount.value = grp(s.custom_fee || p.price); f.sessions.value = p.sessions || ''; }
    };
    k.addEventListener('change', fill); st.addEventListener('change', fill); fill();
  }
  /* Mark several unpaid sessions (and other charges) as paid in one go. */
  function payForm(sid) {
    const D = S.data, owe = id => unpaidItems(id).length;
    const list = id => { const it = unpaidItems(id); return it.length ? it.map((x, n) => `<label class="chk pi"><input type="checkbox" name="it" value="${n}" checked><span>${vnShort(x.date)} · ${esc(x.title)}${x.kind === 'c' ? ' <span class="hint">(khoản thu khác)</span>' : ''}</span><b>${money(x.amount)}</b></label>`).join('') : '<p class="hint">Học viên này không còn buổi nào chưa đóng.</p>'; };
    open(`<h3>Đánh dấu đã đóng tiền</h3><form autocomplete="off">
      <div class="f"><label for="p-s">Học viên</label><select id="p-s" name="student_id" required><option value="">Chọn học viên</option>${D.students.map(s => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.name)}${owe(s.id) ? ` · ${owe(s.id)} khoản chưa đóng` : ''}</option>`).join('')}</select></div>
      <div class="sec">Các buổi chưa đóng</div><div id="p-l">${sid ? list(sid) : ''}</div>
      <p class="hint" id="p-t"></p>
      <div class="row"><div class="f"><label for="p-d">Ngày đóng</label><input id="p-d" name="date" type="date" value="${today()}"></div>
        <div class="f"><label for="p-m">Hình thức</label><select id="p-m" name="method"><option>Tiền mặt</option><option>Chuyển khoản</option></select></div></div>
      <p class="err"></p><button class="btn pri w" type="submit">Đánh dấu đã đóng</button></form>`,
      async fd => {
        const id = fd.get('student_id'); if (!id) throw new Error('Chọn học viên.');
        const it = unpaidItems(id), pick = fd.getAll('it').map(n => it[+n]).filter(Boolean);
        if (!pick.length) throw new Error('Chọn ít nhất một buổi.');
        const opts = { date: fd.get('date') || today(), method: fd.get('method') };
        for (const x of pick) {
          if (x.kind === 's') await setPaid(x.i.s.id, x.i.date, id, true, opts);
          else await Store.insert('transactions', { type: 'in', category: 'Học phí', student_id: id, charge_id: x.c.id, amount: x.amount, date: opts.date, method: opts.method, note: x.title });
        }
        await done(`Đã đóng ${pick.length} khoản · ${money(sum(pick, x => x.amount))}`);
      });
    const tot = () => { const id = $('#p-s').value, it = unpaidItems(id), pk = [...document.querySelectorAll('#dr [name=it]:checked')].map(c => it[+c.value]).filter(Boolean); $('#p-t').textContent = pk.length ? `Tổng: ${money(sum(pk, x => x.amount))} (${pk.length} khoản)` : ''; };
    $('#p-s').addEventListener('change', e => { $('#p-l').innerHTML = e.target.value ? list(e.target.value) : ''; tot(); });
    $('#p-l').addEventListener('change', tot); tot();
  }
  function remind(sid) {
    const s = S.ix.students.get(sid) || {}, left = studentDebt(sid), m = monthOf(sid, S.hpM);
    const un = unpaidItems(sid).filter(x => x.kind === 's'), ds = un.map(x => vnShort(x.date));
    const msg = un.length ? `Chào ${first(s.name)}, em còn ${un.length} buổi chưa đóng học phí (${ds.length > 8 ? ds.slice(0, 8).join(', ') + '…' : ds.join(', ')}). Tổng em cần đóng ${money(left)}. Em chuyển khoản hoặc gửi trực tiếp buổi tới nhé. Cảm ơn em!`
      : `Chào ${first(s.name)}, học phí ${ymLabel(S.hpM).toLowerCase()} của em: ${m.n} buổi, ${money(m.fee)}. Tổng em còn cần đóng ${money(left)}. Em chuyển khoản hoặc gửi trực tiếp buổi tới nhé. Cảm ơn em!`;
    const phone = phoneDigits(s.phone);
    open(`<h3>Nhắc học phí</h3><p class="hint">Sửa tin nhắn nếu cần, bấm Copy rồi mở Zalo để dán và gửi.</p>
      <div class="f"><textarea id="rm" rows="5" aria-label="Tin nhắn">${esc(msg)}</textarea></div>
      <div class="sv"><button class="btn pri" style="flex:1" data-act="copy">Copy tin nhắn</button>${phone ? `<a class="btn" style="display:grid;place-items:center;text-decoration:none;color:inherit" href="${esc(zalo(phone))}" target="_blank" rel="noopener">Mở Zalo</a><a class="btn" style="display:grid;place-items:center;text-decoration:none;color:inherit" id="sms" href="sms:${esc(phone)}?body=${encodeURIComponent(msg)}">SMS</a>` : ''}</div>
      ${phone ? `<p class="hint">Số điện thoại: ${esc(s.phone)}</p>` : '<p class="hint">Học viên chưa có số điện thoại.</p>'}`);
    $('#rm').addEventListener('input', e => { const a = $('#sms'); if (a) a.href = `sms:${phone}?body=${encodeURIComponent(e.target.value)}`; });
  }

  /* ---------------- income / expense ---------------- */
  function rangeOf(r) {
    const t = today(), ym = ymOf(t);
    switch (r) {
      case 'week': return [monday(t), add(monday(t), 6)];
      case 'month': return [ym + '-01', monthEnd(ym)];
      case 'last': { const p = addMonth(ym, -1); return [p + '-01', monthEnd(p)]; }
      case '3m': return [addMonth(ym, -2) + '-01', monthEnd(ym)];
      case 'year': return [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'];
      case 'lastyear': { const y = +t.slice(0, 4) - 1; return [y + '-01-01', y + '-12-31']; }
      case 'all': { const ds = S.data.transactions.map(x => x.date).concat(S.data.schedules.map(x => x.start_date)).sort(); return [ds[0] || t, t]; }
      case 'custom': return [S.bcFrom || ym + '-01', S.bcTo || t];
      default: return [ym + '-01', monthEnd(ym)];
    }
  }
  V.tc = () => {
    const D = S.data, [from, to] = rangeOf(S.tcR);
    const list = allTx().filter(t => t.date >= from && t.date <= to).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (a.created_at || '') < (b.created_at || '') ? 1 : -1);
    const tin = sum(list.filter(t => t.type === 'in'), t => t.amount), tout = sum(list.filter(t => t.type === 'out'), t => t.amount);
    const days = [...new Set(list.map(t => t.date))];
    const quick = D.categories.filter(c => !(c.type === 'in' && c.name === 'Học phí')).sort((a, b) => a.type === b.type ? 0 : a.type === 'out' ? -1 : 1);
    const label = t => t.student_id ? (S.ix.students.get(t.student_id) || {}).name : t.court_id ? (S.ix.courts.get(t.court_id) || {}).name : '';
    return `<div class="seg segw" style="margin-bottom:12px">${[['week', 'Tuần này'], ['month', 'Tháng này'], ['last', 'Tháng trước'], ['year', 'Năm nay']].map(([k, l]) => `<button class="${k === S.tcR ? 'on' : ''}" data-act="tcr" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="kpis"><div class="card kpi big"><div class="l">Còn lại (${vnShort(from)} – ${vnShort(to)})</div><div class="v">${money(tin - tout)}</div></div>
        <div class="card kpi"><div class="l">Tiền vào</div><div class="v up">${money(tin)}</div></div><div class="card kpi"><div class="l">Tiền ra</div><div class="v dn">${money(tout)}</div></div></div>
      <div class="hint" style="margin-bottom:6px">Ghi nhanh</div>
      <div class="filt wrap">${quick.map(c => `<button class="${c.type === 'in' ? 'qin' : ''}" data-act="tx" data-type="${c.type}" data-cat="${esc(c.name)}">${c.type === 'in' ? '+ Thu: ' : '+ '}${esc(c.name)}</button>`).join('')}<button class="qadd" data-act="addquick">＋ Thêm nút</button></div>
      <p class="hint" style="margin-top:-4px">Học phí tự vào đây khi bạn đánh dấu <b>Đã đóng</b> ở buổi học hoặc tab Học phí, nên không cần ghi tay.</p>
      ${days.length ? days.map(d => `<div class="dl">${dayName(d)}, ${vn(d)}</div>` + list.filter(t => t.date === d).map(t => `<button class="lc" ${t.virtual ? `data-act="occ" data-s="${t.schedule_id}" data-d="${t.odate}"` : `data-act="tx" data-id="${t.id}"`}><span class="ava" style="background:${t.type === 'in' ? 'var(--ok)' : 'var(--spend)'}">${t.type === 'in' ? '+' : '−'}</span><span class="m"><b>${esc(t.category)}</b><span class="hint">${esc([label(t), t.note, t.method].filter(Boolean).join(' · '))}</span></span><b class="rt ${t.type === 'in' ? 'up' : ''}">${t.type === 'in' ? '+' : '−'}${grp(t.amount)}</b></button>`).join('')).join('')
      : '<div class="empty">Chưa có khoản thu chi nào trong khoảng này.</div>'}`;
  };
  function txForm(t, type, cat) {
    const D = S.data, v = t || { type: type || 'out', category: cat || '', amount: '', date: today(), court_id: '', student_id: '', method: 'Tiền mặt', note: '' };
    const cats = ty => D.categories.filter(c => c.type === ty && !(ty === 'in' && c.name === 'Học phí')).map(c => c.name);
    const catOpts = (ty, sel) => { const l = cats(ty); if (sel && !l.includes(sel)) l.push(sel); return l.map(c => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join(''); };
    open(`<h3>${t ? 'Sửa khoản' : 'Thêm khoản'} ${v.type === 'in' ? 'thu' : 'chi'}</h3><form autocomplete="off">
      <div class="f"><span class="lab">Loại</span><div class="seg segw" data-pick="type"><button type="button" class="${v.type === 'out' ? 'on' : ''}" data-v="out">Chi</button><button type="button" class="${v.type === 'in' ? 'on' : ''}" data-v="in">Thu</button></div></div>
      <div class="f"><label for="t-c">Danh mục</label><select id="t-c" name="category">${catOpts(v.type, v.category)}</select></div>
      <div class="row"><div class="f"><label for="t-a">Số tiền (đ)</label><input id="t-a" name="amount" class="money" inputmode="numeric" required value="${v.amount ? grp(v.amount) : ''}" placeholder="0"></div>
        <div class="f"><label for="t-d">Ngày</label><input id="t-d" name="date" type="date" value="${v.date}"></div></div>
      <div class="f"><label for="t-s">Sân (tuỳ chọn)</label><select id="t-s" name="court_id"><option value="">Không</option>${D.courts.map(c => `<option value="${c.id}" ${c.id === v.court_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      ${v.student_id ? `<p class="hint" data-in>Khoản học phí của ${esc((S.ix.students.get(v.student_id) || {}).name || '')}.</p>` : '<span data-in></span>'}
      <div class="row"><div class="f"><label for="t-m">Hình thức</label><select id="t-m" name="method">${['Tiền mặt', 'Chuyển khoản'].map(m => `<option ${m === v.method ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="f"><label for="t-n">Ghi chú</label><input id="t-n" name="note" value="${esc(v.note || '')}"></div></div>
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>
      ${t ? `<button class="btn dangr w" style="margin-top:10px" data-act="deltx" data-id="${t.id}">Xoá khoản này</button>` : ''}`,
      async fd => {
        const ty = $('#dr [data-pick="type"] .on').dataset.v;
        const row = { type: ty, category: fd.get('category') || 'Khác', amount: parseMoney(fd.get('amount')), date: fd.get('date') || today(), court_id: fd.get('court_id') || null, student_id: ty === 'in' && t ? (t.student_id || null) : null, method: fd.get('method'), note: fd.get('note') || '' };
        if (!row.amount) throw new Error('Nhập số tiền.');
        if (t) await Store.update('transactions', t.id, row); else await Store.insert('transactions', row);
        await done('Đã lưu');
      });
    const sync = () => { const ty = $('#dr [data-pick="type"] .on').dataset.v; $('#dr [data-in]').hidden = ty !== 'in'; $('#dr h3').textContent = `${t ? 'Sửa khoản' : 'Thêm khoản'} ${ty === 'in' ? 'thu' : 'chi'}`; };
    $('#dr [data-pick="type"]').addEventListener('click', () => setTimeout(() => { const ty = $('#dr [data-pick="type"] .on').dataset.v; $('#t-c').innerHTML = catOpts(ty, ''); sync(); }));
    sync();
  }

  /* Add a quick-entry button (a category) right from Thu chi. */
  function quickForm() {
    open(`<h3>Thêm nút ghi nhanh</h3><form autocomplete="off">
      <div class="f"><span class="lab">Loại</span><div class="seg segw" data-pick="type"><button type="button" class="on" data-v="out">Khoản chi</button><button type="button" data-v="in">Khoản thu</button></div></div>
      <div class="f"><label for="q-n">Tên nút</label><input id="q-n" name="name" required placeholder="VD: Thay dây vợt"></div>
      <p class="hint">Nút mới hiện ngay ở phần Ghi nhanh. Xoá nút trong Cài đặt › Danh mục thu chi.</p>
      <p class="err"></p><button class="btn pri w" type="submit">Thêm</button></form>`,
      async fd => {
        const type = $('#dr [data-pick="type"] .on').dataset.v, name = fd.get('name').trim();
        if (!name) throw new Error('Nhập tên.');
        if (type === 'in' && name.toLowerCase() === 'học phí') throw new Error('Học phí được ghi tự động khi đánh dấu đã đóng.');
        if (S.data.categories.some(c => c.type === type && c.name === name)) throw new Error('Đã có nút này.');
        await Store.insert('categories', { type, name });
        await done('Đã thêm nút ' + name);
      });
  }

  /* ---------------- reports ---------------- */
  const GLabel = { hour: 'giờ trong ngày', day: 'ngày', week: 'tuần', month: 'tháng', year: 'năm' };
  function report() {
    const D = S.data, [from, to] = rangeOf(S.bcR), g = S.bcG;
    const tx = allTx().filter(t => t.date >= from && t.date <= to);
    const ins = instances(from, to > today() ? today() : to, { active: true });
    const key = d => g === 'day' ? d : g === 'week' ? monday(d) : g === 'month' ? ymOf(d) : d.slice(0, 4);
    const lab = k => g === 'day' ? vnShort(k) : g === 'week' ? vnShort(k) : g === 'month' ? `T${+k.slice(5)}/${k.slice(2, 4)}` : k;
    let buckets = [];
    if (g === 'hour') { for (let h = 0; h < 24; h++) buckets.push({ k: h, label: h + 'h', tin: 0, tout: 0, hours: 0, n: 0 }); }
    else {
      const seen = new Set(); let d = from, guard = 0;
      while (d <= to && guard++ < 4000) { const k = key(d); if (!seen.has(k)) { seen.add(k); buckets.push({ k, label: lab(k), tin: 0, tout: 0, hours: 0, n: 0 }); } d = add(d, 1); }
    }
    const bm = new Map(buckets.map(b => [b.k, b]));
    if (g === 'hour') ins.forEach(i => { let h = i.start; while (h < i.end - 1e-9) { const b = bm.get(Math.floor(h)); const step = Math.min(Math.floor(h) + 1, i.end) - h; if (b) b.hours += step; h += step; } const b0 = bm.get(Math.floor(i.start)); if (b0) b0.n++; });
    else {
      tx.forEach(t => { const b = bm.get(key(t.date)); if (b) { if (t.type === 'in') b.tin += +t.amount; else b.tout += +t.amount; } });
      ins.forEach(i => { const b = bm.get(key(i.date)); if (b) { b.hours += i.end - i.start; b.n++; } });
    }
    if (g === 'hour') { const used = buckets.filter(b => b.hours > 0); if (used.length) { const a = used[0].k, z = used[used.length - 1].k; buckets = buckets.filter(b => b.k >= a && b.k <= z); } }
    const tin = sum(tx.filter(t => t.type === 'in'), t => t.amount), tout = sum(tx.filter(t => t.type === 'out'), t => t.amount);
    const hours = sum(ins, i => i.end - i.start);
    const byCat = {}; tx.forEach(t => { const k = t.type + '|' + t.category; byCat[k] = (byCat[k] || 0) + +t.amount; });
    const byStu = {}; tx.filter(t => t.type === 'in' && t.student_id).forEach(t => { byStu[t.student_id] = (byStu[t.student_id] || 0) + +t.amount; });
    const stuRows = D.students.map(s => { const my = ins.filter(i => i.s.student_ids.includes(s.id) && attOf(i, s.id) === 'present'); return { s, n: my.length, h: sum(my, i => i.end - i.start), paid: byStu[s.id] || 0, debt: studentDebt(s.id), bal: (ledger().get(s.id) || {}).balance || 0 }; }).filter(r => r.n || r.paid || r.debt);
    const debt = sum(D.students, s => studentDebt(s.id));
    const L = ledger(), accrued = sum([...L.values()], e => sum(e.sessions.filter(x => x.i.date >= from && x.i.date <= to), x => x.amount));
    stuRows.forEach(r => { const e = L.get(r.s.id); r.fee = e ? sum(e.sessions.filter(x => x.i.date >= from && x.i.date <= to), x => x.amount) : 0; });
    const debtRows = debtList();
    return { from, to, g, tx, ins, buckets, tin, tout, hours, byCat, byStu, stuRows, debt, accrued, debtRows };
  }
  /* Who owes what, and since which session, as of today. */
  function debtList() {
    const L = ledger();
    return S.data.students.map(s => {
      const bal = (L.get(s.id) || {}).balance || 0; if (bal <= 0) return null;
      const items = unpaidItems(s.id), since = items.length ? items[0].date : null;
      return { s, bal, items, since, days: since ? Math.round((new Date(today()) - new Date(since)) / 864e5) : 0 };
    }).filter(Boolean).sort((a, b) => b.bal - a.bal);
  }
  V.bc = () => {
    const R = report(), profit = R.tin - R.tout;
    const best = R.g !== 'hour' && R.buckets.length > 1 ? R.buckets.reduce((a, b) => (b.tin - b.tout > a.tin - a.tout ? b : a)) : null;
    const outCats = Object.entries(R.byCat).filter(([k]) => k.startsWith('out|')).map(([k, v]) => [k.slice(4), v]).sort((a, b) => b[1] - a[1]);
    const mx = Math.max(1, ...outCats.map(c => c[1]));
    const topStu = Object.entries(R.byStu).map(([id, v]) => [(S.ix.students.get(id) || {}).name || '?', v]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const mxs = Math.max(1, ...topStu.map(c => c[1]));
    const head = R.tx.length || R.ins.length ? `${profit >= 0 ? 'Lãi' : 'Lỗ'} ${money(Math.abs(profit))}${best && best.tin - best.tout > 0 ? `, cao nhất ${GLabel[R.g]} ${best.label}` : ''}` : 'Chưa có số liệu trong khoảng này';
    return `<h3 style="font-size:21px;margin:2px 0 12px">${esc(head)}</h3>
      <div class="seg segw" style="margin-bottom:8px">${[['hour', 'Giờ'], ['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng'], ['year', 'Năm']].map(([k, l]) => `<button class="${k === R.g ? 'on' : ''}" data-act="bcg" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="f"><select id="bcr" aria-label="Khoảng thời gian">${[['week', 'Tuần này'], ['month', 'Tháng này'], ['last', 'Tháng trước'], ['3m', '3 tháng gần nhất'], ['year', 'Năm nay'], ['lastyear', 'Năm trước'], ['all', 'Toàn bộ'], ['custom', 'Tuỳ chọn khoảng ngày…']].map(([k, l]) => `<option value="${k}" ${k === S.bcR ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      ${S.bcR === 'custom' ? `<div class="row"><div class="f"><label for="bf">Từ ngày</label><input id="bf" type="date" value="${R.from}"></div><div class="f"><label for="bt">Đến ngày</label><input id="bt" type="date" value="${R.to}"></div></div>` : ''}
      <p class="hint" style="margin-top:-6px">${vn(R.from)} – ${vn(R.to)}</p>
      <div class="kpis"><div class="card kpi big"><div class="l">Lãi ròng</div><div class="v">${money(profit)}</div><div class="s">${R.hours ? `≈ ${money(Math.round(profit / R.hours / 1000) * 1000)} mỗi giờ dạy` : ''}</div></div>
        <div class="card kpi"><div class="l">Tổng thu</div><div class="v up">${money(R.tin)}</div></div>
        <div class="card kpi"><div class="l">Tổng chi</div><div class="v dn">${money(R.tout)}</div></div>
        <div class="card kpi"><div class="l">Giờ đã dạy</div><div class="v">${Math.round(R.hours * 10) / 10}</div><div class="s">${R.ins.length} buổi</div></div>
        <div class="card kpi"><div class="l">Học phí phát sinh</div><div class="v">${money(R.accrued)}</div><div class="s">theo điểm danh</div></div>
        <div class="card kpi"><div class="l">Công nợ hiện tại</div><div class="v dn">${money(R.debt)}</div></div></div>
      <div class="card" style="margin-bottom:12px"><b>Học viên còn nợ</b><span class="hint"> · tính đến hôm nay ${vnShort(today())}</span>
        ${R.debtRows.length ? R.debtRows.map(r => `<details class="dbt"><summary><span><b>${esc(r.s.name)}</b><br><span class="hint">${r.items.filter(x => x.kind === 's').length} buổi chưa đóng${r.since ? ` · nợ từ ${vn(r.since)} (${r.days} ngày)` : ''}</span></span><b class="dn">${money(r.bal)}</b></summary>
          ${r.items.map(x => `<div class="att"><span>${dayName(x.date)} ${vn(x.date)} · ${esc(x.title)}</span><b>${money(x.amount)}</b></div>`).join('') || '<p class="hint">Không có buổi cụ thể.</p>'}
          ${r.items.length && sum(r.items, x => x.amount) !== r.bal ? `<p class="hint">Đã trừ ${money(sum(r.items, x => x.amount) - r.bal)} học viên đóng trước.</p>` : ''}
          <div class="sv" style="margin-top:8px"><button class="btn sm" data-act="remind" data-id="${r.s.id}">Nhắc</button><button class="btn sm pri" data-act="pay" data-student="${r.s.id}">Đóng tiền</button></div></details>`).join('')
        : '<p class="hint">Không ai còn nợ. 🎉</p>'}</div>
      <div class="card" style="margin-bottom:12px"><b>${R.g === 'hour' ? 'Số giờ dạy theo khung giờ' : `Thu và chi theo ${GLabel[R.g]}`}</b><div class="chartbox"><canvas id="ch" role="img" aria-label="Biểu đồ"></canvas></div></div>
      <div class="card" style="margin-bottom:12px"><b>Chi phí theo danh mục</b>${outCats.length ? outCats.map(([n, v]) => `<div class="hb"><span>${esc(n)}</span><span class="tr"><i style="width:${v / mx * 100}%;background:var(--spend)"></i></span><b>${mil(v)}</b></div>`).join('') : '<p class="hint">Chưa có khoản chi.</p>'}</div>
      <div class="card" style="margin-bottom:12px"><b>Học phí đã thu theo học viên</b>${topStu.length ? topStu.map(([n, v]) => `<div class="hb"><span>${esc(n.split(' ').slice(-2).join(' '))}</span><span class="tr"><i style="width:${v / mxs * 100}%"></i></span><b>${mil(v)}</b></div>`).join('') : '<p class="hint">Chưa có khoản học phí gắn với học viên.</p>'}</div>
      <button class="btn y w" data-act="excel">⬇ Xuất Excel tổng kết</button>`;
  };
  function drawReport() {
    const cv = $('#ch'); if (!cv || !window.Chart) return;
    const R = report();
    const col = n => { const p = document.createElement('i'); p.style.color = `var(${n})`; document.body.appendChild(p); const c = getComputedStyle(p).color; p.remove(); return c || '#888'; };
    const ds = R.g === 'hour'
      ? [{ label: 'Giờ dạy', data: R.buckets.map(b => Math.round(b.hours * 10) / 10), backgroundColor: '#cc1f29', borderRadius: 3 }]
      : [{ label: 'Thu', data: R.buckets.map(b => b.tin), backgroundColor: '#cc1f29', borderRadius: 3 }, { label: 'Chi', data: R.buckets.map(b => b.tout), backgroundColor: '#6b7280', borderRadius: 3 }];
    chart = new Chart(cv, {
      type: 'bar', data: { labels: R.buckets.map(b => b.label), datasets: ds },
      options: { responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { labels: { color: col('--mute'), boxWidth: 12 } }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${R.g === 'hour' ? c.raw + ' giờ' : money(c.raw)}` } } },
        scales: { x: { ticks: { color: col('--mute'), maxRotation: 0, autoSkip: true }, grid: { display: false } },
          y: { ticks: { color: col('--mute'), callback: v => R.g === 'hour' ? v : (v >= 1e6 ? v / 1e6 + 'tr' : v >= 1e3 ? v / 1e3 + 'k' : v) }, grid: { color: col('--line') } } } }
    });
  }

  async function exportExcel() {
    if (!window.ExcelJS) {
      toast('Đang chuẩn bị file Excel…');
      await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'js/vendor/exceljs.min.js'; s.onload = res; s.onerror = () => rej(new Error('Không tải được thư viện Excel')); document.head.appendChild(s); });
    }
    const R = report(), D = S.data, wb = new ExcelJS.Workbook();
    wb.creator = 'Lịch dạy cầu lông'; wb.created = new Date();
    const RED = 'FFB3121B', LIGHT = 'FFFBE9E9', MONEY = '#,##0 "đ";-#,##0 "đ"';
    const head = (ws, cols) => {
      ws.columns = cols.map(c => ({ header: c[0], key: c[1], width: c[2] || 16, style: c[3] ? { numFmt: c[3] } : {} }));
      const r = ws.getRow(1); r.font = { bold: true, color: { argb: 'FFFFFFFF' } }; r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: RED } }; r.alignment = { vertical: 'middle' }; r.height = 22;
      ws.views = [{ state: 'frozen', ySplit: 1 }];
    };
    const total = (ws, label, keys) => { const n = ws.rowCount; const row = ws.addRow({}); row.getCell(1).value = label; keys.forEach(k => { const c = ws.getColumn(k); row.getCell(c.number).value = { formula: `SUM(${c.letter}2:${c.letter}${n})` }; }); row.font = { bold: true }; row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT } }; };

    // 1. Tổng quan
    const ws1 = wb.addWorksheet('Tổng quan');
    ws1.columns = [{ width: 30 }, { width: 22 }];
    ws1.addRow(['TỔNG KẾT THU CHI DẠY CẦU LÔNG']).font = { bold: true, size: 16, color: { argb: RED } };
    ws1.addRow([`Từ ${vn(R.from)} đến ${vn(R.to)}`]);
    ws1.addRow([]);
    const kp = [['Tổng thu', R.tin, MONEY], ['Tổng chi', R.tout, MONEY], ['Lãi ròng', R.tin - R.tout, MONEY], ['Số buổi đã dạy', R.ins.length], ['Số giờ đã dạy', Math.round(R.hours * 10) / 10], ['Lãi trung bình mỗi giờ', R.hours ? Math.round((R.tin - R.tout) / R.hours) : 0, MONEY], ['Học phí phát sinh (theo điểm danh)', R.accrued, MONEY], ['Học viên đang học', D.students.filter(s => s.active).length], ['Công nợ hiện tại', R.debt, MONEY]];
    const hr = ws1.addRow(['Chỉ tiêu', 'Giá trị']); hr.font = { bold: true, color: { argb: 'FFFFFFFF' } }; hr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: RED } };
    kp.forEach(([a, b, f]) => { const r = ws1.addRow([a, b]); if (f) r.getCell(2).numFmt = f; });
    ws1.getRow(7).font = { bold: true };
    if (chart) {
      try { const img = wb.addImage({ base64: chart.toBase64Image('image/png', 1), extension: 'png' }); ws1.addImage(img, { tl: { col: 3, row: 1 }, ext: { width: 620, height: 300 } }); } catch { /* chart image is optional */ }
    }

    // 2. Theo kỳ
    const ws2 = wb.addWorksheet(R.g === 'hour' ? 'Theo khung giờ' : 'Theo ' + GLabel[R.g]);
    if (R.g === 'hour') { head(ws2, [['Khung giờ', 'k', 14], ['Số buổi bắt đầu', 'n', 16], ['Số giờ dạy', 'h', 14]]); R.buckets.forEach(b => ws2.addRow({ k: b.label, n: b.n, h: Math.round(b.hours * 10) / 10 })); total(ws2, 'Tổng', ['n', 'h']); }
    else { head(ws2, [['Kỳ', 'k', 14], ['Thu', 'tin', 16, MONEY], ['Chi', 'tout', 16, MONEY], ['Lãi', 'p', 16, MONEY], ['Số buổi', 'n', 10], ['Giờ dạy', 'h', 10]]); R.buckets.forEach((b, i) => { const r = ws2.addRow({ k: b.label, tin: b.tin, tout: b.tout, n: b.n, h: Math.round(b.hours * 10) / 10 }); r.getCell(4).value = { formula: `B${i + 2}-C${i + 2}`, result: b.tin - b.tout }; }); total(ws2, 'Tổng', ['tin', 'tout', 'p', 'n', 'h']); }

    // 3. Chi tiết thu chi
    const ws3 = wb.addWorksheet('Chi tiết thu chi');
    head(ws3, [['Ngày', 'd', 12], ['Loại', 't', 8], ['Danh mục', 'c', 16], ['Học viên / Sân', 'w', 22], ['Hình thức', 'm', 14], ['Số tiền', 'a', 16, MONEY], ['Ghi chú', 'n', 30]]);
    R.tx.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach(t => ws3.addRow({ d: vn(t.date), t: t.type === 'in' ? 'Thu' : 'Chi', c: t.category, w: (t.student_id && (S.ix.students.get(t.student_id) || {}).name) || (t.court_id && (S.ix.courts.get(t.court_id) || {}).name) || '', m: t.method || '', a: t.type === 'in' ? +t.amount : -t.amount, n: t.note || '' }));
    total(ws3, 'Còn lại', ['a']);

    // 4. Theo danh mục
    const ws4 = wb.addWorksheet('Theo danh mục');
    head(ws4, [['Loại', 't', 8], ['Danh mục', 'c', 20], ['Số tiền', 'a', 18, MONEY], ['Tỷ lệ', 'p', 10, '0%']]);
    Object.entries(R.byCat).sort((a, b) => a[0] < b[0] ? -1 : 1).forEach(([k, v]) => { const [ty, c] = k.split('|'); const base = ty === 'in' ? R.tin : R.tout; ws4.addRow({ t: ty === 'in' ? 'Thu' : 'Chi', c, a: v, p: base ? v / base : 0 }); });

    // 5. Công nợ
    const ws5 = wb.addWorksheet('Công nợ học viên');
    head(ws5, [['Học viên', 's', 22], ['Số buổi có mặt', 'n', 14], ['Học phí theo buổi', 'a', 18, MONEY], ['Khoản thu khác', 'c', 16, MONEY], ['Đã đóng', 'p', 16, MONEY], ['Còn nợ', 'l', 16, MONEY], ['Số buổi chưa đóng', 'u', 16], ['Nợ từ ngày', 'f', 13], ['Số ngày nợ', 'dd', 11], ['Trạng thái', 'st', 14]]);
    const dmap = new Map(R.debtRows.map(r => [r.s.id, r]));
    D.students.forEach(st => { const e = ledger().get(st.id); if (!e || (!e.accrued && !e.paid)) return; const a = sum(e.sessions, x => x.amount), c = sum(e.charges, x => x.amount), dr = dmap.get(st.id); ws5.addRow({ s: st.name, n: e.sessions.filter(x => x.a === 'present').length, a, c, p: e.paid, l: Math.max(0, e.balance), u: dr ? dr.items.filter(x => x.kind === 's').length : 0, f: dr && dr.since ? vn(dr.since) : '', dd: dr ? dr.days : '', st: e.balance > 0 ? 'Còn nợ' : e.balance < 0 ? 'Trả trước' : 'Đã đủ' }); });
    total(ws5, 'Tổng', ['n', 'a', 'c', 'p', 'l', 'u']);
    const ws7 = wb.addWorksheet('Nợ chi tiết theo buổi');
    head(ws7, [['Học viên', 's', 22], ['Ngày', 'd', 12], ['Thứ', 'w', 9], ['Buổi / khoản', 't', 28], ['Số tiền', 'a', 16, MONEY], ['Số ngày nợ', 'n', 11]]);
    R.debtRows.forEach(r => r.items.forEach(x => ws7.addRow({ s: r.s.name, d: vn(x.date), w: dayName(x.date), t: x.title, a: x.amount, n: Math.round((new Date(today()) - new Date(x.date)) / 864e5) })));
    total(ws7, 'Tổng', ['a']);

    // 6. Học viên
    const ws6 = wb.addWorksheet('Học viên');
    head(ws6, [['Học viên', 's', 22], ['Gói', 'g', 20], ['Số buổi có mặt', 'n', 14], ['Số giờ', 'h', 10], ['Học phí phát sinh trong kỳ', 'f', 20, MONEY], ['Đã đóng trong kỳ', 'p', 18, MONEY], ['Còn nợ', 'd', 16, MONEY]]);
    R.stuRows.forEach(r => ws6.addRow({ s: r.s.name, g: (S.ix.plans.get(r.s.plan_id) || {}).name || '', n: r.n, h: Math.round(r.h * 10) / 10, f: r.fee, p: r.paid, d: r.debt }));
    total(ws6, 'Tổng', ['n', 'h', 'f', 'p', 'd']);

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    if (await saveFile(`Tong-ket-thu-chi_${R.from}_${R.to}.xlsx`, blob)) toast('Đã xuất file Excel');
  }
  /* Save a file: uses the host's download service when embedded, otherwise a normal download link. */
  async function saveFile(name, blob) {
    const dl = window.claude && window.claude.use ? await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 4000))]).catch(() => null) : null;
    if (dl) {
      try { await dl.save({ filename: name, data: blob }); return true; }
      catch (x) { if (x && x.code === 'declined') return false; if (!['unavailable', 'not_granted', 'capability_disabled', 'capability_removed'].includes(x && x.code)) throw new Error(x.message || 'Không lưu được file'); }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    return true;
  }

  /* ---------------- settings ---------------- */
  V.cd = () => {
    const D = S.data;
    const rows = [['courts', 'Sân tập', `${D.courts.length} sân`], ['plans', 'Gói học phí', `${D.plans.length} gói · theo buổi, giờ, tháng, gói`], ['cats', 'Danh mục thu chi', D.categories.filter(c => c.type === 'out').map(c => c.name).slice(0, 4).join(', ') + '…'], ['perm', 'Học viên xem được gì', `Giờ${D.st.show_title ? ', tên lớp' : ''}${D.st.show_court ? ', sân' : ''} · copy link mời`], ['acct', 'Tài khoản', `Tên hiển thị: ${D.st.teacher_name}${Store.live ? ' · đổi mật khẩu' : ''}`]];
    return rows.map(([k, t, s]) => `<button class="set" data-act="set" data-k="${k}"><span>${t}<small>${esc(s)}</small></span>›</button>`).join('')
      + `<div class="card" style="margin-top:14px"><b>${Store.live ? 'Sao lưu dữ liệu' : 'Dữ liệu (bản MVP)'}</b><p class="hint">${Store.live ? 'Dữ liệu lưu online. Bạn có thể tải bản sao lưu về máy, hoặc nhập dữ liệu từ file sao lưu của bản MVP.' : 'Dữ liệu đang lưu trên trình duyệt của máy này. Hãy sao lưu thường xuyên: file sao lưu dùng để khôi phục khi đổi máy, và để chuyển sang bản online sau này.'}</p>
        <div class="sv"><button class="btn pri" data-act="backup">⬇ Sao lưu dữ liệu</button><label class="btn" style="display:grid;place-items:center;cursor:pointer">⬆ ${Store.live ? 'Nhập từ file sao lưu' : 'Khôi phục từ file'}<input type="file" id="restore" accept=".json,application/json" hidden></label></div>
        ${Store.live ? '' : `<div class="sv" style="margin-top:8px"><button class="btn" data-act="demo" data-v="reset">Nạp dữ liệu mẫu</button><button class="btn dangr" data-act="demo" data-v="clear">Xoá hết, bắt đầu trống</button></div>`}</div>`;
  };
  const SET = {
    courts() {
      open(`<h3>Sân tập</h3>${S.data.courts.map(c => `<button class="set" data-act="court" data-id="${c.id}"><span>${esc(c.name)}<small>${esc(c.address || '')}${c.price_per_hour ? ' · ' + money(c.price_per_hour) + '/giờ' : ''}</small></span>›</button>`).join('') || '<p class="hint">Chưa có sân nào.</p>'}
        <p class="hint">Giá thuê dùng để gợi ý khoản chi khi điểm danh xong buổi.</p><button class="btn pri w" data-act="court">+ Thêm sân</button>`);
    },
    plans() {
      open(`<h3>Gói học phí</h3>${S.data.plans.map(p => `<button class="set" data-act="plan" data-id="${p.id}"><span>${esc(p.name)}<small>${PMODE[p.mode]}${p.mode === 'package' && p.sessions ? ` · ${p.sessions} buổi` : ''} · ${money(p.price)}</small></span>›</button>`).join('') || '<p class="hint">Chưa có gói nào.</p>'}
        <p class="hint">Mỗi học viên chọn một gói, có thể đặt mức phí riêng trong hồ sơ học viên.</p><button class="btn pri w" data-act="plan">+ Thêm gói</button>`);
    },
    cats() {
      const C = S.data.categories, row = ty => C.filter(c => c.type === ty).map(c => `<span class="chip ${ty === 'in' ? 'ok' : 'g'}" style="display:inline-flex;align-items:center;gap:4px">${esc(c.name)}<button style="border:0;background:none;padding:0 2px;font-size:16px;line-height:1;color:inherit" data-act="delcat" data-id="${c.id}" aria-label="Xoá ${esc(c.name)}">×</button></span>`).join(' ');
      open(`<h3>Danh mục thu chi</h3><div class="sec">Chi</div><div class="sv">${row('out')}</div><div class="sec">Thu</div><div class="sv">${row('in')}</div>
        <form style="margin-top:16px"><div class="row"><div class="f"><label for="k-t">Loại</label><select id="k-t" name="type"><option value="out">Chi</option><option value="in">Thu</option></select></div><div class="f"><label for="k-n">Tên danh mục</label><input id="k-n" name="name" required></div></div><p class="err"></p><button class="btn pri w" type="submit">+ Thêm danh mục</button></form>`,
        async fd => { const name = fd.get('name').trim(); if (!name) throw new Error('Nhập tên.'); if (C.some(c => c.type === fd.get('type') && c.name === name)) throw new Error('Đã có danh mục này.'); await Store.insert('categories', { type: fd.get('type'), name }); await reload(); SET.cats(); toast('Đã thêm'); });
    },
    perm() {
      const st = S.data.st, link = location.origin + location.pathname + '#hv';
      open(`<h3>Học viên xem được gì</h3><p class="hint">Học viên chỉ xem lịch, không sửa được gì, không thấy học phí, thu chi hay tên học viên khác.</p>
        <form><label class="chk"><input type="checkbox" checked disabled> Giờ học (luôn hiện)</label>
        <label class="chk"><input type="checkbox" name="show_title" ${st.show_title ? 'checked' : ''}> Tên lớp / buổi</label>
        <label class="chk"><input type="checkbox" name="show_court" ${st.show_court ? 'checked' : ''}> Tên sân</label>
        <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>
        <div class="sec">Link gửi học viên</div><div class="f"><input id="lk" readonly value="${esc(link)}" aria-label="Link"></div><button class="btn w" data-act="copylink">Copy link</button>`,
        async fd => { await Store.saveSettings({ show_title: !!fd.get('show_title'), show_court: !!fd.get('show_court') }); await done('Đã lưu'); });
    },
    acct() {
      open(`<h3>Tài khoản</h3><form><div class="f"><label for="a-n">Tên hiển thị cho học viên</label><input id="a-n" name="teacher_name" value="${esc(S.data.st.teacher_name)}" placeholder="VD: Thầy Minh"></div>
        ${Store.live ? `<div class="f"><label for="a-p">Mật khẩu mới (để trống nếu không đổi)</label><input id="a-p" name="pw" type="password" autocomplete="new-password" minlength="6"></div>` : ''}
        <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>`,
        async fd => { const pw = fd.get('pw'); if (pw && pw.length < 6) throw new Error('Mật khẩu cần ít nhất 6 ký tự.'); await Store.saveSettings({ teacher_name: fd.get('teacher_name').trim() || 'Giáo viên' }); if (pw) await Store.changePassword(pw); await done(pw ? 'Đã đổi mật khẩu' : 'Đã lưu'); });
    }
  };
  function courtForm(c) {
    const v = c || { name: '', address: '', price_per_hour: '' };
    open(`<h3>${c ? 'Sửa sân' : 'Thêm sân'}</h3><form autocomplete="off"><div class="f"><label for="c-n">Tên sân</label><input id="c-n" name="name" required value="${esc(v.name)}"></div>
      <div class="f"><label for="c-a">Địa chỉ</label><input id="c-a" name="address" value="${esc(v.address || '')}"></div>
      <div class="f"><label for="c-p">Giá thuê mỗi giờ (đ)</label><input id="c-p" name="price" class="money" inputmode="numeric" value="${v.price_per_hour ? grp(v.price_per_hour) : ''}" placeholder="120 000"></div>
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>${c ? `<button class="btn dangr w" style="margin-top:10px" data-act="delcourt" data-id="${c.id}">Xoá sân</button>` : ''}`,
      async fd => { const row = { name: fd.get('name').trim(), address: fd.get('address').trim(), price_per_hour: parseMoney(fd.get('price')) }; if (!row.name) throw new Error('Nhập tên sân.'); if (c) await Store.update('courts', c.id, row); else await Store.insert('courts', row); await reload(); render(); SET.courts(); toast('Đã lưu'); });
  }
  function planForm(p) {
    const v = p || { name: '', mode: 'session', price: '', sessions: '' };
    open(`<h3>${p ? 'Sửa gói học phí' : 'Thêm gói học phí'}</h3><form autocomplete="off"><div class="f"><label for="g-n">Tên gói</label><input id="g-n" name="name" required value="${esc(v.name)}" placeholder="VD: Gói 8 buổi nhóm"></div>
      <div class="f"><label for="g-m">Cách tính</label><select id="g-m" name="mode">${Object.entries(PMODE).map(([k, l]) => `<option value="${k}" ${v.mode === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="row"><div class="f"><label for="g-p">Giá (đ)</label><input id="g-p" name="price" class="money" inputmode="numeric" required value="${v.price ? grp(v.price) : ''}" placeholder="500 000"></div>
        <div class="f" data-pk><label for="g-b">Số buổi trong gói</label><input id="g-b" name="sessions" type="number" min="1" value="${v.sessions || ''}"></div></div>
      <p class="hint">Có mặt thì tính tiền, vắng thì không. Theo tháng: tính trọn tháng khi có ít nhất một buổi có mặt. Gói N buổi: thu trước khi mua gói, mỗi buổi có mặt trừ 1 buổi.</p>
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>${p ? `<button class="btn dangr w" style="margin-top:10px" data-act="delplan" data-id="${p.id}">Xoá gói</button>` : ''}`,
      async fd => { const row = { name: fd.get('name').trim(), mode: fd.get('mode'), price: parseMoney(fd.get('price')), sessions: fd.get('mode') === 'package' ? (+fd.get('sessions') || null) : null }; if (!row.name) throw new Error('Nhập tên gói.'); if (row.mode === 'package' && !row.sessions) throw new Error('Nhập số buổi trong gói.'); if (p) await Store.update('plans', p.id, row); else await Store.insert('plans', row); await reload(); render(); SET.plans(); toast('Đã lưu'); });
    const m = $('#g-m'), sync = () => { $('#dr [data-pk]').hidden = m.value !== 'package'; }; m.addEventListener('change', sync); sync();
  }

  /* ---------------- drag & drop on the week / day grid ---------------- */
  let drag = null, lastDrag = 0;
  function overlaps(date, start, end, self) {
    return instances(date, date).filter(x => !x.off && !(x.s.id === self.s.id && x.date === self.date) && x.start < end - 1e-6 && x.end > start + 1e-6);
  }
  function dragBegin() {
    const d = drag, i = instances(d.el.dataset.d, d.el.dataset.d).find(x => x.s.id === d.el.dataset.s);
    if (!i) { drag = null; return; }
    const col = d.el.parentElement;
    d.i = i; d.dur = i.end - i.start; d.started = true;
    d.px = +col.dataset.px; d.h0 = +col.dataset.h0; d.h1 = d.h0 + col.offsetHeight / d.px;
    d.grab = (d.y - d.el.getBoundingClientRect().top) / d.px;
    d.ghost = d.el.cloneNode(true); d.ghost.classList.add('ghost'); d.ghost.removeAttribute('data-act');
    d.ghost.style.left = '1px'; d.ghost.style.width = 'calc(100% - 3px)';
    d.el.classList.add('dragsrc'); document.body.classList.add('dragging');
    if (navigator.vibrate) try { navigator.vibrate(15); } catch { /* ignore */ }
  }
  function dragMove(x, y) {
    const d = drag;
    const col = document.elementsFromPoint(x, y).find(e => e.classList && e.classList.contains('gcol')) || d.col || d.el.parentElement;
    d.col = col;
    const r = col.getBoundingClientRect();
    let h = d.h0 + (y - r.top) / d.px - d.grab;
    h = Math.round(h * 4) / 4;
    h = Math.max(d.h0, Math.min(d.h1 - d.dur, h));
    d.date = col.dataset.d; d.start = h;
    const clash = overlaps(d.date, h, h + d.dur, d.i);
    d.bad = clash.length > 0; d.clash = clash;
    if (d.ghost.parentElement !== col) col.appendChild(d.ghost);
    d.ghost.style.top = ((h - d.h0) * d.px + 1) + 'px';
    d.ghost.classList.toggle('bad', d.bad);
    const lbl = d.ghost.querySelector('span');
    if (lbl) lbl.textContent = d.bad ? `Trùng ${clash[0].title}` : `${fmtH(h)}–${fmtH(h + d.dur)}`;
    let gx = d.ghost.querySelector('.gx');
    if (d.bad && !gx) { gx = document.createElement('i'); gx.className = 'gx'; gx.textContent = '✕'; d.ghost.appendChild(gx); }
    if (!d.bad && gx) gx.remove();
    if (y < 90) scrollBy(0, -12); else if (y > innerHeight - 110) scrollBy(0, 12);
  }
  async function dragDrop() {
    const d = drag; drag = null; lastDrag = Date.now();
    document.body.classList.remove('dragging');
    if (!d.date) { render(); return; }
    const i = d.i, s = i.s, same = d.date === i.date && Math.abs(d.start - i.start) < 1e-6;
    if (same) { render(); return; }
    if (d.bad) { render(); toast('Không dời được: trùng giờ với ' + d.clash[0].title); return; }
    const time = fmtH(d.start);
    try {
      // attendance and "paid" marks travel with the session
      const att = i.o && i.o.attendance && Object.keys(i.o.attendance).length ? i.o.attendance : null;
      if (s.repeat === 'none') {
        await Store.update('schedules', s.id, { start_date: d.date, start_time: time });
        if (att && d.date !== i.date) { await Store.saveOcc({ schedule_id: s.id, date: d.date, attendance: att, note: i.o.note || '' }); await Store.saveOcc({ schedule_id: s.id, date: i.date, attendance: {} }); }
      } else if (d.date === i.date) await Store.saveOcc({ schedule_id: s.id, date: i.date, time });
      else {
        await Store.saveOcc({ schedule_id: s.id, date: i.date, status: 'deleted', attendance: {} });
        const { id, created_at, ...copy } = s;
        const ns = await Store.insert('schedules', { ...copy, start_date: d.date, start_time: time, court_id: (i.court && i.court.id) || s.court_id, repeat: 'none', weekdays: [], end_type: 'never', end_date: null, end_count: null });
        if (att) await Store.saveOcc({ schedule_id: ns.id, date: d.date, attendance: att, note: i.o.note || '' });
      }
      await reload(); render();
      toast(`Đã dời sang ${dayName(d.date)} ${vnShort(d.date)}, ${time}${s.repeat === 'none' ? '' : ' (chỉ buổi này)'}`);
    } catch (x) { render(); toast(x.message || String(x)); }
  }
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest('button.gev');
    if (!el || S.role !== 'teacher' || e.button > 0 || !el.parentElement.classList.contains('gcol')) return;
    drag = { el, x: e.clientX, y: e.clientY, ly: e.clientY, touch: e.pointerType !== 'mouse', started: false, moved: false };
    if (drag.touch) drag.timer = setTimeout(() => { if (drag && !drag.moved && !drag.started) { dragBegin(); if (drag) dragMove(drag.x, drag.y); } }, 300);
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.started) {
      const dist = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
      if (drag.touch) { // before the long press: let the finger scroll the page
        if (dist > 8) { drag.moved = true; clearTimeout(drag.timer); }
        if (drag.moved) { scrollBy(0, drag.ly - e.clientY); drag.ly = e.clientY; }
        return;
      }
      if (dist < 6) return;
      dragBegin(); if (!drag) return;
    }
    e.preventDefault();
    dragMove(e.clientX, e.clientY);
  }, { passive: false });
  const endDrag = () => { if (!drag) return; clearTimeout(drag.timer); if (drag.started) dragDrop(); else { if (drag.moved) lastDrag = Date.now(); drag = null; } };
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', () => { if (drag && drag.started) { drag.date = null; } endDrag(); });

  /* ---------------- events ---------------- */
  const confirmDel = (title, text, fn) => ask(title, text, [{ label: 'Xoá', cls: 'dangr', run: fn }]);
  const ACT = {
    close, logout, retry: () => enter(S.role || 'student'),
    eye: () => { const i = $('#lg-p'); i.type = i.type === 'password' ? 'text' : 'password'; },
    student: () => enter('student'),
    cv: el => { S.cv = el.dataset.v; render(); },
    nav: el => { const n = +el.dataset.n; if (S.cv === 'thang') { S.sel = addMonth(ymOf(S.sel), n) + '-01'; } else S.sel = add(S.sel, n * (S.cv === 'ngay' ? 1 : 7)); render(); },
    today: () => { S.sel = today(); render(); },
    day: el => { S.sel = el.dataset.d; S.cv = 'ngay'; render(); },
    slot: (el, e) => {
      if (S.role !== 'teacher' || e.target !== el) return;
      const r = el.getBoundingClientRect(), h = +el.dataset.h0 + Math.floor((e.clientY - r.top) / +el.dataset.px * 2) / 2;
      schedForm(null, { date: el.dataset.d, time: fmtH(Math.min(23, h)) });
    },
    occ: el => occDetail(el.dataset.s, el.dataset.d),
    editocc: el => { const s = S.ix.schedules.get(el.dataset.s); schedForm(s, { occDate: el.dataset.d }); },
    cancelocc: async el => { const k = el.dataset.s + '|' + el.dataset.d, o = S.occ.get(k); const off = o && o.status === 'cancelled'; await Store.saveOcc({ schedule_id: el.dataset.s, date: el.dataset.d, status: off ? 'scheduled' : 'cancelled' }); await done(off ? 'Đã khôi phục buổi' : 'Đã huỷ buổi'); },
    delocc: el => {
      const s = S.ix.schedules.get(el.dataset.s), date = el.dataset.d;
      if (s.repeat === 'none') return confirmDel('Xoá buổi này?', s.title + ' ' + vn(date), async () => { await Store.remove('schedules', s.id); await done('Đã xoá'); });
      ask('Xoá buổi lặp lại', s.title, [
        { label: 'Chỉ buổi này', cls: 'dangr', run: async () => { await Store.saveOcc({ schedule_id: s.id, date, status: 'deleted' }); await done('Đã xoá buổi ' + vnShort(date)); } },
        { label: 'Từ buổi này trở đi', cls: 'dangr', run: async () => { if (date <= s.start_date) await Store.remove('schedules', s.id); else await Store.update('schedules', s.id, { end_type: 'date', end_date: add(date, -1) }); await done('Đã xoá các buổi từ ' + vnShort(date)); } },
        { label: 'Cả chuỗi lịch', cls: 'dangr', run: async () => { await Store.remove('schedules', s.id); await done('Đã xoá cả chuỗi'); } }]);
    },
    fab: () => ({ lich: () => schedForm(null, { date: S.sel }), hv: () => studentForm(), hp: () => payForm(), tc: () => txForm(null, 'out') })[S.tab]?.(),
    hvf: el => { S.hvF = el.dataset.v; render(); },
    student: el => el.dataset.id ? studentDetail(el.dataset.id) : enter('student'),
    editstudent: el => studentForm(S.ix.students.get(el.dataset.id)),
    delstudent: el => { const s = S.ix.students.get(el.dataset.id); confirmDel('Xoá học viên ' + s.name + '?', 'Các khoản học phí của học viên này cũng bị xoá. Nếu học viên chỉ tạm nghỉ, hãy bấm Sửa và bỏ chọn “Đang học”.', async () => { for (const sc of S.data.schedules.filter(x => x.student_ids.includes(s.id))) await Store.update('schedules', sc.id, { student_ids: sc.student_ids.filter(i => i !== s.id) }); await Store.remove('students', s.id); await done('Đã xoá học viên'); }); },
    hpm: el => { S.hpM = addMonth(S.hpM, +el.dataset.n); render(); },
    hpf: el => { S.hpF = el.dataset.v; render(); },
    fee: el => feeDetail(el.dataset.id),
    charge: el => el.dataset.id ? chargeForm(S.ix.charges.get(el.dataset.id)) : chargeForm(null, el.dataset.student),
    delcharge: el => confirmDel('Xoá khoản thu này?', 'Các lần đóng tiền đã ghi vẫn giữ trong Thu chi.', async () => { await Store.remove('charges', el.dataset.id); await done('Đã xoá'); }),
    pay: el => payForm(el.dataset.student),
    paid: async el => {
      const { s: sid, d, st, back } = el.dataset, i = instances(d, d).find(x => x.s.id === sid), on = !(i && paidOf(i, st));
      el.disabled = true;
      try { await setPaid(sid, d, st, on); } catch (x) { el.disabled = false; toast(x.message || String(x)); return; }
      await reload(); render();
      if (back === 'occ') occDetail(el.dataset.rs || sid, el.dataset.rd || d); else if (back === 'fee') feeDetail(st, ymOf(d)); else if (back === 'student') studentDetail(st);
      toast(on ? 'Đã đánh dấu đã đóng' : 'Đã chuyển về chưa đóng');
    },
    addquick: () => quickForm(),
    remind: el => remind(el.dataset.id),
    copy: async () => { try { await navigator.clipboard.writeText($('#rm').value); toast('Đã copy, dán vào Zalo để gửi'); } catch { $('#rm').select(); toast('Hãy bấm giữ để copy'); } },
    copylink: async () => { try { await navigator.clipboard.writeText($('#lk').value); toast('Đã copy link'); } catch { $('#lk').select(); toast('Hãy bấm giữ để copy'); } },
    tcr: el => { S.tcR = el.dataset.v; render(); },
    tx: el => el.dataset.id ? txForm(S.data.transactions.find(t => t.id === el.dataset.id)) : txForm(null, el.dataset.type, el.dataset.cat),
    deltx: el => confirmDel('Xoá khoản này?', '', async () => { await Store.remove('transactions', el.dataset.id); await done('Đã xoá'); }),
    bcg: el => { S.bcG = el.dataset.v; render(); },
    excel: async el => { el.disabled = true; try { await exportExcel(); } catch (x) { toast('Lỗi xuất Excel: ' + x.message); } finally { el.disabled = false; } },
    set: el => SET[el.dataset.k](),
    court: el => courtForm(el.dataset.id ? S.ix.courts.get(el.dataset.id) : null),
    delcourt: el => confirmDel('Xoá sân này?', 'Các buổi đang dùng sân này sẽ thành “chưa chọn sân”.', async () => { await Store.remove('courts', el.dataset.id); await reload(); render(); SET.courts(); toast('Đã xoá'); }),
    plan: el => planForm(el.dataset.id ? S.ix.plans.get(el.dataset.id) : null),
    delplan: el => confirmDel('Xoá gói này?', 'Học viên đang dùng gói sẽ thành “chưa chọn gói”.', async () => { await Store.remove('plans', el.dataset.id); await reload(); render(); SET.plans(); toast('Đã xoá'); }),
    delcat: async el => { await Store.remove('categories', el.dataset.id); await reload(); SET.cats(); toast('Đã xoá'); },
    backup: async el => { el.disabled = true; try { if (await saveFile(`Sao-luu-lich_${today()}.json`, new Blob([await Store.exportAll()], { type: 'application/json' }))) toast('Đã tải file sao lưu'); } catch (x) { toast(x.message); } finally { el.disabled = false; } },
    demo: el => el.dataset.v === 'reset'
      ? ask('Nạp lại dữ liệu mẫu?', 'Mọi thay đổi bạn đã làm ở chế độ dùng thử sẽ mất.', [{ label: 'Nạp lại', run: async () => { Store.resetDemo(); await done('Đã nạp dữ liệu mẫu'); } }])
      : ask('Xoá hết dữ liệu dùng thử?', 'Bắt đầu với lịch, học viên, thu chi trống.', [{ label: 'Xoá hết', cls: 'dangr', run: async () => { Store.clearDemo(); await done('Đã xoá dữ liệu'); } }])
  };

  document.addEventListener('click', e => {
    if (Date.now() - lastDrag < 400) { e.preventDefault(); e.stopPropagation(); return; }
    const tabB = e.target.closest('[data-tab]');
    if (tabB) { S.tab = tabB.dataset.tab; close(); render(); scrollTo(0, 0); return; }
    const pick = e.target.closest('[data-pick] > button');
    if (pick) { $$('button', pick.parentElement).forEach(b => b.classList.toggle('on', b === pick)); return; }
    const multi = e.target.closest('[data-multi] > button');
    if (multi) { multi.classList.toggle('on'); return; }
    const att = e.target.closest('[data-att] > button');
    if (att) { const on = att.classList.contains('on'); $$('button', att.parentElement).forEach(b => b.classList.remove('on')); if (!on) att.classList.add('on'); return; }
    const a = e.target.closest('[data-act]');
    if (a && ACT[a.dataset.act]) { const r = ACT[a.dataset.act](a, e); if (r && r.catch) r.catch(x => toast(x.message || String(x))); }
  });
  $('#ov').addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.addEventListener('input', e => {
    if (e.target.classList.contains('money')) { const el = e.target, d = el.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''); el.value = d.replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
    if (e.target.id === 'q') { S.q = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#q'); q.focus(); try { q.setSelectionRange(pos, pos); } catch { /* ignore */ } }
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'restore' && e.target.files[0]) {
      const file = e.target.files[0];
      ask(Store.live ? 'Nhập dữ liệu từ file?' : 'Khôi phục từ file?', Store.live ? `Dữ liệu trong "${file.name}" sẽ được thêm lên bản online. Mục nào đã có sẽ được cập nhật theo file.` : `Dữ liệu hiện tại trên máy này sẽ được thay bằng dữ liệu trong "${file.name}".`, [{ label: Store.live ? 'Nhập dữ liệu' : 'Khôi phục', run: async () => { toast('Đang nhập dữ liệu…'); await Store.importAll(await file.text()); await done('Đã nhập dữ liệu'); } }]);
      e.target.value = '';
    }
    if (e.target.id === 'bcr') { S.bcR = e.target.value; render(); }
    if (e.target.id === 'bf' || e.target.id === 'bt') { S.bcFrom = $('#bf').value; S.bcTo = $('#bt').value; if (S.bcFrom && S.bcTo && S.bcFrom <= S.bcTo) render(); }
  });
  addEventListener('hashchange', () => { if (location.hash === '#hv' && S.role !== 'student') enter('student'); });

  /* ---------------- boot ---------------- */
  (async () => {
    let saved = null; try { saved = sessionStorage.getItem('lich_role'); } catch { /* ignore */ }
    if (location.hash === '#hv') return enter('student');
    if (await Store.isTeacher().catch(() => false)) return enter('teacher');
    if (saved === 'student') return enter('student');
    loginView();
  })();
})();

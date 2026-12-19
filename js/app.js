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
  const KIND = { '1-1': 'Kèm 1-1', group: 'Nhóm', makeup: 'Học bù' };
  const SKIND = { '1-1': '1-1', group: 'Nhóm', both: 'Cả hai' };
  const PMODE = { session: 'Theo buổi', hour: 'Theo giờ', month: 'Theo tháng', package: 'Theo gói' };
  const UNIT = { session: 'mỗi buổi', hour: 'mỗi giờ', month: 'mỗi tháng', package: 'trọn gói' };
  const ATT = { present: 'Có mặt', absent: 'Vắng', excused: 'Có phép' };
  const kcls = k => ({ '1-1': 1, group: 2, makeup: 3 }[k] || 2);
  const ymOf = d => d.slice(0, 7);
  const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m, 0)); };
  const addMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m - 1 + n, 1)).slice(0, 7); };
  const ymLabel = ym => `Tháng ${+ym.slice(5)}/${ym.slice(0, 4)}`;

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
    } else {
      S.pub = await Store.publicData();
      S.pub.schedules.forEach(s => { s.start_time = (s.start_time || '00:00').slice(0, 5); });
      S.pocc = new Map(S.pub.occurrences.map(o => [o.schedule_id + '|' + o.date, o]));
    }
  }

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
          out.push({ s, date, o, start, end: start + s.duration_min / 60, court, courtName: court ? court.name : '', off: !!(o && o.status === 'cancelled'), title: s.title, k: kcls(s.kind) });
        }
      }
    } else {
      for (const s of S.pub.schedules) {
        for (const date of D8.expand(s, from, to)) {
          const o = S.pocc.get(s.id + '|' + date);
          if (o && (o.status === 'deleted' || o.status === 'cancelled')) continue;
          const start = hm((o && o.time) || s.start_time);
          out.push({ s, date, o, start, end: start + s.duration_min / 60, courtName: (o && o.court) || s.court || '', off: false, title: s.title || 'Có lịch dạy', k: 'b' });
        }
      }
    }
    if (opts.active) return out.filter(i => !i.off).sort(cmpI);
    return out.sort(cmpI);
  }
  const cmpI = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start;
  const attOf = (i, sid) => (i.o && i.o.attendance && i.o.attendance[sid]) || (i.date <= today() ? 'present' : null);

  function chargePaid(c) { return sum(S.data.transactions.filter(t => t.charge_id === c.id && t.type === 'in'), t => t.amount); }
  function studentDebt(sid) { return sum(S.data.charges.filter(c => c.student_id === sid), c => Math.max(0, c.amount - chargePaid(c))); }
  function packageInfo(st) {
    const plan = S.ix.plans.get(st.plan_id);
    const ch = S.data.charges.filter(c => c.student_id === st.id && c.kind === 'package').sort((a, b) => (a.created_at || '') < (b.created_at || '') ? 1 : -1)[0];
    if (!plan || plan.mode !== 'package') return null;
    if (!ch) return { total: plan.sessions || 0, used: 0, left: null, none: true };
    const since = (ch.created_at || ch.due_date || today()).slice(0, 10);
    const used = instances(since, today(), { active: true }).filter(i => i.s.student_ids.includes(st.id) && attOf(i, st.id) !== 'excused').length;
    const total = ch.sessions || plan.sessions || 0;
    return { total, used, left: total - used };
  }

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
  function close() { $('#dr').classList.remove('on'); $('#ov').classList.remove('on'); }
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
      ${stu || S.tab === 'cd' ? '' : `<button class="ib" data-tab="cd" aria-label="Cài đặt">${ic('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>')}</button>`}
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
    const inner = `<b>${esc(i.title)}</b><span>${sub}${i.courtName ? ' · ' + esc(big ? i.courtName : i.courtName.replace(/^Sân\s+/i, '')) : ''}</span>${big && !stu ? `<span>${esc(i.s.student_ids.map(id => (S.ix.students.get(id) || {}).name).filter(Boolean).join(', '))}</span>` : ''}`;
    const st = `top:${top}px;height:${Math.max(h, 18)}px;left:calc(${left}% + 1px);width:calc(${w}% - 3px)`;
    return stu ? `<div class="gev busy${big ? ' big' : ''}" style="${st}">${inner}</div>`
      : `<button class="gev k${i.k}${i.off ? ' off' : ''}${big ? ' big' : ''}" data-act="occ" data-s="${i.s.id}" data-d="${i.date}" style="${st}">${inner}</button>`;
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
      return `<button class="mc${ymOf(d) !== ym ? ' mu' : ''}" data-act="day" data-d="${d}"><span class="dn2${d === td ? ' today' : ''}">${+d.slice(8)}</span>${es.slice(0, 3).map(i => `<i class="pill ${S.role === 'student' ? 'busy' : 'k' + i.k}${i.off ? ' off' : ''}" title="${fmtH(i.start)} ${esc(i.title)}">${S.role === 'student' && !i.s.title ? fmtH(i.start) : esc(i.title)}</i>`).join('')}${es.length > 3 ? `<i class="more">+${es.length - 3}</i>` : ''}</button>`;
    }).join('')}</div></div>`;
  }
  function agenda(d) {
    const stu = S.role === 'student', es = instances(d, d);
    if (!es.length) return `<div class="free">Không có buổi nào</div>`;
    return `<div class="ag">${es.map(i => {
      const sub = `${fmtH(i.start)}–${fmtH(i.end)}${i.courtName ? ' · ' + esc(i.courtName) : ''}`;
      const body = stu ? `<div class="li"><b>${esc(i.title)}</b><span class="hint">${sub}</span></div>`
        : `<button class="li c${i.k}${i.off ? ' off' : ''}" data-act="occ" data-s="${i.s.id}" data-d="${i.date}"><b>${esc(i.title)}</b><span class="hint">${sub}${i.off ? ' · Đã huỷ' : ''}</span>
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
      ${stu ? '' : `<div class="legend"><span><i style="background:var(--e1)"></i>Kèm 1-1</span><span><i style="background:var(--e2)"></i>Nhóm</span><span><i style="background:var(--e3)"></i>Học bù</span><span><i style="background:var(--mute)"></i>Đã huỷ</span><span>Bấm vào ô trống để thêm buổi</span></div>`}`;
  };

  /* session detail: attendance, cancel, edit, delete */
  function occDetail(sid, date) {
    const s = S.ix.schedules.get(sid); if (!s) return;
    const i = instances(date, date).find(x => x.s.id === sid); if (!i) return;
    const o = i.o || {}, att = { ...(o.attendance || {}) };
    const studs = s.student_ids.map(id => S.ix.students.get(id)).filter(Boolean);
    const price = i.court ? i.court.price_per_hour * (i.end - i.start) : 0;
    open(`<h3>${esc(s.title)}</h3>
      <div class="hint">${dayName(date)} ${vn(date)} · ${fmtH(i.start)}–${fmtH(i.end)}${i.courtName ? ' · ' + esc(i.courtName) : ''}</div>
      <div class="hint">${KIND[s.kind] || ''} · ${esc(D8.repeatText(s))}</div>
      ${i.off ? `<p><span class="chip g">Buổi này đã huỷ</span> ${esc(o.note || '')}</p>` : ''}
      <form>
      <div class="sec">Điểm danh (${studs.length} học viên)</div>
      ${studs.length ? studs.map(st => `<div class="att"><span>${esc(st.name)}</span><span class="seg" data-att="${st.id}">${Object.entries(ATT).map(([k, l]) => `<button type="button" class="${att[st.id] === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</span></div>`).join('') : '<p class="hint">Buổi này chưa có học viên.</p>'}
      <p class="hint">Chưa điểm danh thì buổi đã qua được tính là có mặt. Vắng có phép được miễn phí (tuỳ gói) và gợi ý xếp học bù.</p>
      <div class="f"><label for="o-n">Ghi chú buổi</label><input id="o-n" name="note" value="${esc(o.note || '')}"></div>
      ${price ? `<label class="chk"><input type="checkbox" name="rent"> Ghi khoản chi thuê sân ${money(price)}</label>` : ''}
      <p class="err"></p>
      <button class="btn pri w" type="submit">Lưu điểm danh</button></form>
      <div class="sec">Thao tác</div>
      <div class="sv"><button class="btn" data-act="editocc" data-s="${sid}" data-d="${date}">Sửa</button>
        <button class="btn" data-act="cancelocc" data-s="${sid}" data-d="${date}">${i.off ? 'Khôi phục buổi' : 'Huỷ buổi'}</button>
        <button class="btn" data-act="makeup" data-s="${sid}" data-d="${date}">Xếp học bù</button>
        <button class="btn dangr" data-act="delocc" data-s="${sid}" data-d="${date}">Xoá</button></div>`,
      async (fd) => {
        $$('#dr [data-att]').forEach(g => { const b = g.querySelector('.on'); if (b) att[g.dataset.att] = b.dataset.v; else delete att[g.dataset.att]; });
        await Store.saveOcc({ schedule_id: sid, date, attendance: att, note: fd.get('note') || '' });
        if (fd.get('rent')) await Store.insert('transactions', { type: 'out', category: 'Thuê sân', amount: Math.round(price), date, court_id: i.court.id, method: 'Tiền mặt', note: `${s.title} ${vnShort(date)}` });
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
      <div class="f"><label for="s-t">Tên buổi / lớp</label><input id="s-t" name="title" required value="${esc(v.title)}" placeholder="VD: Lớp cơ bản sáng"></div>
      <div class="f"><span class="lab">Hình thức</span><div class="seg segw" data-pick="kind">${Object.entries(KIND).map(([k, l]) => `<button type="button" class="${v.kind === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div></div>
      <div class="f"><span class="lab">Học viên (${D.students.filter(x => x.active).length ? 'bấm để chọn' : 'chưa có, thêm ở tab Học viên'})</span><div class="picks" data-multi="students">${D.students.filter(x => x.active || v.student_ids.includes(x.id)).map(x => `<button type="button" class="${v.student_ids.includes(x.id) ? 'on' : ''}" data-v="${x.id}">${esc(x.name)}</button>`).join('')}</div></div>
      <div class="f"><label for="s-c">Sân</label><select id="s-c" name="court_id"><option value="">Chưa chọn</option>${D.courts.map(c => `<option value="${c.id}" ${c.id === v.court_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="row"><div class="f"><label for="s-d">${isNew ? 'Ngày bắt đầu' : 'Ngày'}</label><input id="s-d" type="date" name="start_date" required value="${v.start_date}"></div>
        <div class="f"><label for="s-h">Giờ bắt đầu</label><input id="s-h" type="time" name="start_time" required value="${v.start_time}"></div></div>
      <div class="row"><div class="f"><label for="s-l">Thời lượng (phút)</label><input id="s-l" name="duration_min" type="number" min="15" max="600" step="5" list="durs" required value="${v.duration_min}"><datalist id="durs">${durs.map(d => `<option value="${d}">`).join('')}</datalist></div>
        <div class="f"><label for="s-r">Lặp lại</label><select id="s-r" name="repeat">${[['none', 'Không lặp'], ['weekly', 'Hàng tuần'], ['ndays', 'Mỗi N ngày'], ['monthly_date', 'Hàng tháng (theo ngày)'], ['monthly_week', 'Hàng tháng (theo thứ)']].map(([k, l]) => `<option value="${k}" ${v.repeat === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="f" data-show="weekly"><span class="lab">Vào các thứ</span><div class="days" data-multi="weekdays">${DAYS.map((d, k) => `<button type="button" class="${(v.weekdays || []).includes(k) ? 'on' : ''}" data-v="${k}">${d}</button>`).join('')}</div></div>
      <div class="f" data-show="weekly ndays monthly_date monthly_week"><label for="s-i" id="s-il">Lặp mỗi</label><input id="s-i" name="interval_n" type="number" min="1" max="60" value="${v.interval_n || 1}"></div>
      <div class="row" data-show="weekly ndays monthly_date monthly_week"><div class="f"><label for="s-e">Kết thúc</label><select id="s-e" name="end_type">${[['never', 'Không kết thúc'], ['date', 'Đến ngày'], ['count', 'Sau số buổi']].map(([k, l]) => `<option value="${k}" ${v.end_type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="f" data-end="date"><label for="s-ed">Đến ngày</label><input id="s-ed" type="date" name="end_date" value="${v.end_date || ''}"></div>
        <div class="f" data-end="count"><label for="s-ec">Số buổi</label><input id="s-ec" type="number" min="1" name="end_count" value="${v.end_count || ''}"></div></div>
      <div class="f"><label for="s-p">Học phí áp dụng</label><select id="s-p" name="fee_mode"><option value="plan" ${v.fee_mode !== 'custom' ? 'selected' : ''}>Theo gói của từng học viên</option><option value="custom" ${v.fee_mode === 'custom' ? 'selected' : ''}>✎ Tự điền số tiền…</option></select></div>
      <div class="row" data-fee><div class="f"><label for="s-fa">Số tiền (đ)</label><input id="s-fa" name="fee_amount" class="money" inputmode="numeric" placeholder="500 000" value="${v.fee_amount ? grp(v.fee_amount) : ''}"></div>
        <div class="f"><label for="s-fu">Tính theo</label><select id="s-fu" name="fee_unit">${Object.entries(UNIT).map(([k, l]) => `<option value="${k}" ${v.fee_unit === k ? 'selected' : ''}>${l[0].toUpperCase() + l.slice(1)}</option>`).join('')}</select></div></div>
      <div class="f"><label for="s-n">Ghi chú</label><textarea id="s-n" name="note" rows="2">${esc(v.note || '')}</textarea></div>
      <p class="err"></p>
      <button class="btn pri w" type="submit">Lưu</button></form>`,
      async (fd, f) => {
        const pick = $('#dr [data-pick="kind"] .on');
        const row = {
          title: fd.get('title').trim(), kind: pick ? pick.dataset.v : 'group', court_id: fd.get('court_id') || null,
          student_ids: $$('#dr [data-multi="students"] .on').map(b => b.dataset.v),
          start_date: fd.get('start_date'), start_time: fd.get('start_time'), duration_min: +fd.get('duration_min') || 60,
          repeat: fd.get('repeat'), weekdays: $$('#dr [data-multi="weekdays"] .on').map(b => +b.dataset.v), interval_n: Math.max(1, +fd.get('interval_n') || 1),
          end_type: fd.get('repeat') === 'none' ? 'never' : fd.get('end_type'), end_date: fd.get('end_date') || null, end_count: +fd.get('end_count') || null,
          fee_mode: fd.get('fee_mode'), fee_amount: fd.get('fee_mode') === 'custom' ? parseMoney(fd.get('fee_amount')) : null, fee_unit: fd.get('fee_mode') === 'custom' ? fd.get('fee_unit') : null,
          note: fd.get('note') || ''
        };
        if (!row.title) throw new Error('Nhập tên buổi.');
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
    };
    f.addEventListener('change', sync); sync();
  }

  function makeupForm(sid, date) {
    const s = S.ix.schedules.get(sid), o = S.occ.get(sid + '|' + date) || {};
    const missed = s.student_ids.filter(id => ['absent', 'excused'].includes((o.attendance || {})[id]));
    schedForm(null, { date: add(date, 1), time: s.start_time, preset: { title: 'Học bù: ' + (missed.map(id => first((S.ix.students.get(id) || {}).name)).join(', ') || s.title), kind: 'makeup', court_id: s.court_id, student_ids: missed.length ? missed : s.student_ids.slice(), repeat: 'none', duration_min: s.duration_min, note: `Bù buổi ${s.title} ${vn(date)}` } });
  }

  /* ---------------- students ---------------- */
  V.hv = () => {
    const D = S.data, q = S.q.toLowerCase();
    const list = D.students.filter(s => (S.hvF === 'all' ? s.active : S.hvF === 'off' ? !s.active : S.hvF === 'debt' ? studentDebt(s.id) > 0 : s.active && (s.kind === S.hvF || s.kind === 'both')))
      .filter(s => !q || s.name.toLowerCase().includes(q) || (s.phone || '').includes(q)).sort((a, b) => first(a.name).localeCompare(first(b.name), 'vi'));
    if (!D.students.length) return `<div class="empty">Chưa có học viên nào.<br>Bấm nút <b>+</b> để thêm học viên đầu tiên.</div>`;
    const m0 = ymOf(today()) + '-01';
    const month = instances(m0, today(), { active: true });
    return `<input class="search" id="q" type="search" placeholder="Tìm tên hoặc số điện thoại" value="${esc(S.q)}">
      <div class="filt">${[['all', 'Đang học'], ['1-1', '1-1'], ['group', 'Nhóm'], ['debt', 'Còn nợ'], ['off', 'Đã nghỉ']].map(([k, l]) => `<button class="${k === S.hvF ? 'on' : ''}" data-act="hvf" data-v="${k}">${l}</button>`).join('')}</div>
      ${list.length ? list.map(s => {
        const debt = studentDebt(s.id), plan = S.ix.plans.get(s.plan_id), pk = packageInfo(s);
        const n = month.filter(i => i.s.student_ids.includes(s.id) && attOf(i, s.id) === 'present').length;
        return `<button class="lc" data-act="student" data-id="${s.id}"><span class="ava">${esc(ini(s.name))}</span><span class="m"><b>${esc(s.name)}</b><span class="hint">${SKIND[s.kind]} · ${plan ? esc(plan.name) : 'Chưa chọn gói'} · ${n} buổi tháng này${pk && pk.left !== null ? (pk.left < 0 ? ` · hết gói, quá ${-pk.left} buổi` : ` · gói còn ${pk.left} buổi`) : ''}</span></span>
          <span class="rt">${debt ? `<b class="dn">${money(debt)}</b><br><span class="hint">còn nợ</span>` : '<span class="chip ok">Đủ</span>'}</span></button>`;
      }).join('') : '<div class="empty">Không có học viên phù hợp.</div>'}`;
  };
  function studentForm(s) {
    const D = S.data, v = s || { name: '', phone: '', kind: 'group', plan_id: (D.plans[0] || {}).id || '', custom_fee: null, note: '', active: true };
    open(`<h3>${s ? 'Sửa học viên' : 'Thêm học viên'}</h3><form autocomplete="off">
      <div class="f"><label for="h-n">Họ tên</label><input id="h-n" name="name" required value="${esc(v.name)}"></div>
      <div class="row"><div class="f"><label for="h-p">Số điện thoại</label><input id="h-p" name="phone" inputmode="tel" value="${esc(v.phone || '')}"></div>
        <div class="f"><label for="h-k">Hình thức</label><select id="h-k" name="kind">${Object.entries(SKIND).map(([k, l]) => `<option value="${k}" ${v.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="f"><label for="h-g">Gói học phí</label><select id="h-g" name="plan_id"><option value="">Chưa chọn</option>${D.plans.map(p => `<option value="${p.id}" ${p.id === v.plan_id ? 'selected' : ''}>${esc(p.name)} · ${money(p.price)}</option>`).join('')}</select>
        ${D.plans.length ? '' : '<span class="hint">Chưa có gói nào, thêm trong Cài đặt › Gói học phí.</span>'}</div>
      <div class="f"><label for="h-f">Mức phí riêng (để trống nếu theo gói)</label><input id="h-f" name="custom_fee" class="money" inputmode="numeric" placeholder="VD: 280 000" value="${v.custom_fee ? grp(v.custom_fee) : ''}"></div>
      <div class="f"><label for="h-m">Ghi chú</label><textarea id="h-m" name="note" rows="2" placeholder="Trình độ, mục tiêu, tay thuận…">${esc(v.note || '')}</textarea></div>
      ${s ? `<label class="chk"><input type="checkbox" name="active" ${v.active ? 'checked' : ''}> Đang học</label>` : ''}
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>`,
      async fd => {
        const row = { name: fd.get('name').trim(), phone: fd.get('phone').trim(), kind: fd.get('kind'), plan_id: fd.get('plan_id') || null, custom_fee: parseMoney(fd.get('custom_fee')) || null, note: fd.get('note') || '', active: s ? !!fd.get('active') : true };
        if (!row.name) throw new Error('Nhập họ tên.');
        if (s) await Store.update('students', s.id, row); else await Store.insert('students', row);
        await done(s ? 'Đã lưu' : 'Đã thêm học viên');
      });
  }
  function studentDetail(id) {
    const s = S.ix.students.get(id); if (!s) return;
    const plan = S.ix.plans.get(s.plan_id), debt = studentDebt(id), pk = packageInfo(s);
    const past = instances(add(today(), -120), today(), { active: true }).filter(i => i.s.student_ids.includes(id)).reverse();
    const m0 = ymOf(today()) + '-01', nMonth = past.filter(i => i.date >= m0 && attOf(i, id) === 'present').length;
    const scheds = S.data.schedules.filter(x => x.student_ids.includes(id) && (x.end_type !== 'date' || !x.end_date || x.end_date >= today()) && (x.repeat !== 'none' || x.start_date >= today()));
    const pays = S.data.transactions.filter(t => t.student_id === id && t.type === 'in').sort((a, b) => a.date < b.date ? 1 : -1);
    const fee = s.custom_fee || (plan && plan.price) || 0;
    open(`<h3>${esc(s.name)}</h3><div class="hint">${s.phone ? `<a href="tel:${esc(s.phone)}">${esc(s.phone)}</a> · ` : ''}${SKIND[s.kind]} · ${plan ? esc(plan.name) : 'Chưa chọn gói'}${fee ? ' · ' + money(fee) : ''}${s.active ? '' : ' · Đã nghỉ'}</div>
      ${s.note ? `<p class="hint">${esc(s.note)}</p>` : ''}
      <div class="kpis" style="margin-top:14px"><div class="card kpi"><div class="l">Buổi tháng này</div><div class="v">${nMonth}</div></div>
        <div class="card kpi"><div class="l">Còn nợ</div><div class="v ${debt ? 'dn' : 'up'}">${money(debt)}</div></div>
        ${pk ? `<div class="card kpi"><div class="l">Gói buổi</div><div class="v">${pk.none ? 'Chưa mua' : `còn ${pk.left}/${pk.total}`}</div></div>` : ''}</div>
      <div class="sec">Lịch đang học</div>${scheds.length ? scheds.map(x => `<div class="att"><span><b>${esc(x.title)}</b><br><span class="hint">${esc(D8.repeatText(x))} · ${x.start_time}</span></span></div>`).join('') : '<p class="hint">Chưa có lịch.</p>'}
      <div class="sec">Điểm danh gần đây</div>${past.slice(0, 8).map(i => { const a = attOf(i, id); return `<div class="att"><span>${vnShort(i.date)} · ${esc(i.title)}</span><span class="chip ${a === 'absent' ? 'debt' : a === 'excused' ? 'wait' : 'ok'}">${ATT[a] || ''}</span></div>`; }).join('') || '<p class="hint">Chưa có buổi nào.</p>'}
      <div class="sec">Đã đóng tiền</div>${pays.slice(0, 8).map(t => `<div class="att"><span>${vn(t.date)} · ${esc(t.method || '')}</span><b>${money(t.amount)}</b></div>`).join('') || '<p class="hint">Chưa có.</p>'}
      <div class="sv" style="margin-top:16px"><button class="btn" data-act="editstudent" data-id="${id}">Sửa</button><button class="btn" data-act="pay" data-student="${id}">Ghi đóng tiền</button><button class="btn" data-act="charge" data-student="${id}">Tạo khoản thu</button>
        <button class="btn dangr" data-act="delstudent" data-id="${id}">Xoá</button></div>`);
  }

  /* ---------------- tuition ---------------- */
  const chargeStatus = c => { const paid = chargePaid(c); if (paid >= c.amount) return ['ok', 'Đã đóng']; if (c.due_date && c.due_date < today()) return ['debt', 'Quá hạn']; return paid > 0 ? ['wait', 'Đóng một phần'] : ['wait', 'Chưa tới hạn']; };
  V.hp = () => {
    const D = S.data, ym = S.hpM, from = ym + '-01', to = monthEnd(ym);
    const inMonth = D.charges.filter(c => c.period ? c.period === ym : (c.due_date || '') >= from && (c.due_date || '') <= to);
    const tot = sum(inMonth, c => c.amount), paid = sum(inMonth, c => Math.min(c.amount, chargePaid(c)));
    const allOut = sum(D.charges, c => Math.max(0, c.amount - chargePaid(c)));
    const overdue = D.charges.filter(c => chargePaid(c) < c.amount && c.due_date && c.due_date < today());
    const debtors = new Set(D.charges.filter(c => chargePaid(c) < c.amount).map(c => c.student_id));
    const list = inMonth.filter(c => { const [, l] = chargeStatus(c); return S.hpF === 'all' || (S.hpF === 'over' && l === 'Quá hạn') || (S.hpF === 'debt' && l !== 'Đã đóng') || (S.hpF === 'paid' && l === 'Đã đóng'); })
      .sort((a, b) => (a.due_date || '') < (b.due_date || '') ? -1 : 1);
    const lowPk = D.students.filter(s => s.active).map(s => [s, packageInfo(s)]).filter(([, p]) => p && (p.none || p.left <= 1));
    return `<div class="kpis"><div class="card kpi big"><div class="l">Tổng còn phải thu</div><div class="v">${money(allOut)}</div><div class="s">${debtors.size} học viên · ${overdue.length} khoản quá hạn</div></div></div>
      <div class="cnav"><button class="ib2" data-act="hpm" data-n="-1" aria-label="Tháng trước">‹</button><b>${ymLabel(ym)}</b><button class="ib2" data-act="hpm" data-n="1" aria-label="Tháng sau">›</button></div>
      <div class="kpis"><div class="card kpi"><div class="l">Phải thu trong tháng</div><div class="v">${money(tot)}</div></div><div class="card kpi"><div class="l">Đã thu</div><div class="v up">${money(paid)}</div><div class="s">${tot ? Math.round(paid / tot * 100) : 0}%</div></div></div>
      <div class="sv" style="margin-bottom:12px"><button class="btn" style="flex:1" data-act="gen">⚡ Tạo học phí ${ymLabel(ym).toLowerCase()} tự động</button><button class="btn" data-act="charge">+ Khoản thu</button></div>
      ${lowPk.length ? `<div class="note"><b>Gói sắp hết buổi:</b> ${lowPk.map(([s, p]) => `${esc(s.name)} (${p.none ? 'chưa mua gói' : p.left < 0 ? 'đã học quá ' + (-p.left) + ' buổi' : 'còn ' + p.left + ' buổi'})`).join(', ')}</div>` : ''}
      <div class="filt">${[['all', 'Tất cả'], ['over', 'Quá hạn'], ['debt', 'Còn nợ'], ['paid', 'Đã đóng']].map(([k, l]) => `<button class="${k === S.hpF ? 'on' : ''}" data-act="hpf" data-v="${k}">${l}</button>`).join('')}</div>
      ${list.length ? list.map(c => { const st = S.ix.students.get(c.student_id) || {}, [k, l] = chargeStatus(c), left = c.amount - chargePaid(c);
        return `<div class="lc"><button class="m" style="border:0;background:none;text-align:left;padding:0" data-act="charge" data-id="${c.id}"><b>${esc(st.name || '(đã xoá)')}</b><span class="hint">${esc(c.title)}${c.due_date ? ' · hạn ' + vnShort(c.due_date) : ''}</span><br><span class="chip ${k}">${l}</span></button>
          <span class="rt">${left > 0 ? `<b class="dn">${money(left)}</b><div class="sv" style="justify-content:flex-end;margin-top:4px"><button class="btn sm" data-act="remind" data-id="${c.id}">Nhắc</button><button class="btn sm pri" data-act="pay" data-charge="${c.id}">Thu</button></div>` : `<b>${money(c.amount)}</b>`}</span></div>`; }).join('')
      : `<div class="empty">Chưa có khoản thu nào trong tháng này.<br>Bấm “Tạo học phí tự động” để tính từ lịch, gói và điểm danh.</div>`}`;
  };

  function computeCharges(ym) {
    const D = S.data, from = ym + '-01', to = monthEnd(ym), ins = instances(from, to, { active: true });
    const out = [];
    for (const st of D.students.filter(s => s.active)) {
      if (D.charges.some(c => c.student_id === st.id && c.period === ym && c.kind === 'normal')) continue;
      const plan = S.ix.plans.get(st.plan_id); let total = 0, n = 0, hours = 0; const monthly = new Set(); const parts = [];
      for (const i of ins.filter(x => x.s.student_ids.includes(st.id))) {
        const s = i.s, a = attOf(i, st.id) || 'present';
        let unit, price, free;
        if (s.fee_mode === 'custom' && s.fee_amount) { unit = s.fee_unit || 'session'; price = +s.fee_amount; free = true; }
        else if (plan) { unit = plan.mode; price = +(st.custom_fee || plan.price); free = plan.excused_free !== false; }
        else continue;
        if (a === 'excused' && free) continue;
        const h = i.end - i.start;
        if (unit === 'session') { total += price; n++; }
        else if (unit === 'hour') { total += price * h; hours += h; }
        else if (unit === 'month') { const key = s.fee_mode === 'custom' ? s.id : 'plan'; if (!monthly.has(key)) { monthly.add(key); total += price; parts.push('trọn tháng'); } }
      }
      if (n) parts.unshift(`${n} buổi`);
      if (hours) parts.unshift(`${Math.round(hours * 10) / 10} giờ`);
      if (total > 0) out.push({ student_id: st.id, title: `Học phí ${+ym.slice(5)}/${ym.slice(0, 4)}: ${[...new Set(parts)].join(', ')}`, amount: Math.round(total), period: ym });
    }
    return out;
  }
  function genForm() {
    const ym = S.hpM, rows = computeCharges(ym), due = ym + '-10';
    open(`<h3>Tạo học phí ${ymLabel(ym).toLowerCase()}</h3>
      <p class="hint">Tính từ lịch tập, gói và mức phí của từng học viên. Buổi đã qua chưa điểm danh được tính là có mặt, buổi sắp tới trong tháng cũng được tính. Gói N buổi không tính ở đây, hãy tạo khoản thu khi học viên mua gói.</p>
      <form>${rows.length ? rows.map((r, k) => `<div class="att"><label class="chk" style="flex:1"><input type="checkbox" name="on${k}" checked> <span><b>${esc((S.ix.students.get(r.student_id) || {}).name)}</b><br><span class="hint">${esc(r.title.split(': ')[1] || '')}</span></span></label>
          <input name="amt${k}" class="money" inputmode="numeric" value="${grp(r.amount)}" style="width:130px;border:1px solid var(--line);border-radius:10px;padding:8px;text-align:right;background:var(--bg)" aria-label="Số tiền"></div>`).join('')
        : '<p class="empty">Không có gì để tạo: học viên đã có khoản thu tháng này, hoặc chưa có lịch, gói học phí.</p>'}
      ${rows.length ? `<div class="f" style="margin-top:12px"><label for="g-d">Hạn đóng</label><input id="g-d" type="date" name="due" value="${due}"></div><p class="err"></p><button class="btn pri w" type="submit">Tạo ${rows.length} khoản thu</button>` : ''}</form>`,
      async fd => {
        const pick = rows.map((r, k) => fd.get('on' + k) ? { ...r, amount: parseMoney(fd.get('amt' + k)), due_date: fd.get('due') || null, kind: 'normal' } : null).filter(r => r && r.amount > 0);
        if (!pick.length) throw new Error('Chưa chọn khoản nào.');
        await Store.insertMany('charges', pick);
        await done(`Đã tạo ${pick.length} khoản thu`);
      });
  }
  function chargeForm(c, sid) {
    const D = S.data, v = c || { student_id: sid || '', title: 'Học phí ' + ymLabel(S.hpM).toLowerCase(), amount: '', due_date: S.hpM + '-10', kind: 'normal', sessions: '', period: S.hpM };
    const paid = c ? chargePaid(c) : 0;
    open(`<h3>${c ? 'Khoản thu' : 'Tạo khoản thu'}</h3><form autocomplete="off">
      <div class="f"><label for="c-s">Học viên</label><select id="c-s" name="student_id" required><option value="">Chọn học viên</option>${D.students.map(s => `<option value="${s.id}" ${s.id === v.student_id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
      <div class="f"><label for="c-k">Loại</label><select id="c-k" name="kind"><option value="normal" ${v.kind !== 'package' ? 'selected' : ''}>Học phí thường</option><option value="package" ${v.kind === 'package' ? 'selected' : ''}>Mua gói N buổi</option></select></div>
      <div class="f"><label for="c-t">Nội dung</label><input id="c-t" name="title" required value="${esc(v.title)}"></div>
      <div class="row"><div class="f"><label for="c-a">Số tiền (đ)</label><input id="c-a" name="amount" class="money" inputmode="numeric" required value="${v.amount ? grp(v.amount) : ''}" placeholder="500 000"></div>
        <div class="f"><label for="c-d">Hạn đóng</label><input id="c-d" name="due_date" type="date" value="${v.due_date || ''}"></div></div>
      <div class="f" data-pk><label for="c-n">Số buổi trong gói</label><input id="c-n" name="sessions" type="number" min="1" value="${v.sessions || ''}"></div>
      <div class="f"><label for="c-p">Thuộc tháng</label><input id="c-p" name="period" type="month" value="${v.period || ''}"></div>
      ${c ? `<p class="hint">Đã đóng ${money(paid)} / ${money(c.amount)}</p>` : ''}
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>
      ${c ? `<div class="sv" style="margin-top:12px">${paid < c.amount ? `<button class="btn" data-act="pay" data-charge="${c.id}">Thu tiền</button><button class="btn" data-act="remind" data-id="${c.id}">Nhắc</button>` : ''}<button class="btn dangr" data-act="delcharge" data-id="${c.id}">Xoá khoản thu</button></div>` : ''}`,
      async fd => {
        const row = { student_id: fd.get('student_id'), kind: fd.get('kind'), title: fd.get('title').trim(), amount: parseMoney(fd.get('amount')), due_date: fd.get('due_date') || null, sessions: fd.get('kind') === 'package' ? (+fd.get('sessions') || null) : null, period: fd.get('period') || null };
        if (!row.student_id) throw new Error('Chọn học viên.');
        if (!row.amount) throw new Error('Nhập số tiền.');
        if (c) await Store.update('charges', c.id, row); else await Store.insert('charges', row);
        await done('Đã lưu khoản thu');
      });
    const f = $('#dr form'), st = $('#c-s'), k = $('#c-k');
    const sync = () => { $('#dr [data-pk]').hidden = k.value !== 'package'; };
    k.addEventListener('change', () => {
      sync();
      const s = S.ix.students.get(st.value), p = s && S.ix.plans.get(s.plan_id);
      if (k.value === 'package' && p && p.mode === 'package' && !c) { f.title.value = p.name; f.amount.value = grp(s.custom_fee || p.price); f.sessions.value = p.sessions || ''; }
    });
    sync();
  }
  function payForm(chargeId, sid) {
    const D = S.data, c = chargeId ? S.ix.charges.get(chargeId) : null;
    const stuId = c ? c.student_id : sid || '';
    const open1 = id => D.charges.filter(x => x.student_id === id && chargePaid(x) < x.amount);
    const opts = id => `<option value="">Không gắn khoản thu</option>` + open1(id).map(x => `<option value="${x.id}" ${c && x.id === c.id ? 'selected' : ''}>${esc(x.title)} · còn ${money(x.amount - chargePaid(x))}</option>`).join('');
    const amt = c ? c.amount - chargePaid(c) : (open1(stuId)[0] ? open1(stuId)[0].amount - chargePaid(open1(stuId)[0]) : '');
    open(`<h3>Ghi nhận đóng học phí</h3><form autocomplete="off">
      <div class="f"><label for="p-s">Học viên</label><select id="p-s" name="student_id" required><option value="">Chọn học viên</option>${D.students.map(s => `<option value="${s.id}" ${s.id === stuId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
      <div class="f"><label for="p-c">Cho khoản thu</label><select id="p-c" name="charge_id">${opts(stuId)}</select></div>
      <div class="row"><div class="f"><label for="p-a">Số tiền (đ)</label><input id="p-a" name="amount" class="money" inputmode="numeric" required value="${amt ? grp(amt) : ''}"></div>
        <div class="f"><label for="p-d">Ngày</label><input id="p-d" name="date" type="date" value="${today()}"></div></div>
      <div class="f"><label for="p-m">Hình thức</label><select id="p-m" name="method"><option>Tiền mặt</option><option>Chuyển khoản</option></select></div>
      <div class="f"><label for="p-n">Ghi chú</label><input id="p-n" name="note"></div>
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>`,
      async fd => {
        const row = { type: 'in', category: 'Học phí', student_id: fd.get('student_id') || null, charge_id: fd.get('charge_id') || null, amount: parseMoney(fd.get('amount')), date: fd.get('date') || today(), method: fd.get('method'), note: fd.get('note') || '' };
        if (!row.student_id) throw new Error('Chọn học viên.');
        if (!row.amount) throw new Error('Nhập số tiền.');
        await Store.insert('transactions', row);
        await done('Đã ghi nhận ' + money(row.amount));
      });
    $('#p-s').addEventListener('change', e => { $('#p-c').innerHTML = opts(e.target.value); const x = open1(e.target.value)[0]; if (x) $('#p-a').value = grp(x.amount - chargePaid(x)); });
    $('#p-c').addEventListener('change', e => { const x = S.ix.charges.get(e.target.value); if (x) $('#p-a').value = grp(x.amount - chargePaid(x)); });
  }
  function remind(cid) {
    const c = S.ix.charges.get(cid), s = S.ix.students.get(c.student_id) || {}, left = c.amount - chargePaid(c);
    const msg = `Chào ${first(s.name)}, em còn học phí "${c.title}" chưa đóng: ${money(left)}${c.due_date ? `, hạn ${vn(c.due_date)}` : ''}. Em chuyển khoản hoặc gửi trực tiếp buổi tới nhé. Cảm ơn em!`;
    const phone = (s.phone || '').replace(/[^\d+]/g, '');
    open(`<h3>Nhắc học phí</h3><p class="hint">Sửa tin nhắn nếu cần, rồi copy dán vào Zalo hoặc gửi SMS.</p>
      <div class="f"><textarea id="rm" rows="5" aria-label="Tin nhắn">${esc(msg)}</textarea></div>
      <div class="sv"><button class="btn pri" style="flex:1" data-act="copy">Copy tin nhắn</button>${phone ? `<a class="btn" style="display:grid;place-items:center;text-decoration:none" id="sms" href="sms:${esc(phone)}?body=${encodeURIComponent(msg)}">Gửi SMS</a>` : ''}</div>
      ${phone ? `<p class="hint">Số điện thoại: ${esc(s.phone)}</p>` : ''}`);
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
    const list = D.transactions.filter(t => t.date >= from && t.date <= to).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (a.created_at || '') < (b.created_at || '') ? 1 : -1);
    const tin = sum(list.filter(t => t.type === 'in'), t => t.amount), tout = sum(list.filter(t => t.type === 'out'), t => t.amount);
    const days = [...new Set(list.map(t => t.date))];
    const outCats = D.categories.filter(c => c.type === 'out').map(c => c.name);
    const label = t => t.student_id ? (S.ix.students.get(t.student_id) || {}).name : t.court_id ? (S.ix.courts.get(t.court_id) || {}).name : '';
    return `<div class="seg segw" style="margin-bottom:12px">${[['week', 'Tuần này'], ['month', 'Tháng này'], ['last', 'Tháng trước'], ['year', 'Năm nay']].map(([k, l]) => `<button class="${k === S.tcR ? 'on' : ''}" data-act="tcr" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="kpis"><div class="card kpi big"><div class="l">Còn lại (${vnShort(from)} – ${vnShort(to)})</div><div class="v">${money(tin - tout)}</div></div>
        <div class="card kpi"><div class="l">Tiền vào</div><div class="v up">${money(tin)}</div></div><div class="card kpi"><div class="l">Tiền ra</div><div class="v dn">${money(tout)}</div></div></div>
      <div class="hint" style="margin-bottom:6px">Ghi nhanh</div>
      <div class="filt">${outCats.map(c => `<button data-act="tx" data-type="out" data-cat="${esc(c)}">+ ${esc(c)}</button>`).join('')}<button data-act="tx" data-type="in" data-cat="">+ Khoản thu</button></div>
      ${days.length ? days.map(d => `<div class="dl">${dayName(d)}, ${vn(d)}</div>` + list.filter(t => t.date === d).map(t => `<button class="lc" data-act="tx" data-id="${t.id}"><span class="ava" style="background:${t.type === 'in' ? 'var(--ok)' : 'var(--spend)'}">${t.type === 'in' ? '+' : '−'}</span><span class="m"><b>${esc(t.category)}</b><span class="hint">${esc([label(t), t.note, t.method].filter(Boolean).join(' · '))}</span></span><b class="rt ${t.type === 'in' ? 'up' : ''}">${t.type === 'in' ? '+' : '−'}${grp(t.amount)}</b></button>`).join('')).join('')
      : '<div class="empty">Chưa có khoản thu chi nào trong khoảng này.</div>'}`;
  };
  function txForm(t, type, cat) {
    const D = S.data, v = t || { type: type || 'out', category: cat || '', amount: '', date: today(), court_id: '', student_id: '', method: 'Tiền mặt', note: '' };
    const cats = ty => D.categories.filter(c => c.type === ty).map(c => c.name);
    const catOpts = (ty, sel) => { const l = cats(ty); if (sel && !l.includes(sel)) l.push(sel); return l.map(c => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join(''); };
    open(`<h3>${t ? 'Sửa khoản' : 'Thêm khoản'} ${v.type === 'in' ? 'thu' : 'chi'}</h3><form autocomplete="off">
      <div class="f"><span class="lab">Loại</span><div class="seg segw" data-pick="type"><button type="button" class="${v.type === 'out' ? 'on' : ''}" data-v="out">Chi</button><button type="button" class="${v.type === 'in' ? 'on' : ''}" data-v="in">Thu</button></div></div>
      <div class="f"><label for="t-c">Danh mục</label><select id="t-c" name="category">${catOpts(v.type, v.category)}</select></div>
      <div class="row"><div class="f"><label for="t-a">Số tiền (đ)</label><input id="t-a" name="amount" class="money" inputmode="numeric" required value="${v.amount ? grp(v.amount) : ''}" placeholder="0"></div>
        <div class="f"><label for="t-d">Ngày</label><input id="t-d" name="date" type="date" value="${v.date}"></div></div>
      <div class="f"><label for="t-s">Sân (tuỳ chọn)</label><select id="t-s" name="court_id"><option value="">Không</option>${D.courts.map(c => `<option value="${c.id}" ${c.id === v.court_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="f" data-in><label for="t-h">Học viên (tuỳ chọn)</label><select id="t-h" name="student_id"><option value="">Không</option>${D.students.map(s => `<option value="${s.id}" ${s.id === v.student_id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
      <div class="row"><div class="f"><label for="t-m">Hình thức</label><select id="t-m" name="method">${['Tiền mặt', 'Chuyển khoản'].map(m => `<option ${m === v.method ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
        <div class="f"><label for="t-n">Ghi chú</label><input id="t-n" name="note" value="${esc(v.note || '')}"></div></div>
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>
      ${t ? `<button class="btn dangr w" style="margin-top:10px" data-act="deltx" data-id="${t.id}">Xoá khoản này</button>` : ''}`,
      async fd => {
        const ty = $('#dr [data-pick="type"] .on').dataset.v;
        const row = { type: ty, category: fd.get('category') || 'Khác', amount: parseMoney(fd.get('amount')), date: fd.get('date') || today(), court_id: fd.get('court_id') || null, student_id: ty === 'in' ? (fd.get('student_id') || null) : null, method: fd.get('method'), note: fd.get('note') || '' };
        if (!row.amount) throw new Error('Nhập số tiền.');
        if (t) await Store.update('transactions', t.id, row); else await Store.insert('transactions', row);
        await done('Đã lưu');
      });
    const sync = () => { const ty = $('#dr [data-pick="type"] .on').dataset.v; $('#dr [data-in]').hidden = ty !== 'in'; $('#dr h3').textContent = `${t ? 'Sửa khoản' : 'Thêm khoản'} ${ty === 'in' ? 'thu' : 'chi'}`; };
    $('#dr [data-pick="type"]').addEventListener('click', () => setTimeout(() => { const ty = $('#dr [data-pick="type"] .on').dataset.v; $('#t-c').innerHTML = catOpts(ty, ''); sync(); }));
    sync();
  }

  /* ---------------- reports ---------------- */
  const GLabel = { hour: 'giờ trong ngày', day: 'ngày', week: 'tuần', month: 'tháng', year: 'năm' };
  function report() {
    const D = S.data, [from, to] = rangeOf(S.bcR), g = S.bcG;
    const tx = D.transactions.filter(t => t.date >= from && t.date <= to);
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
    const stuRows = D.students.map(s => { const my = ins.filter(i => i.s.student_ids.includes(s.id) && attOf(i, s.id) === 'present'); return { s, n: my.length, h: sum(my, i => i.end - i.start), paid: byStu[s.id] || 0, debt: studentDebt(s.id) }; }).filter(r => r.n || r.paid || r.debt);
    const debt = sum(D.charges, c => Math.max(0, c.amount - chargePaid(c)));
    return { from, to, g, tx, ins, buckets, tin, tout, hours, byCat, byStu, stuRows, debt };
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
        <div class="card kpi"><div class="l">Công nợ hiện tại</div><div class="v dn">${money(R.debt)}</div></div></div>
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
    const kp = [['Tổng thu', R.tin, MONEY], ['Tổng chi', R.tout, MONEY], ['Lãi ròng', R.tin - R.tout, MONEY], ['Số buổi đã dạy', R.ins.length], ['Số giờ đã dạy', Math.round(R.hours * 10) / 10], ['Lãi trung bình mỗi giờ', R.hours ? Math.round((R.tin - R.tout) / R.hours) : 0, MONEY], ['Học viên đang học', D.students.filter(s => s.active).length], ['Công nợ hiện tại', R.debt, MONEY]];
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
    head(ws5, [['Học viên', 's', 22], ['Khoản thu', 'c', 32], ['Phải thu', 'a', 16, MONEY], ['Đã đóng', 'p', 16, MONEY], ['Còn nợ', 'l', 16, MONEY], ['Hạn', 'd', 12], ['Trạng thái', 'st', 14]]);
    D.charges.slice().sort((a, b) => (a.due_date || '') < (b.due_date || '') ? -1 : 1).forEach(c => { const p = chargePaid(c); ws5.addRow({ s: (S.ix.students.get(c.student_id) || {}).name || '', c: c.title, a: +c.amount, p, l: Math.max(0, c.amount - p), d: c.due_date ? vn(c.due_date) : '', st: chargeStatus(c)[1] }); });
    total(ws5, 'Tổng', ['a', 'p', 'l']);

    // 6. Học viên
    const ws6 = wb.addWorksheet('Học viên');
    head(ws6, [['Học viên', 's', 22], ['Hình thức', 'k', 10], ['Gói', 'g', 20], ['Số buổi có mặt', 'n', 14], ['Số giờ', 'h', 10], ['Đã đóng trong kỳ', 'p', 18, MONEY], ['Còn nợ', 'd', 16, MONEY]]);
    R.stuRows.forEach(r => ws6.addRow({ s: r.s.name, k: SKIND[r.s.kind], g: (S.ix.plans.get(r.s.plan_id) || {}).name || '', n: r.n, h: Math.round(r.h * 10) / 10, p: r.paid, d: r.debt }));
    total(ws6, 'Tổng', ['n', 'h', 'p', 'd']);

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
    const v = p || { name: '', mode: 'session', price: '', sessions: '', excused_free: true };
    open(`<h3>${p ? 'Sửa gói học phí' : 'Thêm gói học phí'}</h3><form autocomplete="off"><div class="f"><label for="g-n">Tên gói</label><input id="g-n" name="name" required value="${esc(v.name)}" placeholder="VD: Gói 8 buổi nhóm"></div>
      <div class="f"><label for="g-m">Cách tính</label><select id="g-m" name="mode">${Object.entries(PMODE).map(([k, l]) => `<option value="${k}" ${v.mode === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="row"><div class="f"><label for="g-p">Giá (đ)</label><input id="g-p" name="price" class="money" inputmode="numeric" required value="${v.price ? grp(v.price) : ''}" placeholder="500 000"></div>
        <div class="f" data-pk><label for="g-b">Số buổi trong gói</label><input id="g-b" name="sessions" type="number" min="1" value="${v.sessions || ''}"></div></div>
      <label class="chk"><input type="checkbox" name="excused_free" ${v.excused_free !== false ? 'checked' : ''}> Vắng có phép thì không tính phí</label>
      <p class="err"></p><button class="btn pri w" type="submit">Lưu</button></form>${p ? `<button class="btn dangr w" style="margin-top:10px" data-act="delplan" data-id="${p.id}">Xoá gói</button>` : ''}`,
      async fd => { const row = { name: fd.get('name').trim(), mode: fd.get('mode'), price: parseMoney(fd.get('price')), sessions: fd.get('mode') === 'package' ? (+fd.get('sessions') || null) : null, excused_free: !!fd.get('excused_free') }; if (!row.name) throw new Error('Nhập tên gói.'); if (row.mode === 'package' && !row.sessions) throw new Error('Nhập số buổi trong gói.'); if (p) await Store.update('plans', p.id, row); else await Store.insert('plans', row); await reload(); render(); SET.plans(); toast('Đã lưu'); });
    const m = $('#g-m'), sync = () => { $('#dr [data-pk]').hidden = m.value !== 'package'; }; m.addEventListener('change', sync); sync();
  }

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
    makeup: el => makeupForm(el.dataset.s, el.dataset.d),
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
    gen: genForm,
    charge: el => el.dataset.id ? chargeForm(S.ix.charges.get(el.dataset.id)) : chargeForm(null, el.dataset.student),
    delcharge: el => confirmDel('Xoá khoản thu này?', 'Các lần đóng tiền đã ghi vẫn giữ trong Thu chi.', async () => { await Store.remove('charges', el.dataset.id); await done('Đã xoá'); }),
    pay: el => payForm(el.dataset.charge, el.dataset.student),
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

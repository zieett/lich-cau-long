/* Data layer: Supabase when configured, otherwise a demo store kept in this browser. */
window.Store = (() => {
  const cfg = window.APP_CONFIG || {};
  const live = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);
  const TABLES = ['courts', 'plans', 'students', 'schedules', 'occurrences', 'charges', 'transactions', 'categories', 'settings'];
  const sb = live ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

  const uid = () => (crypto.randomUUID ? crypto.randomUUID() :
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));

  /* ---------- demo store ---------- */
  const LS = 'lich_demo_v1';
  let demo = null;
  const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
  function dd() {
    if (!demo) {
      try { demo = JSON.parse(lsGet(LS)); } catch { demo = null; }
      if (!demo || !demo.settings) { demo = seed(); persist(); }
    }
    return demo;
  }
  const persist = () => lsSet(LS, JSON.stringify(demo));

  function seed() {
    const pad = n => String(n).padStart(2, '0');
    const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const day = n => { const d = new Date(mon); d.setDate(mon.getDate() + n); return iso(d); };
    const ym = iso(now).slice(0, 7);
    const C = [
      { id: uid(), name: 'Sân Hoà Bình', address: '12 Hoà Bình, Q. Tân Phú', price_per_hour: 120000 },
      { id: uid(), name: 'Sân Thành Công', address: '88 Lê Văn Sỹ, Q.3', price_per_hour: 150000 },
      { id: uid(), name: 'Sân Tân Định', address: '5 Trần Quang Khải, Q.1', price_per_hour: 140000 }];
    const P = [
      { id: uid(), name: 'Theo buổi (1-1)', mode: 'session', price: 300000, sessions: null, excused_free: true },
      { id: uid(), name: 'Theo giờ (1-1)', mode: 'hour', price: 250000, sessions: null, excused_free: true },
      { id: uid(), name: 'Nhóm theo tháng', mode: 'month', price: 800000, sessions: null, excused_free: true },
      { id: uid(), name: 'Gói 12 buổi', mode: 'package', price: 2400000, sessions: 12, excused_free: true }];
    const st = (name, phone, kind, p, fee) => ({ id: uid(), name, phone, kind, plan_id: P[p].id, custom_fee: fee, note: '', active: true });
    const S = [
      st('Nguyễn Minh An', '0901234567', 'group', 2, null), st('Trần Gia Bình', '0912888102', '1-1', 0, null),
      st('Lê Bảo Chi', '0938551220', 'group', 2, 750000), st('Phạm Quốc Dũng', '0977120456', 'group', 3, null),
      st('Võ Thu Hà', '0909765432', 'group', 2, null), st('Đặng Minh Khoa', '0868300911', '1-1', 1, null),
      st('Bùi Lan Anh', '0933010777', 'both', 0, 280000), st('Hoàng Nam', '0945600128', 'group', 3, null)];
    const ids = (...i) => i.map(k => S[k].id);
    const start = day(-364);
    const sc = (title, kind, c, sv, time, dur, repeat, wds, extra = {}) => ({
      id: uid(), title, kind, court_id: C[c].id, student_ids: sv, start_date: start, start_time: time, duration_min: dur,
      repeat, weekdays: wds, interval_n: 1, end_type: 'never', end_date: null, end_count: null,
      fee_mode: 'plan', fee_amount: null, fee_unit: null, note: '', ...extra });
    const SC = [
      sc('Lớp cơ bản sáng', 'group', 0, ids(0, 2, 4, 3, 7), '06:00', 90, 'weekly', [0, 2, 4]),
      sc('Kèm Bình', '1-1', 1, ids(1), '18:00', 90, 'weekly', [0, 3]),
      sc('Kèm Khoa', '1-1', 2, ids(5), '17:00', 60, 'weekly', [1]),
      sc('Lớp nâng cao', 'group', 1, ids(3, 7, 6), '19:00', 120, 'weekly', [1, 5]),
      sc('Kèm Lan Anh', '1-1', 2, ids(6), '18:00', 60, 'ndays', [], { interval_n: 7, start_date: day(-19) }),
      sc('Học bù: Hà', 'makeup', 0, ids(4), '17:30', 60, 'none', [], { start_date: day(4) }),
      sc('Giao lưu cuối tuần', 'group', 0, ids(0, 2, 1, 5), '07:00', 120, 'weekly', [6], { interval_n: 2, fee_mode: 'custom', fee_amount: 50000, fee_unit: 'session' })];
    const O = [{ id: uid(), schedule_id: SC[0].id, date: day(2), status: 'cancelled', time: null, court_id: null, attendance: {}, note: 'Sân bảo trì' },
      { id: uid(), schedule_id: SC[0].id, date: day(-3), status: 'scheduled', time: null, court_id: null, attendance: { [S[4].id]: 'excused', [S[2].id]: 'absent' }, note: '' }];
    const due = n => { const d = new Date(now); d.setDate(now.getDate() + n); return iso(d); };
    const CH = [
      { id: uid(), student_id: S[0].id, title: 'Học phí tháng ' + ym.slice(5) + ' (nhóm)', amount: 800000, due_date: due(-10), kind: 'normal', sessions: null, period: ym },
      { id: uid(), student_id: S[1].id, title: '10 buổi 1-1 tháng ' + ym.slice(5), amount: 3000000, due_date: due(-5), kind: 'normal', sessions: null, period: ym },
      { id: uid(), student_id: S[4].id, title: 'Học phí tháng ' + ym.slice(5) + ' (nhóm)', amount: 800000, due_date: due(-10), kind: 'normal', sessions: null, period: ym },
      { id: uid(), student_id: S[6].id, title: '4 buổi 1-1 tháng ' + ym.slice(5), amount: 1120000, due_date: due(6), kind: 'normal', sessions: null, period: ym },
      { id: uid(), student_id: S[3].id, title: 'Gói 12 buổi', amount: 2400000, due_date: due(-10), kind: 'package', sessions: 12, period: ym, created_at: day(-10) + 'T00:00:00Z' }];
    const T = [];
    const tx = (type, category, amount, date, extra = {}) => T.push({ id: uid(), type, category, amount, date, student_id: null, court_id: null, charge_id: null, method: 'Tiền mặt', note: '', ...extra });
    tx('in', 'Học phí', 800000, due(-12), { student_id: S[0].id, charge_id: CH[0].id, method: 'Chuyển khoản' });
    tx('in', 'Học phí', 2400000, due(-8), { student_id: S[1].id, charge_id: CH[1].id });
    tx('in', 'Học phí', 840000, due(-2), { student_id: S[6].id, charge_id: CH[3].id });
    tx('in', 'Học phí', 2400000, due(-10), { student_id: S[3].id, charge_id: CH[4].id, method: 'Chuyển khoản' });
    tx('in', 'Bán dụng cụ', 400000, due(-6), { note: 'Bán vợt cũ' });
    // 12 months of history so reports have something to show
    for (let m = 11; m >= 0; m--) {
      const d = new Date(now.getFullYear(), now.getMonth() - m, 15);
      const k = 0.8 + ((m * 37) % 10) / 25;
      if (m > 0) tx('in', 'Học phí', Math.round(14e6 * k / 1e4) * 1e4, iso(d), { note: 'Tổng học phí tháng' });
      tx('out', 'Thuê sân', Math.round(3.1e6 * k / 1e4) * 1e4, iso(d), { court_id: C[m % 3].id });
      tx('out', 'Mua cầu', Math.round(9.5e5 * k / 1e4) * 1e4, iso(new Date(d.getFullYear(), d.getMonth(), 5)));
      tx('out', 'Mua nước', 250000, iso(new Date(d.getFullYear(), d.getMonth(), 8)));
      tx('out', 'Gửi xe', 80000, iso(new Date(d.getFullYear(), d.getMonth(), 20)));
    }
    const cats = [['out', 'Thuê sân'], ['out', 'Mua cầu'], ['out', 'Mua nước'], ['out', 'Gửi xe'], ['out', 'Vợt, dây đan'], ['out', 'Đi lại'], ['out', 'Khác'], ['in', 'Học phí'], ['in', 'Bán dụng cụ'], ['in', 'Khác']]
      .map(([type, name]) => ({ id: uid(), type, name }));
    return { courts: C, plans: P, students: S, schedules: SC, occurrences: O, charges: CH, transactions: T, categories: cats,
      settings: [{ id: 1, show_title: true, show_court: true, teacher_name: 'Giáo viên' }] };
  }

  const clone = o => JSON.parse(JSON.stringify(o));
  const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

  return {
    live,
    uid,
    async signIn(user, pass) {
      if (!user || !pass) throw new Error('Vui lòng nhập tài khoản và mật khẩu.');
      if (!live) {
        if (user !== (cfg.MVP_USER || 'giaovien') || pass !== (cfg.MVP_PASS || '123456')) throw new Error('Sai tài khoản hoặc mật khẩu.');
        lsSet('lich_demo_teacher', '1'); return true;
      }
      const email = user.includes('@') ? user : `${user}@${cfg.LOGIN_DOMAIN || 'lich.app'}`;
      const { error } = await sb.auth.signInWithPassword({ email, password: pass });
      if (error) throw new Error('Sai tài khoản hoặc mật khẩu.');
      return true;
    },
    async signOut() {
      if (!live) { lsSet('lich_demo_teacher', ''); return; }
      await sb.auth.signOut();
    },
    async isTeacher() {
      if (!live) return lsGet('lich_demo_teacher') === '1';
      const { data } = await sb.auth.getSession();
      return !!data.session;
    },
    async changePassword(pw) {
      if (!live) return;
      check(await sb.auth.updateUser({ password: pw }));
    },
    async all() {
      if (!live) return clone(dd());
      const out = {};
      await Promise.all(TABLES.map(async t => {
        let rows = [], from = 0;
        for (;;) {
          const page = check(await sb.from(t).select('*').range(from, from + 999));
          rows = rows.concat(page);
          if (page.length < 1000) break;
          from += 1000;
        }
        out[t] = rows;
      }));
      return out;
    },
    async insert(t, row) {
      if (!live) { const r = { id: uid(), created_at: new Date().toISOString(), ...row }; dd()[t].push(r); persist(); return clone(r); }
      return check(await sb.from(t).insert(row).select().single());
    },
    async insertMany(t, rows) {
      if (!rows.length) return [];
      if (!live) { const rs = rows.map(r => ({ id: uid(), created_at: new Date().toISOString(), ...r })); dd()[t].push(...rs); persist(); return clone(rs); }
      return check(await sb.from(t).insert(rows).select());
    },
    async update(t, id, patch) {
      if (!live) { const r = dd()[t].find(x => x.id === id); if (r) Object.assign(r, patch); persist(); return clone(r); }
      return check(await sb.from(t).update(patch).eq('id', id).select().single());
    },
    async remove(t, id) {
      if (!live) {
        const D = dd();
        D[t] = D[t].filter(x => x.id !== id);
        if (t === 'schedules') D.occurrences = D.occurrences.filter(o => o.schedule_id !== id);
        if (t === 'students') { D.charges = D.charges.filter(c => c.student_id !== id); D.transactions.forEach(x => { if (x.student_id === id) x.student_id = null; }); }
        if (t === 'charges') D.transactions.forEach(x => { if (x.charge_id === id) x.charge_id = null; });
        persist(); return;
      }
      check(await sb.from(t).delete().eq('id', id));
    },
    async saveOcc(row) { // upsert by schedule_id + date
      if (!live) {
        const D = dd();
        let r = D.occurrences.find(o => o.schedule_id === row.schedule_id && o.date === row.date);
        if (r) Object.assign(r, row); else { r = { id: uid(), status: 'scheduled', time: null, court_id: null, attendance: {}, note: '', ...row }; D.occurrences.push(r); }
        persist(); return clone(r);
      }
      return check(await sb.from('occurrences').upsert(row, { onConflict: 'schedule_id,date' }).select().single());
    },
    async saveSettings(patch) {
      if (!live) { Object.assign(dd().settings[0], patch); persist(); return; }
      check(await sb.from('settings').update(patch).eq('id', 1));
    },
    async publicData() {
      if (!live) {
        const D = dd(), st = D.settings[0];
        const court = id => (st.show_court ? (D.courts.find(c => c.id === id) || {}).name || null : null);
        return {
          settings: { show_title: st.show_title, show_court: st.show_court, teacher_name: st.teacher_name },
          schedules: D.schedules.map(s => ({ id: s.id, title: st.show_title ? s.title : null, court: court(s.court_id),
            start_date: s.start_date, start_time: s.start_time, duration_min: s.duration_min, repeat: s.repeat, weekdays: s.weekdays,
            interval_n: s.interval_n, end_type: s.end_type, end_date: s.end_date, end_count: s.end_count })),
          occurrences: D.occurrences.map(o => ({ schedule_id: o.schedule_id, date: o.date, status: o.status, time: o.time, court: court(o.court_id) }))
        };
      }
      const [s, o, st] = await Promise.all([
        sb.from('public_schedules').select('*'), sb.from('public_occurrences').select('*'), sb.from('public_settings').select('*').single()]);
      return { schedules: check(s), occurrences: check(o), settings: check(st) };
    },
    async exportAll() {
      const data = live ? await this.all() : dd();
      return JSON.stringify({ app: 'lich-cau-long', version: 1, exported_at: new Date().toISOString(), data }, null, 1);
    },
    async importAll(text) {
      const j = JSON.parse(text), d = j && (j.data || j);
      if (!d || !Array.isArray(d.students) || !Array.isArray(d.schedules)) throw new Error('File không đúng định dạng sao lưu.');
      TABLES.forEach(t => { if (!Array.isArray(d[t])) d[t] = []; });
      if (!d.settings.length) d.settings = [{ id: 1, show_title: true, show_court: true, teacher_name: 'Giáo viên' }];
      if (!live) { demo = d; persist(); return; }
      const COLS = {
        courts: ['id', 'name', 'address', 'price_per_hour'],
        plans: ['id', 'name', 'mode', 'price', 'sessions', 'excused_free'],
        students: ['id', 'name', 'phone', 'kind', 'plan_id', 'custom_fee', 'note', 'active'],
        schedules: ['id', 'title', 'kind', 'court_id', 'student_ids', 'start_date', 'start_time', 'duration_min', 'repeat', 'weekdays', 'interval_n', 'end_type', 'end_date', 'end_count', 'fee_mode', 'fee_amount', 'fee_unit', 'note'],
        occurrences: ['id', 'schedule_id', 'date', 'status', 'time', 'court_id', 'attendance', 'note'],
        charges: ['id', 'student_id', 'title', 'amount', 'due_date', 'kind', 'sessions', 'period', 'created_at'],
        transactions: ['id', 'type', 'category', 'amount', 'date', 'student_id', 'court_id', 'charge_id', 'method', 'note']
      };
      const pick = (r, cols) => Object.fromEntries(cols.filter(c => r[c] !== undefined).map(c => [c, r[c] === '' ? null : r[c]]));
      for (const t of Object.keys(COLS)) {
        const rows = d[t].map(r => pick(r, COLS[t]));
        for (let i = 0; i < rows.length; i += 500) check(await sb.from(t).upsert(rows.slice(i, i + 500), { onConflict: 'id' }));
      }
      const cats = d.categories.map(c => ({ type: c.type, name: c.name }));
      if (cats.length) check(await sb.from('categories').upsert(cats, { onConflict: 'type,name', ignoreDuplicates: true }));
      const st = d.settings[0];
      check(await sb.from('settings').update({ show_title: st.show_title !== false, show_court: st.show_court !== false, teacher_name: st.teacher_name || 'Giáo viên' }).eq('id', 1));
    },
    resetDemo() { demo = seed(); persist(); },
    clearDemo() { demo = { courts: [], plans: [], students: [], schedules: [], occurrences: [], charges: [], transactions: [], categories: seed().categories, settings: [{ id: 1, show_title: true, show_court: true, teacher_name: 'Giáo viên' }] }; persist(); }
  };
})();

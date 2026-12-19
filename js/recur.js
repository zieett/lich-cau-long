/* Dates and recurring schedules. All dates are local 'YYYY-MM-DD' strings. */
window.D8 = (() => {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const add = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const wd = s => (parse(s).getDay() + 6) % 7;            // 0 = Thứ 2
  const diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const monday = s => add(s, -wd(s));
  const months = (a, b) => { const x = parse(a), y = parse(b); return (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth(); };
  const hm = t => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h + m / 60; };
  const fmtH = x => { const h = Math.floor(x + 1e-9), m = Math.round((x - h) * 60); return pad(h) + ':' + pad(m); };
  const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const dayName = s => { const w = wd(s); return w === 6 ? 'Chủ nhật' : 'Thứ ' + (w + 2); };
  const vn = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
  const vnShort = s => { const [, m, d] = s.split('-'); return `${d}/${m}`; };

  function matches(s, date) {
    const n = Math.max(1, s.interval_n || 1);
    switch (s.repeat) {
      case 'none': return date === s.start_date;
      case 'weekly': return (s.weekdays || []).includes(wd(date)) && (Math.floor(diff(monday(s.start_date), monday(date)) / 7) % n === 0);
      case 'ndays': return diff(s.start_date, date) % n === 0;
      case 'monthly_date': return parse(date).getDate() === parse(s.start_date).getDate() && months(s.start_date, date) % n === 0;
      case 'monthly_week': {
        const a = parse(s.start_date), b = parse(date);
        return wd(date) === wd(s.start_date) && Math.ceil(b.getDate() / 7) === Math.ceil(a.getDate() / 7) && months(s.start_date, date) % n === 0;
      }
      default: return false;
    }
  }

  /* Dates of a schedule between from and to (inclusive). */
  function expand(s, from, to) {
    if (!s.start_date) return [];
    let end = to;
    if (s.end_type === 'date' && s.end_date && s.end_date < end) end = s.end_date;
    const out = [];
    if (s.repeat === 'none') return (s.start_date >= from && s.start_date <= end) ? [s.start_date] : [];
    const counting = s.end_type === 'count' && s.end_count > 0;
    let d = counting ? s.start_date : (s.start_date > from ? s.start_date : from), count = 0, guard = 0;
    while (d <= end && guard++ < 4000) {
      if (matches(s, d)) {
        count++;
        if (d >= from) out.push(d);
        if (counting && count >= s.end_count) break;
      }
      d = add(d, 1);
    }
    return out;
  }

  function repeatText(s) {
    const n = s.interval_n || 1;
    let t;
    switch (s.repeat) {
      case 'none': t = 'Không lặp'; break;
      case 'weekly': t = ((s.weekdays || []).slice().sort().map(i => DAYS[i]).join(', ') || '?') + (n > 1 ? `, mỗi ${n} tuần` : ' hàng tuần'); break;
      case 'ndays': t = `Mỗi ${n} ngày`; break;
      case 'monthly_date': t = `Ngày ${parse(s.start_date).getDate()} ` + (n > 1 ? `mỗi ${n} tháng` : 'hàng tháng'); break;
      case 'monthly_week': t = `${DAYS[wd(s.start_date)]} tuần thứ ${Math.ceil(parse(s.start_date).getDate() / 7)} ` + (n > 1 ? `mỗi ${n} tháng` : 'hàng tháng'); break;
      default: t = '';
    }
    if (s.repeat !== 'none') {
      if (s.end_type === 'date' && s.end_date) t += `, đến ${vn(s.end_date)}`;
      if (s.end_type === 'count' && s.end_count) t += `, ${s.end_count} buổi`;
    }
    return t;
  }

  return { pad, iso, parse, add, today, wd, diff, monday, months, hm, fmtH, DAYS, dayName, vn, vnShort, expand, matches, repeatText };
})();

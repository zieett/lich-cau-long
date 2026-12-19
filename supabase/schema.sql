-- =====================================================================
-- Lịch dạy cầu lông: cơ sở dữ liệu Supabase
-- Chạy toàn bộ file này 1 lần trong Supabase > SQL Editor > New query > Run
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Bảng dữ liệu của giáo viên ----------
create table if not exists courts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  price_per_hour numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mode text not null check (mode in ('session','hour','month','package')),
  price numeric not null default 0,
  sessions int,                       -- số buổi nếu là gói
  excused_free boolean not null default true,  -- vắng có phép không tính phí
  created_at timestamptz not null default now()
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  kind text not null default 'group' check (kind in ('1-1','group','both')),
  plan_id uuid references plans(id) on delete set null,
  custom_fee numeric,                 -- mức phí riêng, để trống = theo gói
  note text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists schedules (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  kind text not null default 'group' check (kind in ('1-1','group','makeup')),
  court_id uuid references courts(id) on delete set null,
  student_ids uuid[] not null default '{}',
  start_date date not null,
  start_time time not null,
  duration_min int not null default 90,
  repeat text not null default 'none'
    check (repeat in ('none','weekly','ndays','monthly_date','monthly_week')),
  weekdays int[] not null default '{}',   -- 0 = Thứ 2 ... 6 = Chủ nhật
  interval_n int not null default 1,
  end_type text not null default 'never' check (end_type in ('never','date','count')),
  end_date date,
  end_count int,
  fee_mode text not null default 'plan' check (fee_mode in ('plan','custom')),
  fee_amount numeric,
  fee_unit text check (fee_unit in ('session','hour','month','package')),
  note text,
  created_at timestamptz not null default now()
);

-- Ghi đè cho từng buổi: huỷ, đổi giờ/sân, điểm danh
create table if not exists occurrences (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references schedules(id) on delete cascade,
  date date not null,
  status text not null default 'scheduled' check (status in ('scheduled','cancelled','deleted')),
  time time,
  court_id uuid references courts(id) on delete set null,
  attendance jsonb not null default '{}',
  note text,
  unique (schedule_id, date)
);

-- Khoản phải thu (học phí)
create table if not exists charges (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  title text not null,
  amount numeric not null,
  due_date date,
  kind text not null default 'normal' check (kind in ('normal','package')),
  sessions int,
  period text,                        -- ví dụ 2026-12
  created_at timestamptz not null default now()
);

-- Thu chi
create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('in','out')),
  category text not null,
  amount numeric not null,
  date date not null default current_date,
  student_id uuid references students(id) on delete set null,
  court_id uuid references courts(id) on delete set null,
  charge_id uuid references charges(id) on delete set null,
  method text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('in','out')),
  name text not null,
  unique (type, name)
);

create table if not exists settings (
  id int primary key default 1 check (id = 1),
  show_title boolean not null default true,
  show_court boolean not null default true,
  teacher_name text not null default 'Giáo viên'
);

insert into settings (id) values (1) on conflict do nothing;
insert into categories (type, name) values
  ('out','Thuê sân'),('out','Mua cầu'),('out','Mua nước'),('out','Gửi xe'),
  ('out','Vợt, dây đan'),('out','Đi lại'),('out','Khác'),
  ('in','Học phí'),('in','Bán dụng cụ'),('in','Khác')
on conflict do nothing;

-- ---------- Bảo mật: chỉ giáo viên (đã đăng nhập) đọc/ghi ----------
do $$
declare t text;
begin
  foreach t in array array['courts','plans','students','schedules','occurrences',
                           'charges','transactions','categories','settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists teacher_all on %I', t);
    execute format('create policy teacher_all on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Quyền truy cập bảng cho tài khoản đã đăng nhập (giáo viên)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on courts, plans, students, schedules, occurrences,
  charges, transactions, categories, settings to authenticated;

-- ---------- Dữ liệu học viên được xem (không có tên học viên, không có tiền) ----------
create or replace view public_schedules as
select s.id,
       case when st.show_title then s.title end as title,
       case when st.show_court then c.name end as court,
       s.start_date, s.start_time, s.duration_min, s.repeat, s.weekdays,
       s.interval_n, s.end_type, s.end_date, s.end_count
from schedules s
left join courts c on c.id = s.court_id
cross join settings st;

create or replace view public_occurrences as
select o.schedule_id, o.date, o.status, o.time,
       case when st.show_court then c.name end as court
from occurrences o
left join courts c on c.id = o.court_id
cross join settings st;

create or replace view public_settings as
select show_title, show_court, teacher_name from settings;

grant select on public_schedules, public_occurrences, public_settings to anon, authenticated;

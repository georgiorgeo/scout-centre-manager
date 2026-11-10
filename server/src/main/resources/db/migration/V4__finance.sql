-- Yearly maintenance plan and budget of the centre leader (T19 Part 4 §2).
create table financial_plan (
    id          uuid primary key,
    centre_id   uuid not null references centre,
    year        int  not null,
    status      text not null check (status in ('DRAFT', 'APPROVED')),
    notes       text,
    approved_at timestamptz,
    unique (centre_id, year)
);

create table plan_line (
    id          uuid primary key,
    plan_id     uuid           not null references financial_plan on delete cascade,
    kind        text           not null check (kind in ('INCOME', 'EXPENSE')),
    category    text           not null check (category in ('BOOKINGS', 'GRANT', 'MAINTENANCE', 'EQUIPMENT', 'OPERATING', 'OTHER')),
    description text           not null,
    planned     numeric(10, 2) not null check (planned >= 0),
    actual      numeric(10, 2) check (actual >= 0),
    sort_order  int            not null default 0
);
create index plan_line_plan_idx on plan_line (plan_id);

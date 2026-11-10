create table item_category (
    id         uuid primary key,
    centre_id  uuid not null references centre,
    name       text not null,
    sort_order int  not null default 0,
    unique (centre_id, name)
);

create table item (
    id          uuid primary key,
    centre_id   uuid        not null references centre,
    category_id uuid        not null references item_category,
    name        text        not null,
    unit        text        not null,
    location    text,
    notes       text,
    lendable    boolean     not null default false,
    archived_at timestamptz,
    updated_at  timestamptz not null default now()
);
create index item_centre_idx on item (centre_id);

-- Individually tracked pieces of an item: one fire extinguisher, one gas bottle.
create table item_unit (
    id          uuid primary key,
    item_id     uuid        not null references item,
    label       text        not null,
    state       text        not null check (state in ('OK', 'EMPTY', 'BROKEN', 'MISSING')),
    service_due date,
    expires_on  date,
    notes       text,
    updated_at  timestamptz not null default now()
);
create index item_unit_item_idx on item_unit (item_id);

create table stock_count (
    id         uuid primary key,
    centre_id  uuid not null references centre,
    label      text not null,
    started_on date not null,
    closed_at  timestamptz,
    unique (centre_id, label)
);

-- Append-only. The id comes from the device, so a retried upload is harmless.
-- The line with the latest counted_at is the count of an item.
create table count_line (
    id          uuid primary key,
    count_id    uuid           not null references stock_count,
    item_id     uuid           not null references item,
    quantity    numeric(12, 3) not null check (quantity >= 0),
    note        text,
    counted_by  uuid           not null references app_user,
    counted_at  timestamptz    not null,
    recorded_at timestamptz    not null default now()
);
create index count_line_count_item_idx on count_line (count_id, item_id);

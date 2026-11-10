create table centre (
    id         uuid primary key,
    name       text        not null,
    category   text        not null check (category in ('A', 'B', 'C', 'D', 'E')),
    created_at timestamptz not null default now()
);

create table app_user (
    id           uuid primary key,
    email        text        not null unique,
    display_name text        not null,
    created_at   timestamptz not null default now()
);

create table centre_member (
    centre_id uuid not null references centre,
    user_id   uuid not null references app_user,
    role      text not null check (role in ('LEADER', 'CO_MANAGER')),
    primary key (centre_id, user_id)
);

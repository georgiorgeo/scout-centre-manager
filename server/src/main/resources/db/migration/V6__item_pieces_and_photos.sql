-- Photos of inventory pieces. The phone shrinks each picture before upload and
-- sends a small thumbnail with it, which is what lists and counts show.
create table item_photo (
    id         uuid primary key,
    centre_id  uuid        not null references centre,
    full_image bytea       not null,
    thumbnail  bytea       not null,
    created_at timestamptz not null default now()
);
create index item_photo_centre_idx on item_photo (centre_id);

-- item_unit becomes a piece of an item: one row per thing that looks different,
-- with a photo to recognise it by. Identical pieces share a row and count as copies.
alter table item_unit
    alter column label drop not null,
    add column copies   int  not null default 1 check (copies >= 1),
    add column position int  not null default 0,
    add column photo_id uuid references item_photo on delete set null;

-- A count line may count one piece of an item instead of the whole item.
-- Lines without a piece count whatever has no row of its own.
alter table count_line
    add column unit_id uuid references item_unit on delete set null;
drop index count_line_count_item_idx;
create index count_line_count_item_idx on count_line (count_id, item_id, unit_id);

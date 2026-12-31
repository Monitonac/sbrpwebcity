create schema if not exists city;
set search_path=city;
create table if not exists control(id int primary key check(id=1), maintenance boolean default false, tax int default 0 check(tax between 0 and 100));
insert into control(id) values(1) on conflict do nothing;
create table if not exists users(id text primary key,name text not null,avatar text,blocked boolean default false,extra jsonb default '[]');
create table if not exists sessions(hash text primary key,uid text references users,token text,expires timestamptz not null);
create table if not exists accounts(id serial primary key,kind text not null,name text not null,uid text references users,owner int references accounts,balance bigint default 0 check(balance between 0 and 9000000000000),cash bigint default 0 check(cash between 0 and 9000000000000),frozen boolean default false,active boolean default true,data jsonb default '{}');
-- Plazas estables para identidades anteriores y nuevas.
with ranked as (
 select id,row_number() over(partition by uid order by id)::int as num
 from accounts where uid is not null and active
)
update accounts a set data=jsonb_set(a.data,'{plaza}',to_jsonb(r.num))
from ranked r where a.id=r.id and not (a.data ? 'plaza');
create unique index if not exists active_slot on accounts(uid,(data->>'plaza')) where active and uid is not null;
create table if not exists portraits(account_id int primary key references accounts,photo bytea not null check(octet_length(photo) between 1 and 300000));
create unique index if not exists dni on accounts((data->>'dni'));
insert into accounts(kind,name) select 'Estado','Tesorería' where not exists(select from accounts);
create table if not exists records(id serial primary key,kind text not null,a int references accounts,b int references accounts,parent int references records,title text not null,status text default 'Activo',amount bigint default 0,data jsonb default '{}',created timestamptz default now());
create index if not exists by_holder on records(a,kind);
create table if not exists audit(id uuid primary key,uid text references users,actor int references accounts,action text,reason text,changes jsonb,created timestamptz default now());
create table if not exists movements(id serial primary key,op uuid references audit deferrable initially deferred,src int references accounts,dst int references accounts,amount bigint check(amount>0),title text,created timestamptz default now());
create index if not exists incoming on movements(dst);
create index if not exists outgoing on movements(src);
create table if not exists messages(id serial primary key,room int references records,author int references accounts,body text,document text,created timestamptz default now());
create index if not exists conversation on messages(room,id);
create table if not exists social_profiles(actor int primary key references accounts,handle text unique not null,salt text not null,digest text not null,locked boolean default false);
create table if not exists posts(id serial primary key,actor int references social_profiles,title text not null,body text not null,picture bytea,created timestamptz default now());
do $$ declare t text; begin
foreach t in array array['social_profiles','posts','portraits','users','sessions','accounts','records','audit','movements','messages','control'] loop
execute format('alter table city.%I enable row level security',t);
execute format('revoke all on city.%I from public',t);
end loop; end $$;
revoke all on schema city from public;
reset search_path;


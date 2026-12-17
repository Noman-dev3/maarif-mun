const fs = require("fs"),
  assert = require("node:assert/strict"),
  { Pool } = require("pg");
const pool = new Pool({
  host: "127.0.0.1",
  port: 56437,
  database: "postgres",
  user: "postgres",
});
const q = async (sql, args) => (await pool.query(sql, args)).rows;
const content = require("../supabase/seed-content.json");
const schema = fs.readFileSync("supabase/schema.sql", "utf8");
const rooms = ["UNSC", "UNHRC", "WHO", "UNW", "FIFA", "PNA", "CC"];
const team = {
  name: "Test",
  members: rooms.map((committee, i) => ({
    committee,
    seat:
      i < 4
        ? "France"
        : content.committees.find((x) => x.id === committee).seats[0].name,
    age: 14,
    name: "Student " + i,
    number: "S00" + i,
  })),
};
const insert = (ref, group = team, seat = "France", c = "UNSC") =>
  q(
    "insert into registrations(ref,full_name,email,whatsapp,institution,category,reg_type,committee,seat,status,access_token_hash,delegation,amount,hold_expires_at,age) values($1,$1,'same@example.org','03000000001','Campus','Delegate','School Delegate',$2,$3,'pending_payment','fake',$4,21000,now()+interval '48 hours',14)",
    [ref, group ? "Delegation" : c, group ? ref : seat, group],
  );
const count = async (n) =>
  assert.equal((await q("select * from seat_status()")).length, n);
(async () => {
  assert.equal(
    (await q("select to_regclass('public.registrations') as t"))[0].t,
    null,
    "Require empty disposable DB",
  );
  await q(
    "create role authenticated;create role anon;create function public.is_admin(text) returns boolean language sql as 'select false';" +
      schema.slice(
        schema.indexOf("create table public.site_content"),
        schema.indexOf("create table public.contact_messages"),
      ),
  );
  await q(
    "create unique index if not exists registrations_active_seat on registrations(committee,seat) where status in ('pending_payment','proof_submitted','paid');insert into registrations(ref,full_name,email,whatsapp,institution,category,reg_type,committee,seat,status,access_token_hash) values('old','Old Name','old','','Campus','Delegate','Private Delegate','WHO','Italy','paid','fake')",
  );
  await q("insert into site_content(data) values ($1)", [content]);
  await q(
    fs.readFileSync("supabase/migrations/20261217000000_teams.sql", "utf8"),
  );
  await count(1);
  let race = await Promise.allSettled([
    insert("Group One"),
    insert("Solo One", null),
  ]);
  assert.equal(
    race.filter((x) => x.status === "fulfilled").length,
    1,
    JSON.stringify(race),
  );
  console.log(
    "Race",
    race.map((x) => x.reason?.message || "ok"),
  );
  await q("update registrations set status='cancelled' where ref<>'old'");
  await insert("Group Two");
  await count(8);
  await assert.rejects(insert("Solo Two", null, "France", "WHO"), /one_seat/);
  await assert.rejects(
    insert("Student 1", null, "Japan", "WHO"),
    /duplicate participant/,
  );
  await q(
    "update registrations set status='proof_submitted' where ref='Group Two'",
  );
  await q(
    "insert into seat_overrides(committee,seat,status) values('WHO','France','taken')",
  );
  await assert.rejects(
    q("update registrations set status='paid' where ref='Group Two'"),
    /seat unavailable/,
  );
  await q(
    "delete from seat_overrides;update registrations set status='paid' where ref='Group Two'",
  );
  assert.equal(
    (await q("select * from seat_status() where status='taken'")).length,
    8,
  );
  let edit = structuredClone(team);
  edit.members[5].name = "Replacement";
  edit.members[5].seat = content.committees.find(
    (c) => c.id === "PNA",
  ).seats[1].name;
  await q("update registrations set delegation=$1 where ref='Group Two'", [
    edit,
  ]);
  assert.equal(
    (await q("select * from participants where student_name='Replacement'"))
      .length,
    1,
  );
  await q("update registrations set status='cancelled' where ref='Group Two'");
  await count(1);
  await insert("Group Three");
  await q(
    "update registrations set status='proof_submitted' where ref='Group Three';update registrations set hold_expires_at=now()-interval '1 hour' where ref='Group Three';select expire_holds()",
  );
  await count(1);
  await insert("Solo Three", null, team.members[6].seat, "CC");
  await assert.rejects(insert("Group Four", team), /one_seat/);
  await count(2);
  await q(fs.readFileSync("supabase/rollback/pause_delegations.sql", "utf8"));
  await assert.rejects(insert("Group Five"), /registration paused/);
  await insert("Solo Four", null, "Japan", "WHO");
  await count(3);
  console.log("Seat transaction checks passed");
})()
  .catch((e) => {
    console.error(e.message, e.where, e.position);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

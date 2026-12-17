// Optional adapter used only with a fresh local PostgreSQL cluster. Auth, storage
// and the mail service remain local fakes. The registration writes run real SQL.
module.exports = async function connect(db, content, observe) {
  const { Pool, types } = require("pg");
  types.setTypeParser(1700, Number);
  types.setTypeParser(1184, (x) => x);
  const pool = new Pool({
    host: "127.0.0.1",
    port: 56437,
    user: "postgres",
    database: "postgres",
    allowExitOnIdle: true,
  });
  const q = async (sql, args) => (await pool.query(sql, args)).rows;
  const fs = require("fs"),
    schema = fs.readFileSync("supabase/schema.sql", "utf8");
  if ((await q("select to_regclass('public.registrations') t"))[0].t)
    throw Error("Use empty disposable cluster");
  await q(
    "create role authenticated;create role anon;create function public.is_admin(text) returns boolean language sql as 'select false';" +
      schema.slice(
        schema.indexOf("create table public.site_content"),
        schema.indexOf("create table public.contact_messages"),
      ),
  );
  await q(
    "alter table registrations add column if not exists email_key text;create unique index registrations_active_seat on registrations(committee,seat) where status in ('pending_payment','proof_submitted','paid')",
  );
  await q("insert into site_content(data) values($1)", [content]);
  await q(
    fs.readFileSync("supabase/migrations/20261217000000_teams.sql", "utf8"),
  );
  const from = db.from,
    rpc = db.rpc;
  db.auth.getUser = async () => ({
    data: { user: { id: "00000000-0000-0000-0000-000000000001" } },
  });
  db.rpc = async (n, p) =>
    n === "seat_status"
      ? { data: await q("select * from seat_status()") }
      : n === "expire_holds"
        ? { data: await q("select expire_holds()") }
        : rpc(n, p);
  db.from = (t) => {
    if (t !== "registrations") return from(t);
    let vals = [],
      where = [],
      stmt = "",
      cols = "*";
    const bind = (v) => "$" + vals.push(v);
    return {
      select(c) {
        cols = c;
        return this;
      },
      eq(k, v) {
        where.push(k + "=" + bind(v));
        return this;
      },
      in(k, v) {
        where.push(k + "=any(" + bind(v) + ")");
        return this;
      },
      gte() {
        return { count: 0 };
      },
      insert(v) {
        stmt =
          "insert into registrations(" +
          Object.keys(v) +
          ") values (" +
          Object.values(v).map(bind) +
          ")";
        return this;
      },
      update(v) {
        stmt =
          "update registrations set updated_at=clock_timestamp()," +
          Object.entries(v).map(([k, x]) => k + "=" + bind(x));
        return this;
      },
      maybeSingle() {
        return this.single();
      },
      async single() {
        const [data] = await q(
          (stmt || "select " + cols + " from registrations") +
            (where.length ? " where " + where.join(" and ") : "") +
            (stmt ? " returning " + cols : ""),
          vals,
        );
        if (stmt && data) {
          const [r] = await q("select * from registrations where id=$1", [
            data.id,
          ]);
          observe(r);
          const seats = await q("select * from seat_status()");
          if (
            seats.length !== (r.status === "cancelled" ? 0 : 7) ||
            seats.some(
              (s) => s.status !== (r.status === "paid" ? "taken" : "pending"),
            )
          )
            throw Error("Seat ledger mismatch");
        }
        return { data };
      },
    };
  };
};

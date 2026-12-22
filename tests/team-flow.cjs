const ts = require("typescript"),
  fs = require("fs"),
  assert = require("node:assert/strict");
let handle,
  row,
  code,
  link,
  allowed = false,
  uploads = 0;
global.Deno = { serve: (f) => (handle = f), env: { get: () => "" } };
const compile = (p, req) => {
  let e = {};
  new Function(
    "require",
    "exports",
    ts.transpileModule(
      fs.readFileSync("supabase/functions/" + p + ".ts", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
  )(req, e);
  return e;
};
const content = require("../supabase/seed-content.json"),
  settings = {
    registrationOpen: true,
    observerFees: { maarif: 4500, nonMaarif: 5000 },
    pricing: {
      rates: { Delegate: { school: 4000, private: 5000 } },
      earlyBird: {
        enabled: true,
        cutoffAt: "2027-01-06T18:59:59.999Z",
        discountType: "fixed",
        discountValue: 1000,
      },
    },
    accounts: [{ number: "demo" }],
    qrUrl: "testqr",
  };
const db = {
  rpc: async (n, p) => {
    if (n === "seat_status") return { data: [] };
    if (n === "check_email_code") {
      if (code !== p.p_hash) return { data: "wrong" };
      code = null;
    }
    if (n === "request_email_code") code = p.p_hash;
    return { data: n === "is_admin" ? allowed : "ok" };
  },
  auth: { getUser: async () => ({ data: { user: { id: "admin" } } }) },
  storage: {
    from: () => ({
      upload: async () => {
        uploads++;
        return {};
      },
    }),
  },
  from(t) {
    return {
      select() {
        return this;
      },
      delete() {
        return this;
      },
      in() {
        return this;
      },
      eq() {
        return this;
      },
      gte() {
        return { count: 0 };
      },
      limit() {
        return { data: [] };
      },
      maybeSingle() {
        return { data: t === "registrations" ? row : null };
      },
      insert(v) {
        if (t === "registrations") row = { ...v, id: "1" };
        return this;
      },
      update(v) {
        Object.assign(row, v);
        return this;
      },
      single() {
        return {
          data:
            t === "registrations"
              ? row
              : { data: t === "site_content" ? content : settings },
        };
      },
    };
  },
};
const helpers = compile("_shared/eligibility"),
  valid = compile("_shared/validate"),
  core = compile("_shared/core", () => ({ createClient: () => db }));
let sent = "";
Object.assign(core, {
  service: () => db,
  sendTemplate: async (d, r, t, x) => {
    link = x?.paymentLink;
    return { ok: true };
  },
  notifyAdmins: async () => {},
  sendEmail: async (c, m) => {
    sent = m.subject.slice(0, 6);
    return { ok: true };
  },
  loadEmailConfig: async () => ({ settings: {} }),
});
valid.mailDomainError = async () => "";
const fns = {};
for (let name of ["register", "admin", "payment", "contact"]) {
  compile(name + "/index", (p) =>
    p.includes("eligibility")
      ? helpers
      : p.includes("validate")
        ? valid
        : p.includes("core")
          ? core
          : { createClient: () => db },
  );
  fns[name] = handle;
}
async function run(name, b) {
  return (
    await fns[name](
      new Request("https://example.org", {
        method: "POST",
        ...(b instanceof FormData
          ? { body: b }
          : {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(b),
            }),
      }),
    )
  ).json();
}
const base = {
  age: 16,
  fullName: "Amina Khan",
  email: "family.demo@gmail.com",
  whatsapp: "03002846712",
  institution: "Maarif School",
  conductAccepted: true,
  refundAccepted: true,
  policySnapshot: helpers.policySnapshot(content.policies),
  committee: content.committees[0].id,
  seat: content.committees[0].seats[0].name,
  regType: "School Delegate",
  studentNumber: "0012",
};
async function register(b) {
  const start = await run("register", b);
  assert.equal(start.code, "verify_email", start.error);
  let r = await run("register", { ...b, emailCode: sent });
  assert.ok(r.ok, r.error);
  return r;
}
const roster = {
  name: "Falcons",
  members: valid.rooms.map((committee, i) => ({
    committee,
    age: 12 + i,
    seat:
      i < 4
        ? "France"
        : content.committees.find((c) => c.id === committee).seats[0].name,
    name:
      ["Amina", "Haris", "Saad", "Fatima", "Ayesha", "Ahmed", "Tariq"][i] +
      " Khan",
    number: "002" + i,
  })),
};
let emails = [];
core.sendTemplate = async (d, r, t, x) => {
  emails.push(t);
  link = x?.paymentLink;
  return { ok: true };
};
core.notifyAdmins = async (d, r, t) => emails.push(t);
(async () => {
  if (process.env.TEAM_PG === "1")
    await require("./team-pg.cjs")(db, content, (r) => {
      row = r;
    });
  for (const id of ["UNSC", "UNHRC", "WHO", "UNW"]) {
    const seat = content.committees.find(c=>c.id===id).seats.find(s=>s.name==="France");
    seat.delegationOnly = true;
    for (const regType of ["School Delegate", "Private Delegate"]) {
      const result = await run("register", {...base,regType,committee:id,seat:seat.name});
      assert.match(result.error, /reserved for delegations/);
    }
  }
  for (const kind of [undefined, "private", "institutional"]) for (const school of [true, false]) {
    const team = structuredClone(roster);
    if (kind) team.kind = kind;
    if (!school) team.members.forEach((m) => (m.number = ""));
    const fee = helpers.discountedFee(
      school ? 4000 : 5000,
      settings.pricing.earlyBird,
      Date.now(),
    );
    const payload = {
      ...base,
      studentNumber: undefined,
      age: undefined,
      committee: undefined,
      seat: undefined,
      regType: school ? "School Delegate" : "Private Delegate",
      delegation: team,
      institution: kind === "private" ? "" : "Maarif School",
      campus: kind === "institutional" ? "Hayatabad" : "",
      total: fee * 7,
    };
    for (const mutate of [
      (x) => (x.kind = "other"),
      (x) => x.members.pop(),
      (x) => (x.members[0].seat = "Japan"),
      (x) => (x.members[2].age = 21),
      (x) => (x.members[1].name = "!"),
      (x) => (x.members[4].seat = "not real"),
      (x) => (x.members[0].number = school ? "" : "789"),
    ]) {
      const bad = structuredClone(team);
      mutate(bad);
      const r = await run("register", { ...payload, delegation: bad });
      assert.equal(r.ok, false);
      assert.notEqual(r.code, "verify_email");
    }
    assert.equal(
      (await run("register", { ...payload, emailCode: "777777" })).ok,
      false,
    );
    const result = await register(payload);
    assert.equal(row.delegation.kind, kind);
    if (kind === "private") assert.equal(row.institution, "Private Delegation");
    if (kind === "institutional") assert.match(row.institution, /Hayatabad Campus$/);
    assert.equal(row.amount, fee * 7);
    assert.equal(row.delegation.members.length, 7);
    assert.equal(row.committee, "Delegation");
    assert.ok(link.includes(result.token));
    assert.deepEqual(emails.slice(-2), ["received", "newRegistration"]);
    const read = () => run("payment", { ref: row.ref, token: result.token });
    let view = await read();
    assert.equal(view.team.length, 7);
    assert.ok(!view.team[0].number);
    const fd = new FormData();
    fd.append("ref", row.ref);
    fd.append("token", result.token);
    fd.append(
      "file",
      new File(["%PDF-1.7 sample receipt"], "demo.pdf", {
        type: "application/pdf",
      }),
    );
    assert.ok((await run("payment", fd)).ok);
    assert.equal(row.status, "proof_submitted");
    assert.deepEqual(emails.slice(-2), ["proofSubmitted", "receipt"]);
    allowed = false;
    const act = (action, x = {}) => run("admin", { action, id: row.id, ...x });
    assert.equal((await act("verify", { source: "cash" })).ok, false);
    allowed = true;
    assert.ok((await act("resend", { template: "received" })).ok);
    assert.ok(
      (
        await act("verify", {
          version: row.updated_at || "demo",
          source: school ? "bank" : "whatsapp",
        })
      ).ok,
    );
    assert.equal((await read()).status, "paid");
    assert.ok((await act("resend", { template: "confirmed" })).ok);
    const edit = structuredClone(team);
    edit.members[0].name = "Saleem Shah";
    assert.ok(
      (await act("editTeam", { team: edit, version: row.updated_at || "demo" }))
        .ok,
    );
    assert.ok(
      (await act("cancelTeam", { version: row.updated_at || "demo" })).ok,
    );
    assert.equal(row.status, "cancelled");
    console.log(school ? "Maarif passed" : "Non-Maarif passed");
  }
})();

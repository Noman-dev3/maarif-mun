const ts = require("typescript"),
  Module = require("module"),
  orig = Module._resolveFilename,
  assert = require("assert/strict"),
  fs = require("fs");
Module._resolveFilename = function (n, ...rest) {
  return orig.call(
    this,
    n.startsWith("@/") ? process.cwd() + n.slice(1) : n,
    ...rest,
  );
};
require.extensions[".tsx"] = require.extensions[".ts"] = (m, p) =>
  m._compile(
    ts.transpileModule(fs.readFileSync(p, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText,
    p,
  );
const site = require("../lib/site"),
  React = require("react"),
  { renderToStaticMarkup } = require("react-dom/server"),
  ctx = {
    content: require("../lib/content").defaultContent,
    settings: { ...site.defaultSettings, registrationOpen: true },
    live: true,
    loaded: true,
    seatStatus: new Map(),
  };
site.useSite = () => ctx;
require.cache[require.resolve("next/navigation")] = {
  exports: { useRouter: () => ({}) },
};
const render = (f, p = {}) => renderToStaticMarkup(React.createElement(f, p));
const admin = require("../components/admin/data"),
  row = {
    id: "1",
    ref: "demo1",
    created_at: "2026-12-16T00:00:00Z",
    full_name: "Demo Delegate",
    institution: "School",
    email: "demo@example.org",
    whatsapp: "0300 1234567",
    committee: "WHO",
    seat: "Egypt",
    reg_type: "School Delegate",
    status: "pending_payment",
    amount: 3000,
    currency: "PKR",
    email_log: [],
  };
const ad = {
  ...ctx,
  regs: [
    row,
    {
      ...row,
      id: "2",
      ref: "demo2",
      committee: "Observer",
      seat: "demo2",
      whatsapp: "+44 7700 900123",
    },
  ],
  effectiveStatus: (r) => r.status,
  can: () => true,
  messages: [],
  admins: [],
  overrides: [],
  me: { role: "owner" },
  priv: null,
};
admin.useData = () => ad;
const members = ["UNSC", "UNHRC", "WHO", "UNW", "FIFA", "PNA", "CC"].map(
  (committee, i) => ({
    committee,
    name: "Sample " + i,
    number: "STD00" + i,
    age: 14,
    seat: "France",
  }),
);
ad.regs = [
  {
    ...row,
    committee: "Delegation",
    seat: "demo1",
    amount: 21000,
    status: "paid",
    delegation: { name: "First Team", members },
  },
];
const html = render(require("../components/admin/pages/Delegates").default, {
  teams: true,
  param: "demo1",
});
for (const part of [
  "Edit members",
  "Cancel delegation",
  "First Team",
  "21,000",
  ...members.flatMap((m) => [m.name, m.number]),
])
  assert.ok(html.includes(part), part);
const stats = render(require("../components/admin/pages/Overview").default);
assert.match(stats, /21,000/);
assert.match(stats, />7</);
assert.doesNotMatch(stats, /147,000/);
console.log("Admin roster, actions and totals passed");

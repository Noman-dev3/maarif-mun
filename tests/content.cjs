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
const { secureUrl, defaultContent } = require("../lib/content");
assert.equal(secureUrl("javascript:alert(1)"), "");
assert.equal(secureUrl("https://user@example.org"), "");
assert.equal(
  Object.getPrototypeOf(
    site.mergeContent(
      defaultContent,
      JSON.parse('{"__proto__":{"changed":true}}'),
    ),
  ),
  Object.prototype,
);
const footer = require("../components/site/Sections").Footer;
assert.match(render(footer), /https:\/\/itsnoman\.site\/"/);
assert.match(render(footer), />Noman</);
ctx.content = site.mergeContent(defaultContent, {
  sections: { resources: false, register: false, schedule: false },
  footer: { creator: "Demo" },
});
assert.match(render(footer), />Demo</);
for (const Component of [footer, require("../components/site/Header").default])
  assert.doesNotMatch(
    render(Component),
    /href="#(resources|register|schedule)"/,
  );
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<body></body>", { url: "https://example.org/" });
Object.assign(global, {
  window: dom.window,
  document: dom.window.document,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
});
const { act } = React;
const root = require("react-dom/client").createRoot(document.body);
const editor = require("../components/admin/pages/ContentEditor").default;
let saved,
  claims = [],
  notices = [];
require("../components/admin/ui").useToast = () => (message) =>
  notices.push(message);
const sb = {
  rpc: async () => ({ data: claims }),
  from: () => sb,
  select: () => (saved ? [{ id: "main" }] : sb),
  eq: () => sb,
  single: () => ({ data: { data: ad.content, updated_at: "now" } }),
  update: ({ data }) => {
    saved = data;
    return sb;
  },
};
require("../lib/supabase").supabase = () => sb;
ad.reload = async () => {};
const click = async (label) => {
  const button = [...document.querySelectorAll("button")].find(
    (b) => b.textContent.trim() === label,
  );
  assert.ok(button, label);
  await act(async () => button.click());
};
const fill = async (input, value) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    ).set.call(input, value);
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
(async () => {
  await act(async () => root.render(React.createElement(editor)));
  const groups = [...document.querySelectorAll("nav button")].map(
    (b) => b.textContent,
  );
  for (const label of groups) await click(label);
  await click("Secretariat & contact");
  await click(ad.content.secretariat[0].name);
  const address = document.querySelector('input[type="email"]');
  assert.equal(address.value, "");
  await fill(address, "broken");
  await click("Save changes");
  assert.equal(saved, undefined);
  assert.match(notices.at(-1), /valid email/);
  await fill(address, "contact+team@maarifmun.org");
  await click("Footer & creator");
  const get = (value) =>
    [...document.querySelectorAll("input")].find((i) => i.value === value);
  const link = get("https://itsnoman.site");
  await fill(link, "javascript:bad");
  await click("Save changes");
  assert.equal(saved, undefined);
  assert.match(notices.at(-1), /HTTPS/);
  await fill(link, "https://itsnoman.site");
  await fill(get("Noman"), "Example");
  await click("Save changes");
  assert.equal(saved?.footer.creator, "Example", notices.at(-1));
  assert.deepEqual(saved.committees, ad.content.committees);
  const Contact = require("../components/site/Contact").default;
  assert.doesNotMatch(render(Contact), /mailto:/);
  ctx.content = site.mergeContent(defaultContent, saved);
  assert.match(render(Contact), /mailto:contact%2Bteam@maarifmun.org/);
  await act(async () => root.render(React.createElement(Contact)));
  let opened;
  window.open = url => { opened = decodeURIComponent(url); };
  const reply = document.querySelector('input[type="email"]');
  await fill(reply, "broken");
  await click("Open WhatsApp chat");
  assert.equal(opened, undefined);
  await fill(reply, "visitor@maarifmun.org");
  await click("Open WhatsApp chat");
  assert.match(opened, /Email: visitor@maarifmun.org/);
  await click("Email");
  assert.equal(document.querySelector('input[type="email"]').value, "");
  await act(async () => root.unmount());
  console.log(
    "Passed navigation, footer, publication and URL checks for",
    groups.length,
    "editor groups",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

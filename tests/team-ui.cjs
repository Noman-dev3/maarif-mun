const { JSDOM } = require("jsdom");
const dom = new JSDOM("<body></body>", { url: "https://example.org/" });
Object.assign(global, {
  window: dom.window,
  document: dom.window.document,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
});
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
    seatReady: true,
    live: true,
    loaded: true,
    seatStatus: new Map(),
  };
site.useSite = () => ctx;
require.cache[require.resolve("next/navigation")] = {
  exports: { useRouter: () => ({}) },
};
const render = (f, p = {}) => renderToStaticMarkup(React.createElement(f, p));
const { act } = React,
  { createRoot } = require("react-dom/client"),
  { fireEvent } = require("@testing-library/dom");
const { choices, default: Team } = require("../components/site/Institutional");
const meetings = structuredClone(ctx.content.committees);
const reserved = meetings.find(c => c.id === "UNSC").seats.find(s => s.name === "France");
reserved.delegationOnly = true;
assert.equal(require("../lib/content").individualSeat(reserved), false);
let options = choices(meetings, "UNSC");
assert.ok(options.includes("France"));
meetings
  .find((c) => c.id === "UNW")
  .seats.find((s) => s.name === "France").status = "taken";
assert.ok(!choices(meetings, "UNSC").includes("France"));
assert.ok(choices(meetings, "FIFA").length > 0);
ctx.settings.pricing.rates.Delegate = { school: 4000, private: 5000 };
ctx.refreshSeats = async () => {};
let url = "",
  payload;
require("next/navigation").useRouter = () => ({
  push: (v) => {
    url = v;
  },
});
require("../lib/supabase").callFn = async (n, b) => {
  payload = b;
  return b.emailCode === "654321"
    ? { ok: true, ref: "MMUN", token: "opaque" }
    : { ok: false, error: "Verify", code: "verify_email" };
};
const all = (q) => [...document.querySelectorAll(q)];
const change = (el, value) => fireEvent.change(el, { target: { value } });
const submit = async () => act(async () => fireEvent.submit(all("form")[0]));
(async () => {
  for (const kind of ["private", "institutional"]) for (const [width, school] of [
    [375, true],
    [1280, false],
  ]) {
    url = "";
    window.innerWidth = width;
    const root = createRoot(document.body);
    await act(async () =>
      root.render(React.createElement(Team, { now: Date.now() })),
    );
    await act(async () => {
      change(all("select")[0], school ? "School Delegate" : "Private Delegate");
      change(all("select")[1], kind);
    });
    assert.match(document.body.textContent, /Delegation Lead’s full name/);
    assert.equal(all("input").length, kind === "private" ? 4 : 6);
    await act(async () => {
      all("input").filter(el=>!el.readOnly).forEach((el, i) =>
        change(
          el,
          [
            ...(kind === "private" ? [] : school ? ["Peshawar Campus"] : ["Test Academy", "Peshawar Campus"]),
            "Falcons",
            "Sarah Khan",
            "family.demo@gmail.com",
            "03002846712",
          ][i],
        ),
      );
    });
    await submit();
    assert.equal(
      all("select").length,
      4,
      document.body.textContent.slice(-220),
    );
    await act(async () => {
      all("select").forEach((el) => change(el, el.options[1].value));
      all("fieldset").forEach((el, i) => {
        const inputs = el.querySelectorAll("input");
        assert.equal(inputs.length, school ? 3 : 2);
        change(
          inputs[0],
          ["Sana", "Amina", "Kiran", "Ayesha", "Bilal", "Ahmad", "Zara"][i] +
            " Khan",
        );
        change(inputs[1], String(12 + i));
        if (school) change(inputs[2], "000" + i);
      });
    });
    await submit();
    assert.equal(
      all("input[type=checkbox]").length,
      2,
      document.body.textContent.slice(-250),
    );
    await act(async () => {
      all("input[type=checkbox]").forEach((el) => fireEvent.click(el));
    });
    await submit();
    await act(async () =>
      change(all("input[autocomplete=one-time-code]")[0], "654321"),
    );
    await submit();
    assert.equal(payload.delegation.kind, kind);
    if (kind === "private") assert.equal(payload.institution + payload.campus, "");
    assert.equal(payload.total, school ? 28000 : 35000);
    assert.equal(payload.delegation.members.length, 7);
    assert.equal(
      new Set(payload.delegation.members.slice(0, 4).map((m) => m.seat)).size,
      1,
    );
    assert.equal(url, "/pay#ref=MMUN&t=opaque");
    await act(async () => root.unmount());
    console.log("Form interactions passed", width, school);
  }
})();

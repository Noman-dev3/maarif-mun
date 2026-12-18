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
const { reportedCampus, institutionName, registrationInstitution, affiliationError } = require("../lib/institution");
const rules = require("../supabase/functions/_shared/validate");
assert.equal(institutionName("B.S.S. Hayatabad Campus"), institutionName("Beaconhouse School System"));
assert.equal(institutionName("Hayatabad Pak Turk Maarif"), "Pak-Turk Maarif");
assert.equal(reportedCampus("Pak-Turk Maarif - Abdara Campus", "School Delegate"), "Abdara");
assert.equal(reportedCampus("Pak-Turk Maarif", "School Delegate"), "");
assert.equal(institutionName("TCS"), "The City School");
assert.equal(institutionName("Pak Türk Maarif Abdara"), "Pak-Turk Maarif");
assert.equal(institutionName("Abdara", "Maarif Observer"), "Pak-Turk Maarif");
assert.equal(institutionName("ABC International College"), "ABC International College");
assert.equal(institutionName("NUST"), institutionName("National University of Sciences & Technology"));
assert.equal(registrationInstitution("Abdara Campus", true), "Pak-Turk Maarif - Abdara Campus");
assert.equal(affiliationError("", true, rules.schoolError), "");
assert.ok(affiliationError("", false, rules.schoolError));
assert.ok(affiliationError("???", true, rules.schoolError));
assert.equal(rules.schoolError(registrationInstitution("", true)), "");
assert.equal(registrationInstitution("BSS", false), "BSS");
const Registration = require("../components/site/Registration").default;
const root = require("react-dom/client").createRoot(document.body);
const { act } = React;
global.cancelAnimationFrame = global.requestAnimationFrame = () => 0;
ctx.settings.observerFees = {maarif: 2000, nonMaarif: 2400};
rules.mailDomainError = async () => "";
let payload;
require("../lib/supabase").callFn = async (_, data) => {
  payload = data;
  return {ok: false, error: "Mock stop"};
};
const field = id => document.getElementById("reg-" + id);
const fill = async (id, value) => act(async () => {
  const el = field(id);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, value);
  el.dispatchEvent(new window.Event(el.tagName === "SELECT" ? "change" : "input", {bubbles:true}));
});
(async () => {
  try {
    await act(async () => root.render(React.createElement(Registration)));
    await fill("regType","School Delegate");
    assert.match(document.body.textContent,/Campus \(optional\)/);
    assert.equal(field("institution").required,false);
    await fill("institution","Hayatabad");
    assert.match(document.body.textContent,/Pak-Turk Maarif - Hayatabad Campus/);
    await fill("regType","Private Delegate");
    assert.equal(field("institution").value,"");
    assert.equal(field("institution").required,true);
    await fill("institution","BSS");
    assert.match(document.body.textContent,/Institution group: Beaconhouse School System/);
    await act(async () => document.querySelectorAll('input[name="participation"]')[1].click());
    await fill("regType","School Delegate");
    await fill("studentNumber","00099");
    await fill("name","Demo Student");
    await fill("age","16");
    await fill("whatsapp","03001234567");
    await fill("email","student@maarifmun.org");
    await act(async () => document.querySelectorAll('form input[type="checkbox"]').forEach(x=>x.click()));
    await act(async () => field("institution").form.dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true})));
    assert.equal(payload?.institution,"Pak-Turk Maarif",document.querySelector("form").textContent.slice(0,500));
    assert.equal(payload.studentNumber,"00099");
    console.log("Passed institution matching, type switching, preview and mock observer submission.");
  } finally { await act(async () => root.unmount()); dom.window.close(); }
})().catch(e => {console.error(e);process.exitCode=1;});

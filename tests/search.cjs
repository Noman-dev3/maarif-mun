const ts = require("typescript"),
  fs = require("fs"),
  assert = require("node:assert/strict");
function load(file) {
  const out = {};
  new Function(
    "exports",
    "require",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
  )(out, (name) =>
    name === "@/lib/search"
      ? load("lib/search.ts")
      : name === "@/lib/public-config"
        ? { SUPABASE_URL: "https://example.org", SUPABASE_KEY: "test" }
        : require(name),
  );
  return out;
}
(async () => {
  const config = load("next.config.ts").default;
  assert.deepEqual(JSON.parse(config.env.PUBLIC_SITE_ROUTES), ["/"]);
  process.env.PUBLIC_SITE_ROUTES = JSON.stringify([
    "/",
    "/admin",
    "/admin/secret",
    "/pay",
    "/api/log",
    "/programme",
  ]);
  const map = load("app/sitemap.ts").default,
    robots = load("app/robots.ts").default;
  global.fetch = async (url) => ({
    ok: true,
    json: async () => [
      {
        updated_at: url.includes("site_content") ? "2025-01-04" : "2025-01-05",
      },
    ],
  });
  let rows = await map();
  assert.deepEqual(
    rows.map((r) => r.url),
    ["https://maarifmun.org/", "https://maarifmun.org/programme"],
  );
  assert.equal(rows[0].lastModified.toISOString(), "2025-01-05T00:00:00.000Z");
  global.fetch = async () => {
    throw Error("offline");
  };
  assert.equal((await map()).length, 2);
  process.env.VERCEL_ENV = "production";
  assert.equal(robots().sitemap, "https://maarifmun.org/sitemap.xml");
  process.env.VERCEL_ENV = "preview";
  assert.equal(robots().rules.disallow, "/");
  console.log("Sitemap and robots passed");
})();

// Cut-down page (9 Dec 2026, after the fresh-eyes read stopped improving card by card): about 15 cards a dashboard.
// The chain becomes separate number cards, each naming its own time window. Cards taken off the page stay as checks: CHECK_ONLY
// cards run in verify.js and feed the cross-checks, but build.js does not put them on the dashboard.
// Usage at the end of a spec: require("../cut.js")(module.exports, { steps, titles, layout, checkOnly, words })
const OWNER = [
  ["Highest level among its properties", "Best level among its properties (level 1 is best)"],
  ["highest level any of its properties reaches (level 1 is the highest)", "best level any of its properties reaches (level 1 is best), so one strong property can hide weaker ones behind it"],
  ["highest level any of their properties reaches", "best level any of their properties reaches"],
];
const owner = (s) => OWNER.reduce((t, [a, b]) => t.split(a).join(b), s);
module.exports = (S, P) => {
  const H = (t) => ({ text: `## ${t}`, w: 24, h: 1 }), T = (text, h, w = 24) => ({ text, w, h }), K = (card, w, h) => ({ card, w, h });
  for (const [key, label, title, note] of P.steps) {
    const c = `(${S.sqlOf("chain")}) z WHERE z."Step" = '${label}'`;
    S.NEW[key] = { name: title, display: "scalar", vs: {}, sql: `SELECT z."Properties" AS "Properties" FROM ${c}` };
    S.NEW[key + "_pct"] = { name: title + ", share", display: "scalar", vs: { column_settings: { '["name","of active properties"]': { suffix: "% of active properties" } } }, sql: `SELECT z."% of active properties" AS "of active properties" FROM ${c}` };
    S.NOTE[key] = note; S.NOTE[key + "_pct"] = "The number above as a share of all active properties.";
    S.TITLE[key] = title; S.TITLE[key + "_pct"] = "of active properties";
  }
  Object.assign(S.TITLE, P.titles || {});
  Object.assign(S.NOTE, P.notes || {});
  for (const o of [S.NOTE, S.TITLE]) for (const k of Object.keys(o)) if (typeof o[k] === "string") o[k] = owner(o[k]);
  for (const k of Object.keys(S.NEW)) if (S.NEW[k]?.sql) S.NEW[k].sql = owner(S.NEW[k].sql);
  const old = S.layout, pick = (f) => old.find((x) => x.text && f(x.text));
  const intro = P.intro ? T(P.intro, 4) : pick((t) => t.startsWith("# "));
  const cannot = pick((t) => /^- \*\*/.test(t) && !/Active property/.test(t));
  const words = T(owner(P.words(pick((t) => t.includes("**Active property:**")).text)), 7);
  S.layout = P.layout({ H, T, K, intro, cannot, words });
  S.CHECK_ONLY = P.checkOnly;
};

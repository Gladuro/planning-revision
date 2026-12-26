const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../tasks.js");
const task = (x) => ({ id: "a", text: "Lire", date: "2026-12-26", done: false, subjectId: "", from: "", ...x });

test("une tâche non cochée passe à aujourd'hui et garde son jour d'origine", () => {
  const s = { subjects: [], tasks: [task(), task({ done: true }), task({ date: "2026-12-30" })] };
  assert.equal(T.rollOver(s, "2026-12-27"), 1);
  assert.equal(T.rollOver(s, "2026-12-29"), 1);
  assert.equal(T.rollOver(s, "2026-12-29"), 0);
  assert.deepEqual(s.tasks.map((t) => [t.date, t.from]), [["2026-12-29", "2026-12-26"], ["2026-12-26", ""], ["2026-12-30", ""]]);
});
test("la grille couvre le mois en semaines entières, du lundi au dimanche", () => {
  for (let i = 0; i < 48; i++) {
    const m = T.addMonths("2026-01-01", i);
    const g = T.monthGrid(m);
    assert.equal(g.length % 7, 0);
    assert.equal(T.parse(g[0]).getDay(), 1);
    assert.ok(g[0] <= m && g.at(-1) >= T.addDays(T.addMonths(m, 1), -1));
    assert.equal(new Set(g).size, g.length);
  }
  assert.equal(T.monthGrid("2027-02-01").length, 28);
});
test("l'import rejette ou nettoie les données invalides", () => {
  assert.equal(T.sanitize({ a: 1 }), null);
  const r = T.sanitize({ subjects: [{ id: "m", name: "Maths", color: 99 }], tasks: [task({ subjectId: "x" }), task({ date: "2026-13-40" }), null] });
  assert.equal(r.subjects[0].color, 0);
  assert.equal(r.tasks.length, 1);
  assert.equal(r.tasks[0].subjectId, "");
});

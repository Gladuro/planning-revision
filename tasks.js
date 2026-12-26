// Logique du calendrier, sans affichage : dates, report des tâches, validation des données.
(function (root) {
  "use strict";

  const COLORS = 8;
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  // Midi évite les décalages dus aux changements d'heure.
  const parse = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), 12);
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const addMonths = (s, n) => { const d = parse(s); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)); };
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // Les jours affichés pour un mois : des semaines entières, du lundi au dimanche.
  function monthGrid(month) {
    const first = month.slice(0, 7) + "-01";
    const start = addDays(first, -((parse(first).getDay() + 6) % 7));
    const total = daysBetween(start, addMonths(first, 1));
    return Array.from({ length: Math.ceil(total / 7) * 7 }, (_, i) => addDays(start, i));
  }

  // Une tâche non cochée dont le jour est passé glisse jusqu'à aujourd'hui.
  // `from` garde le jour prévu au départ. Renvoie le nombre de tâches reportées.
  function rollOver(state, today) {
    let moved = 0;
    state.tasks.forEach((t) => {
      if (t.done || t.date >= today) return;
      t.from = t.from || t.date;
      t.date = today;
      moved++;
    });
    return moved;
  }

  const defaults = () => ({ version: 1, subjects: [], tasks: [] });
  const isDate = (d) => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && iso(parse(d)) === d;
  const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

  // Nettoie une sauvegarde. Renvoie null si ce n'en est pas une.
  function sanitize(data) {
    if (!data || typeof data !== "object" || !Array.isArray(data.subjects) || !Array.isArray(data.tasks)) return null;
    const ids = new Set();
    const subjects = [];
    data.subjects.forEach((s) => {
      if (!s || typeof s.id !== "string" || !s.id || ids.has(s.id) || !text(s.name, 40)) return;
      ids.add(s.id);
      const color = Number.isInteger(s.color) && s.color >= 0 && s.color < COLORS ? s.color : 0;
      subjects.push({ id: s.id, name: text(s.name, 40), color, exam: isDate(s.exam) ? s.exam : "" });
    });
    const tasks = data.tasks.filter((t) => t && text(t.text, 200) && isDate(t.date)).map((t) => ({
      id: uid(), text: text(t.text, 200), date: t.date, done: t.done === true,
      subjectId: ids.has(t.subjectId) ? t.subjectId : "", from: isDate(t.from) ? t.from : "",
    }));
    return { version: 1, subjects, tasks };
  }

  const api = { COLORS, iso, parse, addDays, addMonths, daysBetween, uid, monthGrid, rollOver, defaults, sanitize };
  if (typeof module !== "undefined") module.exports = api;
  else root.Tasks = api;
})(this);

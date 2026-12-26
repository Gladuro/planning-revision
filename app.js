(function () {
  "use strict";
  const T = window.Tasks;
  const Store = window.Store;
  const COLOR_NAMES = ["Jaune", "Rose", "Vert", "Bleu", "Orange", "Violet", "Turquoise", "Gris"];
  const view = document.getElementById("view");
  const dialog = document.getElementById("dialog");
  const toastBox = document.getElementById("toast");

  let state = Store.load();
  let tab = "calendar";
  let today = T.iso(new Date());
  let month = T.addMonths(today, 0);
  let openDay = null; // jour affiché dans la fenêtre, s'il y en a un
  let lastSubject = "";
  let toastTimer;

  function commit() {
    T.rollOver(state, today);
    if (!Store.save(state)) toast("Enregistrement impossible. Quitte la navigation privée, puis réessaie.");
    render();
  }

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v === false || v == null) return;
      if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (k === "value" || k === "checked") node[k] = v;
      else node.setAttribute(k, v === true ? "" : v);
    });
    node.append(...children.flat().filter((c) => c != null && c !== false && c !== ""));
    return node;
  }
  const button = (label, onclick, cls, extra) => el("button", { type: "button", class: cls, onclick, ...extra }, label);
  const field = (label, input) => el("label", { class: "field" }, el("span", {}, label), input);
  const subjectOf = (id) => state.subjects.find((s) => s.id === id);
  const colorOf = (t) => (t.subjectId ? "c" + subjectOf(t.subjectId).color : "c7");
  const tasksOn = (date) => state.tasks.filter((t) => t.date === date);
  const examsOn = (date) => state.subjects.filter((s) => s.exam === date);
  const fmt = (date, opts) => T.parse(date).toLocaleDateString("fr-FR", opts);
  const shortDate = (date) => fmt(date, { day: "numeric", month: "short" });
  const longDate = (date) => { const s = fmt(date, { weekday: "long", day: "numeric", month: "long" }); return s[0].toUpperCase() + s.slice(1); };
  const plural = (n, word) => n + " " + word + (n > 1 ? "s" : "");

  function toast(message, undo) {
    clearTimeout(toastTimer);
    toastBox.replaceChildren(el("span", {}, message));
    if (undo) toastBox.append(button("Annuler", () => { state = undo; commit(); toastBox.className = ""; }));
    // Une fenêtre ouverte recouvre la page : le message doit être dedans pour rester visible.
    (dialog.open ? dialog : document.body).append(toastBox);
    toastBox.className = "show";
    toastTimer = setTimeout(() => { toastBox.className = ""; }, undo ? 7000 : 4000);
  }
  const snapshot = () => JSON.parse(JSON.stringify(state));

  function show(...content) {
    dialog.replaceChildren(...content);
    if (!dialog.open) dialog.showModal();
  }
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => { openDay = null; document.body.append(toastBox); });

  const subjectSelect = (value) => el("select", { name: "subjectId", "aria-label": "Matière" },
    el("option", { value: "" }, "Sans matière"),
    state.subjects.map((s) => el("option", { value: s.id, selected: s.id === value }, s.name)));

  function taskRow(t) {
    const details = [t.subjectId && subjectOf(t.subjectId).name, t.from && t.from < t.date && "prévue le " + shortDate(t.from)].filter(Boolean).join(", ");
    return el("li", { class: "task " + colorOf(t) + (t.done ? " done" : "") },
      el("label", { class: "check" }, el("input", {
        type: "checkbox", checked: t.done, "aria-label": t.text,
        onchange: (e) => {
          t.done = e.target.checked;
          const back = !t.done && t.date < today;
          commit();
          if (back) toast("Tâche remise à aujourd'hui.");
        },
      })),
      button([el("strong", {}, t.text), details && el("span", {}, details)], () => editTask(t), "body", { "aria-label": "Modifier : " + t.text }),
      button("×", () => {
        const before = snapshot();
        state.tasks = state.tasks.filter((x) => x !== t);
        commit();
        toast("Tâche supprimée.", before);
      }, "add", { "aria-label": "Supprimer : " + t.text }));
  }
  const taskList = (date) => {
    const list = tasksOn(date);
    return list.length ? el("ul", { class: "tasks" }, list.map(taskRow)) : el("p", { class: "none" }, "Aucune tâche.");
  };

  function showDay(date) {
    openDay = date;
    const input = el("input", { name: "text", maxlength: 200, required: true, autocomplete: "off", enterkeyhint: "done", placeholder: "Relire le chapitre 3…" });
    const form = el("form", {
      onsubmit: (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        lastSubject = form.elements.subjectId ? form.elements.subjectId.value : "";
        state.tasks.push({ id: T.uid(), text, date, done: false, subjectId: lastSubject, from: "" });
        commit();
        dialog.querySelector("input[name=text]").focus();
      },
    }, field("Nouvelle tâche", input),
      state.subjects.length > 0 && field("Matière", subjectSelect(lastSubject)),
      el("button", { type: "submit", class: "primary wide" }, "Ajouter"));
    show(...[
      el("div", { class: "dayhead" }, el("h2", {}, longDate(date)), button("×", () => dialog.close(), "add", { "aria-label": "Fermer" })),
      ...examsOn(date).map((s) => el("p", { class: "exam-line" }, "Examen : " + s.name)),
      taskList(date),
      date >= today ? form : el("p", { class: "hint" }, "Ce jour est passé. Ses tâches non cochées sont dans la case d'aujourd'hui."),
    ]);
  }

  function openForm(title, fields, onsubmit, onremove) {
    const back = openDay;
    openDay = null;
    const leave = () => { if (back) showDay(back); else dialog.close(); };
    const form = el("form", {
      onsubmit: (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        Object.keys(data).forEach((k) => { data[k] = data[k].trim(); });
        onsubmit(data);
        commit();
        leave();
      },
    }, el("h2", {}, title), fields,
      el("div", { class: "actions" },
        onremove && button("Supprimer", () => { dialog.close(); onremove(); }, "danger"),
        button(back ? "Retour" : "Fermer", leave, "quiet"),
        el("button", { type: "submit", class: "primary" }, "Enregistrer")));
    show(form);
  }

  function editTask(t) {
    openForm("Modifier la tâche", [
      field("Tâche", el("input", { name: "text", value: t.text, maxlength: 200, required: true, pattern: ".*\\S.*", autocomplete: "off" })),
      state.subjects.length > 0 && field("Matière", subjectSelect(t.subjectId)),
      !t.done && field("Jour", el("input", { type: "date", name: "date", value: t.date, min: today, required: true })),
    ], (v) => {
      // Choisir soi-même un autre jour n'est pas un report.
      if (v.date && v.date !== t.date) { t.date = v.date; t.from = ""; }
      t.text = v.text;
      if (v.subjectId != null) t.subjectId = v.subjectId;
    });
  }

  function editSubject(subject) {
    const used = state.subjects.map((s) => s.color);
    const free = COLOR_NAMES.findIndex((_, i) => !used.includes(i));
    const s = subject || { name: "", exam: "", color: free < 0 ? used.length % T.COLORS : free };
    openForm(subject ? "Modifier la matière" : "Nouvelle matière", [
      field("Nom", el("input", { name: "name", value: s.name, maxlength: 40, required: true, pattern: ".*\\S.*", autocomplete: "off", placeholder: "Maths, histoire…" })),
      field("Date de l'examen (facultatif)", el("input", { type: "date", name: "exam", value: s.exam })),
      el("fieldset", { class: "colors" }, el("legend", {}, "Couleur"), COLOR_NAMES.map((name, i) =>
        el("label", { class: "swatch c" + i }, el("input", { type: "radio", name: "color", value: String(i), checked: i === s.color, "aria-label": name })))),
    ], (v) => {
      const values = { name: v.name, exam: v.exam, color: +v.color };
      if (subject) Object.assign(subject, values);
      else state.subjects.push({ id: T.uid(), ...values });
    }, subject && (() => {
      const before = snapshot();
      state.subjects = state.subjects.filter((x) => x !== subject);
      state.tasks.forEach((t) => { if (t.subjectId === subject.id) t.subjectId = ""; });
      commit();
      toast("Matière supprimée. Ses tâches restent dans le calendrier.", before);
    }));
  }

  function cell(date) {
    const tasks = tasksOn(date);
    const exams = examsOn(date);
    const marks = [
      ...exams.map((s) => el("span", { class: "mark exam" }, el("b", {}, "Examen : " + s.name))),
      ...tasks.map((t) => el("span", { class: "mark " + colorOf(t) + (t.done ? " done" : "") }, el("b", {}, t.text))),
    ];
    const shown = marks.length > 4 ? 3 : 4;
    const left = tasks.filter((t) => !t.done).length;
    const label = longDate(date) + (tasks.length ? ", " + plural(tasks.length, "tâche") + ", " + left + " à faire" : "") + exams.map((s) => ", examen " + s.name).join("");
    const cls = "cell" + (date === today ? " today" : "") + (date < today ? " past" : "") + (date.slice(0, 7) !== month.slice(0, 7) ? " out" : "");
    return button([el("span", { class: "num" }, String(+date.slice(8))), ...marks.slice(0, shown),
      marks.length > shown && el("span", { class: "more" }, "+" + (marks.length - shown))],
    () => showDay(date), cls, { "aria-label": label, "aria-current": date === today && "date" });
  }

  function calendar() {
    const move = (n) => () => { month = T.addMonths(month, n); render(); };
    const title = fmt(month, { month: "long", year: "numeric" });
    return [
      el("header", { class: "monthbar" },
        button("‹", move(-1), "arrow", { "aria-label": "Mois précédent" }),
        el("h1", {}, title[0].toUpperCase() + title.slice(1)),
        button("›", move(1), "arrow", { "aria-label": "Mois suivant" })),
      month.slice(0, 7) !== today.slice(0, 7) && button("Revenir à ce mois", () => { month = T.addMonths(today, 0); render(); }, "link"),
      el("div", { class: "weekdays", "aria-hidden": "true" }, ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => el("span", {}, d))),
      el("div", { class: "month" }, T.monthGrid(month).map(cell)),
      el("section", { class: "todaylist" },
        el("div", { class: "dayhead" }, el("h2", {}, "Aujourd'hui"), button("+", () => showDay(today), "add", { "aria-label": "Ajouter une tâche aujourd'hui" })),
        taskList(today)),
    ];
  }

  function examText(s) {
    if (!s.exam) return "Pas de date d'examen";
    const left = T.daysBetween(today, s.exam);
    if (left < 0) return "Examen passé";
    if (left === 0) return "Examen aujourd'hui";
    return "Examen le " + shortDate(s.exam) + (left === 1 ? ", demain" : ", dans " + left + " jours");
  }

  function settings() {
    return [
      el("header", {}, el("h1", {}, "Matières")),
      el("p", { class: "hint" }, "Donne une couleur à chaque matière pour la repérer dans le calendrier. La date d'examen s'y affiche en rouge."),
      state.subjects.length > 0 && el("ul", { class: "subjects" }, state.subjects.map((s) => el("li", { class: "c" + s.color },
        button([el("strong", {}, s.name), el("span", {}, examText(s))], () => editSubject(s))))),
      button("Ajouter une matière", () => editSubject(), "primary wide"),
      el("section", { class: "backup" }, el("h2", {}, "Sauvegarde"),
        el("p", { class: "hint" }, "Ton planning est enregistré seulement dans ce navigateur. Exporte-le pour en garder une copie ou le passer sur un autre appareil."),
        el("div", { class: "pair" }, button("Exporter", exportData), button("Importer", importData))),
    ];
  }

  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
    const link = el("a", { href: url, download: "planning-revision-" + today + ".json" });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function importData() {
    const input = el("input", { type: "file", accept: ".json,application/json", hidden: true });
    input.addEventListener("change", async () => {
      const file = input.files[0];
      input.remove();
      if (!file) return;
      let data = null;
      try { data = T.sanitize(JSON.parse(await file.text())); } catch (e) { /* fichier illisible */ }
      if (!data) return toast("Ce fichier n'est pas une sauvegarde de planning.");
      const before = snapshot();
      state = data;
      commit();
      toast("Planning importé.", before);
    });
    document.body.append(input);
    input.click();
  }

  function render() {
    view.replaceChildren(...{ calendar, settings }[tab]().filter(Boolean));
    if (openDay) showDay(openDay);
    document.querySelectorAll("nav button").forEach((b) => {
      if (b.dataset.tab === tab) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
  }

  // Reporte les tâches à l'ouverture, au retour sur la page, et à minuit si elle reste ouverte.
  function checkDay(force) {
    const now = T.iso(new Date());
    if (now === today && !force) return;
    if (month === T.addMonths(today, 0)) month = T.addMonths(now, 0);
    today = now;
    const moved = T.rollOver(state, today);
    if (moved) Store.save(state);
    render();
    if (moved) toast(moved > 1 ? moved + " tâches non cochées passent à aujourd'hui." : "Une tâche non cochée passe à aujourd'hui.");
  }

  document.querySelectorAll("nav button").forEach((b) => b.addEventListener("click", () => { tab = b.dataset.tab; render(); scrollTo(0, 0); }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkDay(); });
  setInterval(() => checkDay(), 30000);
  Store.onExternalChange(() => { dialog.close(); state = Store.load(); render(); });
  checkDay(true);
})();

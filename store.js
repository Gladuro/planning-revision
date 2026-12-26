// Le seul fichier qui sait où le planning est enregistré.
// Pour ajouter des comptes plus tard, c'est ici qu'il faudra brancher un service en ligne.
window.Store = (function () {
  "use strict";
  const KEY = "planning-revision";
  return {
    load() {
      try { return window.Tasks.sanitize(JSON.parse(localStorage.getItem(KEY))) || window.Tasks.defaults(); }
      catch (e) { return window.Tasks.defaults(); }
    },
    save(state) {
      try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
      catch (e) { return false; }
    },
    // Appelle `callback` quand un autre onglet a modifié le planning.
    onExternalChange(callback) {
      window.addEventListener("storage", (e) => { if (e.key === KEY) callback(); });
    },
  };
})();

# Planning de révision

Un calendrier du mois pour organiser ses révisions, pensé pour le téléphone.

- Touche un jour pour y ajouter des tâches, puis coche-les quand elles sont faites.
- Une tâche non cochée passe au lendemain, jusqu'à ce qu'elle soit faite.
- Chaque matière a sa couleur et, si tu veux, sa date d'examen.

## Tes données

Elles restent dans ton navigateur et ne sont jamais envoyées dans ce dépôt. Pour en garder une copie ou changer d'appareil, utilise Matières → Exporter / Importer.

## Modifier le site

Pas d'installation : ouvre `index.html` dans un navigateur.

- `style.css` : les couleurs sont en haut du fichier.
- `app.js` : l'affichage.
- `tasks.js` : les dates et le report des tâches.
- `store.js` : l'enregistrement. C'est là qu'il faudra brancher des comptes, si besoin.

Tests : `node --test tests/tasks.test.js`

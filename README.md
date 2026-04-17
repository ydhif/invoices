# Quittances SCI

Générateur de quittances de loyer au format PDF, 100% côté navigateur.

## Fonctionnalités

- Gestion de plusieurs biens (propriétaire / locataire / loyer / charges).
- Génération d'une quittance PDF pour un mois donné (jsPDF).
- Upload optionnel d'une image de signature (PNG/JPEG).
- Mention légale personnalisable en pied de page.
- Export / import de la configuration au format JSON (sauvegarde, migration).
- Aucun serveur : toutes les données sont stockées dans le `localStorage` du navigateur, rien n'est envoyé sur le réseau.

## Stack

- [Vite](https://vitejs.dev/) + TypeScript
- [jsPDF](https://github.com/parallax/jsPDF) pour la génération PDF
- [vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile) : le build produit un unique `dist/index.html` auto-contenu (JS et CSS inlinés), déployable tel quel.

## Développement

```bash
npm install
npm run dev      # serveur local sur http://localhost:5173
npm run build    # produit dist/index.html
npm run preview  # sert le build localement
```

## Utilisation

### Onglet « Biens »

- **Ajouter un bien** : remplir le formulaire (propriétaire, locataire, loyer, charges, signataire, mention légale, signature).
- **Modifier** / **Dupliquer** / **Supprimer** un bien existant.
- **Exporter (JSON)** : télécharge tous les biens dans un fichier `biens.json`.
- **Importer (JSON)** : réimporte un fichier précédemment exporté (remplace la configuration courante).

### Onglet « Générer »

1. Sélectionner un bien.
2. Choisir le mois, l'année et la date du document.
3. Cliquer sur « Télécharger le PDF ».

Le fichier est nommé automatiquement : `quittance_<proprietaire>_<locataire>_<MM>_<YYYY>.pdf`.

## Stockage & confidentialité

- Les biens sont persistés dans `localStorage` sous la clé `invoice2-properties`.
- Les données ne quittent jamais le navigateur. Vider le cache / changer de navigateur / changer de domaine = perte des données (penser à exporter régulièrement en JSON).
- La signature est stockée en data-URL base64 (taille max ~1.5 Mo).

## Déploiement GitHub Pages

Le build étant un seul fichier HTML, n'importe quel hébergeur statique fonctionne. Pour GitHub Pages :

1. Repo public ou privé (l'app ne contient aucune donnée personnelle par défaut, uniquement un exemple « John Doe »).
2. Dans `vite.config.ts`, `base: './'` permet de servir depuis un sous-chemin (`user.github.io/<repo>/`).
3. Publier `dist/index.html` sur la branche `gh-pages` ou via un workflow GitHub Actions.

## Structure

```
src/
  main.ts      # rendu UI, événements, import/export
  config.ts    # load/save localStorage + biens par défaut
  pdf.ts       # génération PDF via jsPDF
  types.ts     # types Property / Owner / Tenant / …
  style.css
index.html     # entrée Vite + CSP minimale
vite.config.ts # plugin singlefile
```

## Sécurité

- Toutes les interpolations HTML passent par un échappement (`escapeHtml`) pour prévenir le XSS via champs utilisateur.
- Import JSON : validation stricte du schéma avant intégration.
- Upload signature : vérification du MIME et du format data-URL (`image/png` ou `image/jpeg` uniquement).
- CSP minimale (`index.html`) bloquant les attributs événementiels inline (`onerror=`, etc.) et `<object>`.

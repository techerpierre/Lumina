# Lumina

Jeu de rythme façon Piano Tiles, en React Native et Expo. Importe un son : l’application repère les attaques **sur l’appareil** et place les tuiles sur quatre colonnes.

Trois morceaux sont déjà là : *Aurore Blanche*, *Tokyo Minuit* et *Marée Dorée*.

## Lancer

```bash
npm install
npx expo start
```

Puis ouvre le projet dans Expo Go, un simulateur, ou le navigateur avec `npx expo start --web`.

## Jouer

- La bibliothèque liste les morceaux intégrés et ceux que tu importes.
- Choisis la difficulté (**Facile**, **Normal**, **Difficile**) et un fond d’écran.
- Lance la partie et touche la tuile n’importe où tant qu’elle est à l’écran. Une touche à côté, ou une tuile qui sort par le bas, arrête la partie.
- Les notes tenues se jouent en gardant le doigt. Trois étoiles jalonnent le morceau, puis trois couronnes accélèrent la musique.
- Une note tenue se garde jusqu’à la fin de la barre.
- Le score, la précision, le combo et le rang restent enregistrés sur l’appareil. Le son importé aussi : dans un fichier sur téléphone, dans le stockage du navigateur sur le web.

Formats lus en local : WAV, MP3, FLAC, AIFF, CAF et AU. Sur le web, le décodeur du navigateur peut aussi accepter un M4A. Un format illisible affiche un message, sans planter.

## Tests

```bash
npm test
npx tsc --noEmit
```

Les tests couvrent la détection d’attaques, le placement des colonnes, les jugements, les trois morceaux intégrés et le sous-chemin de publication.

## Publier sur GitHub Pages

Le site statique est produit par `npx expo export --platform web`. En local, sans variable d’environnement, il reste servi à la racine (`/`), comme `npx expo start`.

Sur GitHub Actions, le sous-chemin est le nom du dépôt, lu **tel quel** dans `GITHUB_REPOSITORY`. Pour `techerpierre/Lumina`, l’adresse est donc :

`https://techerpierre.github.io/Lumina/`

La casse compte : `/Lumina`, pas `/lumina`. Un autre dépôt, par exemple `moi/mon-jeu`, est publié sous `/mon-jeu`. Un dépôt `utilisateur.github.io` reste à la racine du domaine.

Pour forcer un chemin, avant l’export :

```bash
EXPO_PUBLIC_BASE_URL=/Lumina npm run export:web
```

`BASE_URL` et `EXPO_BASE_URL` marchent aussi. `EXPO_PUBLIC_BASE_URL=/` force la racine même dans Actions.

### Activer Pages

1. Ouvre le dépôt sur GitHub, puis **Settings → Pages**.
2. Dans **Build and deployment**, choisis **Source : GitHub Actions**.
3. Le workflow `.github/workflows/deploy-pages.yml` se lance sur un tag `vX.X.X` (par exemple `v0.1.0` ou `v1.0.0`), ou à la main avec **Actions → Deploy GitHub Pages → Run workflow**.

### Publier un tag

Depuis un dépôt propre, déjà poussé sur `main` :

```bash
./scripts/deploy-tag.sh v0.1.0
```

Le script crée le tag annoté et le pousse. Actions exporte le site, ajoute `404.html` (les adresses profondes, comme `/Lumina/morceau/…`, ouvrent l’application) et `.nojekyll` (les fichiers `_expo` ne sont pas ignorés). Les sons, polices et icônes sont préfixés par le même sous-chemin.

Tu peux aussi lancer seulement l’export :

```bash
npm run export:web
```

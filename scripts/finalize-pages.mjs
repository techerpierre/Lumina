import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');
const indexPath = path.join(dist, 'index.html');

if (!existsSync(indexPath)) {
  console.error('dist/index.html est introuvable. Lance d’abord npx expo export --platform web.');
  process.exit(1);
}

copyFileSync(indexPath, path.join(dist, '404.html'));
writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('GitHub Pages : dist/404.html et dist/.nojekyll');

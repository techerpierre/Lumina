/**
 * Sous-chemin de l’export web.
 * En local, rien n’est préfixé : `npx expo start` et un export sans variable restent à `/`.
 * Sur GitHub Actions, le nom du dépôt est lu tel quel dans `GITHUB_REPOSITORY`
 * (`techerpierre/Lumina` → `/Lumina`).
 *
 * Priorité : EXPO_PUBLIC_BASE_URL, puis BASE_URL, puis EXPO_BASE_URL.
 */

function firstSet(env, keys) {
  for (const key of keys) {
    const value = env[key];
    if (typeof value === 'string') return value;
  }
  return undefined;
}

function normalizeBaseUrl(value) {
  const trimmed = value.trim();
  if (trimmed === '' || trimmed === '/') return '';
  if (/[\s?#\\]|\.\./.test(trimmed)) {
    throw new Error(`Chemin de base invalide : ${value}`);
  }
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
}

function resolvePagesBaseUrl(env = process.env) {
  const explicit = firstSet(env, ['EXPO_PUBLIC_BASE_URL', 'BASE_URL', 'EXPO_BASE_URL']);
  if (explicit !== undefined) return normalizeBaseUrl(explicit);

  if (env.GITHUB_ACTIONS === 'true' && typeof env.GITHUB_REPOSITORY === 'string') {
    const name = env.GITHUB_REPOSITORY.slice(env.GITHUB_REPOSITORY.lastIndexOf('/') + 1);
    if (!name || name.endsWith('.github.io')) return '';
    return normalizeBaseUrl(name);
  }

  return '';
}

module.exports = { resolvePagesBaseUrl, normalizeBaseUrl };

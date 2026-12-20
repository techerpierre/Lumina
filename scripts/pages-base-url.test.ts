import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolvePagesBaseUrl } from './pages-base-url.cjs';

describe('resolvePagesBaseUrl', () => {
  it('laisse le site à la racine hors CI', () => {
    assert.equal(resolvePagesBaseUrl({}), '');
    assert.equal(resolvePagesBaseUrl({ GITHUB_REPOSITORY: 'techerpierre/Lumina' }), '');
  });

  it('prend le nom du dépôt tel quel, avec la casse de GitHub', () => {
    assert.equal(
      resolvePagesBaseUrl({ GITHUB_ACTIONS: 'true', GITHUB_REPOSITORY: 'techerpierre/Lumina' }),
      '/Lumina',
    );
    assert.equal(
      resolvePagesBaseUrl({ GITHUB_ACTIONS: 'true', GITHUB_REPOSITORY: 'autre/autre-jeu' }),
      '/autre-jeu',
    );
  });

  it('sert un dépôt utilisateur à la racine du domaine', () => {
    assert.equal(
      resolvePagesBaseUrl({ GITHUB_ACTIONS: 'true', GITHUB_REPOSITORY: 'techerpierre/techerpierre.github.io' }),
      '',
    );
  });

  it('laisse une variable explicite gagner, y compris pour forcer la racine', () => {
    assert.equal(resolvePagesBaseUrl({ EXPO_PUBLIC_BASE_URL: '/Lumina/' }), '/Lumina');
    assert.equal(resolvePagesBaseUrl({ BASE_URL: 'Lumina' }), '/Lumina');
    assert.equal(
      resolvePagesBaseUrl({
        GITHUB_ACTIONS: 'true',
        GITHUB_REPOSITORY: 'techerpierre/Lumina',
        EXPO_PUBLIC_BASE_URL: '/',
      }),
      '',
    );
    assert.equal(resolvePagesBaseUrl({ EXPO_BASE_URL: '/demo', BASE_URL: '/Lumina' }), '/Lumina');
  });

  it('refuse un chemin qui sortirait du site', () => {
    assert.throws(() => resolvePagesBaseUrl({ BASE_URL: '/../etc' }), /invalide/);
  });
});

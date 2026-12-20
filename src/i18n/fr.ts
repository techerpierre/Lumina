import type { DecodeFailureCode } from '../engine/decodeAudio';
import type { Difficulty, Judgment, Rank } from '../engine/types';

export const copy = {
  app: 'Lumina',
  tagline: 'Tes morceaux, tes tuiles.',
  local: 'Tout est analysé sur cet appareil.',
  library: 'Bibliothèque',
  import: 'Importer un son',
  importing: 'Choisis un fichier audio',
  builtin: 'Intégré',
  imported: 'Importé',
  play: 'Jouer',
  launch: 'Lancer',
  ready: 'Prêt ?',
  pause: 'Pause',
  resume: 'Reprendre',
  restart: 'Recommencer',
  quit: 'Quitter',
  libraryBack: 'Bibliothèque',
  replay: 'Rejouer',
  difficulty: 'Difficulté',
  wallpaper: 'Fond d’écran',
  delete: 'Supprimer le morceau',
  deleteTitle: 'Supprimer ce morceau ?',
  deleteBody: 'Le fichier, la partition et les scores seront effacés.',
  cancel: 'Annuler',
  confirmDelete: 'Supprimer',
  preparing: 'Préparation…',
  analysis: 'Analyse en cours',
  analysisHint: 'Les attaques sont repérées ici, sans envoi du fichier.',
  best: 'Meilleur score',
  accuracy: 'Précision',
  combo: 'Combo',
  maxCombo: 'Combo max',
  rank: 'Rang',
  notes: 'Tuiles',
  duration: 'Durée',
  bpm: 'Tempo',
  score: 'Score',
  fever: 'Fièvre',
  results: 'Résultat',
  resultsHint: 'Une tuile manquée met fin à la partie.',
  newRecord: 'Nouveau record !',
  stars: 'Étoiles',
  crowns: 'Couronnes',
  speed: 'Vitesse',
  gameOver: 'Partie terminée',
  emptyScore: 'Pas encore de score',
  hold: 'Tenue',
  back: 'Retour',
  retry: 'Réessayer',
  missing: 'Ce morceau est introuvable.',
  loadError: 'La lecture audio a échoué.',
  staleAudio: 'Ce fichier n’est plus disponible. Importe-le à nouveau.',
  unavailable: 'Indisponible',
  genericError: 'Une erreur est survenue pendant l’analyse.',
  readError: 'Impossible de lire ce fichier.',
};

export const difficultyLabel: Record<Difficulty, string> = {
  facile: 'Facile',
  normal: 'Normal',
  difficile: 'Difficile',
};

export const difficultyHint: Record<Difficulty, string> = {
  facile: 'Peu de tuiles, espacées',
  normal: 'Le rythme du morceau',
  difficile: 'Attaques serrées et tenues',
};

export const judgmentLabel: Record<Judgment, string> = {
  parfait: 'Parfait',
  super: 'Super',
  good: 'Good',
  rate: 'Raté',
};

export const rankLabel: Record<Rank, string> = {
  S: 'S',
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
};

export const decodeMessage: Record<DecodeFailureCode, string> = {
  format:
    'Ce format ne peut pas être décodé ici. Utilise un WAV, un MP3 ou un FLAC. Sur le web, un M4A peut aussi passer.',
  corrupt: 'Le fichier audio est illisible ou incomplet.',
  'too-short': 'Ce morceau est trop court pour créer une partie.',
  'too-long': 'Ce morceau dépasse sept minutes. Choisis un extrait plus court.',
  silent: 'Aucune attaque musicale n’a été détectée.',
};

export const analysisSteps = [
  { at: 0.12, label: 'Lecture du fichier' },
  { at: 0.28, label: 'Décodage' },
  { at: 0.74, label: 'Détection des attaques' },
  { at: 0.88, label: 'Estimation du tempo' },
  { at: 1, label: 'Création des tuiles' },
];

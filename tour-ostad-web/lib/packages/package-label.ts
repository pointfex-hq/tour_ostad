import type { Tour } from '../types';

export function defaultPackageTag(difficulty: Tour['difficulty']): string {
  if (difficulty === 'easy') return 'Easy going';
  if (difficulty === 'moderate') return 'Adventure';
  return 'Challenging';
}

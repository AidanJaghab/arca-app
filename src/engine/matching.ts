const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function matches(exercise: string, anchor: string): boolean {
  const hay = ` ${exercise.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const words = anchor.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return words.every((word) => {
    const stem = word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word;
    return new RegExp(` ${escape(stem)}s? `).test(hay);
  });
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const sameLift = (a: string, b: string) => norm(a) === norm(b);

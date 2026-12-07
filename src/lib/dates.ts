/** Lokalna data RRRR-MM-DD. */
export function ymd(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const DAY = 86_400_000;
export const daysBetween = (a: number, b: number) => Math.floor((b - a) / DAY);

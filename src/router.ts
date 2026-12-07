import { clear } from './lib/dom';

export type Cleanup = (() => void) | void;
export type View = (root: HTMLElement, params: URLSearchParams) => Cleanup | Promise<Cleanup>;

const routes = new Map<string, () => Promise<View>>();
let cleanup: Cleanup;
let token = 0;

export function route(path: string, load: () => Promise<View>) { routes.set(path, load); }

export function current(): { path: string; params: URLSearchParams } {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, q] = raw.split('?');
  return { path: path || '', params: new URLSearchParams(q || '') };
}

export async function render(root: HTMLElement) {
  const my = ++token;
  if (typeof cleanup === 'function') { try { cleanup(); } catch { /* */ } }
  cleanup = undefined;
  const { path, params } = current();
  const load = routes.get(path) || routes.get('')!;
  const view = await load();
  if (my !== token) return;
  clear(root);
  document.body.className = 'route-' + (path || 'home');
  window.scrollTo(0, 0);
  const c = await view(root, params);
  if (my !== token) { if (typeof c === 'function') c(); return; }
  cleanup = c;
}

export function startRouter(root: HTMLElement) {
  window.addEventListener('hashchange', () => render(root));
  render(root);
}

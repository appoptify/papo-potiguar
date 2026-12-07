import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Generuje dist/sw.js z listą plików do precache (bez dodatkowych zależności).
function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'papo-sw',
    apply: 'build',
    configResolved(c) { outDir = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const f of fs.readdirSync(dir)) {
          const p = path.join(dir, f);
          const rel = path.relative(outDir, p).split(path.sep).join('/');
          if (fs.statSync(p).isDirectory()) { if (rel !== 'audio') walk(p); continue; }
          if (rel === 'sw.js' || rel.endsWith('.map')) continue;
          files.push(rel);
        }
      };
      walk(outDir);
      const tpl = fs.readFileSync(path.resolve('src/sw-template.js'), 'utf8');
      const hash = crypto.createHash('sha1').update(tpl);
      for (const f of files.sort()) hash.update(f).update(fs.readFileSync(path.join(outDir, f)));
      const version = hash.digest('hex').slice(0, 10);
      const out = tpl
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(['./', ...files.filter((f) => f !== 'index.html')]));
      fs.writeFileSync(path.join(outDir, 'sw.js'), out);
    },
  };
}

export default defineConfig({
  base: '/papo-potiguar/',
  plugins: [serviceWorker()],
  build: { target: 'es2020', sourcemap: false },
});

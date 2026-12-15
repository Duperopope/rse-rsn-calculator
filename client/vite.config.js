import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
export default defineConfig({
  plugins: [react(), {
    name: 'fimo-offline-shell',
    apply: 'build',
    writeBundle(output) {
      const directory = resolve(output.dir);
      const files = readdirSync(directory, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => resolve(entry.parentPath, entry.name).slice(directory.length + 1).replaceAll('\\', '/'))
        .filter(name => name !== 'sw.js').sort();
      const workerPath = resolve(directory, 'sw.js');
      const source = readFileSync(workerPath, 'utf8');
      const hash = createHash('sha256').update(source);
      for (const name of files) hash.update(name).update(readFileSync(resolve(directory, name)));
      const shell = ['/', ...files.filter(name => name !== 'index.html').map(name => '/' + name)];
      writeFileSync(workerPath, source.replace('__BUILD_REVISION__', hash.digest('hex').slice(0, 20))
        .replace(/const APP_SHELL = .*;/, 'const APP_SHELL = ' + JSON.stringify(shell) + ';'));
    }
  }],
  server: {
    proxy: { '/api': 'http://localhost:3001' }
  },
  build: {
    outDir: 'dist',
    sourcemap: false
  }
});

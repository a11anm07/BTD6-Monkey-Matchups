import { detailChunks } from './scripts/detail-chunks';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Rewrites named barrel imports from 'lucide-react' to direct per-icon ESM imports
 * so Vite/Rollup/Vitest only transform the ~30 used icons instead of all 1,600+.
 */
function lucideDirectImports(): Plugin {
  const toKebab = (name: string) =>
    name
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
      .replace(/([a-zA-Z])([0-9])/g, '$1-$2')
      .replace(/2-X-2/i, '2x2')
      .toLowerCase();

  const importRe = /import\s*\{([^}]+)\}\s*from\s*['"]lucide-react['"]\s*;?/g;

  return {
    name: 'lucide-direct-imports',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.tsx') && !id.endsWith('.ts')) return null;
      if (!code.includes('lucide-react')) return null;
      const rewritten = code.replace(importRe, (_match, specifiers: string) => {
        const items = specifiers
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        return items
          .map((item) => {
            const parts = item.split(/\s+as\s+/);
            const imported = parts[0].trim();
            const local = (parts[1] ?? parts[0]).trim();
            return `import ${local} from 'lucide-react/dist/esm/icons/${toKebab(imported)}.js';`;
          })
          .join('\n');
      });
      return rewritten === code ? null : { code: rewritten, map: null };
    },
  };
}

export default defineConfig({
  plugins: [detailChunks(), lucideDirectImports(), react(), tailwindcss()],
  // The direct icon modules are already ESM. Optimizing each on discovery
  // forces a dev-page reload when the lazy detail view first mounts.
  optimizeDeps: { exclude: ['lucide-react'] },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: false,
    testTimeout: 15000,
  },
});

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const entryTs = path.join(here, 'entry.ts');
const parentServer = path.resolve(here, '..', 'server.ts');
const outFile = path.join(here, 'index.mjs');

if (fs.existsSync(entryTs) && fs.existsSync(parentServer)) {
  const { build } = await import('esbuild');
  await build({
    entryPoints: [entryTs],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outfile: outFile,
    packages: 'external',
    banner: {
      js: '// Bundled Express API entrypoint for Vercel backend_api service',
    },
  });
  console.log(`Built ${path.relative(process.cwd(), outFile)}`);
} else if (fs.existsSync(outFile)) {
  console.log(`Using prebuilt ${path.relative(process.cwd(), outFile)}`);
} else {
  throw new Error('Missing both ../server.ts and prebuilt index.mjs');
}

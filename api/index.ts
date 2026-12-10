import type { IncomingMessage, ServerResponse } from 'node:http';
import { createTrackSenseApp } from '../server';

const dbPath =
  process.env.TRACKSENSE_DB_PATH ||
  (process.env.VERCEL ? '/tmp/tracksense.db' : 'tracksense.db');

const { app } = createTrackSenseApp(dbPath);

export default function handler(
  req: IncomingMessage & { url?: string },
  res: ServerResponse
) {
  if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    const originalPath = parsed.searchParams.get('__path');
    if (
      originalPath &&
      (parsed.pathname === '/api/index' ||
        parsed.pathname === '/api/index.ts' ||
        parsed.pathname === '/api')
    ) {
      parsed.searchParams.delete('__path');
      const qs = parsed.searchParams.toString();
      req.url = originalPath + (qs ? `?${qs}` : '');
    }
  }
  return app(
    req as Parameters<typeof app>[0],
    res as Parameters<typeof app>[1]
  );
}

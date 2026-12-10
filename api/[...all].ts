import { createTrackSenseApp } from '../server';

const dbPath =
  process.env.TRACKSENSE_DB_PATH ||
  (process.env.VERCEL ? '/tmp/tracksense.db' : 'tracksense.db');

const { app } = createTrackSenseApp(dbPath);

export default app;

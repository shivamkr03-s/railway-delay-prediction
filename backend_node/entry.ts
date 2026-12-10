import express from 'express';
import { createTrackSenseApp } from '../server.ts';

const dbPath =
  process.env.TRACKSENSE_DB_PATH ||
  (process.env.VERCEL ? '/tmp/tracksense.db' : 'tracksense.db');

const { app } = createTrackSenseApp(dbPath);

// Preserve direct express reference for Vercel Express framework detection
void express;

export default app;

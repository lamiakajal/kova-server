import type { Request, Response } from 'express';
import { pingDatabase } from '../../config/database.js';

export async function getHealth(_req: Request, res: Response) {
  const databaseReachable = await pingDatabase();

  res.status(databaseReachable ? 200 : 503).json({
    success: databaseReachable,
    data: {
      service: 'kova-server',
      status: databaseReachable ? 'ok' : 'degraded',
      database: databaseReachable ? 'connected' : 'unreachable',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}

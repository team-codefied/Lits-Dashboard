import { buildApp } from './app.js';
import { env } from './lib/env.js';
import { prisma } from './lib/db.js';

const app = await buildApp();
await app.listen({ port: env.PORT, host: '0.0.0.0' });
const stop = async () => { await app.close(); await prisma.$disconnect(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

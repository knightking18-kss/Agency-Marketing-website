/* CLI: npm run migrate [down] */
import { createDatabase } from './index.ts';
import { migrateUp, migrateDown } from './migrate.ts';
import { logger } from '../lib/logger.ts';

const direction = process.argv[2] === 'down' ? 'down' : 'up';
const db = createDatabase();
try {
  if (direction === 'down') {
    const rolled = await migrateDown(db);
    logger.info(rolled ? `rolled back ${rolled}` : 'nothing to roll back');
  } else {
    const ran = await migrateUp(db);
    logger.info(`migrations complete (${ran.length} applied)`);
  }
} catch (err) {
  logger.error('migration failed', { err: err instanceof Error ? err.message : String(err) });
  process.exitCode = 1;
} finally {
  await db.close();
}

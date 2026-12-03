import type { Logger } from '../lib/logger.ts';
import type { Session, User } from '../models/index.ts';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      logger: Logger;
      auth?: { user: User; session: Session };
    }
  }
}

export {};

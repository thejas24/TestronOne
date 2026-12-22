import type { PublicUser } from "@testron/shared";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }

    interface Locals {
      user: PublicUser;
    }
  }
}

export {};

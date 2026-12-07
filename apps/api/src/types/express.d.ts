import type { PublicUser } from "@testron/shared";

declare global {
  namespace Express {
    interface Locals {
      user: PublicUser;
    }
  }
}

export {};

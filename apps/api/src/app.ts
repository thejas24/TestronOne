import cors from "cors";
import express from "express";
import session from "express-session";
import helmet from "helmet";
import "./lib/asyncRouteErrors.js";
import { getHealthStatus } from "./lib/health.js";
import { PrismaSessionStore } from "./lib/sessionStore.js";
import { csrfCookie, requireCsrf } from "./middleware/csrf.js";
import { errorHandler, requestIdMiddleware } from "./middleware/errorHandler.js";
import { authRouter } from "./routes/auth.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { entitiesRouter } from "./routes/entities.js";
import { leadsRouter } from "./routes/leads.js";
import { companiesRouter } from "./routes/companies.js";
import { masterListsRouter } from "./routes/masterLists.js";
import { mastersRouter } from "./routes/masters.js";
import { publicEnquiriesRouter } from "./routes/publicEnquiries.js";
import { publicFormsRouter } from "./routes/publicForms.js";
import { enquiriesRouter } from "./routes/publicEnquiriesInbox.js";
import { quotationsRouter } from "./routes/quotations.js";
import { quotesRouter } from "./routes/quotes.js";
import { quoteMastersRouter } from "./routes/quoteMasters.js";
import { remindersRouter } from "./routes/reminders.js";
import { reportsRouter } from "./routes/reports.js";
import { permissionsRouter } from "./routes/permissions.js";
import { quotationSheetsRouter } from "./routes/quotationSheets.js";
import { productsRouter } from "./routes/products.js";
import { usersRouter } from "./routes/users.js";

type CreateAppOptions = {
  webOrigin: string;
  sessionSecret: string;
  /**
   * The positively-validated environment identity this application instance is authorized to
   * run as (DB-C03 closure §3) — never a raw, unchecked environment variable read directly here.
   * The caller (`index.ts`) must only pass the `environmentId` that `runStartupDatabaseGate()`
   * itself returned after verifying `DATABASE_URL`/`UPLOAD_ROOT` against this exact identity;
   * impersonating another environment's cookie namespace would require also pointing
   * `DATABASE_URL` at that environment's actual registered database, which the startup gate
   * already rejects unless it genuinely is that database.
   */
  environmentId: string;
};

/**
 * DB-C03 closure §3: derives a stable, filesystem/header-safe cookie-name suffix from a
 * validated environment id, so two environments sharing the browser's `localhost` cookie jar
 * (cookies are scoped by domain+path, not port) cannot read or overwrite one another's session
 * cookie. Not a hash — deliberately readable, for debugging — any character outside
 * `[A-Za-z0-9_-]` is replaced, never dropped silently, so two different raw ids cannot collide
 * into the same sanitized name undetected in practice (collision would require two environment
 * ids already identical except for characters this replaces, which the registry's own id scheme
 * does not use).
 */
export function deriveSessionCookieName(environmentId: string): string {
  const sanitized = environmentId.replace(/[^A-Za-z0-9_-]/g, "_");
  return `testron.sid.${sanitized}`;
}

export function createApp({ webOrigin, sessionSecret, environmentId }: CreateAppOptions) {
  const app = express();
  app.set("trust proxy", 1);

  app.disable("x-powered-by");
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: webOrigin,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(
    session({
      name: deriveSessionCookieName(environmentId),
      secret: sessionSecret,
      store: new PrismaSessionStore(),
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: webOrigin.startsWith("https://"),
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    }),
  );

  app.get("/api/health", async (_req, res) => {
    const health = await getHealthStatus();
    res.status(health.ok ? 200 : 503).json(health);
  });

  // Mounted before the CSRF layer: the website contact form authenticates with
  // ENQUIRY_SECRET and cannot hold a CRM token.
  app.use("/api/public", publicEnquiriesRouter);
  app.use("/api/public", publicFormsRouter);

  app.use(csrfCookie);
  app.use(requireCsrf);

  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/permissions", permissionsRouter);
  app.use("/api/entities", entitiesRouter);
  app.use("/api/leads", leadsRouter);
  app.use("/api/companies", companiesRouter);
  app.use("/api/enquiries", enquiriesRouter);
  app.use("/api/master-lists", masterListsRouter);
  app.use("/api/masters", mastersRouter);
  app.use("/api/quotations", quotationsRouter);
  app.use("/api/quotes", quotesRouter);
  app.use("/api/quote-masters", quoteMastersRouter);
  app.use("/api/quotation-sheets", quotationSheetsRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/reminders", remindersRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/reports", reportsRouter);

  app.use(errorHandler);

  return app;
}

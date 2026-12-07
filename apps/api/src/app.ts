import cors from "cors";
import express from "express";
import session from "express-session";
import helmet from "helmet";
import { getHealthStatus } from "./lib/health.js";
import { PrismaSessionStore } from "./lib/sessionStore.js";
import { csrfCookie, requireCsrf } from "./middleware/csrf.js";
import { errorHandler, requestIdMiddleware } from "./middleware/errorHandler.js";
import { authRouter } from "./routes/auth.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { entitiesRouter } from "./routes/entities.js";
import { leadsRouter } from "./routes/leads.js";
import { publicEnquiriesRouter } from "./routes/publicEnquiries.js";
import { quotationsRouter } from "./routes/quotations.js";
import { remindersRouter } from "./routes/reminders.js";
import { reportsRouter } from "./routes/reports.js";
import { permissionsRouter } from "./routes/permissions.js";
import { quotationSheetsRouter } from "./routes/quotationSheets.js";
import { productsRouter } from "./routes/products.js";
import { usersRouter } from "./routes/users.js";

type CreateAppOptions = {
  webOrigin: string;
  sessionSecret: string;
};

export function createApp({ webOrigin, sessionSecret }: CreateAppOptions) {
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
      name: "testron.sid",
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

  app.use(csrfCookie);
  app.use(requireCsrf);

  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/permissions", permissionsRouter);
  app.use("/api/entities", entitiesRouter);
  app.use("/api/leads", leadsRouter);
  app.use("/api/quotations", quotationsRouter);
  app.use("/api/quotation-sheets", quotationSheetsRouter);
  app.use("/api/products", productsRouter);
  app.use("/api/reminders", remindersRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/reports", reportsRouter);

  app.use(errorHandler);

  return app;
}

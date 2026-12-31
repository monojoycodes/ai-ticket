import express from "express";
import cors from "cors";
import { serve } from "inngest/express";
import userRoutes from "./routes/user.js";
import ticketRoutes from "./routes/ticket.js";
import { inngest } from "./inngest/invoke.js";
import { onUserSignup } from "./inngest/functions/on-signup.js";
import { onTicketCreated } from "./inngest/functions/on-ticket-created.js";

export function createApp({
  inngestClient = inngest,
  inngestFunctions = [onUserSignup, onTicketCreated],
} = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/", (req, res) => {
    res.status(200).send("Welcome to the AI Ticketing System API");
  });

  app.use("/api/auth", userRoutes);
  app.use("/api/tickets", ticketRoutes);

  app.use(
    "/api/inngest",
    serve({
      client: inngestClient,
      functions: inngestFunctions,
    })
  );

  return app;
}

const app = createApp();

export default app;

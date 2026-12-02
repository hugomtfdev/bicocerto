import { Router, type NextFunction, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import {
  createServiceRequest,
  listMyRequestsAsContractor,
  listRequestsForWorker,
  updateServiceRequestStatus,
} from "../controllers/service-requests.controller";
import { listMessages, createMessage, getChatPresence } from "../controllers/messages.controller";
import { createReview } from "../controllers/reviews.controller";

export const serviceRequestsRouter = Router();

function semCache(_req: Request, res: Response, next: NextFunction) {
  res.setHeader("Cache-Control", "no-store");
  next();
}

// RF02 — contratante
serviceRequestsRouter.post("/", requireAuth, createServiceRequest);
serviceRequestsRouter.get("/mine", requireAuth, semCache, listMyRequestsAsContractor);

// RF03 — trabalhador
serviceRequestsRouter.get("/worker-panel", requireAuth, semCache, listRequestsForWorker);
serviceRequestsRouter.patch("/:id/status", requireAuth, updateServiceRequestStatus);

// RF04 — chat (os dois participantes)
serviceRequestsRouter.get("/:id/messages", requireAuth, semCache, listMessages);
serviceRequestsRouter.post("/:id/messages", requireAuth, createMessage);
serviceRequestsRouter.get("/:id/presence", requireAuth, semCache, getChatPresence);

// RF05 — avaliação (contratante)
serviceRequestsRouter.post("/:id/review", requireAuth, createReview);

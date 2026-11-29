import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import {
  createServiceRequest,
  listMyRequestsAsContractor,
  listRequestsForWorker,
  updateServiceRequestStatus,
} from "../controllers/service-requests.controller";
import { listMessages, createMessage } from "../controllers/messages.controller";
import { createReview } from "../controllers/reviews.controller";

import { servicePostsRouter } from "./service-posts.routes";

export const serviceRequestsRouter = Router();
serviceRequestsRouter.use("/posts", servicePostsRouter);

// RF02 — contratante
serviceRequestsRouter.post("/", requireAuth, createServiceRequest);
serviceRequestsRouter.get("/mine", requireAuth, listMyRequestsAsContractor);

// RF03 — trabalhador
serviceRequestsRouter.get("/worker-panel", requireAuth, listRequestsForWorker);
serviceRequestsRouter.patch("/:id/status", requireAuth, updateServiceRequestStatus);

// RF04 — chat (os dois participantes)
serviceRequestsRouter.get("/:id/messages", requireAuth, listMessages);
serviceRequestsRouter.post("/:id/messages", requireAuth, createMessage);

// RF05 — avaliação (contratante)
serviceRequestsRouter.post("/:id/review", requireAuth, createReview);

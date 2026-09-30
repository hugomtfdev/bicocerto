import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import {
  createServiceRequest,
  listMyRequestsAsContractor,
  listRequestsForWorker,
  updateServiceRequestStatus,
} from "../controllers/service-requests.controller";

export const serviceRequestsRouter = Router();

// RF02 — contratante
serviceRequestsRouter.post("/", requireAuth, createServiceRequest);
serviceRequestsRouter.get("/mine", requireAuth, listMyRequestsAsContractor);

// RF03 — trabalhador
serviceRequestsRouter.get("/worker-panel", requireAuth, listRequestsForWorker);
serviceRequestsRouter.patch("/:id/status", requireAuth, updateServiceRequestStatus);

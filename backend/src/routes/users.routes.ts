import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { createProfile, getMyProfile } from "../controllers/users.controller";
import {
  getWorkerDraft, saveWorkerDraft, discardWorkerDraft, reserveWorkerImage,
  completeWorkerImage, discardWorkerImage, lookupWorkerArea,
} from "../controllers/worker-drafts.controller";

export const usersRouter = Router();

usersRouter.post("/profile", requireAuth, createProfile);
usersRouter.get("/me", requireAuth, getMyProfile);
usersRouter.get("/worker-draft", requireAuth, getWorkerDraft);
usersRouter.put("/worker-draft", requireAuth, saveWorkerDraft);
usersRouter.delete("/worker-draft", requireAuth, discardWorkerDraft);
usersRouter.post("/worker-draft/area-lookup", requireAuth, lookupWorkerArea);
usersRouter.post("/worker-draft/media", requireAuth, reserveWorkerImage);
usersRouter.post("/worker-draft/media/:id/complete", requireAuth, completeWorkerImage);
usersRouter.delete("/worker-draft/media/:id", requireAuth, discardWorkerImage);

import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { createProfile, getMyProfile } from "../controllers/users.controller";

export const usersRouter = Router();

usersRouter.post("/profile", requireAuth, createProfile);
usersRouter.get("/me", requireAuth, getMyProfile);

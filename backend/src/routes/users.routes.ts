import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { createProfile, getMyProfile, validateSignup } from "../controllers/users.controller";

export const usersRouter = Router();

usersRouter.post("/validate-signup", validateSignup);
usersRouter.post("/profile", requireAuth, createProfile);
usersRouter.get("/me", requireAuth, getMyProfile);

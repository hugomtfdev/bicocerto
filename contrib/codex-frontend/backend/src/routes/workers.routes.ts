import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import {
  listWorkers,
  getWorker,
  updateMyWorkerProfile,
  addMyService,
  deleteMyService,
} from "../controllers/workers.controller";

export const workersRouter = Router();

// ATENÇÃO À ORDEM: as rotas "/me..." precisam vir ANTES de "/:id".
// Senão o Express acharia que "me" é um id de trabalhador.

// Trabalhador logado mexendo no próprio perfil e cardápio
workersRouter.put("/me", requireAuth, updateMyWorkerProfile);
workersRouter.post("/me/services", requireAuth, addMyService);
workersRouter.delete("/me/services/:id", requireAuth, deleteMyService);

// Qualquer usuário logado pode buscar trabalhadores e ver perfis
workersRouter.get("/", requireAuth, listWorkers);
workersRouter.get("/:id", requireAuth, getWorker);

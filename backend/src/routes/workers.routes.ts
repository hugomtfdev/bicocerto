import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { getPrivateWorker } from "../controllers/worker-drafts.controller";
import {
  listWorkers,
  getWorker,
  updateMyWorkerProfile,
  updateServiceDescription,
  addMyService,
  deleteMyService,
} from "../controllers/workers.controller";

export const workersRouter = Router();

// ATENÇÃO À ORDEM: as rotas "/me..." precisam vir ANTES de "/:id".
// Senão o Express acharia que "me" é um id de trabalhador.

// Trabalhador logado mexendo no próprio perfil e cardápio
workersRouter.get("/me", requireAuth, getPrivateWorker);
workersRouter.put("/me", requireAuth, updateMyWorkerProfile);
workersRouter.patch("/me/services/:id", requireAuth, updateServiceDescription);
workersRouter.post("/me/services", requireAuth, addMyService);
workersRouter.delete("/me/services/:id", requireAuth, deleteMyService);

// Leituras públicas. As rotas de edição acima exigem o dono do perfil.
workersRouter.get("/", listWorkers);
workersRouter.get("/:id", getWorker);

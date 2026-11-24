import { Router } from "express";
import { usersRouter } from "./users.routes";
import { workersRouter } from "./workers.routes";
import { serviceRequestsRouter } from "./service-requests.routes";

export const apiRouter = Router();

apiRouter.use("/users", usersRouter);
apiRouter.use("/workers", workersRouter);
apiRouter.use("/service-requests", serviceRequestsRouter);

import { Router } from "express";
import { usersRouter } from "./users.routes";
import { serviceRequestsRouter } from "./service-requests.routes";

export const apiRouter = Router();

apiRouter.use("/users", usersRouter);
apiRouter.use("/service-requests", serviceRequestsRouter);

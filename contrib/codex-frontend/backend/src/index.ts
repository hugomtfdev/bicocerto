import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { apiRouter } from "./routes";
import { errorHandler } from "./middlewares/error.middleware";

const app = express();

app.use(cors({ origin: env.webOrigin }));
app.use(express.json());

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api", apiRouter);

app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`BicoCerto API rodando em http://localhost:${env.port}`);
});

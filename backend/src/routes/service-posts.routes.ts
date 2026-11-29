import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import {
  changePost, createPostDraft, getPost, listOwnPosts, listOwnProposals, listPostOptions, listPostProposals,
  listWorkerPosts, ownPostProposal, postContact, reportPost, selectProposal, sendProposal,
} from "../controllers/service-posts.controller";
import { changePostPhoto, reservePostPhoto } from "../controllers/service-post-photos.controller";

export const servicePostsRouter = Router();
servicePostsRouter.use(requireAuth, (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

servicePostsRouter.get("/options", listPostOptions);
servicePostsRouter.get("/mine", listOwnPosts);
servicePostsRouter.get("/proposals/mine", listOwnProposals);
servicePostsRouter.post("/", createPostDraft);
servicePostsRouter.get("/", listWorkerPosts);
servicePostsRouter.get("/:id", getPost);
servicePostsRouter.patch("/:id", changePost("save"));
servicePostsRouter.post("/:id/publish", changePost("publish"));
servicePostsRouter.patch("/:id/status", changePost("status"));
servicePostsRouter.get("/:id/proposals", listPostProposals);
servicePostsRouter.get("/:id/proposals/mine", ownPostProposal);
servicePostsRouter.post("/:id/proposals", sendProposal);
servicePostsRouter.post("/:id/proposals/:proposalId/accept", selectProposal);
servicePostsRouter.get("/:id/contact", postContact("read"));
servicePostsRouter.put("/:id/contact", postContact("share"));
servicePostsRouter.delete("/:id/contact", postContact("revoke"));
servicePostsRouter.post("/:id/media", reservePostPhoto);
servicePostsRouter.post("/:id/media/:mediaId/complete", changePostPhoto("complete"));
servicePostsRouter.delete("/:id/media/:mediaId", changePostPhoto("discard"));
servicePostsRouter.post("/:id/reports", reportPost);

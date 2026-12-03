import express from "express";
import {
  createshorturl,
  getmyurls,
  updateshorturl,
  deleteshorturl,
} from "../controller/shorturl.controller.js";
import { optionalauth, requireauth } from "../middleware/auth.middleware.js";
import { createUrlLimiter } from "../middleware/ratelimit.middleware.js";

const router = express.Router();

router.post("/", createUrlLimiter, optionalauth, createshorturl);
router.get("/myurls", requireauth, getmyurls);
router.patch("/:id", requireauth, updateshorturl);
router.delete("/:id", requireauth, deleteshorturl);

export default router;

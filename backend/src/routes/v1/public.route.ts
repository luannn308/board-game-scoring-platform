import { Router } from "express";
import {
    getPublicGames,
    getPublicGameBySlug,
    getPublicGameSitemapItems,
    getPublicCategories,
} from "../../controllers/publicGame.controller";

const router = Router();

router.get("/games", getPublicGames);
router.get("/games/sitemap", getPublicGameSitemapItems);
router.get("/games/:slug", getPublicGameBySlug);
router.get("/categories", getPublicCategories);

export default router;

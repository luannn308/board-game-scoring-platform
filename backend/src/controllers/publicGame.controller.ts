import { Request, Response } from "express";
import {
    getPublicGamesLogic,
    getPublicGameBySlugLogic,
    getPublicGameSitemapItemsLogic,
    getPublicCategoriesLogic,
} from "../services/publicGame.service";

export const getPublicGames = async (req: Request, res: Response) => {
    try {
        const result = await getPublicGamesLogic({
            search: typeof req.query.search === "string" ? req.query.search : undefined,
            categoryId: typeof req.query.categoryId === "string" ? req.query.categoryId : undefined,
            scoringType: typeof req.query.scoringType === "string" ? req.query.scoringType : undefined,
            page: req.query.page ? Number(req.query.page) : undefined,
            limit: req.query.limit ? Number(req.query.limit) : undefined,
        });
        res.status(200).json({ success: true, data: result });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getPublicGameBySlug = async (req: Request, res: Response) => {
    try {
        const game = await getPublicGameBySlugLogic(req.params.slug as string);
        res.status(200).json({ success: true, data: game });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const getPublicGameSitemapItems = async (_req: Request, res: Response) => {
    try {
        const items = await getPublicGameSitemapItemsLogic();
        res.status(200).json({ success: true, data: items });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getPublicCategories = async (_req: Request, res: Response) => {
    try {
        const categories = await getPublicCategoriesLogic();
        res.status(200).json({ success: true, data: categories });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

import { Request, Response } from "express";
import {
    getAllCategoriesLogic,
    createCategoryLogic,
    updateCategoryLogic,
    deleteCategoryLogic,
} from "../services/category.service";
import { extractAuditContext } from "../utils/request";

export const getCategories = async (req: Request, res: Response) => {
    try {
        const categories = await getAllCategoriesLogic();
        res.status(200).json({ success: true, data: categories });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const createCategory = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const category = await createCategoryLogic(req.body, context);
        res.status(201).json({ success: true, data: category });
    } catch (error: any) {
        const status = error.message.includes("required") ? 400 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const updateCategory = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        const category = await updateCategoryLogic(req.params.id as string, req.body, context);
        res.status(200).json({ success: true, data: category });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

export const deleteCategory = async (req: Request, res: Response) => {
    try {
        const context = extractAuditContext(req);
        await deleteCategoryLogic(req.params.id as string, context);
        res.status(200).json({ success: true, message: "Category deleted successfully" });
    } catch (error: any) {
        const status = error.message.includes("not found") ? 404 : 500;
        res.status(status).json({ success: false, message: error.message });
    }
};

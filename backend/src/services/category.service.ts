import Category from "../models/Category";
import { cache } from "../utils/cache";
import { createAuditLog, AuditContext } from "../utils/auditLogger";
import mongoose from "mongoose";

const CACHE_PREFIX = "categories:";

export const getAllCategoriesLogic = async () => {
    const cacheKey = `${CACHE_PREFIX}list`;
    const cachedData = cache.get<any[]>(cacheKey);

    if (cachedData) {
        return cachedData;
    }

    const categories = await Category.find().sort({ name: 1 }).lean();
    
    // Lưu cache
    cache.set(cacheKey, categories);

    return categories;
};

export const createCategoryLogic = async (data: any, context?: AuditContext) => {
    const { name, description } = data;
    if (!name) {
        throw new Error("Name is required");
    }

    const category = new Category({
        name,
        description,
    });

    await category.save();

    // Invalidate cache
    cache.delPrefix(CACHE_PREFIX);

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "CREATE",
        resource: "CATEGORY",
        resourceId: category._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã thêm thể loại mới: ${name}`,
        before: null,
        after: category.toObject()
    });

    return category;
};

export const updateCategoryLogic = async (id: string, data: any, context?: AuditContext) => {
    const { name, description } = data;
    const category = await Category.findById(id);
    if (!category) {
        throw new Error("Category not found");
    }

    const beforeLogData = category.toObject();

    if (name) category.name = name;
    if (description !== undefined) category.description = description;

    await category.save();

    // Invalidate cache
    cache.delPrefix(CACHE_PREFIX);

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "UPDATE",
        resource: "CATEGORY",
        resourceId: category._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã cập nhật thể loại: ${category.name}`,
        before: beforeLogData,
        after: category.toObject()
    });

    return category;
};

export const createOrUpdateCategoryLogic = async (data: any) => {
  const { name, description } = data;
  const category = await Category.findOneAndUpdate(
    { name },
    { $set: { description } },
    { upsert: true, new: true }
  );

  // Invalidate cache
  cache.delPrefix(CACHE_PREFIX);

  return category;
}

export const deleteCategoryLogic = async (id: string, context?: AuditContext) => {
    const category = await Category.findByIdAndDelete(id);
    if (!category) {
        throw new Error("Category not found");
    }

    // Invalidate cache
    cache.delPrefix(CACHE_PREFIX);

    // Ghi audit log bất đồng bộ
    createAuditLog({
        context,
        action: "DELETE",
        resource: "CATEGORY",
        resourceId: category._id as mongoose.Types.ObjectId,
        summary: `Người dùng ${context?.actor?.name || "System"} đã xoá thể loại: ${category.name}`,
        before: category.toObject(),
        after: null
    });

    return category;
};

import mongoose from "mongoose";
import BoardGame, { ScoringType } from "../models/BoardGame";
import Category from "../models/Category";
import { cache } from "../utils/cache";
import { formatPagination } from "../utils/pagination";
import { escapeRegex } from "../utils/string";

const PUBLIC_CACHE_PREFIX = "public-games:";

export const PUBLIC_GAME_FIELDS =
    "name slug description min_players max_players min_play_time max_play_time thumbnail_url scoring_type score_columns factions category_ids updatedAt";

export interface PublicGameFilters {
    search?: string;
    categoryId?: string;
    scoringType?: string;
    page?: number;
    limit?: number;
}

export interface PublicGameSitemapItem {
    slug: string;
    updatedAt: Date;
}

const buildPublicVisibilityFilter = () => ({
    is_public: { $ne: false },
    slug: { $exists: true, $nin: [null, ""] },
});

/**
 * Lấy danh sách Board Game công khai phục vụ Public Game Hub & SEO
 */
export const getPublicGamesLogic = async (filters: PublicGameFilters = {}) => {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(filters.limit) || 12));
    const skip = (page - 1) * limit;

    const normalizedFilters = {
        search: filters.search?.trim() || "",
        categoryId: filters.categoryId?.trim() || "",
        scoringType: filters.scoringType?.trim() || "",
        page,
        limit,
    };

    const cacheKey = `${PUBLIC_CACHE_PREFIX}list:${JSON.stringify(normalizedFilters)}`;
    const cached = cache.get<ReturnType<typeof formatPagination>>(cacheKey);
    if (cached) {
        return cached;
    }

    const query: Record<string, any> = buildPublicVisibilityFilter();

    if (normalizedFilters.search) {
        query.name = { $regex: escapeRegex(normalizedFilters.search), $options: "i" };
    }

    if (
        normalizedFilters.categoryId &&
        normalizedFilters.categoryId !== "all" &&
        mongoose.Types.ObjectId.isValid(normalizedFilters.categoryId)
    ) {
        query.category_ids = new mongoose.Types.ObjectId(normalizedFilters.categoryId);
    }

    if (
        normalizedFilters.scoringType &&
        Object.values(ScoringType).includes(normalizedFilters.scoringType as ScoringType)
    ) {
        query.scoring_type = normalizedFilters.scoringType;
    }

    const [games, totalResults] = await Promise.all([
        BoardGame.find(query)
            .select(PUBLIC_GAME_FIELDS)
            .populate("category_ids", "name")
            .sort({ name: 1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        BoardGame.countDocuments(query),
    ]);

    const result = formatPagination(games, totalResults, page, limit);
    cache.set(cacheKey, result);
    return result;
};

/**
 * Lấy chi tiết Board Game công khai theo slug
 */
export const getPublicGameBySlugLogic = async (rawSlug: string) => {
    const slug = rawSlug?.trim().toLowerCase();
    if (!slug) {
        throw new Error("Board game not found");
    }

    const cacheKey = `${PUBLIC_CACHE_PREFIX}detail:${slug}`;
    const cached = cache.get<any>(cacheKey);
    if (cached) {
        return cached;
    }

    const game = await BoardGame.findOne({
        slug,
        is_public: { $ne: false },
    })
        .select(PUBLIC_GAME_FIELDS)
        .populate("category_ids", "name")
        .lean();

    if (!game) {
        throw new Error("Board game not found");
    }

    cache.set(cacheKey, game);
    return game;
};

/**
 * Lấy danh sách slug + updatedAt để phục vụ sinh sitemap.xml
 */
export const getPublicGameSitemapItemsLogic = async (): Promise<PublicGameSitemapItem[]> => {
    const cacheKey = `${PUBLIC_CACHE_PREFIX}sitemap`;
    const cached = cache.get<PublicGameSitemapItem[]>(cacheKey);
    if (cached) {
        return cached;
    }

    const items = await BoardGame.find(buildPublicVisibilityFilter())
        .select("slug updatedAt")
        .sort({ updatedAt: -1 })
        .lean();

    const result: PublicGameSitemapItem[] = items.reduce<PublicGameSitemapItem[]>((acc, item) => {
        if (item.slug) {
            acc.push({
                slug: item.slug,
                updatedAt: item.updatedAt,
            });
        }
        return acc;
    }, []);

    cache.set(cacheKey, result);
    return result;
};

/**
 * Lấy danh sách thể loại công khai phục vụ bộ lọc trên /games
 */
export const getPublicCategoriesLogic = async () => {
    const cacheKey = `${PUBLIC_CACHE_PREFIX}categories`;
    const cached = cache.get<any[]>(cacheKey);
    if (cached) {
        return cached;
    }

    const categories = await Category.find({})
        .select("name description")
        .sort({ name: 1 })
        .lean();

    cache.set(cacheKey, categories);
    return categories;
};

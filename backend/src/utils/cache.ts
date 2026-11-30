import NodeCache from "node-cache";

class CacheService {
    private cache: NodeCache;

    constructor() {
        // Mặc định hết hạn sau 10 phút (stdTTL: 600) và giới hạn tối đa 5000 keys chống tràn RAM (OOM)
        this.cache = new NodeCache({ stdTTL: 600, checkperiod: 120, maxKeys: 5000 });
    }

    /**
     * Lưu giá trị vào cache (mặc định theo stdTTL: 600s)
     */
    set(key: string, value: any, ttl?: number | string) {
        if (ttl !== undefined) {
            this.cache.set(key, value, ttl);
        } else {
            this.cache.set(key, value);
        }
    }

    /**
     * Lấy giá trị từ cache
     */
    get<T>(key: string): T | undefined {
        return this.cache.get<T>(key);
    }

    /**
     * Xóa một hoặc nhiều khóa
     */
    del(keys: string | string[]) {
        this.cache.del(keys);
    }

    /**
     * Xóa các khóa bắt đầu bằng prefix
     */
    delPrefix(prefix: string) {
        const keys = this.cache.keys();
        const keysToDelete = keys.filter(key => key.startsWith(prefix));
        if (keysToDelete.length > 0) {
            this.cache.del(keysToDelete);
        }
    }

    /**
     * Xóa toàn bộ cache
     */
    flush() {
        this.cache.flushAll();
    }
}

export const cache = new CacheService();

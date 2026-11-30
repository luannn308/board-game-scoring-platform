import Job, { JobStatus } from '../models/Job';

type JobHandler = (data: any) => Promise<void>;
const handlers: Record<string, JobHandler> = {};

let isWorkerRunning = false;
let isProcessing = false;
let idleTimeout: NodeJS.Timeout | null = null;
const IDLE_DELAY_MS = 10000; // 10s khi rảnh rỗi

/**
 * Đánh thức Worker ngay lập tức khi có job mới được đưa vào
 */
export const triggerWorker = () => {
    if (idleTimeout) {
        clearTimeout(idleTimeout);
        idleTimeout = null;
    }
    if (isWorkerRunning && !isProcessing) {
        setImmediate(() => {
            processNextJob();
        });
    }
};

/**
 * Đăng ký một hàm xử lý cho một loại Job
 */
export const registerJobHandler = (name: string, handler: JobHandler) => {
    handlers[name] = handler;
};

/**
 * Thêm một Job mới vào hàng đợi và đánh thức worker tức thì
 */
export const addJob = async (name: string, data: any) => {
    const job = await Job.create({ name, data });
    triggerWorker();
    return job;
};

/**
 * Xử lý tuần tự các job trong hàng đợi
 */
const processNextJob = async () => {
    if (isProcessing) return;
    isProcessing = true;

    try {
        while (isWorkerRunning) {
            const job = await Job.findOneAndUpdate(
                { status: JobStatus.PENDING },
                { status: JobStatus.PROCESSING },
                { sort: { createdAt: 1 }, returnDocument: 'after' }
            );

            if (!job) {
                // Không còn job nào, worker chuyển sang chế độ nghỉ (idle)
                break;
            }

            console.log(`[Worker] Đang xử lý Job: ${job.name} (ID: ${job._id})`);

            const handler = handlers[job.name];
            if (handler) {
                try {
                    await handler(job.data);
                    job.status = JobStatus.COMPLETED;
                    job.error = undefined;
                    await job.save();
                    console.log(`[Worker] ✅ Job hoàn tất: ${job.name}`);
                } catch (error: any) {
                    job.attempts += 1;
                    job.error = error.message;
                    job.status = job.attempts < job.maxAttempts 
                        ? JobStatus.PENDING 
                        : JobStatus.FAILED;
                    await job.save();
                    console.error(`[Worker] ❌ Job thất bại (${job.attempts}/${job.maxAttempts}):`, error.message);
                }
            } else {
                job.status = JobStatus.FAILED;
                job.error = `Không tìm thấy handler cho loại job: ${job.name}`;
                await job.save();
                console.error(`[Worker] ❌ Không tìm thấy handler cho job: ${job.name}`);
            }
        }
    } catch (error: any) {
        console.error(`[Worker] Critical error:`, error.message);
    } finally {
        isProcessing = false;
        if (isWorkerRunning) {
            // Lên lịch kiểm tra tiếp theo sau 10s nếu không có job mới
            idleTimeout = setTimeout(() => {
                processNextJob();
            }, IDLE_DELAY_MS);
        }
    }
};

/**
 * Khởi chạy Worker để xử lý các Job trong hàng đợi
 */
export const startWorker = () => {
    if (isWorkerRunning) return;
    isWorkerRunning = true;
    console.log('🚀 [Worker] Adaptive Background Worker has started...');
    processNextJob();
};

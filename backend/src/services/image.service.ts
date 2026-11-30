import sharp from "sharp";

const MAX_IMAGE_DIMENSION = 1600;
const WEBP_QUALITY = 78;

export interface OptimizedImageFile {
    buffer: Buffer;
    mimetype: string;
    originalname: string;
    originalSize: number;
    optimizedSize: number;
}

export const optimizeImageForUpload = async (file: Express.Multer.File): Promise<OptimizedImageFile> => {
    const optimizedBuffer = await sharp(file.buffer)
        .rotate()
        .resize({
            width: MAX_IMAGE_DIMENSION,
            height: MAX_IMAGE_DIMENSION,
            fit: "inside",
            withoutEnlargement: true,
        })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer();

    return {
        buffer: optimizedBuffer,
        mimetype: "image/webp",
        originalname: file.originalname.replace(/\.[^.]+$/, ".webp"),
        originalSize: file.size,
        optimizedSize: optimizedBuffer.length,
    };
};

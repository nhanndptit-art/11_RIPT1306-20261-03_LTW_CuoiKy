import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { fileURLToPath } from 'node:url';

const uploadDirectory = (category) => fileURLToPath(new URL(`../uploads/${category}/`, import.meta.url));
export const cardUploadDirectory = uploadDirectory('cards');

const imageExtensions = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const cloudinaryConfig = {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  apiKey: process.env.CLOUDINARY_API_KEY,
  apiSecret: process.env.CLOUDINARY_API_SECRET,
};
const hasCloudinaryConfig = Object.values(cloudinaryConfig).every(Boolean);
const hasPartialCloudinaryConfig = Object.values(cloudinaryConfig).some(Boolean) && !hasCloudinaryConfig;

if (hasPartialCloudinaryConfig) {
  throw new Error('CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY và CLOUDINARY_API_SECRET phải được cấu hình cùng nhau.');
}

if (hasCloudinaryConfig) {
  cloudinary.config({
    cloud_name: cloudinaryConfig.cloudName,
    api_key: cloudinaryConfig.apiKey,
    api_secret: cloudinaryConfig.apiSecret,
  });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!imageExtensions.has(file.mimetype)) {
      const error = new Error('Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.');
      error.code = 'UNSUPPORTED_IMAGE';
      callback(error);
      return;
    }

    callback(null, true);
  },
});

const storeImage = async (file, category) => {
  if (!file) return null;

  if (hasCloudinaryConfig) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `btl_ltw_ck/${category}`,
          public_id: randomUUID(),
          resource_type: 'image',
        },
        (error, uploadedImage) => {
          if (error) {
            reject(error);
            return;
          }
          if (!uploadedImage?.secure_url) {
            reject(new Error('Cloudinary không trả về URL ảnh đã tải lên.'));
            return;
          }
          resolve(uploadedImage);
        }
      );
      stream.end(file.buffer);
    });

    return result.secure_url;
  }

  if (process.env.NODE_ENV === 'production') {
    const type = category === 'banners' ? 'banner' : 'thẻ bài';
    const error = new Error(`Chưa cấu hình Cloudinary để lưu ảnh ${type} bền vững trên môi trường production.`);
    error.code = category === 'banners'
      ? 'BANNER_IMAGE_STORAGE_NOT_CONFIGURED'
      : 'CARD_IMAGE_STORAGE_NOT_CONFIGURED';
    throw error;
  }

  const fileName = `${randomUUID()}${imageExtensions.get(file.mimetype)}`;
  const directory = uploadDirectory(category);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, fileName), file.buffer);
  return `/uploads/${category}/${fileName}`;
};

const removeImage = async (imageUrl, category) => {
  if (typeof imageUrl !== 'string') return;

  const localPrefix = `/uploads/${category}/`;
  if (imageUrl.startsWith(localPrefix)) {
    const fileName = imageUrl.slice(localPrefix.length);
    if (!fileName || path.basename(fileName) !== fileName) return;

    try {
      await unlink(path.join(uploadDirectory(category), fileName));
    } catch (error) {
      if (error.code !== 'ENOENT') console.error(`Remove Uploaded ${category} Image Error:`, error);
    }
    return;
  }

  if (!hasCloudinaryConfig) return;

  try {
    const image = new URL(imageUrl);
    if (image.hostname !== 'res.cloudinary.com') return;

    const uploadPath = image.pathname.split('/image/upload/')[1];
    if (!uploadPath) return;

    const publicId = uploadPath
      .replace(/^v\d+\//, '')
      .replace(/\.[^/.]+$/, '');
    if (!publicId.startsWith(`btl_ltw_ck/${category}/`)) return;

    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (error) {
    console.error(`Remove Replaced ${category} Image Error:`, error);
  }
};

export const storeCardImage = (file) => storeImage(file, 'cards');
export const storeBannerImage = (file) => storeImage(file, 'banners');
export const removeCardImage = (imageUrl) => removeImage(imageUrl, 'cards');
export const removeBannerImage = (imageUrl) => removeImage(imageUrl, 'banners');

const receiveImage = (req, res, next, label) => {
  upload.single('image')(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      res.status(status).json({
        message: error.code === 'LIMIT_FILE_SIZE'
          ? 'Ảnh tải lên không được vượt quá 5 MB.'
          : 'Tệp tải lên không hợp lệ.',
      });
      return;
    }

    if (error.code === 'UNSUPPORTED_IMAGE') {
      res.status(400).json({ message: error.message });
      return;
    }

    console.error(`${label} Image Upload Error:`, error);
    res.status(500).json({ message: `Không thể nhận ảnh ${label === 'Banner' ? 'banner' : 'thẻ'} lên máy chủ.` });
  });
};

export const uploadCardImage = (req, res, next) => receiveImage(req, res, next, 'Card');
export const uploadBannerImage = (req, res, next) => receiveImage(req, res, next, 'Banner');

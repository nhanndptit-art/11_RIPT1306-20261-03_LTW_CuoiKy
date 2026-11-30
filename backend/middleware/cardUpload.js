import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { fileURLToPath } from 'node:url';

export const cardUploadDirectory = fileURLToPath(new URL('../uploads/cards/', import.meta.url));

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
      error.code = 'UNSUPPORTED_CARD_IMAGE';
      callback(error);
      return;
    }

    callback(null, true);
  },
});

export const storeCardImage = async (file) => {
  if (!file) return null;

  if (hasCloudinaryConfig) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'btl_ltw_ck/cards',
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
    const error = new Error('Chưa cấu hình Cloudinary để lưu ảnh bền vững trên môi trường production.');
    error.code = 'CARD_IMAGE_STORAGE_NOT_CONFIGURED';
    throw error;
  }

  const fileName = `${randomUUID()}${imageExtensions.get(file.mimetype)}`;
  await mkdir(cardUploadDirectory, { recursive: true });
  await writeFile(path.join(cardUploadDirectory, fileName), file.buffer);
  return `/uploads/cards/${fileName}`;
};

export const removeCardImage = async (imageUrl) => {
  if (typeof imageUrl !== 'string') return;

  if (imageUrl.startsWith('/uploads/cards/')) {
    const fileName = imageUrl.slice('/uploads/cards/'.length);
    if (!fileName || path.basename(fileName) !== fileName) return;

    try {
      await unlink(path.join(cardUploadDirectory, fileName));
    } catch (error) {
      if (error.code !== 'ENOENT') console.error('Remove Uploaded Card Image Error:', error);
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
    if (!publicId.startsWith('btl_ltw_ck/cards/')) return;

    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (error) {
    console.error('Remove Replaced Card Image Error:', error);
  }
};

export const uploadCardImage = (req, res, next) => {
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

    if (error.code === 'UNSUPPORTED_CARD_IMAGE') {
      res.status(400).json({ message: error.message });
      return;
    }

    console.error('Card Image Upload Error:', error);
    res.status(500).json({ message: 'Không thể nhận ảnh thẻ lên máy chủ.' });
  });
};

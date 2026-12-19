import multer from 'multer';
import { env } from '../config/env.js';
import { payloadTooLarge, unsupportedMedia } from '../utils/AppError.js';

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = env.maxUploadMb * 1024 * 1024;

/**
 * Verify file magic bytes for JPEG, PNG, and WebP (FR-UPL-02, SEC-10, TC-UPL-01).
 */
export const detectImageMagicMime = (buffer) => {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
};

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_BYTES,
    files: 5,
    fieldSize: 1024 * 1024, // 1 MB JSON field
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(unsupportedMedia('Only JPEG, PNG, and WebP images are allowed.'));
    }
    return cb(null, true);
  },
});

/**
 * Wrap multer to map MulterError codes cleanly to 413/415 and validate magic bytes.
 */
export const handleImageUpload = (fieldName, maxCount = 5) => (req, res, next) => {
  const runner =
    maxCount === 1
      ? uploadMiddleware.single(fieldName)
      : uploadMiddleware.array(fieldName, maxCount);

  runner(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE' || err.code === 'LIMIT_PART_COUNT' || err.code === 'LIMIT_FIELD_VALUE') {
        return next(payloadTooLarge(`File exceeds maximum size of ${env.maxUploadMb} MB.`));
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(payloadTooLarge(`Maximum ${maxCount} images allowed.`));
      }
      return next(err);
    }

    const files = req.file ? [req.file] : req.files || [];
    for (const f of files) {
      const magicMime = detectImageMagicMime(f.buffer);
      if (!magicMime || !ALLOWED_MIMES.has(magicMime)) {
        return next(unsupportedMedia('File contents do not match an allowed image format (JPEG, PNG, WebP).'));
      }
      f.verifiedMime = magicMime;
    }

    return next();
  });
};

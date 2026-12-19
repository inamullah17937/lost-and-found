import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { unsupportedMedia } from '../utils/AppError.js';

const ensureUploadDir = () => {
  if (!fs.existsSync(env.uploadDir)) {
    fs.mkdirSync(env.uploadDir, { recursive: true });
  }
};

const EXT_MAP = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * StorageService abstracts image persistence (FR-UPL-04..06, NFR-SCAL-03).
 * Re-encodes images with sharp to strip EXIF/GPS metadata, resize to <=1600px,
 * and generate a 400px thumbnail.
 */
export const storageService = {
  async saveImage(buffer, verifiedMime, alt = '', isEvidence = false) {
    ensureUploadDir();
    const ext = EXT_MAP[verifiedMime] || 'jpg';
    const baseId = uuidv4();
    const prefix = isEvidence ? 'ev_' : 'pub_';
    const mainKey = `${prefix}${baseId}.${ext}`;
    const thumbKey = `${prefix}${baseId}_thumb.${ext}`;
    const mainPath = path.join(env.uploadDir, mainKey);
    const thumbPath = path.join(env.uploadDir, thumbKey);

    try {
      const pipeline = sharp(buffer).rotate(); // auto-orient then strip metadata by not calling withMetadata()
      if (verifiedMime === 'image/png') {
        await pipeline.clone().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 8 }).toFile(mainPath);
        await pipeline.clone().resize(400, 400, { fit: 'cover' }).png({ compressionLevel: 8 }).toFile(thumbPath);
      } else if (verifiedMime === 'image/webp') {
        await pipeline.clone().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toFile(mainPath);
        await pipeline.clone().resize(400, 400, { fit: 'cover' }).webp({ quality: 80 }).toFile(thumbPath);
      } else {
        await pipeline.clone().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85, mozjpeg: true }).toFile(mainPath);
        await pipeline.clone().resize(400, 400, { fit: 'cover' }).jpeg({ quality: 80, mozjpeg: true }).toFile(thumbPath);
      }
    } catch {
      throw unsupportedMedia('Uploaded image appears corrupted or invalid.');
    }

    return {
      url: `/api/v1/files/${mainKey}`,
      thumbUrl: `/api/v1/files/${thumbKey}`,
      alt: String(alt || '').slice(0, 140),
      storageKey: mainKey,
      mime: verifiedMime,
    };
  },

  async deleteImage(storageKey) {
    if (!storageKey) return;
    const safeKey = path.basename(storageKey);
    const ext = path.extname(safeKey);
    const base = safeKey.slice(0, safeKey.length - ext.length);
    const thumbKey = `${base}_thumb${ext}`;
    for (const key of [safeKey, thumbKey]) {
      const target = path.join(env.uploadDir, key);
      if (fs.existsSync(target)) {
        await fs.promises.unlink(target).catch(() => {});
      }
    }
  },

  getFilePath(key) {
    const safeKey = path.basename(String(key || ''));
    return path.join(env.uploadDir, safeKey);
  },

  getStream(key) {
    const fullPath = this.getFilePath(key);
    if (!fs.existsSync(fullPath)) return null;
    return fs.createReadStream(fullPath);
  },

  getMimeFromKey(key) {
    const ext = path.extname(String(key || '')).toLowerCase();
    if (ext === '.png') return 'image/png';
    if (ext === '.webp') return 'image/webp';
    return 'image/jpeg';
  },
};

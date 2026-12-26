import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import { UPLOAD_MIME_BY_EXT, UPLOADS_DIR } from '../config/constants.ts';
import { verifyFirebaseUserFromRequest } from '../lib/firebaseAuth.ts';
import { createPresignedS3PutUpload, tryCloudStorageUpload } from '../lib/cloudStorage.ts';
import { createRateLimiter } from '../middleware/security.ts';
import {
  cloudProviderVault,
  getActiveCloudProviderId,
  getFallbackCloudProviderId,
} from '../state/vault.ts';

type ValidImageExt = 'png' | 'jpg' | 'webp' | 'gif';
type ValidMediaExt = 'mp4' | 'mov' | '3gp' | 'webm' | 'ogg' | 'mp3' | 'm4a' | 'wav';

const ALLOWED_ASSET_EXT_REGEX =
  /^[a-f0-9]{24}\.(webp|jpg|png|gif|mp4|mov|3gp|webm|ogg|mp3|m4a|wav)$/;

const ALLOWED_PRESIGN_EXTS = new Set([
  'webp',
  'jpg',
  'png',
  'gif',
  'mp4',
  'mov',
  '3gp',
  'webm',
  'ogg',
  'mp3',
  'm4a',
  'wav',
]);

function detectValidatedImageExt(
  buffer: Buffer,
  declaredExt: string
): { ext: ValidImageExt; mimeType: string } | null {
  const isPng = buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  const gifHdr = buffer.subarray(0, 6).toString('ascii');
  const isGif = gifHdr === 'GIF87a' || gifHdr === 'GIF89a';

  let ext: ValidImageExt | null = null;
  if (isWebp && declaredExt === 'webp') ext = 'webp';
  else if (isJpeg && (declaredExt === 'jpeg' || declaredExt === 'jpg')) ext = 'jpg';
  else if (isPng && declaredExt === 'png') ext = 'png';
  else if (isGif && declaredExt === 'gif') ext = 'gif';

  if (!ext) return null;
  return { ext, mimeType: UPLOAD_MIME_BY_EXT[ext] };
}

function normalizeDeclaredMediaMime(rawMime: string): string {
  const lower = rawMime.trim().toLowerCase().split(';')[0];
  if (lower === 'audio/x-m4a' || lower === 'audio/m4a') return 'audio/mp4';
  if (lower === 'audio/x-wav' || lower === 'audio/wave') return 'audio/wav';
  if (lower === 'video/x-m4v') return 'video/mp4';
  if (lower === 'video/3gpp2') return 'video/3gpp';
  return lower;
}

function detectValidatedMediaExt(
  buffer: Buffer,
  mimeType: string
): ValidMediaExt | null {
  if (buffer.length < 12) return null;
  const isWebm = buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  const isFtyp = buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  // Older QuickTime MOV clips occasionally begin with a `moov`, `wide`, `free`, or `mdat` atom
  const atomType = buffer.subarray(4, 8).toString('ascii');
  const isQuickTimeAtom =
    isFtyp || atomType === 'moov' || atomType === 'wide' || atomType === 'free' || atomType === 'mdat';
  const isOgg = buffer.subarray(0, 4).toString('ascii') === 'OggS';
  const isWav =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WAVE';
  const isMp3 =
    buffer.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);

  if (mimeType === 'video/mp4' && isFtyp) return 'mp4';
  if (mimeType === 'video/quicktime' && isQuickTimeAtom) return 'mov';
  if (mimeType === 'video/3gpp' && isFtyp) return '3gp';
  if ((mimeType === 'video/webm' || mimeType === 'audio/webm') && isWebm) return 'webm';
  if (mimeType === 'audio/ogg' && isOgg) return 'ogg';
  if (mimeType === 'audio/wav' && isWav) return 'wav';
  if (mimeType === 'audio/mp4' && isFtyp) return 'm4a';
  if ((mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') && isMp3) return 'mp3';
  return null;
}

async function persistValidatedAsset(
  buffer: Buffer,
  ext: string,
  mimeType: string,
  mediaKind: 'image' | 'video' | 'audio'
): Promise<{ url: string; storageProvider: string } | null> {
  const fileName = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
  const cloudResult = await tryCloudStorageUpload(buffer, fileName, mimeType, mediaKind);
  if (cloudResult) {
    return { url: cloudResult.url, storageProvider: cloudResult.storageProvider };
  }

  const destPath = path.resolve(UPLOADS_DIR, fileName);
  if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  await fs.promises.writeFile(destPath, buffer);
  return { url: `/uploads/${fileName}`, storageProvider: 'local' };
}

export function registerUploadRoutes(app: Express): void {
  const presignLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 60,
    keyPrefix: 'uploads_presign',
  });
  const imageUploadLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 45,
    keyPrefix: 'uploads_image',
  });
  const mediaUploadLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 20,
    keyPrefix: 'uploads_media',
  });

  app.get('/uploads/:fileName', (req: Request, res: Response) => {
    const rawName = typeof req.params.fileName === 'string' ? req.params.fileName : '';
    const match = ALLOWED_ASSET_EXT_REGEX.exec(rawName);
    if (!match) {
      res.status(400).json({ error: 'Invalid upload asset name.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    const mime = UPLOAD_MIME_BY_EXT[match[1]];
    if (mime) {
      res.setHeader('Content-Type', mime);
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  app.post('/api/uploads/presign', presignLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const mediaKind =
      req.body?.mediaKind === 'video' ? 'video' : req.body?.mediaKind === 'audio' ? 'audio' : 'image';
    const rawExt = typeof req.body?.ext === 'string' ? req.body.ext.trim().toLowerCase() : 'webp';
    if (!ALLOWED_PRESIGN_EXTS.has(rawExt)) {
      res.status(400).json({ error: 'Unsupported media extension.' });
      return;
    }
    const mimeType = UPLOAD_MIME_BY_EXT[rawExt] || 'application/octet-stream';
    const fileName = `${crypto.randomBytes(12).toString('hex')}.${rawExt}`;

    const activeId = getActiveCloudProviderId();
    const fallbackId = getFallbackCloudProviderId();
    const candidateOrder = [activeId, fallbackId].filter(
      (id, idx, arr) => Boolean(id) && id !== 'local' && arr.indexOf(id) === idx
    );

    for (const candidateId of candidateOrder) {
      const presigned = await createPresignedS3PutUpload(candidateId, fileName, mimeType);
      if (presigned) {
        res.json({
          mode: 'presigned_put',
          ...presigned,
          fallback: candidateId !== activeId,
        });
        return;
      }

      if (candidateId === 'cloudinary') {
        const cfg = cloudProviderVault.get('cloudinary');
        const cloudName = cfg?.bucketOrZone?.trim();
        if (cloudName && /^[a-zA-Z0-9_-]{2,80}$/.test(cloudName) && cfg?.accessKey && cfg?.secretKey) {
          const resourceType = mediaKind === 'image' ? 'image' : 'video';
          const timestamp = Math.floor(Date.now() / 1000);
          const folder = (cfg.accountOrProjectId || 'bikay_uploads').replace(/[^a-zA-Z0-9_/-]/g, '');
          const sigBase = `folder=${folder}&timestamp=${timestamp}${cfg.secretKey}`;
          const signature = crypto.createHash('sha1').update(sigBase).digest('hex');
          res.json({
            mode: 'cloudinary_signed',
            uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
            storageProvider: 'cloudinary',
            fallback: candidateId !== activeId,
            fields: {
              api_key: cfg.accessKey,
              timestamp: String(timestamp),
              folder,
              signature,
            },
          });
          return;
        }
      }
    }

    res.json({
      mode: 'server_relay',
      activeProviderId: activeId,
      fallbackProviderId: fallbackId,
    });
  });

  // Fast-path binary upload relay (zero base64 overhead, supports up to 15 MB videos)
  app.post('/api/uploads/raw', imageUploadLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const buffer = Buffer.isBuffer(req.body) ? req.body : null;
    if (!buffer || buffer.length < 32) {
      res.status(400).json({ error: 'Uploaded binary file is empty or invalid.' });
      return;
    }

    const kindParam = typeof req.query.kind === 'string' ? req.query.kind.toLowerCase() : 'image';
    const mediaKind: 'image' | 'video' | 'audio' =
      kindParam === 'video' ? 'video' : kindParam === 'audio' ? 'audio' : 'image';
    const rawExt = typeof req.query.ext === 'string' ? req.query.ext.trim().toLowerCase() : '';
    const declaredMime = normalizeDeclaredMediaMime(
      typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : ''
    );

    if (mediaKind === 'image') {
      const extHint =
        rawExt === 'jpeg'
          ? 'jpg'
          : rawExt ||
            (declaredMime === 'image/webp'
              ? 'webp'
              : declaredMime === 'image/png'
              ? 'png'
              : declaredMime === 'image/gif'
              ? 'gif'
              : 'jpg');
      const maxBytes = extHint === 'gif' || extHint === 'webp' ? 5 * 1024 * 1024 : 3 * 1024 * 1024;
      if (buffer.length > maxBytes) {
        res.status(400).json({
          error:
            extHint === 'gif' || extHint === 'webp'
              ? 'Animated or WebP image must be 5 MB or smaller.'
              : 'Compressed image must be 3 MB or smaller.',
        });
        return;
      }

      const detected = detectValidatedImageExt(buffer, extHint);
      if (!detected) {
        res.status(400).json({ error: 'Uploaded file signature does not match a valid image.' });
        return;
      }

      const saved = await persistValidatedAsset(buffer, detected.ext, detected.mimeType, 'image');
      if (!saved) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }
      res.json({
        url: saved.url,
        bytes: buffer.length,
        sizeBytes: buffer.length,
        storageProvider: saved.storageProvider,
      });
      return;
    }

    const maxBytes = mediaKind === 'video' ? 15 * 1024 * 1024 : 2 * 1024 * 1024;
    if (buffer.length < 64 || buffer.length > maxBytes) {
      res.status(400).json({
        error:
          mediaKind === 'video'
            ? 'Video must be between 64 bytes and 15 MB.'
            : 'Voice note must be between 64 bytes and 2 MB.',
      });
      return;
    }

    const mimeByHint = rawExt ? UPLOAD_MIME_BY_EXT[rawExt] : '';
    const effectiveMime =
      declaredMime && declaredMime !== 'application/octet-stream'
        ? declaredMime
        : mimeByHint || (mediaKind === 'video' ? 'video/mp4' : 'audio/webm');

    if (
      (mediaKind === 'video' && !effectiveMime.startsWith('video/')) ||
      (mediaKind === 'audio' && !effectiveMime.startsWith('audio/'))
    ) {
      res.status(400).json({
        error: `Uploaded file MIME (${effectiveMime}) does not match ${mediaKind}.`,
      });
      return;
    }

    const ext = detectValidatedMediaExt(buffer, effectiveMime);
    if (!ext) {
      res.status(400).json({
        error: 'Unsupported video or audio format. Use MP4, WebM, MOV, or 3GP.',
      });
      return;
    }

    const saved = await persistValidatedAsset(buffer, ext, effectiveMime, mediaKind);
    if (!saved) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    res.json({
      url: saved.url,
      mediaType: mediaKind,
      bytes: buffer.length,
      sizeBytes: buffer.length,
      storageProvider: saved.storageProvider,
    });
  });

  app.post('/api/uploads/image', imageUploadLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:image\/(webp|jpeg|jpg|png|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, WebP, or GIF images are supported.' });
      return;
    }
    const rawExt = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    const maxBytes = rawExt === 'gif' || rawExt === 'webp' ? 5 * 1024 * 1024 : 2 * 1024 * 1024;
    if (buffer.length < 32 || buffer.length > maxBytes) {
      res.status(400).json({
        error:
          rawExt === 'gif' || rawExt === 'webp'
            ? 'Animated or WebP image must be between 32 bytes and 5 MB.'
            : 'Compressed image must be between 32 bytes and 2 MB.',
      });
      return;
    }

    const detected = detectValidatedImageExt(buffer, rawExt);
    if (!detected) {
      res.status(400).json({ error: 'Uploaded file signature does not match a valid image.' });
      return;
    }

    const saved = await persistValidatedAsset(buffer, detected.ext, detected.mimeType, 'image');
    if (!saved) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    res.json({ url: saved.url, bytes: buffer.length, storageProvider: saved.storageProvider });
  });

  app.post('/api/uploads/media', mediaUploadLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const requestedKind =
      req.body?.kind === 'audio' ? 'audio' : req.body?.kind === 'video' ? 'video' : null;
    const match =
      /^data:(video\/(mp4|webm|quicktime|3gpp|3gpp2|x-m4v)|audio\/(webm|ogg|mpeg|mp3|mp4|x-m4a|m4a|wav|wave|x-wav))(?:;[a-zA-Z0-9.=,_+-]+)*;base64,([A-Za-z0-9+/=]+)$/i.exec(
        dataUrl
      );
    if (!match) {
      res.status(400).json({
        error: 'Supported media formats: MP4/WebM/MOV/3GP video or WebM/OGG/MP3/M4A/WAV voice audio.',
      });
      return;
    }

    const mimeType = normalizeDeclaredMediaMime(match[1]);
    const isVideo = mimeType.startsWith('video/');
    const mediaType: 'video' | 'audio' = requestedKind ?? (isVideo ? 'video' : 'audio');
    if (
      requestedKind &&
      ((requestedKind === 'video' && !isVideo) || (requestedKind === 'audio' && isVideo))
    ) {
      res
        .status(400)
        .json({ error: `Uploaded file MIME (${mimeType}) does not match ${requestedKind}.` });
      return;
    }

    const buffer = Buffer.from(match[4], 'base64');
    const maxBytes = mediaType === 'video' ? 6 * 1024 * 1024 : 2 * 1024 * 1024;
    if (buffer.length < 64 || buffer.length > maxBytes) {
      res.status(400).json({
        error:
          mediaType === 'video'
            ? 'Listing walkaround video must be between 64 bytes and 6 MB.'
            : 'Voice note must be between 64 bytes and 2 MB.',
      });
      return;
    }

    const ext = detectValidatedMediaExt(buffer, mimeType);
    if (!ext) {
      res.status(400).json({ error: 'Uploaded media file signature does not match declared format.' });
      return;
    }

    const saved = await persistValidatedAsset(buffer, ext, mimeType, mediaType);
    if (!saved) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    res.json({
      url: saved.url,
      mediaType,
      sizeBytes: buffer.length,
      storageProvider: saved.storageProvider,
    });
  });
}

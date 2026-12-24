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

export function registerUploadRoutes(app: Express): void {
  const presignLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 60,
    keyPrefix: 'uploads_presign',
  });
  const imageUploadLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 30,
    keyPrefix: 'uploads_image',
  });
  const mediaUploadLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 15,
    keyPrefix: 'uploads_media',
  });

  app.get('/uploads/:fileName', (req: Request, res: Response) => {
    const rawName = typeof req.params.fileName === 'string' ? req.params.fileName : '';
    const match = /^[a-f0-9]{24}\.(webp|jpg|png|gif|mp4|webm|ogg|mp3|m4a|wav)$/.exec(rawName);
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
    const allowedExts = new Set(['webp', 'jpg', 'png', 'gif', 'mp4', 'webm', 'ogg', 'mp3', 'm4a', 'wav']);
    if (!allowedExts.has(rawExt)) {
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

    const isPng = buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isWebp =
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    const gifHdr = buffer.subarray(0, 6).toString('ascii');
    const isGif = gifHdr === 'GIF87a' || gifHdr === 'GIF89a';

    let ext: 'png' | 'jpg' | 'webp' | 'gif' | null = null;
    if (isWebp && rawExt === 'webp') ext = 'webp';
    else if (isJpeg && (rawExt === 'jpeg' || rawExt === 'jpg')) ext = 'jpg';
    else if (isPng && rawExt === 'png') ext = 'png';
    else if (isGif && rawExt === 'gif') ext = 'gif';

    if (!ext) {
      res.status(400).json({ error: 'Uploaded file signature does not match a valid image.' });
      return;
    }

    const mimeByExt: Record<'png' | 'jpg' | 'webp' | 'gif', string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
    };
    const fileName = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
    const cloudResult = await tryCloudStorageUpload(buffer, fileName, mimeByExt[ext], 'image');
    if (cloudResult) {
      res.json({
        url: cloudResult.url,
        bytes: buffer.length,
        storageProvider: cloudResult.storageProvider,
      });
      return;
    }

    const destPath = path.resolve(UPLOADS_DIR, fileName);
    if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    res.json({ url: `/uploads/${fileName}`, bytes: buffer.length, storageProvider: 'local' });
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
      /^data:(video\/(mp4|webm)|audio\/(webm|ogg|mpeg|mp3|mp4|x-m4a|m4a|wav|wave|x-wav))(?:;[a-zA-Z0-9.=,_+-]+)*;base64,([A-Za-z0-9+/=]+)$/i.exec(
        dataUrl
      );
    if (!match) {
      res.status(400).json({
        error: 'Supported media formats: MP4/WebM video or WebM/OGG/MP3/M4A/WAV voice audio.',
      });
      return;
    }

    const rawMime = match[1].toLowerCase();
    const mimeType =
      rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a'
        ? 'audio/mp4'
        : rawMime === 'audio/x-wav' || rawMime === 'audio/wave'
        ? 'audio/wav'
        : rawMime;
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

    const isWebm = buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    const isFtyp = buffer.subarray(4, 8).toString('ascii') === 'ftyp';
    const isOgg = buffer.subarray(0, 4).toString('ascii') === 'OggS';
    const isWav =
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WAVE';
    const isMp3 =
      buffer.subarray(0, 3).toString('ascii') === 'ID3' ||
      (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);

    let ext: 'mp4' | 'webm' | 'ogg' | 'mp3' | 'm4a' | 'wav' | null = null;
    if (mimeType === 'video/mp4' && isFtyp) ext = 'mp4';
    else if ((mimeType === 'video/webm' || mimeType === 'audio/webm') && isWebm) ext = 'webm';
    else if (mimeType === 'audio/ogg' && isOgg) ext = 'ogg';
    else if (mimeType === 'audio/wav' && isWav) ext = 'wav';
    else if (mimeType === 'audio/mp4' && isFtyp) ext = 'm4a';
    else if ((mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') && isMp3) ext = 'mp3';

    if (!ext) {
      res.status(400).json({ error: 'Uploaded media file signature does not match declared format.' });
      return;
    }

    const fileName = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
    const cloudResult = await tryCloudStorageUpload(buffer, fileName, mimeType, mediaType);
    if (cloudResult) {
      res.json({
        url: cloudResult.url,
        mediaType,
        sizeBytes: buffer.length,
        storageProvider: cloudResult.storageProvider,
      });
      return;
    }

    const destPath = path.resolve(UPLOADS_DIR, fileName);
    if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    res.json({
      url: `/uploads/${fileName}`,
      mediaType,
      sizeBytes: buffer.length,
      storageProvider: 'local',
    });
  });
}

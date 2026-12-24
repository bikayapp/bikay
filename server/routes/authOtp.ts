import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { OTP_SIGNING_KEY } from '../config/constants.ts';
import { verifyFirebaseUserFromRequest } from '../lib/firebaseAuth.ts';
import { createRateLimiter } from '../middleware/security.ts';

export function registerAuthOtpRoutes(app: Express): void {
  const otpSendLimiter = createRateLimiter({
    windowMs: 10 * 60_000,
    max: 6,
    keyPrefix: 'otp_send',
  });
  const otpVerifyLimiter = createRateLimiter({
    windowMs: 10 * 60_000,
    max: 10,
    keyPrefix: 'otp_verify',
  });

  // Tracks single-use OTP challenge nonces until expiry to block replay attacks
  const consumedNonces = new Map<string, number>();

  const pruneConsumedNonces = (now: number) => {
    if (consumedNonces.size > 5000) {
      for (const [k, exp] of consumedNonces.entries()) {
        if (exp <= now) consumedNonces.delete(k);
      }
    }
  };

  app.post('/api/auth/send-phone-otp', otpSendLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    if (!/^\+?[0-9\s\-()]{7,20}$/.test(phone)) {
      res.status(400).json({ error: 'Enter a valid mobile number with country code (e.g. +92 300 1234567).' });
      return;
    }

    const code = String(crypto.randomInt(100000, 999999));
    const jti = crypto.randomBytes(12).toString('hex');
    const expiresAt = Date.now() + 10 * 60 * 1000;
    const payload = `${auth.uid}|${phone}|${code}|${jti}|${expiresAt}`;
    const sig = crypto.createHmac('sha256', OTP_SIGNING_KEY).update(payload).digest('hex');
    const challengeToken = Buffer.from(
      JSON.stringify({ uid: auth.uid, phone, jti, expiresAt, sig })
    ).toString('base64url');

    const hasExternalSms = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
    res.json({
      challengeToken,
      expiresAt,
      deliveryMode: hasExternalSms ? 'sms' : 'in_app_demo',
      ...(!hasExternalSms ? { previewCode: code } : {}),
      message: '6-digit verification code generated.',
    });
  });

  app.post('/api/auth/verify-phone-otp', otpVerifyLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const challengeToken = typeof req.body?.challengeToken === 'string' ? req.body.challengeToken : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!challengeToken || !/^[0-9]{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter the 6-digit verification code.' });
      return;
    }

    const now = Date.now();
    pruneConsumedNonces(now);

    try {
      const parsed = JSON.parse(Buffer.from(challengeToken, 'base64url').toString('utf8')) as {
        uid?: string;
        phone?: string;
        jti?: string;
        expiresAt?: number;
        sig?: string;
      };
      if (
        !parsed.uid ||
        parsed.uid !== auth.uid ||
        !parsed.phone ||
        !parsed.jti ||
        !parsed.expiresAt ||
        !parsed.sig ||
        now > parsed.expiresAt
      ) {
        res.status(400).json({ error: 'Verification code expired or belongs to another session.' });
        return;
      }

      if (consumedNonces.has(parsed.jti)) {
        res.status(400).json({ error: 'Verification code already used. Request a fresh code.' });
        return;
      }

      const expectedSig = crypto
        .createHmac('sha256', OTP_SIGNING_KEY)
        .update(`${parsed.uid}|${parsed.phone}|${code}|${parsed.jti}|${parsed.expiresAt}`)
        .digest('hex');
      const sigBuf = Buffer.from(parsed.sig, 'hex');
      const expectedBuf = Buffer.from(expectedSig, 'hex');
      if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        res.status(400).json({ error: 'Incorrect verification code.' });
        return;
      }

      consumedNonces.set(parsed.jti, parsed.expiresAt);
      res.json({ verified: true, phone: parsed.phone });
    } catch {
      res.status(400).json({ error: 'Invalid OTP challenge token.' });
    }
  });
}

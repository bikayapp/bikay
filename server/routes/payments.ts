import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { VALID_CURRENCIES, VALID_PAYMENT_METHODS } from '../config/constants.ts';
import { verifyFirebaseUserFromRequest } from '../lib/firebaseAuth.ts';
import { createRateLimiter } from '../middleware/security.ts';

export function registerPaymentRoutes(app: Express): void {
  const paymentLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 20,
    keyPrefix: 'payment_intents',
  });

  app.post('/api/payments/create-intent', paymentLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const listingId = typeof req.body?.listingId === 'string' ? req.body.listingId.trim() : '';
    const price = Number(req.body?.price);
    const currency = typeof req.body?.currency === 'string' ? req.body.currency.trim().toUpperCase() : 'USD';
    const paymentMethod =
      typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod.trim() : 'card_escrow';

    if (!listingId || !/^[a-zA-Z0-9_-]{1,128}$/.test(listingId)) {
      res.status(400).json({ error: 'Invalid listing identifier.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > 1000000000) {
      res.status(400).json({ error: 'Invalid item price.' });
      return;
    }
    if (!VALID_CURRENCIES.has(currency)) {
      res.status(400).json({ error: 'Unsupported currency code.' });
      return;
    }
    if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
      res.status(400).json({ error: 'Unsupported payment method.' });
      return;
    }

    const feeRate = paymentMethod === 'cod_verified' ? 0.01 : 0.025;
    const decimals = currency === 'JPY' ? 0 : 2;
    const factor = Math.pow(10, decimals);
    const protectionFee = Math.round(price * feeRate * factor) / factor;
    const totalAmount = Math.round((price + protectionFee) * factor) / factor;

    const intentId = `pay_${crypto.randomBytes(8).toString('hex')}`;
    const verificationCode = crypto.randomBytes(3).toString('hex').toUpperCase();

    res.json({
      intentId,
      amount: price,
      protectionFee,
      totalAmount,
      currency,
      paymentMethod,
      verificationCode,
      escrowTerms:
        paymentMethod === 'cod_verified'
          ? 'Verify the item in person and share your 6-character code to finalize.'
          : 'Funds are securely held in Bikay Escrow until you inspect and confirm handover.',
    });
  });

  app.post('/api/payments/create-checkout-intent', paymentLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const itemType = req.body?.itemType === 'plan' ? 'plan' : 'boost';
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim().slice(0, 40) : '';
    const amountUsd = Number(req.body?.amountUsd);
    if (!itemId || !Number.isFinite(amountUsd) || amountUsd < 0 || amountUsd > 100000) {
      res.status(400).json({ error: 'Invalid checkout item or amount.' });
      return;
    }
    const checkoutId = `chk_${crypto.randomBytes(8).toString('hex')}`;
    const reference = crypto.randomBytes(4).toString('hex').toUpperCase();
    res.json({
      checkoutId,
      itemType,
      itemId,
      amountUsd,
      reference,
      status: 'confirmed',
    });
  });
}

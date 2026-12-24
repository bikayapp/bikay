import type { Express, Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { ALLOWED_CATEGORIES } from '../config/constants.ts';
import { verifyFirebaseUserFromRequest } from '../lib/firebaseAuth.ts';
import { createRateLimiter } from '../middleware/security.ts';
import { checkLegalCompliance } from '../../src/lib/legalCompliance.ts';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildDeterministicSearchAssist(rawQuery: string, countryCode: string) {
  const typoDict: Record<string, string> = {
    ifone: 'iPhone',
    iphonee: 'iPhone',
    iphon: 'iPhone',
    iphne: 'iPhone',
    samsng: 'Samsung',
    samung: 'Samsung',
    xiami: 'Xiaomi',
    xaomi: 'Xiaomi',
    redme: 'Redmi',
    infnx: 'Infinix',
    infinx: 'Infinix',
    tekno: 'Tecno',
    yadia: 'Yadea',
    yadaa: 'Yadea',
    jolt: 'Jolta',
    scoty: 'Scooty',
    scoti: 'Scooty',
    skoty: 'Scooty',
    scoter: 'Scooter',
    motercycle: 'Motorcycle',
    motorcyle: 'Motorcycle',
    moterbike: 'Motorbike',
    hnda: 'Honda',
    hodna: 'Honda',
    yamha: 'Yamaha',
    suzki: 'Suzuki',
    toyta: 'Toyota',
    corola: 'Corolla',
    civc: 'Civic',
    hyndai: 'Hyundai',
    soler: 'Solar',
    solor: 'Solar',
    inverx: 'Inverex',
    lapotp: 'Laptop',
    macbok: 'MacBook',
    apartmnt: 'Apartment',
    furnitur: 'Furniture',
    fridg: 'Fridge',
    trctor: 'Tractor',
  };
  const words = rawQuery.trim().split(/\s+/);
  let changed = false;
  const correctedWords = words.map((w) => {
    const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (typoDict[clean]) {
      changed = true;
      return typoDict[clean];
    }
    return w;
  });
  const correctedQuery = correctedWords.join(' ');
  const low = correctedQuery.toLowerCase();

  const budgetMatch = low.match(/(?:under|below|max|upto|<)\s*([\d.,]+)\s*(k|lac|lakh|cr|m)?/i);
  let maxPriceHint: number | null = null;
  if (budgetMatch) {
    const num = Number(budgetMatch[1].replace(/,/g, ''));
    const unit = (budgetMatch[2] || '').toLowerCase();
    if (Number.isFinite(num) && num > 0) {
      maxPriceHint =
        unit === 'k'
          ? Math.round(num * 1000)
          : unit === 'lac' || unit === 'lakh'
          ? Math.round(num * 100000)
          : unit === 'cr'
          ? Math.round(num * 10000000)
          : unit === 'm'
          ? Math.round(num * 1000000)
          : Math.round(num);
    }
  }

  let inferredCategory = 'All';
  if (/\b(yadea|jolta|evee|vlektra|ola|ather|ev|electric|scooty)\b/i.test(low)) {
    inferredCategory = 'Electric Vehicles';
  } else if (/\b(cd\s?70|cg\s?125|ybr|motorcycle|motorbike|bike|activa|splendor|pulsar)\b/i.test(low)) {
    inferredCategory = 'Motorcycles & Scooters';
  } else if (/\b(corolla|civic|alto|cultus|car|sedan|hatchback|yaris|swift)\b/i.test(low)) {
    inferredCategory = 'Cars & Sedans';
  } else if (/\b(fortuner|hilux|revo|sportage|suv|4x4|land cruiser|haval)\b/i.test(low)) {
    inferredCategory = 'SUVs & Trucks';
  } else if (/\b(iphone|samsung|galaxy|infinix|tecno|xiaomi|redmi|pixel|mobile|phone|ipad)\b/i.test(low)) {
    inferredCategory = 'Mobile Phones & Tablets';
  } else if (/\b(laptop|macbook|pc|gaming|ps5|xbox|rtx)\b/i.test(low)) {
    inferredCategory = 'Computers & Gaming';
  } else if (/\b(solar|inverex|longi|jinko|panel|lithium)\b/i.test(low)) {
    inferredCategory = 'Agriculture & Solar';
  } else if (/\b(fridge|ac|inverter|dawlance|haier|washer|microwave)\b/i.test(low)) {
    inferredCategory = 'Appliances';
  } else if (/\b(house|villa|marla|kanal|bahria|dha)\b/i.test(low)) {
    inferredCategory = 'Houses & Villas';
  } else if (/\b(flat|apartment|bhk|studio)\b/i.test(low)) {
    inferredCategory = 'Apartments & Flats';
  } else if (/\b(plot|land|file)\b/i.test(low)) {
    inferredCategory = 'Land & Plots';
  }

  const baseTerm =
    correctedQuery
      .replace(/\b(?:under|below|max|upto|up\s+to)\s+[\d.,]+\s*(?:k|lac|lakh|cr|crore|m)?\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim() || correctedQuery;

  const regionalSuffix = countryCode.toUpperCase() === 'PK' ? 'PTA / Verified' : 'Verified';
  const autocompleteSuggestions = Array.from(
    new Set([
      baseTerm,
      `${baseTerm} 1st Owner`,
      `${baseTerm} Mint Condition`,
      `${baseTerm} ${regionalSuffix}`,
      inferredCategory !== 'All' ? `${inferredCategory} ${baseTerm}` : `${baseTerm} Best Price`,
    ])
  )
    .filter((s) => s.trim().length > 1)
    .slice(0, 5);

  const keywords = Array.from(
    new Set(
      correctedWords
        .map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''))
        .filter((w) => w.length >= 2 && !['under', 'below', 'max', 'upto', 'near', 'with'].includes(w))
    )
  ).slice(0, 6);

  return {
    correctedQuery,
    didYouMean: changed && correctedQuery.toLowerCase() !== rawQuery.trim().toLowerCase(),
    autocompleteSuggestions,
    inferredCategory,
    maxPriceHint,
    keywords,
  };
}

export function registerAiRoutes(app: Express): void {
  const searchAssistLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 45,
    keyPrefix: 'ai_search_assist',
  });
  const verifyListingLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 12,
    keyPrefix: 'ai_verify_listing',
  });
  const spamCheckLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 30,
    keyPrefix: 'spam_check',
  });

  app.post('/api/ai/search-assist', searchAssistLimiter, async (req: Request, res: Response) => {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const countryCode = typeof req.body?.countryCode === 'string' ? req.body.countryCode.slice(0, 8) : 'GLOBAL';
    const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 8) : 'en';

    if (!rawQuery || rawQuery.length < 2 || rawQuery.length > 200) {
      res.status(400).json({ error: 'Query must be between 2 and 200 characters.' });
      return;
    }

    const fallbackResult = buildDeterministicSearchAssist(rawQuery, countryCode);

    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.json(fallbackResult);
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze this local classifieds marketplace search query: "${rawQuery}".
User region: ${countryCode}, preferred language code: ${language}.
Available categories: ${ALLOWED_CATEGORIES.join(', ')}.
Tasks:
1. Auto-correct spelling/brand/model typos if any exist (keep original intent).
2. Provide 4 to 5 concise, high-intent autocomplete search suggestions for used local goods.
3. Infer the single best matching category from the available categories, or "All" if ambiguous.
4. Extract a numeric maxPriceHint if the user specified a budget (e.g. "under 500"), otherwise null.
5. Extract 3 to 5 semantic keywords or synonyms to improve local classifieds matching.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              correctedQuery: { type: Type.STRING },
              didYouMean: { type: Type.BOOLEAN },
              autocompleteSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              inferredCategory: { type: Type.STRING },
              maxPriceHint: { type: Type.NUMBER, nullable: true },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'correctedQuery',
              'didYouMean',
              'autocompleteSuggestions',
              'inferredCategory',
              'keywords',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        correctedQuery:
          typeof parsed.correctedQuery === 'string' ? parsed.correctedQuery : fallbackResult.correctedQuery,
        didYouMean:
          typeof parsed.didYouMean === 'boolean' ? parsed.didYouMean : fallbackResult.didYouMean,
        autocompleteSuggestions:
          Array.isArray(parsed.autocompleteSuggestions) && parsed.autocompleteSuggestions.length > 0
            ? parsed.autocompleteSuggestions.slice(0, 5)
            : fallbackResult.autocompleteSuggestions,
        inferredCategory:
          typeof parsed.inferredCategory === 'string' &&
          (ALLOWED_CATEGORIES.includes(parsed.inferredCategory) || parsed.inferredCategory === 'All')
            ? parsed.inferredCategory
            : fallbackResult.inferredCategory,
        maxPriceHint:
          typeof parsed.maxPriceHint === 'number' && Number.isFinite(parsed.maxPriceHint)
            ? parsed.maxPriceHint
            : fallbackResult.maxPriceHint,
        keywords:
          Array.isArray(parsed.keywords) && parsed.keywords.length > 0
            ? parsed.keywords.slice(0, 6)
            : fallbackResult.keywords,
      });
    } catch {
      res.json(fallbackResult);
    }
  });

  app.post('/api/ai/verify-listing', verifyListingLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 1200) : '';
      const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 50) : '';
      const condition = typeof req.body?.condition === 'string' ? req.body.condition.trim().slice(0, 40) : '';
      const price = Number(req.body?.price);
      const currency = typeof req.body?.currency === 'string' ? req.body.currency.trim().slice(0, 6) : 'USD';

      if (
        !title ||
        title.length < 4 ||
        !description ||
        description.length < 10 ||
        !Number.isFinite(price) ||
        price <= 0
      ) {
        res.status(400).json({ error: 'Valid title, description, and positive price are required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'AI verification requires GEMINI_API_KEY in Secrets.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Evaluate this classified listing submission for Bikay marketplace pre-verification:
Title: ${title}
Category: ${category}
Condition: ${condition}
Price: ${price} ${currency}
Description: ${description}

Verify it does not advertise prohibited/illegal items, scams, or external off-platform phishing. Generate a concise 1-sentence buyer quality summary, up to 6 SEO search keywords, a clarityScore (0-100), and a concise moderation note for the admin reviewer.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              policyPassed: { type: Type.BOOLEAN },
              clarityScore: { type: Type.INTEGER },
              qualitySummary: { type: Type.STRING },
              seoKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              moderationNotes: { type: Type.STRING },
            },
            required: ['policyPassed', 'clarityScore', 'qualitySummary', 'seoKeywords', 'moderationNotes'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        policyPassed: Boolean(parsed.policyPassed),
        clarityScore: Math.min(100, Math.max(0, Number(parsed.clarityScore) || 85)),
        qualitySummary:
          typeof parsed.qualitySummary === 'string'
            ? parsed.qualitySummary.slice(0, 220)
            : 'Listing details reviewed for clarity and marketplace standards.',
        seoKeywords: Array.isArray(parsed.seoKeywords)
          ? parsed.seoKeywords.map((k: unknown) => String(k).slice(0, 30)).slice(0, 6)
          : [],
        moderationNotes:
          typeof parsed.moderationNotes === 'string'
            ? parsed.moderationNotes.slice(0, 280)
            : 'Ready for admin verification.',
      });
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Failed to verify listing with AI.',
      });
    }
  });

  app.post('/api/listings/check-spam', spamCheckLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseUserFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim().toLowerCase() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().toLowerCase() : '';
    const existingTitles = Array.isArray(req.body?.existingTitles)
      ? req.body.existingTitles.slice(0, 40).map((t: unknown) => String(t).trim().toLowerCase())
      : [];

    const riskFlags: string[] = [];
    const legalCheck = checkLegalCompliance({
      title,
      description,
      countryCode: typeof req.body?.countryCode === 'string' ? req.body.countryCode : undefined,
    });
    if (!legalCheck.allowed) {
      riskFlags.push(...legalCheck.reasons);
    }

    const titleWords = new Set(title.split(/\s+/).filter((w: string) => w.length > 2));
    for (const prev of existingTitles) {
      if (!prev) continue;
      if (prev === title) {
        riskFlags.push('Matches an existing active listing title on your account');
        break;
      }
      const prevWords = new Set(prev.split(/\s+/).filter((w: string) => w.length > 2));
      if (titleWords.size >= 3 && prevWords.size >= 3) {
        let overlap = 0;
        titleWords.forEach((w) => {
          if (prevWords.has(w)) overlap += 1;
        });
        const jaccard = overlap / (titleWords.size + prevWords.size - overlap);
        if (jaccard >= 0.85) {
          riskFlags.push('Very similar to another listing you already posted');
          break;
        }
      }
    }

    res.json({
      allowed: riskFlags.length === 0,
      riskFlags,
      suggestion:
        riskFlags.length > 0
          ? 'Refine your title or remove prohibited payment wording to avoid moderation hold.'
          : 'Clean listing check passed.',
    });
  });
}

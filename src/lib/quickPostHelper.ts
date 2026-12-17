import { CATEGORY_CATALOG } from '../data/categories';
import { convertCurrency } from '../data/localization';
import type {
  CurrencyCode,
  ListingCategory,
  ListingCondition,
  ListingMode,
  MarketplaceVertical,
} from '../types/marketplace';

export interface QuickPostTemplate {
  id: string;
  label: string;
  vertical: MarketplaceVertical;
  category: ListingCategory;
  subcategory: string;
  listingMode?: ListingMode;
  condition: ListingCondition;
  titleHint: string;
}

export const QUICK_POST_TEMPLATES: QuickPostTemplate[] = [
  {
    id: 'phone',
    label: 'Phone / Tablet',
    vertical: 'products',
    category: 'Mobile Phones & Tablets',
    subcategory: 'Smartphones (iPhone / Android)',
    condition: 'Like New',
    titleHint: 'e.g. iPhone 15 Pro 256GB · Mint Condition',
  },
  {
    id: 'car',
    label: 'Car / Sedan',
    vertical: 'auto',
    category: 'Cars & Sedans',
    subcategory: 'Compact & Midsize Sedan',
    condition: 'Good',
    titleHint: 'e.g. 2022 Honda Civic · First Owner',
  },
  {
    id: 'bike',
    label: 'Motorcycle',
    vertical: 'auto',
    category: 'Motorcycles & Scooters',
    subcategory: '70cc–125cc Commuter Motorcycle',
    condition: 'Good',
    titleHint: 'e.g. 2024 Honda CG 125 · Low Mileage',
  },
  {
    id: 'home',
    label: 'House / Flat',
    vertical: 'real_estate',
    category: 'Houses & Villas',
    subcategory: '7–10 Marla Family House',
    listingMode: 'classified_ad',
    condition: 'New',
    titleHint: 'e.g. 10 Marla Corner House · Ready to Move',
  },
  {
    id: 'room',
    label: 'Room / Rent',
    vertical: 'real_estate',
    category: 'Rooms & Rentals',
    subcategory: 'Private Room',
    listingMode: 'classified_ad',
    condition: 'Good',
    titleHint: 'e.g. Furnished Master Room Near Main Road',
  },
  {
    id: 'laptop',
    label: 'Laptop / Tech',
    vertical: 'products',
    category: 'Computers & Gaming',
    subcategory: 'Laptops & Ultrabooks',
    condition: 'Like New',
    titleHint: 'e.g. MacBook Air M2 16GB/512GB · Box Pack',
  },
  {
    id: 'furniture',
    label: 'Home & Sofa',
    vertical: 'products',
    category: 'Home & Living',
    subcategory: 'Sofas & Living Room',
    condition: 'Good',
    titleHint: 'e.g. 7-Seater Solid Wood Sofa Set',
  },
  {
    id: 'fashion',
    label: 'Fashion / Watch',
    vertical: 'products',
    category: 'Fashion',
    subcategory: 'Watches & Fine Jewelry',
    condition: 'New',
    titleHint: 'e.g. Brand New Chronograph Watch with Box',
  },
  {
    id: 'solar',
    label: 'Solar & AC',
    vertical: 'products',
    category: 'Agriculture & Solar',
    subcategory: 'Solar Panels & Complete Systems',
    condition: 'New',
    titleHint: 'e.g. 585W N-Type Solar Panel + Hybrid Inverter',
  },
  {
    id: 'job_service',
    label: 'Job / Service',
    vertical: 'products',
    category: 'Services & Repairs',
    subcategory: 'AC, Fridge & Appliance Repair',
    condition: 'New',
    titleHint: 'e.g. Certified AC Installation & Home Repair',
  },
];

const KEYWORD_RULES: {
  pattern: RegExp;
  vertical: MarketplaceVertical;
  category: ListingCategory;
  subcategory: string;
}[] = [
  {
    pattern: /\b(iphone|samsung|galaxy|pixel|xiaomi|redmi|oppo|vivo|realme|oneplus|ipad|tablet|airpods|smartwatch|phone|mobile)\b/i,
    vertical: 'products',
    category: 'Mobile Phones & Tablets',
    subcategory: 'Smartphones (iPhone / Android)',
  },
  {
    pattern: /\b(macbook|laptop|thinkpad|dell|hp|lenovo|asus|ps5|playstation|xbox|nintendo|gpu|rtx|pc|computer|monitor|router|ssd)\b/i,
    vertical: 'products',
    category: 'Computers & Gaming',
    subcategory: 'Laptops & Ultrabooks',
  },
  {
    pattern: /\b(civic|corolla|alto|cultus|wagonr|city|yaris|camry|accord|bmw|mercedes|audi|sedan|hatchback|car|vitz|prius|swift)\b/i,
    vertical: 'auto',
    category: 'Cars & Sedans',
    subcategory: 'Compact & Midsize Sedan',
  },
  {
    pattern: /\b(hilux|revo|fortuner|prado|land\s*cruiser|sportage|tucson|suv|4x4|pickup|truck|hiace|bolan)\b/i,
    vertical: 'auto',
    category: 'SUVs & Trucks',
    subcategory: 'Compact SUV & Crossover',
  },
  {
    pattern: /\b(ev\s*scoot|scooty|yadea|jolta|evee|vlektra|metro\s*(t9|m6|e8s)|ola\s*s1|ather\s*450|iqube|chetak|niu\s*nqi|polytron\s*fox|vinfast\s*evo|electric\s*(car|suv|scooter|bike)|byd|tesla|deepal|honri|hybrid\s*car)\b/i,
    vertical: 'auto',
    category: 'Electric Vehicles',
    subcategory: 'Electric Scooter & E-Moto',
  },
  {
    pattern: /\b(cg\s*125|cd\s*70|pridor|ybr|yb\s*125|gd\s*110|gs\s*150|united\s*(70|100|125)|road\s*prince|super\s*power|activa|splendor|pulsar|royal\s*enfield|vario|nmax|aerox|bike|motorcycle|scooter|vespa|kawasaki|yamaha|125cc|70cc)\b/i,
    vertical: 'auto',
    category: 'Motorcycles & Scooters',
    subcategory: '70cc–125cc Commuter Motorcycle',
  },
  {
    pattern: /\b(tractor|harvester|thresher|massey|millat|al-ghazi|fiat\s*(480|640|tractor))\b/i,
    vertical: 'auto',
    category: 'Tractors & Farm Machinery',
    subcategory: 'Agricultural Tractors',
  },
  {
    pattern: /\b(tire|tyre|alloy\s*rim|headlight|dashcam|helmet|auto\s*part|bumper)\b/i,
    vertical: 'auto',
    category: 'Auto Parts',
    subcategory: 'Tires, Alloy Wheels & Rims',
  },
  {
    pattern: /\b(flat|apartment|bhk|penthouse|studio\s*apt|duplex)\b/i,
    vertical: 'real_estate',
    category: 'Apartments & Flats',
    subcategory: '2-Bed / 2 BHK Flat',
  },
  {
    pattern: /\b(house|villa|bungalow|marla|kanal|home\s*for\s*sale|portion|townhouse|farmhouse)\b/i,
    vertical: 'real_estate',
    category: 'Houses & Villas',
    subcategory: '7–10 Marla Family House',
  },
  {
    pattern: /\b(plot|land|file|corner\s*plot|residential\s*plot|commercial\s*plot)\b/i,
    vertical: 'real_estate',
    category: 'Land & Plots',
    subcategory: 'Residential Plot (3–10 Marla)',
  },
  {
    pattern: /\b(office|shop\s*for|showroom|plaza|co-working)\b/i,
    vertical: 'real_estate',
    category: 'Commercial & Offices',
    subcategory: 'Retail Shop & Showroom',
  },
  {
    pattern: /\b(room|hostel|pg|flatmate|guest\s*house|rent\s*room)\b/i,
    vertical: 'real_estate',
    category: 'Rooms & Rentals',
    subcategory: 'Private Room',
  },
  {
    pattern: /\b(warehouse|godown|cold\s*storage|factory)\b/i,
    vertical: 'real_estate',
    category: 'Warehouses & Industrial',
    subcategory: 'Godown & Logistics Warehouse',
  },
  {
    pattern: /\b(solar|inverter|lithium\s*battery|tube\s*well|seeds|fertilizer)\b/i,
    vertical: 'products',
    category: 'Agriculture & Solar',
    subcategory: 'Solar Panels & Complete Systems',
  },
  {
    pattern: /\b(ac|air\s*conditioner|fridge|refrigerator|freezer|washing\s*machine|microwave|oven|dispenser|geyser)\b/i,
    vertical: 'products',
    category: 'Appliances',
    subcategory: 'Air Conditioners & Air Coolers',
  },
  {
    pattern: /\b(sofa|bed|mattress|wardrobe|dining|chair|desk|table|carpet|rug|lamp|furniture)\b/i,
    vertical: 'products',
    category: 'Home & Living',
    subcategory: 'Sofas & Living Room',
  },
  {
    pattern: /\b(tv|qled|oled|led\s*tv|projector|speaker|printer|ups|cctv|camera)\b/i,
    vertical: 'products',
    category: 'Electronics',
    subcategory: 'Smart TVs & 4K Displays',
  },
  {
    pattern: /\b(dslr|sony\s*a7|canon|nikon|lens|drone|microphone|earbuds|headphone)\b/i,
    vertical: 'products',
    category: 'Cameras & Audio',
    subcategory: 'DSLR & Mirrorless Cameras',
  },
  {
    pattern: /\b(kurta|suit|dress|bridal|sneaker|shoe|watch|seiko|rolex|handbag|bag|sunglasses|jeans|shirt)\b/i,
    vertical: 'products',
    category: 'Fashion',
    subcategory: 'Men Clothing & Kurta / Suits',
  },
  {
    pattern: /\b(perfume|attar|skincare|serum|cream|trimmer|makeup|cosmetic)\b/i,
    vertical: 'products',
    category: 'Health & Beauty',
    subcategory: 'Skincare & Cosmetics',
  },
  {
    pattern: /\b(stroller|pram|crib|baby|toy|lego|diaper|kids)\b/i,
    vertical: 'products',
    category: 'Kids, Baby & Toys',
    subcategory: 'Strollers, Prams & Car Seats',
  },
  {
    pattern: /\b(cricket|football|dumbbell|treadmill|gym|badminton|camping|tent)\b/i,
    vertical: 'products',
    category: 'Sports',
    subcategory: 'Treadmills & Home Gym Machines',
  },
  {
    pattern: /\b(guitar|piano|keyboard|drum|rabab|violin)\b/i,
    vertical: 'products',
    category: 'Musical Instruments',
    subcategory: 'Acoustic & Electric Guitars',
  },
  {
    pattern: /\b(cat|kitten|dog|puppy|bird|parrot|goat|cow|pet|aquarium)\b/i,
    vertical: 'products',
    category: 'Pets & Animals',
    subcategory: 'Cats & Kittens',
  },
  {
    pattern: /\b(job|hiring|vacancy|designer\s*needed|developer\s*needed|driver\s*needed|internship|manager\s*needed)\b/i,
    vertical: 'products',
    category: 'Jobs & Freelance',
    subcategory: 'Sales, Marketing & Retail Staff',
  },
  {
    pattern: /\b(repair|plumber|electrician|carpenter|shifting|movers|tuition|service|cleaning)\b/i,
    vertical: 'products',
    category: 'Services & Repairs',
    subcategory: 'AC, Fridge & Appliance Repair',
  },
  {
    pattern: /\b(drill|generator|welding|paint|tool|toolbox)\b/i,
    vertical: 'products',
    category: 'Tools & Hardware',
    subcategory: 'Power Tools & Welding',
  },
  {
    pattern: /\b(honey|dates|dry\s*fruit|almond|rice|flour|spice|tea|coffee|grocery)\b/i,
    vertical: 'products',
    category: 'Groceries & Fresh Food',
    subcategory: 'Honey, Dry Fruits & Nuts',
  },
];

export interface DetectedClassification {
  vertical: MarketplaceVertical;
  category: ListingCategory;
  subcategory: string;
}

export function detectCategoryFromText(
  text: string,
  allowedVerticals: MarketplaceVertical[]
): DetectedClassification | null {
  const clean = text.trim();
  if (clean.length < 2) return null;

  for (const rule of KEYWORD_RULES) {
    if (!allowedVerticals.includes(rule.vertical)) continue;
    if (rule.pattern.test(clean)) {
      return {
        vertical: rule.vertical,
        category: rule.category,
        subcategory: rule.subcategory,
      };
    }
  }

  // Fallback token check directly against catalog names & subcategories
  const low = clean.toLowerCase();
  for (const meta of CATEGORY_CATALOG) {
    if (!allowedVerticals.includes(meta.vertical)) continue;
    if (meta.category.toLowerCase().includes(low)) {
      return {
        vertical: meta.vertical,
        category: meta.category,
        subcategory: meta.subcategories[0] || '',
      };
    }
    const subMatch = meta.subcategories.find((s) => s.toLowerCase().includes(low));
    if (subMatch) {
      return {
        vertical: meta.vertical,
        category: meta.category,
        subcategory: subMatch,
      };
    }
  }

  return null;
}

export function getSmartPricePresets(
  vertical: MarketplaceVertical,
  currency: CurrencyCode
): number[] {
  const usdAnchors =
    vertical === 'real_estate'
      ? [300, 1000, 25000, 85000]
      : vertical === 'auto'
      ? [800, 3500, 12000, 28000]
      : [20, 75, 250, 800];

  return usdAnchors.map((usd) => {
    const raw = convertCurrency(usd, 'USD', currency);
    if (raw >= 100000) return Math.round(raw / 5000) * 5000;
    if (raw >= 10000) return Math.round(raw / 500) * 500;
    if (raw >= 1000) return Math.round(raw / 100) * 100;
    if (raw >= 100) return Math.round(raw / 10) * 10;
    return Math.max(1, Math.round(raw));
  });
}

export function buildSmartDescription(params: {
  title: string;
  vertical: MarketplaceVertical;
  category: ListingCategory;
  subcategory?: string;
  condition: ListingCondition;
  listingMode: ListingMode;
  codAvailable?: boolean;
  city: string;
  state: string;
  priceType: 'negotiable' | 'fixed-price';
  handoverMode: 'local-meetup' | 'delivery-available';
  listingIntent?: 'For Sale' | 'For Rent';
  bedrooms?: string;
  areaSqFt?: string;
  makeModel?: string;
  modelYear?: string;
  mileageKm?: string;
  fuelType?: string;
}): string {
  const titleText = params.title.trim() || `${params.subcategory || params.category}`;
  const conditionLabel =
    params.condition === 'Like New' ? 'Like New (gently / one-time used)' : params.condition;
  const priceLabel = params.priceType === 'negotiable' ? 'Price is negotiable' : 'Fixed fair price';
  const handoverLabel =
    params.listingMode === 'store_product'
      ? params.codAvailable
        ? 'Store Cash on Delivery (COD) & local pickup available'
        : 'Available for store pickup & protected escrow checkout'
      : params.handoverMode === 'delivery-available'
      ? 'Local meetup & city delivery available'
      : 'Safe local meetup & inspection welcome';

  if (params.vertical === 'real_estate') {
    const specBits = [
      params.listingIntent || 'For Sale',
      params.bedrooms ? `${params.bedrooms} Bedrooms` : '',
      params.areaSqFt ? `${params.areaSqFt} sq.ft` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return `${titleText} located in ${params.city}, ${params.state}.\n• Property Details: ${specBits}\n• Type: ${params.subcategory || params.category}\n• Viewing & Terms: ${priceLabel}. Direct owner/agent viewing available upon request.`;
  }

  if (params.vertical === 'auto') {
    const specBits = [
      params.makeModel?.trim() || '',
      params.modelYear ? `${params.modelYear} Model` : '',
      params.mileageKm ? `${Number(params.mileageKm).toLocaleString()} km driven` : '',
      params.fuelType || '',
    ]
      .filter(Boolean)
      .join(' · ');
    return `${titleText} in ${conditionLabel} condition (${params.city}, ${params.state}).\n• Vehicle Specs: ${specBits || params.subcategory || params.category}\n• Inspection & Handover: ${priceLabel}. ${handoverLabel} with verified documents.`;
  }

  return `${titleText} (${params.subcategory || params.category}) in ${conditionLabel} condition.\n• Location: ${params.city}, ${params.state}\n• Purchase Terms: ${priceLabel}. ${handoverLabel} with Bikay Escrow protection.`;
}

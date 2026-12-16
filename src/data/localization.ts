import type { CurrencyCode, LanguageCode } from '../types/marketplace';

export const CURRENCIES: CurrencyCode[] = [
  'USD', 'EUR', 'GBP', 'PKR', 'INR', 'AED', 'SAR', 'CAD', 'JPY', 'AUD', 'BRL', 'SGD',
  'CHF', 'CNY', 'KRW', 'MXN', 'BDT', 'IDR', 'TRY', 'NGN', 'ZAR', 'MYR', 'PHP', 'THB',
  'VND', 'EGP', 'NPR', 'LKR', 'QAR', 'KWD', 'OMR', 'BHD', 'AFN', 'PLN', 'NZD', 'ARS',
  'COP', 'CLP', 'PEN',
];

const USD_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  INR: 84.5,
  AED: 3.67,
  CAD: 1.38,
  JPY: 151.0,
  AUD: 1.54,
  BRL: 5.75,
  SGD: 1.34,
  CHF: 0.88,
  CNY: 7.25,
  KRW: 1390,
  MXN: 20.2,
  SAR: 3.75,
  PKR: 278,
  BDT: 119.5,
  IDR: 15850,
  TRY: 34.6,
  NGN: 1650,
  ZAR: 18.1,
  MYR: 4.45,
  PHP: 58.2,
  THB: 34.3,
  VND: 25400,
  EGP: 49.5,
  NPR: 135.2,
  LKR: 292.0,
  QAR: 3.64,
  KWD: 0.31,
  OMR: 0.38,
  BHD: 0.38,
  AFN: 68.5,
  PLN: 4.05,
  NZD: 1.69,
  ARS: 1010,
  COP: 4380,
  CLP: 975,
  PEN: 3.77,
};

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode
): number {
  if (from === to) return amount;
  const inUsd = amount / (USD_RATES[from] || 1);
  return inUsd * (USD_RATES[to] || 1);
}

export function formatCurrency(
  amount: number,
  sourceCurrency: CurrencyCode,
  displayCurrency: CurrencyCode
): string {
  const converted = convertCurrency(amount, sourceCurrency, displayCurrency);
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: displayCurrency,
      maximumFractionDigits: 0,
    }).format(Math.round(converted));
  } catch {
    return `${displayCurrency} ${Math.round(converted).toLocaleString()}`;
  }
}

/**
 * Haversine great-circle distance in kilometers between two coordinates.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export const LANGUAGES: { code: LanguageCode; label: string; rtl?: boolean }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'ar', label: 'العربية', rtl: true },
  { code: 'pt', label: 'Português' },
  { code: 'zh', label: '中文 (Chinese)' },
  { code: 'ja', label: '日本語 (Japanese)' },
  { code: 'ko', label: '한국어 (Korean)' },
  { code: 'ru', label: 'Русский' },
  { code: 'it', label: 'Italiano' },
  { code: 'tr', label: 'Türkçe' },
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'ur', label: 'اردو (Urdu)', rtl: true },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'th', label: 'ไทย (Thai)' },
  { code: 'sw', label: 'Kiswahili' },
  { code: 'nl', label: 'Nederlands' },
  { code: 'pl', label: 'Polski' },
  { code: 'uk', label: 'Українська' },
];

export interface UIStrings {
  navExplore: string;
  navMessages: string;
  navActivity: string;
  navProfile: string;
  navModeration: string;
  sellItem: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  searchPlaceholder: string;
  useGps: string;
  verifiedOnly: string;
  allCategories: string;
  noListingsTitle: string;
  noListingsBody: string;
  didYouMean: string;
  escrowProtected: string;
  verifiedSeller: string;
  tabProducts: string;
  tabRealEstate: string;
  tabAuto: string;
}

const EN_BASE: UIStrings = {
  navExplore: 'Explore',
  navMessages: 'Messages',
  navActivity: 'Activity',
  navProfile: 'Profile',
  navModeration: 'Moderation',
  sellItem: 'Sell Item',
  heroTitle: 'Buy, sell & deliver with verified trust.',
  heroSubtitle:
    'Direct classifieds, Cash on Delivery stores, and protected escrow checkout in one place.',
  heroCta: 'Browse Listings',
  searchPlaceholder: 'Search products, homes, cars, bikes...',
  useGps: 'Auto-Detect GPS',
  verifiedOnly: 'Verified Sellers',
  allCategories: 'All',
  noListingsTitle: 'No matching listings in this local area',
  noListingsBody: 'Try choosing another city/village within your home country or clearing filters.',
  didYouMean: 'Did you mean',
  escrowProtected: 'Escrow Protected',
  verifiedSeller: 'Verified Seller',
  tabProducts: 'Products & Goods',
  tabRealEstate: 'Real Estate',
  tabAuto: 'Auto & Vehicles',
};

const TRANSLATION_OVERRIDES: Partial<Record<LanguageCode, Partial<UIStrings>>> = {
  es: {
    navExplore: 'Explorar',
    navMessages: 'Mensajes',
    navActivity: 'Actividad',
    navProfile: 'Perfil',
    navModeration: 'Moderación',
    sellItem: 'Publicar',
    heroTitle: 'Compra y vende con confianza verificada.',
    heroSubtitle:
      'Anuncios directos, tiendas con pago contra entrega y protección en garantía.',
    heroCta: 'Ver anuncios',
    searchPlaceholder: 'Buscar productos, casas, autos...',
    useGps: 'Auto-GPS',
    verifiedOnly: 'Vendedores verificados',
    allCategories: 'Todo',
    didYouMean: 'Quizás quisiste decir',
    verifiedSeller: 'Vendedor verificado',
    tabProducts: 'Productos',
    tabRealEstate: 'Bienes Raíces',
    tabAuto: 'Autos y Vehículos',
  },
  fr: {
    navExplore: 'Explorer',
    navMessages: 'Messages',
    navActivity: 'Activité',
    navProfile: 'Profil',
    navModeration: 'Modération',
    sellItem: 'Publier',
    heroTitle: 'Achetez et vendez en toute confiance.',
    heroSubtitle:
      'Annonces directes, boutiques à paiement à la livraison et paiement sécurisé.',
    heroCta: 'Parcourir les annonces',
    searchPlaceholder: 'Rechercher produits, maisons, voitures...',
    useGps: 'Auto-GPS',
    verifiedOnly: 'Vendeurs vérifiés',
    allCategories: 'Tout',
    didYouMean: 'Vouliez-vous dire',
    verifiedSeller: 'Vendeur vérifié',
    tabProducts: 'Produits',
    tabRealEstate: 'Immobilier',
    tabAuto: 'Auto & Véhicules',
  },
  de: {
    navExplore: 'Entdecken',
    navMessages: 'Nachrichten',
    navActivity: 'Aktivität',
    navProfile: 'Profil',
    navModeration: 'Moderation',
    sellItem: 'Inserieren',
    heroTitle: 'Kaufen & verkaufen mit geprüfter Sicherheit.',
    heroSubtitle:
      'Direkte Kleinanzeigen, Nachnahme-Shops und geschützter Treuhand-Checkout.',
    heroCta: 'Inserate ansehen',
    searchPlaceholder: 'Produkte, Immobilien, Autos suchen...',
    useGps: 'Auto-GPS',
    verifiedOnly: 'Geprüfte Verkäufer',
    allCategories: 'Alle',
    didYouMean: 'Meinten Sie',
    verifiedSeller: 'Geprüfter Verkäufer',
    tabProducts: 'Produkte',
    tabRealEstate: 'Immobilien',
    tabAuto: 'Auto & Fahrzeuge',
  },
  hi: {
    navExplore: 'खोजें',
    navMessages: 'संदेश',
    navActivity: 'गतिविधि',
    navProfile: 'प्रोफ़ाइल',
    navModeration: 'सत्यापन',
    sellItem: 'विज्ञापन डालें',
    heroTitle: 'सत्यापित भरोसे के साथ खरीदें और बेचें।',
    heroSubtitle:
      'सीधे विज्ञापन, कैश ऑन डिलीवरी (COD) स्टोर और सुरक्षित एस्क्रो पेमेंट एक ही जगह।',
    heroCta: 'विज्ञापन देखें',
    searchPlaceholder: 'उत्पाद, घर, जमीन, कार या बाइक खोजें...',
    useGps: 'ऑटो-लोकेशन',
    verifiedOnly: 'सत्यापित विक्रेता',
    allCategories: 'सभी',
    didYouMean: 'क्या आपका मतलब था',
    verifiedSeller: 'सत्यापित विक्रेता',
    tabProducts: 'उत्पाद (Products)',
    tabRealEstate: 'रियल एस्टेट (Real Estate)',
    tabAuto: 'ऑटो और वाहन (Auto)',
  },
  ar: {
    navExplore: 'استكشاف',
    navMessages: 'الرسائل',
    navActivity: 'النشاط',
    navProfile: 'الملف الشخصي',
    navModeration: 'المراجعة',
    sellItem: 'نشر إعلان',
    heroTitle: 'اشترِ وبِع بثقة وحماية موثقة.',
    heroSubtitle:
      'إعلانات مباشرة، متاجر الدفع عند الاستلام، ودفع مضمون في مكان واحد.',
    heroCta: 'تصفح الإعلانات',
    searchPlaceholder: 'ابحث عن منتجات، عقارات، سيارات...',
    useGps: 'تحديد تلقائي',
    verifiedOnly: 'بائعون موثقون',
    allCategories: 'الكل',
    didYouMean: 'هل تقصد',
    verifiedSeller: 'بائع موثق',
    tabProducts: 'المنتجات',
    tabRealEstate: 'العقارات',
    tabAuto: 'السيارات والمركبات',
  },
  pt: {
    navExplore: 'Explorar',
    navMessages: 'Mensagens',
    navActivity: 'Atividade',
    navProfile: 'Perfil',
    sellItem: 'Anunciar',
    tabProducts: 'Produtos',
    tabRealEstate: 'Imóveis',
    tabAuto: 'Autos e Veículos',
  },
  ja: {
    navExplore: '探す',
    navMessages: 'メッセージ',
    navActivity: 'アクティビティ',
    navProfile: 'プロフィール',
    sellItem: '出品する',
    tabProducts: '商品',
    tabRealEstate: '不動産',
    tabAuto: '車・バイク',
  },
  zh: {
    navExplore: '探索',
    navMessages: '消息',
    navActivity: '动态',
    navProfile: '我的',
    sellItem: '发布',
    tabProducts: '商品百货',
    tabRealEstate: '房产地产',
    tabAuto: '汽车交通',
  },
  ur: {
    navExplore: 'تلاش کریں',
    navMessages: 'پیغامات',
    navActivity: 'سرگرمی',
    navProfile: 'پروفائل',
    navModeration: 'منظوری',
    sellItem: 'اشتہار یا پروڈکٹ لگائیں',
    heroTitle: 'تصدیق شدہ اعتماد کے ساتھ خریدیں اور بیچیں۔',
    heroSubtitle:
      'براہِ راست اشتہارات، کیش آن ڈیلیوری (COD) اسٹورز اور محفوظ ادائیگی ایک ہی جگہ پر۔',
    heroCta: 'مارکیٹ دیکھیں',
    searchPlaceholder: 'پروڈکٹس، گھر، گاڑیاں، اسٹورز تلاش کریں...',
    useGps: 'خودکار لوکیشن',
    verifiedOnly: 'تصدیق شدہ فروخت کنندگان',
    allCategories: 'تمام',
    didYouMean: 'کیا آپ کا مطلب تھا',
    escrowProtected: 'محفوظ ادائیگی',
    verifiedSeller: 'تصدیق شدہ',
    tabProducts: 'پروڈکٹس اور اسٹورز',
    tabRealEstate: 'رئیل اسٹیٹ',
    tabAuto: 'گاڑیاں اور موٹر سائیکلیں',
  },
};

export function getUIStrings(lang: LanguageCode): UIStrings {
  return { ...EN_BASE, ...(TRANSLATION_OVERRIDES[lang] || {}) };
}

export const VOICE_SPEECH_LOCALES: Record<LanguageCode, string> = {
  en: 'en-US',
  hi: 'hi-IN',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  ar: 'ar-SA',
  pt: 'pt-BR',
  zh: 'zh-CN',
  ja: 'ja-JP',
  ko: 'ko-KR',
  ru: 'ru-RU',
  it: 'it-IT',
  tr: 'tr-TR',
  id: 'id-ID',
  bn: 'bn-BD',
  ur: 'ur-PK',
  vi: 'vi-VN',
  th: 'th-TH',
  sw: 'sw-KE',
  nl: 'nl-NL',
  pl: 'pl-PL',
  uk: 'uk-UA',
};

/**
 * International locale-aware relative time formatter (e.g. "2 hours ago", "منذ ساعتين", "2 घंटे पहले").
 */
export function formatRelativeTime(
  timestampMs: number | undefined | null,
  lang: LanguageCode = 'en'
): string {
  if (!timestampMs || !Number.isFinite(timestampMs)) return '';
  const diffSec = Math.round((timestampMs - Date.now()) / 1000);
  const absSec = Math.abs(diffSec);
  try {
    const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
    if (absSec < 60) return rtf.format(diffSec, 'second');
    const diffMin = Math.round(diffSec / 60);
    if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute');
    const diffHour = Math.round(diffSec / 3600);
    if (Math.abs(diffHour) < 24) return rtf.format(diffHour, 'hour');
    const diffDay = Math.round(diffSec / 86400);
    if (Math.abs(diffDay) < 30) return rtf.format(diffDay, 'day');
    const diffMonth = Math.round(diffDay / 30);
    return rtf.format(diffMonth, 'month');
  } catch {
    const days = Math.max(0, Math.floor(absSec / 86400));
    return days === 0 ? 'Today' : `${days}d ago`;
  }
}

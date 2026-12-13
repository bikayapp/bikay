import type {
  SiteTemplateId,
  SiteThemeConfig,
  ThemeFontPairing,
  ThemeFontScale,
  ThemeIconChoice,
  ThemeIconPack,
  ThemeIconSlot,
  ThemeRadiusStyle,
} from '../types/marketplace';

export type TemplateStyleGroup = 'signature' | 'minimal_luxury' | 'commerce_pro' | 'mobile_tv';

export interface SiteTemplatePreset {
  id: SiteTemplateId;
  name: string;
  tagline: string;
  bestFor: string;
  styleGroup: TemplateStyleGroup;
  highlights: string[];
  previewHeroImage: string;
  config: Omit<SiteThemeConfig, 'id' | 'active' | 'updatedAt' | 'updatedBy'>;
}

export const DEFAULT_ICON_MAP: Record<ThemeIconSlot, ThemeIconChoice> = {
  explore: 'compass',
  sell: 'plus',
  products: 'package',
  real_estate: 'building',
  auto: 'car',
  messages: 'message_square',
  activity: 'activity',
  profile: 'user',
  support: 'life_buoy',
  search: 'search',
  filters: 'sliders',
  location: 'map_pin',
  cart: 'shopping_bag',
  menu: 'menu',
};

export const SITE_TEMPLATE_PRESETS: SiteTemplatePreset[] = [
  {
    id: 'classic',
    name: 'Bikay Signature',
    tagline: 'Balanced local commerce clarity with deep forest teal and vibrant coral CTAs.',
    bestFor: 'All-around classifieds, verified retail stores & mobile-first neighborhoods',
    styleGroup: 'signature',
    highlights: ['Balanced 60-30-10 color', 'Split Showcase Hero', 'All Devices Adaptive'],
    previewHeroImage: '/src/assets/images/hero_bikay_marketplace_1796405761316.jpg',
    config: {
      templateId: 'classic',
      templateName: 'Bikay Signature',
      brandName: 'Bikay',
      heroImageUrl: '/src/assets/images/hero_bikay_marketplace_1796405761316.jpg',
      showHeroVisual: true,
      primaryColor: '#0D4A47',
      accentColor: '#FF5A36',
      canvasBgLight: '#F6F8F7',
      surfaceBgLight: '#FFFFFF',
      canvasBgDark: '#091110',
      surfaceBgDark: '#121C1B',
      fontPairing: 'outfit_jakarta',
      radiusStyle: 'rounded',
      surfaceStyle: 'hairline',
      heroLayout: 'split_card',
      cardStyle: 'standard',
      gridDensity: 'auto',
      deviceOptimization: 'adaptive_all',
      fontScale: 'standard',
      motionLevel: 'smooth',
      iconPack: 'lucide_clean',
      navMenuStyle: 'clean_text',
      iconTileStyle: 'soft_tint',
      showCategoryIconBar: true,
      rtlDirection: 'auto',
      highContrastMode: false,
      iconMap: { ...DEFAULT_ICON_MAP },
      tvSafeOverscan: false,
    },
  },
  {
    id: 'nordic_minimal',
    name: 'Nordic Minimal',
    tagline: 'Architectural limestone surfaces, editorial serif headlines & gallery-grade poise.',
    bestFor: 'Real Estate, Luxury Interiors, Boutique Collectibles & High-Ticket Catalogs',
    styleGroup: 'minimal_luxury',
    highlights: ['Limestone & Rust', 'Editorial Serif', 'Gallery Card Layout'],
    previewHeroImage: '/src/assets/images/hero_nordic_minimal_1796910372740.jpg',
    config: {
      templateId: 'nordic_minimal',
      templateName: 'Nordic Minimal',
      brandName: 'Bikay',
      heroImageUrl: '/src/assets/images/hero_nordic_minimal_1796910372740.jpg',
      showHeroVisual: true,
      primaryColor: '#1B3B36',
      accentColor: '#C2410C',
      canvasBgLight: '#F5F5F2',
      surfaceBgLight: '#FFFFFF',
      canvasBgDark: '#101214',
      surfaceBgDark: '#181B1F',
      fontPairing: 'cormorant_dm',
      radiusStyle: 'sharp',
      surfaceStyle: 'hairline',
      heroLayout: 'editorial_banner',
      cardStyle: 'editorial',
      gridDensity: 'comfortable_3',
      deviceOptimization: 'adaptive_all',
      fontScale: 'standard',
      motionLevel: 'minimal',
      iconPack: 'fine_editorial',
      navMenuStyle: 'clean_text',
      iconTileStyle: 'bare',
      showCategoryIconBar: true,
      rtlDirection: 'auto',
      highContrastMode: false,
      iconMap: {
        ...DEFAULT_ICON_MAP,
        explore: 'globe',
        sell: 'tag',
        products: 'sofa',
        real_estate: 'home',
        auto: 'navigation',
        messages: 'mail',
        activity: 'bookmark',
        profile: 'award',
        support: 'headphones',
        search: 'scan_search',
        filters: 'filter',
        location: 'map',
      },
      tvSafeOverscan: false,
    },
  },
  {
    id: 'metro_bazaar',
    name: 'Metro Bazaar',
    tagline: 'High-contrast urban showroom crafted for vehicles, electronics & rapid discovery.',
    bestFor: 'Auto Dealerships, Tech Stores, City Hubs & High-Volume Classifieds',
    styleGroup: 'commerce_pro',
    highlights: ['Cobalt & Amber', '4-Column Catalog', 'Compact Spec Sheet'],
    previewHeroImage: '/src/assets/images/hero_metro_bazaar_1796910372453.jpg',
    config: {
      templateId: 'metro_bazaar',
      templateName: 'Metro Bazaar',
      brandName: 'Bikay',
      heroImageUrl: '/src/assets/images/hero_metro_bazaar_1796910372453.jpg',
      showHeroVisual: true,
      primaryColor: '#1E3A8A',
      accentColor: '#D97706',
      canvasBgLight: '#F4F6FA',
      surfaceBgLight: '#FFFFFF',
      canvasBgDark: '#0B1120',
      surfaceBgDark: '#111827',
      fontPairing: 'bricolage_manrope',
      radiusStyle: 'balanced',
      surfaceStyle: 'elevated',
      heroLayout: 'split_card',
      cardStyle: 'compact_spec',
      gridDensity: 'dense_4',
      deviceOptimization: 'adaptive_all',
      fontScale: 'standard',
      motionLevel: 'smooth',
      iconPack: 'duotone_tile',
      navMenuStyle: 'icons_and_labels',
      iconTileStyle: 'soft_tint',
      showCategoryIconBar: true,
      rtlDirection: 'auto',
      highContrastMode: false,
      iconMap: {
        ...DEFAULT_ICON_MAP,
        explore: 'search',
        sell: 'megaphone',
        products: 'store',
        real_estate: 'landmark',
        auto: 'gauge',
        messages: 'send',
        activity: 'bar_chart',
        profile: 'shield_check',
        support: 'help_circle',
        cart: 'shopping_cart',
        location: 'radar',
      },
      tvSafeOverscan: false,
    },
  },
  {
    id: 'horizon_glass',
    name: 'Horizon Spatial & TV',
    tagline: 'Next-gen glass surfaces with 10-foot Smart TV legibility, D-Pad focus rings & 4K scaling.',
    bestFor: 'Smart TVs, 4K Living Room Displays, Foldables, Tablets & Spatial Browsing',
    styleGroup: 'mobile_tv',
    highlights: ['Spatial Frosted Glass', '4K TV Overscan Safe', '5-Col Cinema Grid'],
    previewHeroImage: '/src/assets/images/hero_horizon_glass_1796910373230.jpg',
    config: {
      templateId: 'horizon_glass',
      templateName: 'Horizon Spatial & TV',
      brandName: 'Bikay',
      heroImageUrl: '/src/assets/images/hero_horizon_glass_1796910373230.jpg',
      showHeroVisual: true,
      primaryColor: '#047857',
      accentColor: '#0284C7',
      canvasBgLight: '#F1F5F9',
      surfaceBgLight: '#FFFFFF',
      canvasBgDark: '#070B14',
      surfaceBgDark: '#0F172A',
      fontPairing: 'archivo_public',
      radiusStyle: 'soft',
      surfaceStyle: 'glass',
      heroLayout: 'editorial_banner',
      cardStyle: 'standard',
      gridDensity: 'tv_5',
      deviceOptimization: 'tv_cinema_focus',
      fontScale: 'large_accessible',
      motionLevel: 'smooth',
      iconPack: 'bold_solid',
      navMenuStyle: 'icons_and_labels',
      iconTileStyle: 'bordered_tile',
      showCategoryIconBar: true,
      rtlDirection: 'auto',
      highContrastMode: false,
      iconMap: {
        ...DEFAULT_ICON_MAP,
        explore: 'layout_grid',
        sell: 'zap',
        products: 'layers',
        real_estate: 'building',
        auto: 'car',
        messages: 'messages_square',
        activity: 'bell',
        profile: 'crown',
        support: 'shield',
        menu: 'panel_left',
      },
      tvSafeOverscan: true,
    },
  },
  {
    id: 'atelier_noir',
    name: 'Atelier Nocturne',
    tagline: 'Obsidian prestige and champagne gold accents tailored for flagship estates & luxury goods.',
    bestFor: 'Luxury Watches, Prestige Real Estate, Executive Autos & Boutique Concierge Stores',
    styleGroup: 'minimal_luxury',
    highlights: ['Obsidian & Gold', 'Playfair Serif', 'Editorial Showroom'],
    previewHeroImage: '/src/assets/images/hero_atelier_noir_1796911973070.jpg',
    config: {
      templateId: 'atelier_noir',
      templateName: 'Atelier Nocturne',
      brandName: 'Bikay',
      heroImageUrl: '/src/assets/images/hero_atelier_noir_1796911973070.jpg',
      showHeroVisual: true,
      primaryColor: '#1F2937',
      accentColor: '#B45309',
      canvasBgLight: '#F9F8F6',
      surfaceBgLight: '#FFFFFF',
      canvasBgDark: '#0A0A0B',
      surfaceBgDark: '#141416',
      fontPairing: 'playfair_jakarta',
      radiusStyle: 'balanced',
      surfaceStyle: 'elevated',
      heroLayout: 'editorial_banner',
      cardStyle: 'editorial',
      gridDensity: 'comfortable_3',
      deviceOptimization: 'adaptive_all',
      fontScale: 'standard',
      motionLevel: 'smooth',
      iconPack: 'fine_editorial',
      navMenuStyle: 'clean_text',
      iconTileStyle: 'bordered_tile',
      showCategoryIconBar: true,
      rtlDirection: 'auto',
      highContrastMode: false,
      iconMap: {
        ...DEFAULT_ICON_MAP,
        explore: 'sparkles',
        sell: 'gem',
        products: 'watch',
        real_estate: 'key',
        auto: 'car',
        messages: 'mail',
        activity: 'award',
        profile: 'crown',
        support: 'headphones',
        cart: 'wallet',
      },
      tvSafeOverscan: false,
    },
  },
  {
    id: 'atlas_terracotta',
    name: 'Atlas Terracotta',
    tagline: 'Warm international hospitality with sculpted sienna, oasis teal & rich Fraunces serif craft.',
    bestFor: 'Regional Craft Markets, Artisanal Furnishings, Villas & Multi-Language Communities',
    styleGroup: 'signature',
    highlights: ['Sienna & Oasis Teal', 'Fraunces Craft Serif', 'Multilingual & RTL Ready'],
    previewHeroImage: '/src/assets/images/hero_atlas_terracotta_1796911974020.jpg',
    config: {
      templateId: 'atlas_terracotta',
      templateName: 'Atlas Terracotta',
      brandName: 'Bikay',
      heroImageUrl: '/src/assets/images/hero_atlas_terracotta_1796911974020.jpg',
      showHeroVisual: true,
      primaryColor: '#7C2D12',
      accentColor: '#0F766E',
      canvasBgLight: '#FAF7F2',
      surfaceBgLight: '#FFFFFF',
      canvasBgDark: '#14110F',
      surfaceBgDark: '#1F1A17',
      fontPairing: 'fraunces_source',
      radiusStyle: 'rounded',
      surfaceStyle: 'hairline',
      heroLayout: 'split_card',
      cardStyle: 'editorial',
      gridDensity: 'auto',
      deviceOptimization: 'adaptive_all',
      fontScale: 'standard',
      motionLevel: 'smooth',
      iconPack: 'duotone_tile',
      navMenuStyle: 'icons_and_labels',
      iconTileStyle: 'soft_tint',
      showCategoryIconBar: true,
      rtlDirection: 'auto',
      highContrastMode: false,
      iconMap: {
        ...DEFAULT_ICON_MAP,
        explore: 'globe',
        sell: 'tag',
        products: 'sofa',
        real_estate: 'home',
        auto: 'navigation',
        messages: 'messages_square',
        activity: 'bookmark',
        profile: 'user',
        support: 'life_buoy',
        location: 'locate_fixed',
      },
      tvSafeOverscan: false,
    },
  },
  {
    id: 'pacific_daylight',
    name: 'Pacific Daylight Mobile',
    tagline: 'Thumb-zone mobile ergonomics, sun-bright outdoor contrast & floating mobile quick-dock.',
    bestFor: 'Smartphones, Foldables, PWAs, Campus Classifieds & On-the-Go Local Pickup',
    styleGroup: 'mobile_tv',
    highlights: ['Floating Thumb Dock', 'Outdoor Daylight Contrast', 'Compact Fast Browse'],
    previewHeroImage: '/src/assets/images/hero_pacific_daylight_1796911974931.jpg',
    config: {
      templateId: 'pacific_daylight',
      templateName: 'Pacific Daylight Mobile',
      brandName: 'Bikay',
      heroImageUrl: '/src/assets/images/hero_pacific_daylight_1796911974931.jpg',
      showHeroVisual: true,
      primaryColor: '#0369A1',
      accentColor: '#EA580C',
      canvasBgLight: '#F4F8FB',
      surfaceBgLight: '#FFFFFF',
      canvasBgDark: '#071018',
      surfaceBgDark: '#0F1C29',
      fontPairing: 'outfit_jakarta',
      radiusStyle: 'soft',
      surfaceStyle: 'elevated',
      heroLayout: 'compact_bar',
      cardStyle: 'standard',
      gridDensity: 'dense_4',
      deviceOptimization: 'mobile_thumb',
      fontScale: 'large_accessible',
      motionLevel: 'smooth',
      iconPack: 'bold_solid',
      navMenuStyle: 'mobile_thumb_dock',
      iconTileStyle: 'soft_tint',
      showCategoryIconBar: true,
      rtlDirection: 'auto',
      highContrastMode: false,
      iconMap: {
        ...DEFAULT_ICON_MAP,
        explore: 'compass',
        sell: 'camera',
        products: 'smartphone',
        real_estate: 'map_pin',
        auto: 'bike',
        messages: 'send',
        activity: 'bell',
        profile: 'shield_check',
        support: 'headphones',
        location: 'locate_fixed',
      },
      tvSafeOverscan: false,
    },
  },
  {
    id: 'tokyo_grid',
    name: 'Kuro Precision Grid',
    tagline: 'Swiss-Japanese technical clarity with condensed display numerals, sharp frames & dense specs.',
    bestFor: 'Electronics, Cameras, Auto Parts, Hardware & Pro Spec Comparison',
    styleGroup: 'commerce_pro',
    highlights: ['Swiss Precision Grid', 'WCAG AAA High Contrast', 'Condensed Spec Numerals'],
    previewHeroImage: '/src/assets/images/hero_kuro_precision_1796911974786.jpg',
    config: {
      templateId: 'tokyo_grid',
      templateName: 'Kuro Precision Grid',
      brandName: 'Bikay',
      heroImageUrl: '/src/assets/images/hero_kuro_precision_1796911974786.jpg',
      showHeroVisual: true,
      primaryColor: '#18181B',
      accentColor: '#E11D48',
      canvasBgLight: '#F4F4F5',
      surfaceBgLight: '#FFFFFF',
      canvasBgDark: '#09090B',
      surfaceBgDark: '#141417',
      fontPairing: 'barlow_ibm',
      radiusStyle: 'sharp',
      surfaceStyle: 'hairline',
      heroLayout: 'compact_bar',
      cardStyle: 'compact_spec',
      gridDensity: 'dense_4',
      deviceOptimization: 'adaptive_all',
      fontScale: 'compact',
      motionLevel: 'minimal',
      iconPack: 'lucide_clean',
      navMenuStyle: 'icons_and_labels',
      iconTileStyle: 'bordered_tile',
      showCategoryIconBar: true,
      rtlDirection: 'auto',
      highContrastMode: true,
      iconMap: {
        ...DEFAULT_ICON_MAP,
        explore: 'layout_grid',
        sell: 'flame',
        products: 'cpu',
        real_estate: 'building',
        auto: 'wrench',
        messages: 'message_square',
        activity: 'bar_chart',
        profile: 'briefcase',
        support: 'shield',
        search: 'scan_search',
        filters: 'sliders',
      },
      tvSafeOverscan: false,
    },
  },
];

export const DEFAULT_SITE_THEME: SiteThemeConfig = {
  id: 'active_theme',
  ...SITE_TEMPLATE_PRESETS[0].config,
  active: true,
};

export const FONT_PAIRING_META: Record<
  ThemeFontPairing,
  { label: string; display: string; body: string; note: string }
> = {
  outfit_jakarta: {
    label: 'Outfit + Plus Jakarta Sans',
    display: "'Outfit', system-ui, sans-serif",
    body: "'Plus Jakarta Sans', system-ui, sans-serif",
    note: 'Crisp global marketplace standard',
  },
  cormorant_dm: {
    label: 'Cormorant Garamond + DM Sans',
    display: "'Cormorant Garamond', Georgia, serif",
    body: "'DM Sans', system-ui, sans-serif",
    note: 'Architectural luxury & editorial real estate',
  },
  bricolage_manrope: {
    label: 'Bricolage Grotesque + Manrope',
    display: "'Bricolage Grotesque', system-ui, sans-serif",
    body: "'Manrope', system-ui, sans-serif",
    note: 'Expressive urban retail & auto showroom',
  },
  playfair_jakarta: {
    label: 'Playfair Display + Plus Jakarta Sans',
    display: "'Playfair Display', Georgia, serif",
    body: "'Plus Jakarta Sans', system-ui, sans-serif",
    note: 'Boutique curation & luxury collectibles',
  },
  archivo_public: {
    label: 'Archivo + Public Sans',
    display: "'Archivo', system-ui, sans-serif",
    body: "'Public Sans', system-ui, sans-serif",
    note: 'High-legibility Smart TV & wide-screen standard',
  },
  fraunces_source: {
    label: 'Fraunces + Source Serif 4',
    display: "'Fraunces', Georgia, serif",
    body: "'Source Serif 4', Georgia, serif",
    note: 'Warm international editorial & artisan craft',
  },
  barlow_ibm: {
    label: 'Barlow Condensed + IBM Plex Sans',
    display: "'Barlow Condensed', system-ui, sans-serif",
    body: "'IBM Plex Sans', system-ui, sans-serif",
    note: 'Technical precision, hardware & auto specs',
  },
};

export const COLOR_PALETTE_SWATCHES: {
  name: string;
  primaryColor: string;
  accentColor: string;
  canvasBgLight: string;
  surfaceBgLight: string;
  canvasBgDark: string;
  surfaceBgDark: string;
}[] = [
  {
    name: 'Forest Teal & Coral',
    primaryColor: '#0D4A47',
    accentColor: '#FF5A36',
    canvasBgLight: '#F6F8F7',
    surfaceBgLight: '#FFFFFF',
    canvasBgDark: '#091110',
    surfaceBgDark: '#121C1B',
  },
  {
    name: 'Nordic Stone & Rust',
    primaryColor: '#1B3B36',
    accentColor: '#C2410C',
    canvasBgLight: '#F5F5F2',
    surfaceBgLight: '#FFFFFF',
    canvasBgDark: '#101214',
    surfaceBgDark: '#181B1F',
  },
  {
    name: 'Cobalt & Signal Amber',
    primaryColor: '#1E3A8A',
    accentColor: '#D97706',
    canvasBgLight: '#F4F6FA',
    surfaceBgLight: '#FFFFFF',
    canvasBgDark: '#0B1120',
    surfaceBgDark: '#111827',
  },
  {
    name: 'Emerald & Ocean Sky',
    primaryColor: '#047857',
    accentColor: '#0284C7',
    canvasBgLight: '#F1F5F9',
    surfaceBgLight: '#FFFFFF',
    canvasBgDark: '#070B14',
    surfaceBgDark: '#0F172A',
  },
  {
    name: 'Obsidian & Champagne Gold',
    primaryColor: '#1F2937',
    accentColor: '#B45309',
    canvasBgLight: '#F9F8F6',
    surfaceBgLight: '#FFFFFF',
    canvasBgDark: '#0A0A0B',
    surfaceBgDark: '#141416',
  },
  {
    name: 'Atlas Sienna & Oasis',
    primaryColor: '#7C2D12',
    accentColor: '#0F766E',
    canvasBgLight: '#FAF7F2',
    surfaceBgLight: '#FFFFFF',
    canvasBgDark: '#14110F',
    surfaceBgDark: '#1F1A17',
  },
  {
    name: 'Pacific Azure & Tangerine',
    primaryColor: '#0369A1',
    accentColor: '#EA580C',
    canvasBgLight: '#F4F8FB',
    surfaceBgLight: '#FFFFFF',
    canvasBgDark: '#071018',
    surfaceBgDark: '#0F1C29',
  },
  {
    name: 'Kuro Graphite & Vermilion',
    primaryColor: '#18181B',
    accentColor: '#E11D48',
    canvasBgLight: '#F4F4F5',
    surfaceBgLight: '#FFFFFF',
    canvasBgDark: '#09090B',
    surfaceBgDark: '#141417',
  },
  {
    name: 'Royal Indigo & Amber',
    primaryColor: '#312E81',
    accentColor: '#D97706',
    canvasBgLight: '#F8F9FC',
    surfaceBgLight: '#FFFFFF',
    canvasBgDark: '#0C0A1D',
    surfaceBgDark: '#16142F',
  },
];

export const ICON_SLOT_CONFIG: {
  slot: ThemeIconSlot;
  label: string;
  group: 'navigation' | 'hubs' | 'actions';
  choices: { id: ThemeIconChoice; label: string }[];
}[] = [
  {
    slot: 'explore',
    label: 'Explore Navigation',
    group: 'navigation',
    choices: [
      { id: 'compass', label: 'Compass' },
      { id: 'globe', label: 'Globe' },
      { id: 'layout_grid', label: 'Grid' },
      { id: 'search', label: 'Search' },
      { id: 'sparkles', label: 'Featured' },
    ],
  },
  {
    slot: 'sell',
    label: 'Post / Sell CTA Button',
    group: 'actions',
    choices: [
      { id: 'plus', label: 'Plus' },
      { id: 'tag', label: 'Price Tag' },
      { id: 'megaphone', label: 'Promote' },
      { id: 'camera', label: 'Snap & Sell' },
      { id: 'zap', label: 'Instant Post' },
      { id: 'flame', label: 'Hot Ad' },
      { id: 'gem', label: 'Luxury' },
    ],
  },
  {
    slot: 'products',
    label: 'Products & Goods Hub',
    group: 'hubs',
    choices: [
      { id: 'package', label: 'Package' },
      { id: 'shopping_bag', label: 'Shopping Bag' },
      { id: 'store', label: 'Storefront' },
      { id: 'box', label: 'Box' },
      { id: 'layers', label: 'Catalog' },
      { id: 'sofa', label: 'Home Goods' },
      { id: 'smartphone', label: 'Electronics' },
      { id: 'watch', label: 'Watches' },
      { id: 'cpu', label: 'Tech / Hardware' },
    ],
  },
  {
    slot: 'real_estate',
    label: 'Real Estate Hub',
    group: 'hubs',
    choices: [
      { id: 'building', label: 'Building' },
      { id: 'home', label: 'Home' },
      { id: 'landmark', label: 'Architecture' },
      { id: 'map_pin', label: 'Location Pin' },
      { id: 'key', label: 'Property Key' },
      { id: 'map', label: 'Land / Plot' },
    ],
  },
  {
    slot: 'auto',
    label: 'Auto & Vehicles Hub',
    group: 'hubs',
    choices: [
      { id: 'car', label: 'Car' },
      { id: 'gauge', label: 'Speedometer' },
      { id: 'bike', label: 'Bike / Moto' },
      { id: 'truck', label: 'Commercial' },
      { id: 'navigation', label: 'Mobility' },
      { id: 'wrench', label: 'Auto Parts' },
    ],
  },
  {
    slot: 'messages',
    label: 'Messages & Chat',
    group: 'navigation',
    choices: [
      { id: 'message_square', label: 'Message' },
      { id: 'messages_square', label: 'Chat Thread' },
      { id: 'mail', label: 'Inbox' },
      { id: 'send', label: 'Direct Send' },
    ],
  },
  {
    slot: 'activity',
    label: 'Activity & Dashboards',
    group: 'navigation',
    choices: [
      { id: 'activity', label: 'Pulse' },
      { id: 'bell', label: 'Alerts' },
      { id: 'bookmark', label: 'Saved' },
      { id: 'bar_chart', label: 'Analytics' },
      { id: 'wallet', label: 'Escrow' },
    ],
  },
  {
    slot: 'profile',
    label: 'Profile & Verification',
    group: 'navigation',
    choices: [
      { id: 'user', label: 'Account' },
      { id: 'shield_check', label: 'Verified' },
      { id: 'award', label: 'Pro Badge' },
      { id: 'crown', label: 'Premier' },
      { id: 'briefcase', label: 'Seller Pro' },
    ],
  },
  {
    slot: 'support',
    label: 'Help & Support',
    group: 'actions',
    choices: [
      { id: 'life_buoy', label: 'Life Buoy' },
      { id: 'headphones', label: 'Support Desk' },
      { id: 'shield', label: 'Trust Shield' },
      { id: 'help_circle', label: 'Help Center' },
    ],
  },
  {
    slot: 'search',
    label: 'Search Bar Icon',
    group: 'actions',
    choices: [
      { id: 'search', label: 'Magnifier' },
      { id: 'scan_search', label: 'AI Scan Search' },
      { id: 'compass', label: 'Discover' },
      { id: 'radar', label: 'Nearby Radar' },
    ],
  },
  {
    slot: 'filters',
    label: 'Filters Drawer Trigger',
    group: 'actions',
    choices: [
      { id: 'sliders', label: 'Sliders' },
      { id: 'filter', label: 'Funnel Filter' },
      { id: 'layers', label: 'Facets' },
      { id: 'layout_grid', label: 'Options' },
    ],
  },
  {
    slot: 'location',
    label: 'Location & Geo Scope',
    group: 'actions',
    choices: [
      { id: 'map_pin', label: 'Map Pin' },
      { id: 'locate_fixed', label: 'GPS Target' },
      { id: 'globe', label: 'World Scope' },
      { id: 'map', label: 'Area Map' },
      { id: 'radar', label: 'Radius' },
    ],
  },
  {
    slot: 'cart',
    label: 'Store Cart & Orders',
    group: 'actions',
    choices: [
      { id: 'shopping_bag', label: 'Bag' },
      { id: 'shopping_cart', label: 'Cart' },
      { id: 'wallet', label: 'Wallet' },
      { id: 'credit_card', label: 'Checkout' },
    ],
  },
  {
    slot: 'menu',
    label: 'Slide Drawer / Menu Icon',
    group: 'navigation',
    choices: [
      { id: 'menu', label: '3-Line Menu' },
      { id: 'panel_left', label: 'Side Drawer' },
      { id: 'layout_grid', label: 'App Launcher' },
      { id: 'more_horizontal', label: 'More Dots' },
    ],
  },
];

export const RADIUS_CSS_MAP: Record<ThemeRadiusStyle, { card: string; control: string }> = {
  sharp: { card: '8px', control: '6px' },
  balanced: { card: '14px', control: '10px' },
  rounded: { card: '18px', control: '12px' },
  soft: { card: '24px', control: '16px' },
};

export const FONT_SCALE_PX_MAP: Record<ThemeFontScale, string> = {
  compact: '15px',
  standard: '16px',
  large_accessible: '17px',
};

export const ICON_STROKE_MAP: Record<ThemeIconPack, number> = {
  fine_editorial: 1.5,
  lucide_clean: 1.9,
  bold_solid: 2.35,
  duotone_tile: 1.95,
};

function darkenHex(hex: string, amount = 18): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, ((num >> 16) & 255) - amount);
  const g = Math.max(0, ((num >> 8) & 255) - amount);
  const b = Math.max(0, (num & 255) - amount);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function getSiteTemplatePreset(id: SiteTemplateId): SiteTemplatePreset {
  return SITE_TEMPLATE_PRESETS.find((t) => t.id === id) || SITE_TEMPLATE_PRESETS[0];
}

export function normalizeSiteTheme(raw?: Partial<SiteThemeConfig> | null): SiteThemeConfig {
  const preset = getSiteTemplatePreset((raw?.templateId as SiteTemplateId) || 'classic');
  return {
    ...DEFAULT_SITE_THEME,
    ...preset.config,
    ...raw,
    id: raw?.id || 'active_theme',
    navMenuStyle: raw?.navMenuStyle || preset.config.navMenuStyle || 'clean_text',
    iconTileStyle: raw?.iconTileStyle || preset.config.iconTileStyle || 'soft_tint',
    showCategoryIconBar: raw?.showCategoryIconBar ?? preset.config.showCategoryIconBar ?? true,
    rtlDirection: raw?.rtlDirection || preset.config.rtlDirection || 'auto',
    highContrastMode: raw?.highContrastMode ?? preset.config.highContrastMode ?? false,
    iconMap: {
      ...DEFAULT_ICON_MAP,
      ...preset.config.iconMap,
      ...(raw?.iconMap || {}),
    },
    active: raw?.active ?? true,
  };
}

export function applySiteThemeToDocument(theme: SiteThemeConfig, localeIsRtl = false): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const font = FONT_PAIRING_META[theme.fontPairing] || FONT_PAIRING_META.outfit_jakarta;
  const radii = RADIUS_CSS_MAP[theme.radiusStyle] || RADIUS_CSS_MAP.rounded;
  const stroke = ICON_STROKE_MAP[theme.iconPack] || 1.9;
  const fontScale = FONT_SCALE_PX_MAP[theme.fontScale] || '16px';

  root.style.setProperty('--bk-primary', theme.primaryColor || '#0D4A47');
  root.style.setProperty('--bk-primary-hover', darkenHex(theme.primaryColor || '#0D4A47', 16));
  root.style.setProperty('--bk-accent', theme.accentColor || '#FF5A36');
  root.style.setProperty('--bk-accent-hover', darkenHex(theme.accentColor || '#FF5A36', 16));
  root.style.setProperty('--bk-bg-light', theme.canvasBgLight || '#F6F8F7');
  root.style.setProperty('--bk-surface-light', theme.surfaceBgLight || '#FFFFFF');
  root.style.setProperty('--bk-bg-dark', theme.canvasBgDark || '#091110');
  root.style.setProperty('--bk-surface-dark', theme.surfaceBgDark || '#121C1B');
  root.style.setProperty('--font-display', font.display);
  root.style.setProperty('--font-body', font.body);
  root.style.setProperty('--bk-radius-card', radii.card);
  root.style.setProperty('--bk-radius-control', radii.control);
  root.style.setProperty('--bk-icon-stroke', String(stroke));
  root.style.setProperty('--bk-font-size-base', fontScale);

  root.setAttribute('data-template', theme.templateId);
  root.setAttribute('data-surface', theme.surfaceStyle);
  root.setAttribute('data-radius', theme.radiusStyle);
  root.setAttribute('data-device', theme.deviceOptimization);
  root.setAttribute('data-motion', theme.motionLevel);
  root.setAttribute('data-icon-pack', theme.iconPack);
  root.setAttribute('data-nav-menu', theme.navMenuStyle || 'clean_text');
  root.setAttribute('data-icon-tile', theme.iconTileStyle || 'soft_tint');
  root.setAttribute('data-tv-overscan', theme.tvSafeOverscan ? 'true' : 'false');
  root.setAttribute('data-high-contrast', theme.highContrastMode ? 'true' : 'false');

  const resolvedDir =
    theme.rtlDirection === 'rtl'
      ? 'rtl'
      : theme.rtlDirection === 'ltr'
      ? 'ltr'
      : localeIsRtl
      ? 'rtl'
      : 'ltr';
  root.setAttribute('dir', resolvedDir);

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', theme.primaryColor || '#0D4A47');
  }
}

export interface DeviceExperienceRecipe {
  id: 'adaptive_all' | 'mobile_thumb' | 'ipad_tablet' | 'desktop_studio' | 'tv_cinema_focus';
  title: string;
  subtitle: string;
  badge: string;
  patch: Pick<
    SiteThemeConfig,
    'deviceOptimization' | 'gridDensity' | 'fontScale' | 'navMenuStyle' | 'tvSafeOverscan'
  >;
}

export const DEVICE_EXPERIENCE_RECIPES: DeviceExperienceRecipe[] = [
  {
    id: 'adaptive_all',
    title: 'Universal Adaptive (Recommended)',
    subtitle: 'Automatically scales touch hitboxes on Phones, split grids on iPads, and crisp rows on Laptops.',
    badge: 'All Devices',
    patch: {
      deviceOptimization: 'adaptive_all',
      gridDensity: 'auto',
      fontScale: 'standard',
      navMenuStyle: 'clean_text',
      tvSafeOverscan: false,
    },
  },
  {
    id: 'mobile_thumb',
    title: 'Phone Thumb-First Ergonomics',
    subtitle: 'Floating bottom dock, 44px+ touch targets, readable scale & rapid single-hand filtering.',
    badge: 'Phone & Foldable',
    patch: {
      deviceOptimization: 'mobile_thumb',
      gridDensity: 'dense_4',
      fontScale: 'large_accessible',
      navMenuStyle: 'mobile_thumb_dock',
      tvSafeOverscan: false,
    },
  },
  {
    id: 'ipad_tablet',
    title: 'iPad & Tablet Split Showcase',
    subtitle: 'Balanced 3-column gallery, clear icons+labels menu bar, ideal for portrait & landscape iPads.',
    badge: 'iPad & Tablet',
    patch: {
      deviceOptimization: 'adaptive_all',
      gridDensity: 'comfortable_3',
      fontScale: 'standard',
      navMenuStyle: 'icons_and_labels',
      tvSafeOverscan: false,
    },
  },
  {
    id: 'desktop_studio',
    title: 'Laptop & Desktop Pro Catalog',
    subtitle: 'Dense 4-column comparison layout with crisp controls for rapid desktop power shopping.',
    badge: 'Laptop & PC',
    patch: {
      deviceOptimization: 'adaptive_all',
      gridDensity: 'dense_4',
      fontScale: 'compact',
      navMenuStyle: 'icons_and_labels',
      tvSafeOverscan: false,
    },
  },
  {
    id: 'tv_cinema_focus',
    title: 'Smart TV 4K & Living Room',
    subtitle: '17px+ 10-foot readability, bold D-Pad focus rings, 5-col cinema stage & overscan safe margins.',
    badge: 'Smart TV & 4K',
    patch: {
      deviceOptimization: 'tv_cinema_focus',
      gridDensity: 'tv_5',
      fontScale: 'large_accessible',
      navMenuStyle: 'icons_and_labels',
      tvSafeOverscan: true,
    },
  },
];

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = (hex || '').trim().replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return null;
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const linear = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function getHexContrastRatio(hexA: string, hexB: string): number {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA || !rgbB) return 1;
  const lumA = relativeLuminance(rgbA);
  const lumB = relativeLuminance(rgbB);
  const brighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((brighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export interface ThemeContrastAuditResult {
  primaryButtonRatio: number;
  accentButtonRatio: number;
  primaryOnLightRatio: number;
  darkTextOnDarkSurfaceRatio: number;
  allPassAA: boolean;
}

export function getThemeContrastAudit(theme: SiteThemeConfig): ThemeContrastAuditResult {
  const primaryButtonRatio = getHexContrastRatio(theme.primaryColor || '#0D4A47', '#FFFFFF');
  const accentButtonRatio = getHexContrastRatio(theme.accentColor || '#FF5A36', '#FFFFFF');
  const primaryOnLightRatio = getHexContrastRatio(
    theme.primaryColor || '#0D4A47',
    theme.surfaceBgLight || '#FFFFFF'
  );
  const darkTextOnDarkSurfaceRatio = getHexContrastRatio(
    '#F1F5F9',
    theme.surfaceBgDark || '#121C1B'
  );

  const allPassAA =
    primaryButtonRatio >= 4.5 &&
    accentButtonRatio >= 3.1 &&
    primaryOnLightRatio >= 4.5 &&
    darkTextOnDarkSurfaceRatio >= 7.0;

  return {
    primaryButtonRatio,
    accentButtonRatio,
    primaryOnLightRatio,
    darkTextOnDarkSurfaceRatio,
    allPassAA,
  };
}

function clampDarkenUntilContrast(hex: string, againstHex: string, minRatio: number): string {
  let candidate = parseHexRgb(hex) ? hex : '#0D4A47';
  for (let i = 0; i < 16; i++) {
    if (getHexContrastRatio(candidate, againstHex) >= minRatio) {
      return candidate.toUpperCase();
    }
    candidate = darkenHex(candidate, 14);
  }
  return candidate.toUpperCase();
}

function mixRgbTowardsDark(rgb: [number, number, number], factor: number): string {
  const r = Math.max(6, Math.min(28, Math.round(rgb[0] * factor)));
  const g = Math.max(8, Math.min(34, Math.round(rgb[1] * factor)));
  const b = Math.max(10, Math.min(42, Math.round(rgb[2] * factor)));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()}`;
}

export function autoBalanceThemeColors(theme: SiteThemeConfig): SiteThemeConfig {
  const safePrimary = clampDarkenUntilContrast(theme.primaryColor || '#0D4A47', '#FFFFFF', 4.6);
  const safeAccent = clampDarkenUntilContrast(theme.accentColor || '#FF5A36', '#FFFFFF', 3.4);
  const rgb = parseHexRgb(safePrimary) || [13, 74, 71];
  const derivedDarkCanvas = mixRgbTowardsDark(rgb, 0.14);
  const derivedDarkSurface = mixRgbTowardsDark(rgb, 0.24);

  const lightCanvasRatio = getHexContrastRatio('#0F172A', theme.canvasBgLight || '#F6F8F7');
  const lightSurfaceRatio = getHexContrastRatio('#0F172A', theme.surfaceBgLight || '#FFFFFF');

  return {
    ...theme,
    primaryColor: safePrimary,
    accentColor: safeAccent,
    canvasBgLight: lightCanvasRatio >= 10 ? theme.canvasBgLight : '#F6F8F7',
    surfaceBgLight: lightSurfaceRatio >= 12 ? theme.surfaceBgLight : '#FFFFFF',
    canvasBgDark: derivedDarkCanvas,
    surfaceBgDark: derivedDarkSurface,
  };
}


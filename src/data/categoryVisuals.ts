import type { ListingCategory, MarketplaceVertical, ThemeIconChoice } from '../types/marketplace';

export interface CategoryVisualStyle {
  icon: ThemeIconChoice;
  shortLabel: string;
  tileClass: string;
  iconColorClass: string;
}

export const CATEGORY_VISUAL_STYLES: Record<ListingCategory, CategoryVisualStyle> = {
  'Mobile Phones & Tablets': {
    icon: 'smartphone',
    shortLabel: 'Mobiles',
    tileClass: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200/80 dark:border-sky-800/70',
    iconColorClass: 'text-sky-600 dark:text-sky-400',
  },
  Electronics: {
    icon: 'cpu',
    shortLabel: 'Electronics',
    tileClass: 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/80 dark:border-indigo-800/70',
    iconColorClass: 'text-indigo-600 dark:text-indigo-400',
  },
  'Computers & Gaming': {
    icon: 'laptop',
    shortLabel: 'Laptops & PC',
    tileClass: 'bg-violet-50 dark:bg-violet-950/50 border-violet-200/80 dark:border-violet-800/70',
    iconColorClass: 'text-violet-600 dark:text-violet-400',
  },
  'Home & Living': {
    icon: 'sofa',
    shortLabel: 'Furniture & Home',
    tileClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70',
    iconColorClass: 'text-amber-600 dark:text-amber-400',
  },
  Appliances: {
    icon: 'zap',
    shortLabel: 'Appliances',
    tileClass: 'bg-cyan-50 dark:bg-cyan-950/50 border-cyan-200/80 dark:border-cyan-800/70',
    iconColorClass: 'text-cyan-600 dark:text-cyan-400',
  },
  'Cameras & Audio': {
    icon: 'camera',
    shortLabel: 'Cameras & Audio',
    tileClass: 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700',
    iconColorClass: 'text-slate-700 dark:text-slate-200',
  },
  Fashion: {
    icon: 'tag',
    shortLabel: 'Fashion & Beauty',
    tileClass: 'bg-pink-50 dark:bg-pink-950/50 border-pink-200/80 dark:border-pink-800/70',
    iconColorClass: 'text-pink-600 dark:text-pink-400',
  },
  'Health & Beauty': {
    icon: 'heart',
    shortLabel: 'Health & Care',
    tileClass: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70',
    iconColorClass: 'text-rose-600 dark:text-rose-400',
  },
  'Kids, Baby & Toys': {
    icon: 'baby',
    shortLabel: 'Kids',
    tileClass: 'bg-yellow-50 dark:bg-yellow-950/50 border-yellow-200/80 dark:border-yellow-800/70',
    iconColorClass: 'text-amber-600 dark:text-yellow-400',
  },
  Sports: {
    icon: 'award',
    shortLabel: 'Sports & Gym',
    tileClass: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70',
    iconColorClass: 'text-emerald-600 dark:text-emerald-400',
  },
  'Books & Media': {
    icon: 'bookmark',
    shortLabel: 'Books & Hobbies',
    tileClass: 'bg-teal-50 dark:bg-teal-950/50 border-teal-200/80 dark:border-teal-800/70',
    iconColorClass: 'text-teal-600 dark:text-teal-400',
  },
  'Musical Instruments': {
    icon: 'music',
    shortLabel: 'Music',
    tileClass: 'bg-fuchsia-50 dark:bg-fuchsia-950/50 border-fuchsia-200/80 dark:border-fuchsia-800/70',
    iconColorClass: 'text-fuchsia-600 dark:text-fuchsia-400',
  },
  'Art & Collectibles': {
    icon: 'palette',
    shortLabel: 'Art & Antiques',
    tileClass: 'bg-orange-50 dark:bg-orange-950/50 border-orange-200/80 dark:border-orange-800/70',
    iconColorClass: 'text-orange-600 dark:text-orange-400',
  },
  'Groceries & Fresh Food': {
    icon: 'utensils',
    shortLabel: 'Fresh Food',
    tileClass: 'bg-lime-50 dark:bg-lime-950/50 border-lime-200/80 dark:border-lime-800/70',
    iconColorClass: 'text-lime-700 dark:text-lime-400',
  },
  'Pets & Animals': {
    icon: 'paw_print',
    shortLabel: 'Animals',
    tileClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70',
    iconColorClass: 'text-amber-700 dark:text-amber-400',
  },
  'Tools & Hardware': {
    icon: 'wrench',
    shortLabel: 'Tools & DIY',
    tileClass: 'bg-stone-100 dark:bg-stone-800/80 border-stone-200 dark:border-stone-700',
    iconColorClass: 'text-stone-700 dark:text-stone-300',
  },
  'Agriculture & Solar': {
    icon: 'sprout',
    shortLabel: 'Solar & Agri',
    tileClass: 'bg-green-50 dark:bg-green-950/50 border-green-200/80 dark:border-green-800/70',
    iconColorClass: 'text-green-600 dark:text-green-400',
  },
  'Business & Industrial': {
    icon: 'briefcase',
    shortLabel: 'Business',
    tileClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70',
    iconColorClass: 'text-amber-600 dark:text-amber-400',
  },
  'Jobs & Freelance': {
    icon: 'briefcase',
    shortLabel: 'Jobs',
    tileClass: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200/80 dark:border-blue-800/70',
    iconColorClass: 'text-blue-600 dark:text-blue-400',
  },
  'Services & Repairs': {
    icon: 'sliders',
    shortLabel: 'Services',
    tileClass: 'bg-orange-50 dark:bg-orange-950/50 border-orange-200/80 dark:border-orange-800/70',
    iconColorClass: 'text-orange-600 dark:text-orange-400',
  },

  // Real Estate
  'Houses & Villas': {
    icon: 'home',
    shortLabel: 'Houses',
    tileClass: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70',
    iconColorClass: 'text-emerald-600 dark:text-emerald-400',
  },
  'Apartments & Flats': {
    icon: 'building',
    shortLabel: 'Apartments',
    tileClass: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200/80 dark:border-sky-800/70',
    iconColorClass: 'text-sky-600 dark:text-sky-400',
  },
  'Land & Plots': {
    icon: 'map',
    shortLabel: 'Plots & Land',
    tileClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70',
    iconColorClass: 'text-amber-600 dark:text-amber-400',
  },
  'Commercial & Offices': {
    icon: 'briefcase',
    shortLabel: 'Shops & Offices',
    tileClass: 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/80 dark:border-indigo-800/70',
    iconColorClass: 'text-indigo-600 dark:text-indigo-400',
  },
  'Rooms & Rentals': {
    icon: 'key',
    shortLabel: 'Rentals',
    tileClass: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70',
    iconColorClass: 'text-rose-600 dark:text-rose-400',
  },
  'Agricultural & Farm Land': {
    icon: 'sprout',
    shortLabel: 'Farm Land',
    tileClass: 'bg-lime-50 dark:bg-lime-950/50 border-lime-200/80 dark:border-lime-800/70',
    iconColorClass: 'text-lime-700 dark:text-lime-400',
  },
  'Warehouses & Industrial': {
    icon: 'warehouse',
    shortLabel: 'Warehouses',
    tileClass: 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700',
    iconColorClass: 'text-slate-700 dark:text-slate-300',
  },

  // Motors & Auto
  'Cars & Sedans': {
    icon: 'car',
    shortLabel: 'Cars',
    tileClass: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200/80 dark:border-sky-800/70',
    iconColorClass: 'text-sky-600 dark:text-sky-400',
  },
  'SUVs & Trucks': {
    icon: 'truck',
    shortLabel: 'SUV & 4x4',
    tileClass: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/70',
    iconColorClass: 'text-emerald-600 dark:text-emerald-400',
  },
  'Motorcycles & Scooters': {
    icon: 'gauge',
    shortLabel: 'Bikes',
    tileClass: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/70',
    iconColorClass: 'text-rose-600 dark:text-rose-400',
  },
  'Electric Vehicles': {
    icon: 'zap',
    shortLabel: 'EV Vehicles',
    tileClass: 'bg-teal-50 dark:bg-teal-950/50 border-teal-200/80 dark:border-teal-800/70',
    iconColorClass: 'text-teal-600 dark:text-teal-400',
  },
  'Bicycles & E-Bikes': {
    icon: 'bike',
    shortLabel: 'Bicycles',
    tileClass: 'bg-cyan-50 dark:bg-cyan-950/50 border-cyan-200/80 dark:border-cyan-800/70',
    iconColorClass: 'text-cyan-600 dark:text-cyan-400',
  },
  'Auto Parts': {
    icon: 'wrench',
    shortLabel: 'Auto Parts',
    tileClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/70',
    iconColorClass: 'text-amber-600 dark:text-amber-400',
  },
  'Commercial & Heavy Vehicles': {
    icon: 'truck',
    shortLabel: 'Heavy Trucks',
    tileClass: 'bg-orange-50 dark:bg-orange-950/50 border-orange-200/80 dark:border-orange-800/70',
    iconColorClass: 'text-orange-600 dark:text-orange-400',
  },
  'Tractors & Farm Machinery': {
    icon: 'tractor',
    shortLabel: 'Tractors',
    tileClass: 'bg-lime-50 dark:bg-lime-950/50 border-lime-200/80 dark:border-lime-800/70',
    iconColorClass: 'text-lime-700 dark:text-lime-400',
  },
  'Boats & Marine': {
    icon: 'anchor',
    shortLabel: 'Boats & Marine',
    tileClass: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200/80 dark:border-blue-800/70',
    iconColorClass: 'text-blue-600 dark:text-blue-400',
  },
};

export const ROTATING_SEARCH_HINTS: Record<MarketplaceVertical, string[]> = {
  products: [
    'Search for mobile phones',
    'Search for electronics & appliances',
    'Search for jobs & services',
    'Search for furniture & fashion',
    'Search for solar & laptops',
  ],
  auto: [
    'Search by car make and model',
    'Search for Suzuki, Toyota, Honda',
    'Search for motorcycles & EV bikes',
    'Search for SUVs, 4x4 & auto parts',
  ],
  real_estate: [
    'Find your dream house or villa',
    'Find apartments, flats & rentals',
    'Search residential & commercial plots',
    'Search offices, shops & farmland',
  ],
};

export const POPULAR_MOTOR_MAKES: { name: string; accent: string }[] = [
  { name: 'Suzuki', accent: 'text-sky-600 dark:text-sky-400' },
  { name: 'Toyota', accent: 'text-rose-600 dark:text-rose-400' },
  { name: 'Honda', accent: 'text-red-600 dark:text-red-400' },
  { name: 'Daihatsu', accent: 'text-emerald-600 dark:text-emerald-400' },
  { name: 'Nissan', accent: 'text-slate-700 dark:text-slate-200' },
  { name: 'Hyundai', accent: 'text-blue-600 dark:text-blue-400' },
  { name: 'KIA', accent: 'text-indigo-600 dark:text-indigo-400' },
  { name: 'Changan', accent: 'text-teal-600 dark:text-teal-400' },
  { name: 'Mercedes', accent: 'text-slate-800 dark:text-slate-100' },
  { name: 'BMW', accent: 'text-blue-700 dark:text-blue-300' },
  { name: 'Yamaha', accent: 'text-violet-600 dark:text-violet-400' },
  { name: 'BYD', accent: 'text-emerald-600 dark:text-emerald-400' },
];

export const POPULAR_MOTOR_MODELS: string[] = [
  'Alto',
  'Corolla',
  'Civic',
  'Cultus',
  'Bolan',
  'Mehran',
  'City',
  'Yaris',
  'Hilux Revo',
  'Sportage',
  'Swift',
  'Prado',
  'CD 70',
  'YBR 125',
];

export const MOTOR_PRICE_BUCKETS_USD: { label: string; maxUsd: number }[] = [
  { label: 'Under $1,000', maxUsd: 1000 },
  { label: 'Under $2,500', maxUsd: 2500 },
  { label: 'Under $5,000', maxUsd: 5000 },
  { label: 'Under $10,000', maxUsd: 10000 },
  { label: 'Under $20,000', maxUsd: 20000 },
  { label: 'Under $40,000', maxUsd: 40000 },
];

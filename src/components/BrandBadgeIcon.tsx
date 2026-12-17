import React from 'react';
import {
  Anchor,
  Armchair,
  Award,
  Baby,
  BatteryCharging,
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  Car,
  Dumbbell,
  Factory,
  Hammer,
  Headphones,
  Laptop,
  Monitor,
  Music,
  Package,
  Palette,
  PawPrint,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  Tractor,
  Truck,
  Utensils,
  Wrench,
  Zap,
} from 'lucide-react';

interface BrandBadgeIconProps {
  iconKey?: string;
  brandName: string;
  brandColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const BRAND_COLORS: Record<string, string> = {
  honda: '#CC0000',
  yamaha: '#1D4ED8',
  suzuki: '#0284C7',
  united: '#B91C1C',
  road_prince: '#EA580C',
  super_power: '#DC2626',
  yadea: '#F97316',
  jolta: '#16A34A',
  metro_ev: '#0D9488',
  evee: '#059669',
  vlektra: '#0F172A',
  toyota: '#EB0A1E',
  kia: '#111827',
  hyundai: '#002C5F',
  byd: '#D91A21',
  tesla: '#E31937',
  apple: '#1E293B',
  samsung: '#1428A0',
  xiaomi: '#FF6900',
  infinix: '#10B981',
  tecno: '#2563EB',
  vivo: '#415FFF',
  oppo: '#059669',
  realme: '#D97706',
  oneplus: '#EB0028',
  google: '#1A73E8',
  inverex: '#EA580C',
  haier: '#005AAB',
  dawlance: '#DC2626',
  gree: '#0284C7',
  ola: '#16A34A',
  ather: '#10B981',
  tvs: '#1E3A8A',
  bajaj: '#0369A1',
  royal_enfield: '#92400E',
  hero: '#DC2626',
  maruti: '#1D4ED8',
  tata: '#1E40AF',
  mahindra: '#B91C1C',
  nissan: '#475569',
  ford: '#003478',
  mercedes: '#334155',
  bmw: '#1D4ED8',
  audi: '#18181B',
  vw: '#001E50',
  millat: '#DC2626',
  alghazi: '#2563EB',
  walton: '#0284C7',
  polytron: '#DC2626',
  perodua: '#15803D',
  proton: '#1E3A8A',
  togg: '#0EA5E9',
  sony: '#18181B',
  lg: '#A50034',
  dell: '#007DB8',
  hp: '#0096D6',
  dha: '#0D4A47',
  changan: '#0F766E',
  mg: '#B91C1C',
  haval: '#334155',
  harley: '#C2410C',
  kawasaki: '#16A34A',
  vespa: '#0284C7',
  canon: '#BC0024',
  nikon: '#B45309',
  dji: '#1E293B',
  bosch: '#DC2626',
  makita: '#0D9488',
  dewalt: '#CA8A04',
  nike: '#111827',
  adidas: '#0F172A',
  ikea: '#0058A3',
  rolex: '#065F46',
  khaadi: '#B45309',
  tv_shortcut: '#1E40AF',
  sofa_shortcut: '#0D4A47',
  beauty_shortcut: '#DB2777',
  baby_shortcut: '#0284C7',
  camera_shortcut: '#334155',
  audio_shortcut: '#4F46E5',
  sport_shortcut: '#16A34A',
  book_shortcut: '#7C3AED',
  music_shortcut: '#9333EA',
  art_shortcut: '#C2410C',
  food_shortcut: '#EA580C',
  pet_shortcut: '#B45309',
  factory_shortcut: '#475569',
  job_shortcut: '#0369A1',
  service_shortcut: '#0D9488',
  truck_shortcut: '#334155',
  boat_shortcut: '#0284C7',
  bicycle_shortcut: '#059669',
};

export function resolveBrandIconKey(iconKey: string | undefined, brandName: string): string {
  if (iconKey && iconKey !== 'generic') return iconKey.toLowerCase();
  const low = brandName.toLowerCase();
  if (low.includes('honda')) return 'honda';
  if (low.includes('yamaha')) return 'yamaha';
  if (low.includes('suzuki') && !low.includes('maruti')) return 'suzuki';
  if (low.includes('maruti')) return 'maruti';
  if (low.includes('yadea') || low.includes('niu')) return 'yadea';
  if (low.includes('jolta')) return 'jolta';
  if (low.includes('metro')) return 'metro_ev';
  if (low.includes('evee')) return 'evee';
  if (low.includes('vlektra')) return 'vlektra';
  if (low.includes('united') || low.includes('unique')) return 'united';
  if (low.includes('road prince')) return 'road_prince';
  if (low.includes('super power')) return 'super_power';
  if (low.includes('kawasaki')) return 'kawasaki';
  if (low.includes('vespa') || low.includes('piaggio')) return 'vespa';
  if (low.includes('toyota') || low.includes('lexus')) return 'toyota';
  if (low.includes('kia')) return 'kia';
  if (low.includes('hyundai')) return 'hyundai';
  if (low.includes('changan')) return 'changan';
  if (low.includes('haval')) return 'haval';
  if (low.includes('byd')) return 'byd';
  if (low.includes('tesla')) return 'tesla';
  if (low.includes('apple') || low.includes('iphone') || low.includes('ipad') || low.includes('mac')) return 'apple';
  if (low.includes('samsung') || low.includes('galaxy')) return 'samsung';
  if (low.includes('xiaomi') || low.includes('redmi') || low.includes('poco')) return 'xiaomi';
  if (low.includes('infinix')) return 'infinix';
  if (low.includes('tecno')) return 'tecno';
  if (low.includes('vivo')) return 'vivo';
  if (low.includes('oppo')) return 'oppo';
  if (low.includes('realme')) return 'realme';
  if (low.includes('oneplus')) return 'oneplus';
  if (low.includes('google') || low.includes('pixel')) return 'google';
  if (low.includes('inverex') || low.includes('solar') || low.includes('longi') || low.includes('jinko') || low.includes('canadian')) return 'inverex';
  if (low.includes('haier')) return 'haier';
  if (low.includes('dawlance') || low.includes('pel')) return 'dawlance';
  if (low.includes('gree') || low.includes('orient') || low.includes('huawei')) return 'gree';
  if (low.includes('ola')) return 'ola';
  if (low.includes('ather')) return 'ather';
  if (low.includes('tvs')) return 'tvs';
  if (low.includes('bajaj')) return 'bajaj';
  if (low.includes('royal enfield')) return 'royal_enfield';
  if (low.includes('harley')) return 'harley';
  if (low.includes('hero')) return 'hero';
  if (low.includes('tata')) return 'tata';
  if (low.includes('mahindra')) return 'mahindra';
  if (low.includes('nissan')) return 'nissan';
  if (low.includes('ford')) return 'ford';
  if (low.includes('mercedes')) return 'mercedes';
  if (low.includes('bmw') || low.includes('ktm')) return 'bmw';
  if (low.includes('audi')) return 'audi';
  if (low.includes('volkswagen') || low.includes('vw ')) return 'vw';
  if (low.includes('millat')) return 'millat';
  if (low.includes('al-ghazi') || low.includes('fiat')) return 'alghazi';
  if (low.includes('walton')) return 'walton';
  if (low.includes('polytron')) return 'polytron';
  if (low.includes('perodua')) return 'perodua';
  if (low.includes('proton')) return 'proton';
  if (low.includes('togg')) return 'togg';
  if (low.includes('sony') || low.includes('ps5') || low.includes('playstation')) return 'sony';
  if (low.includes('lg')) return 'lg';
  if (low.includes('dell') || low.includes('lenovo')) return 'dell';
  if (low.includes('hp') || low.includes('asus') || low.includes('acer')) return 'hp';
  if (low.includes('canon')) return 'canon';
  if (low.includes('nikon')) return 'nikon';
  if (low.includes('dji')) return 'dji';
  if (low.includes('bosch')) return 'bosch';
  if (low.includes('makita')) return 'makita';
  if (low.includes('dewalt')) return 'dewalt';
  if (low.includes('nike')) return 'nike';
  if (low.includes('adidas')) return 'adidas';
  if (low.includes('ikea')) return 'ikea';
  if (low.includes('rolex') || low.includes('seiko') || low.includes('tissot')) return 'rolex';
  if (low.includes('khaadi') || low.includes('sapphire')) return 'khaadi';
  if (low.includes('dha') || low.includes('bahria') || low.includes('society') || low.includes('flat') || low.includes('house')) return 'dha';
  return 'generic';
}

function getMonogram(brandName: string): string {
  const firstPart = brandName.split('/')[0].trim();
  const words = firstPart.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return firstPart.slice(0, 2).toUpperCase();
}

/**
 * Crisp inline SVG emblem & company badge icon for global and country-local brands.
 * Every supported auto, motorcycle, EV scooty, mobile, solar, appliance & retail company renders a distinct vector emblem.
 */
export const BrandBadgeIcon: React.FC<BrandBadgeIconProps> = ({
  iconKey,
  brandName,
  brandColor,
  size = 'md',
  className = '',
}) => {
  const key = resolveBrandIconKey(iconKey, brandName);
  const bgColor = brandColor || BRAND_COLORS[key] || '#0D4A47';

  const boxClass =
    size === 'lg'
      ? 'h-9 w-9 rounded-xl'
      : size === 'xs'
      ? 'h-4 w-4 rounded'
      : size === 'sm'
      ? 'h-6 w-6 rounded-lg'
      : 'h-7 w-7 rounded-lg';

  const svgClass =
    size === 'lg'
      ? 'h-5 w-5'
      : size === 'xs'
      ? 'h-2.5 w-2.5'
      : size === 'sm'
      ? 'h-3.5 w-3.5'
      : 'h-4 w-4';

  const renderGlyph = () => {
    switch (key) {
      case 'honda':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path
              d="M4.5 17.5C6.5 11.2 10.2 7.2 19.2 6.2c-2.3 2.5-3.9 4.6-4.7 6.5 1.5-.4 2.9-.6 4.3-.6-2.6 2.5-5.6 4-9 4.5-1.9.3-3.7.6-5.3.9z"
              fill="currentColor"
            />
          </svg>
        );
      case 'toyota':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <ellipse cx="12" cy="12" rx="9" ry="6" stroke="currentColor" strokeWidth="1.8" />
            <ellipse cx="12" cy="9.8" rx="4.4" ry="2.2" stroke="currentColor" strokeWidth="1.6" />
            <ellipse cx="12" cy="12.6" rx="2.1" ry="4.5" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        );
      case 'yamaha':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 4.5V19M6.8 15.8L12 12l5.2 3.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'suzuki':
      case 'maruti':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path
              d="M17.8 6.2H10L6.2 10l6.8 3.2L6.2 17.8H14l3.8-3.8-6.8-3.2 6.8-4.6z"
              fill="currentColor"
            />
          </svg>
        );
      case 'kia':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path
              d="M4.5 16.5V7.5l3.5 4.2L11.5 7.5v9M14.5 7.5v9m2.5-9l2.8 9"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case 'hyundai':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <ellipse cx="12" cy="12" rx="9" ry="5.8" stroke="currentColor" strokeWidth="1.7" />
            <path d="M8.5 15.2l1.8-6.4M13.7 15.2l1.8-6.4M9.4 12h5.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
      case 'nissan':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.7" />
            <path d="M3.5 12h17" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        );
      case 'ford':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <ellipse cx="12" cy="12" rx="9.2" ry="5.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M8.5 14.5l1.5-5h4.2M9.3 12h3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        );
      case 'mercedes':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 3.5V12m0 0l-6.5 5.2M12 12l6.5 5.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
      case 'audi':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <circle cx="6.2" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="10.1" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="13.9" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="17.8" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        );
      case 'bmw':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5H12V3.5zM3.5 12H12v8.5A8.5 8.5 0 0 1 3.5 12z" fill="currentColor" fillOpacity="0.85" />
          </svg>
        );
      case 'vw':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M7.5 6.8L12 13.5l4.5-6.7M6.5 10.8L10 17.5l2-3.3 2 3.3 3.5-6.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'byd':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <ellipse cx="12" cy="12" rx="9" ry="6" stroke="currentColor" strokeWidth="1.6" />
            <path d="M7.5 9.5v5h2.2a1.2 1.2 0 0 0 0-2.5H7.5m5.5-2.5l1.3 2.5 1.3-2.5m-1.3 2.5v2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'apple':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="currentColor" aria-hidden="true">
            <path d="M15.6 5.2c.6-.8 1-1.9.9-3-.9.1-2 .6-2.6 1.4-.6.7-1.1 1.8-.9 2.9 1 .1 2-.5 2.6-1.3zm2.9 10.6c-.4.9-.9 1.7-1.5 2.5-.8 1-1.4 1.7-2.2 1.7-.7 0-1.2-.5-2.2-.5-1 0-1.5.5-2.2.5-.8 0-1.4-.8-2.2-1.9-1.5-2-2.6-5.7-1.1-8.2.7-1.2 2-2 3.4-2 .9 0 1.7.6 2.2.6.5 0 1.5-.7 2.6-.6.5 0 1.8.2 2.7 1.4-.1.1-1.6.9-1.6 2.8 0 2.2 1.9 3 2.1 3.1z" />
          </svg>
        );
      case 'samsung':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <ellipse cx="12" cy="12" rx="9.5" ry="5.5" transform="rotate(-12 12 12)" stroke="currentColor" strokeWidth="1.7" />
            <path d="M8.5 14c1 .7 2.3.5 2.3-.5 0-1.2-2.8-.8-2.8-2.1 0-1 1.2-1.4 2.3-.8M13.5 10l1.2 4 1.2-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'xiaomi':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <rect x="4" y="6" width="16" height="12" rx="3" stroke="currentColor" strokeWidth="1.7" />
            <path d="M7.5 15V9.5h4.2a1.8 1.8 0 0 1 1.8 1.8V15m-3-3v3m6-5.5V15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        );
      case 'infinix':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path d="M5 17L12 7l7 10M9 17l3-4.5L15 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'tecno':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path d="M5 7h14M12 7v10M8.5 11.5L12 17l3.5-5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'vivo':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path d="M5.5 7.5L12 17.5l6.5-10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="7.5" r="1.5" fill="currentColor" />
          </svg>
        );
      case 'oppo':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <ellipse cx="12" cy="12" rx="7.5" ry="4.8" stroke="currentColor" strokeWidth="2.1" />
          </svg>
        );
      case 'oneplus':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <rect x="4.5" y="5" width="15" height="14" rx="2" stroke="currentColor" strokeWidth="1.7" />
            <path d="M9.5 15V9.5L8 10.7M13.5 12h4m-2-2v4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'google':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path d="M18.5 12.2c0-.6-.1-1.1-.2-1.6H12v3.1h3.6a3.1 3.1 0 0 1-1.4 2v2h2.3a6.8 6.8 0 0 0 2-5.5z" fill="currentColor" />
            <path d="M12 18.8a6.7 6.7 0 0 1-6.5-6.8A6.7 6.7 0 0 1 12 5.2c1.8 0 3.3.7 4.4 1.7l-1.9 1.9A4 4 0 0 0 12 7.8a4.2 4.2 0 1 0 0 8.4c1.6 0 2.7-.7 3.3-1.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        );
      case 'tesla':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path d="M4.5 7.2c4.8-1.4 10.2-1.4 15 0" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M12 8.2V19M8.5 8.5L12 10.5l3.5-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'yadea':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path d="M12 19V12m0 0L6.5 6.5M12 12l5.5-5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M14 4.5l-2.5 4h3L12 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'jolta':
      case 'ather':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <path d="M13.5 3.5L6.5 13h5l-1 7.5 7-9.5h-5l1-7.5z" fill="currentColor" />
          </svg>
        );
      case 'metro_ev':
      case 'evee':
      case 'vlektra':
      case 'ola':
      case 'vespa':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <circle cx="7" cy="16.5" r="2.5" stroke="currentColor" strokeWidth="1.7" />
            <circle cx="17.5" cy="16.5" r="2.5" stroke="currentColor" strokeWidth="1.7" />
            <path d="M7 16.5L10.5 10h4l2 6.5M14 10l-1.5-3.5H15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'nike':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="currentColor" aria-hidden="true">
            <path d="M5 14.5c2.2 1.8 4.9 1.6 7.4.6l7.8-4.8-9.3 2.8c-1.8.5-3.3.2-3.9-.8-.5-.8-.2-2 .6-3.1-1.9 1.5-3.7 3.7-2.6 5.3z" />
          </svg>
        );
      case 'adidas':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="currentColor" aria-hidden="true">
            <path d="M4 17l2.5-1.5L9 19H5l-1-2zm5.5-3l2.5-1.5 3.5 6.5h-3.5L9.5 14zm5.5-3.5l2.5-1.5 4.5 10h-3.5l-3.5-8.5z" />
          </svg>
        );
      case 'sony':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <rect x="3.5" y="6" width="17" height="11" rx="2" stroke="currentColor" strokeWidth="1.7" />
            <path d="M8.5 20h7M12 17v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        );
      case 'lg':
        return (
          <svg viewBox="0 0 24 24" className={svgClass} fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 8v4h3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="9.2" cy="9.2" r="1.1" fill="currentColor" />
          </svg>
        );
      case 'dell':
      case 'hp':
      case 'laptop_shortcut':
        return <Laptop className={svgClass} aria-hidden="true" />;
      case 'tv_shortcut':
        return <Monitor className={svgClass} aria-hidden="true" />;
      case 'united':
      case 'road_prince':
      case 'super_power':
      case 'hero':
      case 'bajaj':
      case 'tvs':
      case 'royal_enfield':
      case 'harley':
      case 'kawasaki':
      case 'bike_shortcut':
      case 'bicycle_shortcut':
        return <Bike className={svgClass} aria-hidden="true" />;
      case 'inverex':
      case 'solar_shortcut':
        return <Sun className={svgClass} aria-hidden="true" />;
      case 'haier':
      case 'dawlance':
      case 'gree':
      case 'appliance_shortcut':
        return <Zap className={svgClass} aria-hidden="true" />;
      case 'millat':
      case 'alghazi':
        return <Tractor className={svgClass} aria-hidden="true" />;
      case 'dha':
      case 'home_shortcut':
        return <Building2 className={svgClass} aria-hidden="true" />;
      case 'ev_shortcut':
        return <BatteryCharging className={svgClass} aria-hidden="true" />;
      case 'car_shortcut':
        return <Car className={svgClass} aria-hidden="true" />;
      case 'phone_shortcut':
        return <Smartphone className={svgClass} aria-hidden="true" />;
      case 'ikea':
      case 'sofa_shortcut':
        return <Armchair className={svgClass} aria-hidden="true" />;
      case 'khaadi':
      case 'fashion_shortcut':
        return <ShoppingBag className={svgClass} aria-hidden="true" />;
      case 'rolex':
        return <Award className={svgClass} aria-hidden="true" />;
      case 'beauty_shortcut':
        return <Sparkles className={svgClass} aria-hidden="true" />;
      case 'baby_shortcut':
        return <Baby className={svgClass} aria-hidden="true" />;
      case 'canon':
      case 'nikon':
      case 'dji':
      case 'camera_shortcut':
        return <Camera className={svgClass} aria-hidden="true" />;
      case 'audio_shortcut':
        return <Headphones className={svgClass} aria-hidden="true" />;
      case 'sport_shortcut':
        return <Dumbbell className={svgClass} aria-hidden="true" />;
      case 'book_shortcut':
        return <BookOpen className={svgClass} aria-hidden="true" />;
      case 'music_shortcut':
        return <Music className={svgClass} aria-hidden="true" />;
      case 'art_shortcut':
        return <Palette className={svgClass} aria-hidden="true" />;
      case 'food_shortcut':
        return <Utensils className={svgClass} aria-hidden="true" />;
      case 'pet_shortcut':
        return <PawPrint className={svgClass} aria-hidden="true" />;
      case 'bosch':
      case 'makita':
      case 'dewalt':
        return <Hammer className={svgClass} aria-hidden="true" />;
      case 'tools_shortcut':
        return <Wrench className={svgClass} aria-hidden="true" />;
      case 'factory_shortcut':
        return <Factory className={svgClass} aria-hidden="true" />;
      case 'job_shortcut':
        return <Briefcase className={svgClass} aria-hidden="true" />;
      case 'service_shortcut':
        return <Wrench className={svgClass} aria-hidden="true" />;
      case 'truck_shortcut':
        return <Truck className={svgClass} aria-hidden="true" />;
      case 'boat_shortcut':
        return <Anchor className={svgClass} aria-hidden="true" />;
      case 'product_shortcut':
        return <Package className={svgClass} aria-hidden="true" />;
      default:
        return (
          <span className="font-mono-tabular text-[10px] font-extrabold leading-none tracking-tighter">
            {getMonogram(brandName)}
          </span>
        );
    }
  };

  return (
    <span
      className={`inline-flex items-center justify-center text-white shrink-0 shadow-xs ring-1 ring-black/10 dark:ring-white/15 ${boxClass} ${className}`}
      style={{ backgroundColor: bgColor }}
      aria-hidden="true"
    >
      {renderGlyph()}
    </span>
  );
};


import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  Baby,
  BedDouble,
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  Car,
  Hammer,
  Heart,
  Home,
  Laptop,
  Map as MapIcon,
  Music,
  Package,
  Palette,
  PawPrint,
  Refrigerator,
  Shirt,
  Smartphone,
  Sofa,
  Sprout,
  Tractor,
  Trophy,
  Truck,
  Utensils,
  Warehouse,
  Wrench,
  Zap,
} from 'lucide-react';
import type { ListingCategory } from '../types/marketplace';

interface ListingVisualProps {
  imageUrls?: string[];
  title: string;
  category: ListingCategory;
  className?: string;
  dataSaver?: boolean;
  priority?: boolean;
}

const CATEGORY_ICON_MAP: Record<ListingCategory, React.ComponentType<{ className?: string }>> = {
  Electronics: Laptop,
  'Mobile Phones & Tablets': Smartphone,
  'Computers & Gaming': Laptop,
  'Home & Living': Sofa,
  'Cameras & Audio': Camera,
  Fashion: Shirt,
  'Health & Beauty': Heart,
  'Kids, Baby & Toys': Baby,
  Sports: Trophy,
  'Books & Media': BookOpen,
  'Musical Instruments': Music,
  'Art & Collectibles': Palette,
  Appliances: Refrigerator,
  'Groceries & Fresh Food': Utensils,
  'Pets & Animals': PawPrint,
  'Tools & Hardware': Hammer,
  'Agriculture & Solar': Sprout,
  'Business & Industrial': Briefcase,
  'Jobs & Freelance': Briefcase,
  'Services & Repairs': Wrench,
  'Apartments & Flats': Building2,
  'Houses & Villas': Home,
  'Land & Plots': MapIcon,
  'Commercial & Offices': Briefcase,
  'Rooms & Rentals': BedDouble,
  'Agricultural & Farm Land': Sprout,
  'Warehouses & Industrial': Warehouse,
  'Cars & Sedans': Car,
  'SUVs & Trucks': Truck,
  'Motorcycles & Scooters': Bike,
  'Electric Vehicles': Zap,
  'Bicycles & E-Bikes': Bike,
  'Auto Parts': Wrench,
  'Commercial & Heavy Vehicles': Truck,
  'Tractors & Farm Machinery': Tractor,
  'Boats & Marine': Anchor,
};

function isSafeDisplayImageUrl(url: string): boolean {
  if (!url) return false;
  if (
    url.startsWith('/src/assets/images/') ||
    url.startsWith('/assets/') ||
    url.startsWith('/uploads/')
  ) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Renders verified listing photography with a clean bespoke architectural fallback
 * tailored to Products, Real Estate, and Auto categories (Zero-Broken-Image Policy).
 * Supports Data Saver mode for low-bandwidth regions with optional click-to-load.
 */
export const ListingVisual: React.FC<ListingVisualProps> = ({
  imageUrls,
  title,
  category,
  className = '',
  dataSaver = false,
  priority = false,
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [forceLoadInSaver, setForceLoadInSaver] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const candidateUrl = imageUrls?.[0] ?? '';
  const failed = failedUrl === candidateUrl;
  const imgLoaded = loadedUrl === candidateUrl;
  const hasValidPhoto = Boolean(candidateUrl && isSafeDisplayImageUrl(candidateUrl) && !failed);
  const showImage = hasValidPhoto && (!dataSaver || forceLoadInSaver);
  const Icon = CATEGORY_ICON_MAP[category] || Package;

  useEffect(() => {
    const el = imgRef.current;
    if (!showImage || !candidateUrl || !el || !el.complete) return;
    if (el.naturalWidth > 0) {
      setLoadedUrl(candidateUrl);
    } else {
      setFailedUrl(candidateUrl);
    }
  }, [showImage, candidateUrl]);

  if (showImage) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
        {!imgLoaded && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-br from-slate-200/80 via-slate-100 to-slate-200/80 dark:from-slate-800/80 dark:via-slate-900 dark:to-slate-800/80"
          />
        )}
        <img
          ref={imgRef}
          src={candidateUrl}
          alt={title}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={() => setLoadedUrl(candidateUrl)}
          onError={() => setFailedUrl(candidateUrl)}
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#EEF2F1] via-[#F7F8F7] to-[#E4ECEA] dark:from-[#13201F] dark:via-[#162624] dark:to-[#0F1918] p-6 text-center ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 240 180"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35 dark:opacity-20"
      >
        <circle cx="195" cy="36" r="56" stroke="#0D4A47" strokeWidth="1" fill="none" />
        <circle cx="42" cy="148" r="72" stroke="#FF5A36" strokeWidth="1" fill="none" />
      </svg>
      <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#0D4A47]/15 bg-white/90 text-[#0D4A47] dark:border-emerald-400/20 dark:bg-[#1B2C2A] dark:text-emerald-300">
        <Icon className="h-7 w-7" />
      </div>
      <p className="relative z-10 mt-3 max-w-[20ch] truncate text-xs font-medium text-slate-600 dark:text-slate-300">
        {category}
      </p>
      {hasValidPhoto && dataSaver && !forceLoadInSaver && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setForceLoadInSaver(true);
          }}
          className="relative z-10 mt-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#1B2C2A] px-2.5 py-1 text-[11px] font-semibold text-[#0D4A47] dark:text-emerald-300 hover:bg-white cursor-pointer"
        >
          Load Photo
        </button>
      )}
    </div>
  );
};

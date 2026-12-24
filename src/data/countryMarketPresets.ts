import type {
  CurrencyCode,
  FeatureKey,
  LanguageCode,
  ListingCategory,
  ListingCondition,
  MarketplaceVertical,
} from '../types/marketplace';
import { FEATURE_CATALOG } from '../types/marketplace';
import { getWorldCountry } from './worldLocations';

export interface CountryModelSpec {
  name: string;
  tagline?: string;
  features?: string[];
  defaultFuelType?: 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid';
}

export interface CountryBrandEntry {
  name: string;
  shortName?: string;
  iconKey?: string;
  brandColor?: string;
  easyHint?: string;
  popularModels: string[];
  modelSpecs?: CountryModelSpec[];
  brandFeatures?: string[];
  defaultFuelType?: 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid';
  highlightSpec?: string;
}

export interface CountryCategoryPreset {
  brands: CountryBrandEntry[];
  quickDetails: string[];
  detailLabel?: string;
  easyPostingTip?: string;
}

export interface CountryQuickShortcut {
  id: string;
  label: string;
  easySub: string;
  iconKey: string;
  color: string;
  vertical: MarketplaceVertical;
  category: ListingCategory;
  condition?: ListingCondition;
  defaultFuelType?: 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid';
}

export interface CountryMarketCatalog {
  countryCode: string;
  countryLabel: string;
  currencyHint?: string;
  autoTitleExamples?: string[];
  quickShortcuts?: CountryQuickShortcut[];
  categoryPresets: Partial<Record<ListingCategory, CountryCategoryPreset>>;
  verticalFallbackPresets: Partial<Record<MarketplaceVertical, CountryCategoryPreset>>;
}

const DEFAULT_QUICK_SHORTCUTS: CountryQuickShortcut[] = [
  {
    id: 'bikes',
    label: 'Bike / Scooter',
    easySub: '2-Wheelers & Mopeds',
    iconKey: 'bike_shortcut',
    color: '#CC0000',
    vertical: 'auto',
    category: 'Motorcycles & Scooters',
    defaultFuelType: 'Petrol',
  },
  {
    id: 'ev',
    label: 'EV / E-Scooter',
    easySub: 'Battery & Electric',
    iconKey: 'ev_shortcut',
    color: '#0D9488',
    vertical: 'auto',
    category: 'Electric Vehicles',
    defaultFuelType: 'Electric',
  },
  {
    id: 'cars',
    label: 'Cars & SUVs',
    easySub: 'Sedan, Hatch, 4x4',
    iconKey: 'car_shortcut',
    color: '#1D4ED8',
    vertical: 'auto',
    category: 'Cars & Sedans',
    defaultFuelType: 'Petrol',
  },
  {
    id: 'mobile',
    label: 'Mobile / Tablet',
    easySub: 'iPhone, Samsung, Xiaomi',
    iconKey: 'phone_shortcut',
    color: '#1428A0',
    vertical: 'products',
    category: 'Mobile Phones & Tablets',
  },
  {
    id: 'solar',
    label: 'Solar & Appliances',
    easySub: 'Inverter, AC, Fridge',
    iconKey: 'appliance_shortcut',
    color: '#EA580C',
    vertical: 'products',
    category: 'Appliances',
  },
  {
    id: 'property',
    label: 'House / Flat / Plot',
    easySub: 'Sale or Monthly Rent',
    iconKey: 'home_shortcut',
    color: '#0D4A47',
    vertical: 'real_estate',
    category: 'Houses & Villas',
  },
  {
    id: 'jobs',
    label: 'Jobs / Hiring',
    easySub: 'Full-Time, Remote, Riders',
    iconKey: 'jobs_shortcut',
    color: '#7C3AED',
    vertical: 'products',
    category: 'Jobs & Freelance',
  },
  {
    id: 'services',
    label: 'Services & Repairs',
    easySub: 'AC, Plumber, Movers, IT',
    iconKey: 'appliance_shortcut',
    color: '#0284C7',
    vertical: 'products',
    category: 'Services & Repairs',
  },
];

const GLOBAL_DEFAULT_CATALOG: CountryMarketCatalog = {
  countryCode: 'GLOBAL',
  countryLabel: 'Global International Brands',
  quickShortcuts: DEFAULT_QUICK_SHORTCUTS,
  categoryPresets: {
    'Motorcycles & Scooters': {
      detailLabel: 'Bike & Scooter Brands',
      easyPostingTip: 'Tap brand -> pick model -> tap condition & paperwork chips.',
      brands: [
        {
          name: 'Honda',
          iconKey: 'honda',
          easyHint: 'Reliable everyday bikes',
          popularModels: ['CB125F', 'PCX 125', 'CBR500R', 'CRF300L'],
          brandFeatures: ['Fuel Injection', 'Low Maintenance', 'Service Book Ready'],
          modelSpecs: [
            { name: 'CB125F', tagline: '125cc Commuter', features: ['5-Speed', 'Electric Start', 'Disc Brake'] },
            { name: 'PCX 125', tagline: 'Maxi Scooter · Automatic', features: ['Idle Stop', 'LED Lights', 'Under-Seat Storage'] },
            { name: 'CBR500R', tagline: 'Sport Twin · A2', features: ['ABS Brakes', 'Twin Cylinder', 'Clean Title'] },
            { name: 'CRF300L', tagline: 'Dual-Sport Trail', features: ['Long Travel Fork', 'Fuel Injected', 'On/Off Road'] },
          ],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'Yamaha',
          iconKey: 'yamaha',
          easyHint: 'Sport & maxi scooters',
          popularModels: ['MT-07', 'YZF-R3', 'NMAX 155', 'XT250'],
          brandFeatures: ['BlueCore / CP2 Engine', 'ABS', '2 Keys Included'],
          modelSpecs: [
            { name: 'MT-07', tagline: '689cc Torque Naked', features: ['ABS', 'Slipper Clutch', 'Quickshifter Ready'] },
            { name: 'YZF-R3', tagline: '321cc Sportbike', features: ['Digital Dash', 'ABS', 'Garage Kept'] },
            { name: 'NMAX 155', tagline: 'City Maxi Scooter', features: ['Keyless Smart Key', 'Traction Control', 'ABS'] },
            { name: 'XT250', tagline: 'Light Dual-Sport', features: ['Low Seat', 'Electric Start'] },
          ],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'Suzuki',
          iconKey: 'suzuki',
          easyHint: 'Cruisers & street bikes',
          popularModels: ['GSX-R600', 'Burgman 200', 'V-Strom 650'],
          brandFeatures: ['Smooth Engine', 'Original Paint', 'Complete Papers'],
          modelSpecs: [
            { name: 'GSX-R600', tagline: 'Supersport 600', features: ['Brembo Brakes', 'Clean Title', 'Fresh Tires'] },
            { name: 'Burgman 200', tagline: 'Touring Scooter', features: ['Large Windscreen', 'Twin-Helmet Trunk', 'ABS'] },
            { name: 'V-Strom 650', tagline: 'Adventure Tourer', features: ['Pannier Boxes', 'ABS', 'Heated Grips'] },
          ],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'Kawasaki',
          iconKey: 'generic',
          brandColor: '#16A34A',
          easyHint: 'Ninja & Versys series',
          popularModels: ['Ninja 400', 'Z650', 'Versys 650'],
          brandFeatures: ['Slipper Clutch', 'ABS', '1st Owner'],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'Vespa / Piaggio',
          iconKey: 'generic',
          brandColor: '#0284C7',
          easyHint: 'Classic steel scooters',
          popularModels: ['Primavera 150', 'Sprint 150', 'Liberty 125'],
          brandFeatures: ['Automatic CVT', 'Original Paint', 'Front Disc ABS'],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'KTM / BMW',
          iconKey: 'bmw',
          easyHint: 'Duke & GS Adventure',
          popularModels: ['Duke 390', 'G 310 R', 'F 900 GS'],
          brandFeatures: ['TFT Display', 'Ride Modes', 'Full Service Log'],
          defaultFuelType: 'Petrol',
        },
      ],
      quickDetails: ['1st Owner', 'Clean Title', 'Service History', 'ABS Brakes', 'Low Mileage', 'Helmet Included'],
    },
    'Electric Vehicles': {
      detailLabel: 'EV Car & E-Scooter Brands',
      easyPostingTip: 'Pick EV brand to auto-set Electric fuel + battery/range badges.',
      brands: [
        {
          name: 'Tesla',
          iconKey: 'tesla',
          easyHint: 'Long-range smart EVs',
          popularModels: ['Model 3', 'Model Y', 'Model S'],
          brandFeatures: ['Autopilot', 'Supercharger Ready', 'Mobile Charger Included'],
          modelSpecs: [
            { name: 'Model 3', tagline: 'Long Range / RWD Sedan', features: ['Glass Roof', 'Heat Pump', '88%+ Battery'] },
            { name: 'Model Y', tagline: 'Family Electric SUV', features: ['All-Wheel Drive', 'Tow Hitch', 'Warranty Active'] },
            { name: 'Model S', tagline: 'Performance Flagship', features: ['Air Suspension', 'Long Range'] },
          ],
          defaultFuelType: 'Electric',
        },
        {
          name: 'BYD',
          iconKey: 'byd',
          easyHint: 'Blade Battery EVs',
          popularModels: ['Atto 3', 'Dolphin', 'Seal', 'Sealion 7'],
          brandFeatures: ['Blade LFP Battery', '360° Camera', 'Rotating Screen'],
          defaultFuelType: 'Electric',
        },
        {
          name: 'NIU Electric',
          iconKey: 'yadea',
          brandColor: '#EF4444',
          easyHint: 'Smart city E-Scooters',
          popularModels: ['NQi GTS', 'MQi GT', 'KQi3 Pro'],
          brandFeatures: ['Removable Lithium Battery', 'App GPS Lock', 'Cruise Control'],
          defaultFuelType: 'Electric',
        },
        {
          name: 'Yadea',
          iconKey: 'yadea',
          easyHint: 'Top global E-Scooty',
          popularModels: ['G5', 'T5', 'E8S Pro', 'M6'],
          brandFeatures: ['Graphene / Lithium Battery', 'Reverse Gear', 'Digital Cluster'],
          defaultFuelType: 'Electric',
        },
        {
          name: 'Segway / Ninebot',
          iconKey: 'metro_ev',
          easyHint: 'Kick & E-Mopeds',
          popularModels: ['E110S', 'Max G2', 'E300SE'],
          brandFeatures: ['Fast Charger', 'App Unlock', 'Dual Suspension'],
          defaultFuelType: 'Electric',
        },
        {
          name: 'Hyundai / Kia EV',
          iconKey: 'hyundai',
          easyHint: '800V Fast-Charge EVs',
          popularModels: ['Ioniq 5', 'Ioniq 6', 'EV6'],
          brandFeatures: ['V2L Power Outlet', 'Ultra-Fast Charge', 'Battery Warranty'],
          defaultFuelType: 'Electric',
        },
      ],
      quickDetails: ['Lithium Battery', 'Fast Charger Included', '90%+ Battery Health', 'Zero Emissions', 'Warranty Active'],
    },
    'Cars & Sedans': {
      detailLabel: 'Popular Car Companies',
      easyPostingTip: 'Select company & car model — adds popular trim & condition details fast.',
      brands: [
        {
          name: 'Toyota',
          iconKey: 'toyota',
          easyHint: 'Highest resale & reliability',
          popularModels: ['Corolla', 'Camry', 'Yaris', 'Prius'],
          brandFeatures: ['Original Paint', 'Service History', 'Fuel Efficient'],
          modelSpecs: [
            { name: 'Corolla', tagline: 'Best-Selling Sedan', features: ['Automatic', 'Reverse Camera', 'Clean Interior'] },
            { name: 'Camry', tagline: 'Midsize / Hybrid', features: ['Dual-Zone AC', 'Adaptive Cruise', 'Leather Seats'] },
            { name: 'Yaris', tagline: 'Compact City Car', features: ['Push Start', 'Great Mileage', '1st Owner'] },
            { name: 'Prius', tagline: 'Hybrid Fuel Saver', features: ['Battery Checked', 'EV Mode', '22+ km/L'] },
          ],
          defaultFuelType: 'Hybrid',
        },
        {
          name: 'Honda',
          iconKey: 'honda',
          easyHint: 'i-VTEC sedans & hatches',
          popularModels: ['Civic', 'Accord', 'City', 'Fit'],
          brandFeatures: ['Paddle Shifters', 'Sunroof', 'Inspected'],
          modelSpecs: [
            { name: 'Civic', tagline: 'Turbo / Touring Sedan', features: ['Sunroof', 'Apple CarPlay', 'Alloy Wheels'] },
            { name: 'Accord', tagline: 'Executive Sedan', features: ['Honda Sensing', 'Leather Interior', 'Clean Title'] },
            { name: 'City', tagline: 'Spacious Family Sedan', features: ['Cruise Control', 'Fuel Saver', '1st Owner'] },
            { name: 'Fit', tagline: 'Compact Hatchback', features: ['Magic Seats', 'Easy Parking', 'Hybrid / Petrol'] },
          ],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'Hyundai / Kia',
          iconKey: 'hyundai',
          easyHint: 'Feature-packed sedans',
          popularModels: ['Elantra', 'Sonata', 'Forte', 'K5'],
          brandFeatures: ['CarPlay / Android Auto', 'Wireless Charger', 'Clean History'],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'Volkswagen',
          iconKey: 'vw',
          easyHint: 'German hatchbacks & sedans',
          popularModels: ['Golf', 'Passat', 'Jetta', 'Polo'],
          brandFeatures: ['DSG Automatic', 'Service Book', 'No Accidents'],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'BMW / Mercedes',
          iconKey: 'mercedes',
          easyHint: 'Luxury performance',
          popularModels: ['3 Series', 'C-Class', 'E-Class'],
          brandFeatures: ['AMG / M-Sport Package', 'Panoramic Roof', 'Full Agency Log'],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'Nissan / Mazda',
          iconKey: 'nissan',
          easyHint: 'Skyactiv & CVT sedans',
          popularModels: ['Altima', 'Sentra', 'Mazda 3'],
          brandFeatures: ['Push Start', 'Blind Spot Monitor', 'Clean Title'],
          defaultFuelType: 'Petrol',
        },
      ],
      quickDetails: ['1st Owner', 'Service Book', 'Original Paint', 'Automatic', 'No Accidents', 'Inspected'],
    },
    'SUVs & Trucks': {
      detailLabel: 'SUV & Pickup Brands',
      brands: [
        {
          name: 'Toyota',
          iconKey: 'toyota',
          easyHint: '4x4 & Family SUVs',
          popularModels: ['RAV4', 'Hilux', 'Land Cruiser', 'Fortuner'],
          brandFeatures: ['4x4 / AWD', 'Diff Lock', 'Tow Package'],
          defaultFuelType: 'Diesel',
        },
        {
          name: 'Ford',
          iconKey: 'ford',
          easyHint: 'Pickups & 4WD',
          popularModels: ['Ranger', 'F-150', 'Explorer'],
          brandFeatures: ['4WD', 'Crew Cab', 'Clean Carfax'],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'Kia / Hyundai',
          iconKey: 'kia',
          easyHint: 'Family Crossovers',
          popularModels: ['Sportage', 'Sorento', 'Tucson', 'Santa Fe'],
          brandFeatures: ['Panoramic Sunroof', 'AWD', 'Apple CarPlay'],
          defaultFuelType: 'Petrol',
        },
        {
          name: 'Nissan / Mitsubishi',
          iconKey: 'nissan',
          easyHint: 'Off-road & Pickups',
          popularModels: ['Patrol', 'X-Trail', 'Pajero', 'L200'],
          brandFeatures: ['7-Seater', '4x4 Low Range', 'Leather Interior'],
          defaultFuelType: 'Diesel',
        },
      ],
      quickDetails: ['4x4 / AWD', 'Leather Seats', 'Sunroof', 'Tow Package', '1st Owner', 'Full History'],
    },
    'Mobile Phones & Tablets': {
      detailLabel: 'Latest 2025/2026 Phone & Tablet Brands',
      easyPostingTip: 'Pick brand -> tap exact model -> select storage & box/warranty condition.',
      brands: [
        {
          name: 'Apple iPhone / iPad',
          iconKey: 'apple',
          easyHint: 'iPhone 16 / 15 / 14 & iPad Pro M4',
          popularModels: ['iPhone 16 Pro Max', 'iPhone 16', 'iPhone 15 Pro Max', 'iPad Air M2'],
          brandFeatures: ['Face ID Working', 'TrueTone On', 'Original Display', 'No Parts Changed'],
          modelSpecs: [
            { name: 'iPhone 16 Pro Max', tagline: 'A18 Pro · 6.9" OLED · Camera Control', features: ['256GB / 512GB / 1TB', 'Battery 99%+', 'Apple Warranty', 'Original Box'] },
            { name: 'iPhone 16', tagline: 'A18 · Action Button · 48MP', features: ['128GB / 256GB', 'Factory Unlocked', 'USB-C', 'Official Warranty'] },
            { name: 'iPhone 15 Pro Max', tagline: 'Titanium · 5x Telephoto', features: ['256GB / 512GB', 'USB-C', 'Battery 90%+', 'Waterpack Original'] },
            { name: 'iPad Air M2', tagline: 'M2 Chip · Pencil Pro Support', features: ['Wi-Fi / Cellular', '256GB', 'Keyboard Case'] },
          ],
        },
        {
          name: 'Samsung Galaxy',
          iconKey: 'samsung',
          easyHint: 'S25 / S24 / Z Fold & A55',
          popularModels: ['Galaxy S25 Ultra', 'S24 Ultra', 'A55 5G', 'Tab S10'],
          brandFeatures: ['Galaxy AI Ready', 'AMOLED 120Hz', 'Official Box & Cable'],
          modelSpecs: [
            { name: 'Galaxy S25 Ultra', tagline: 'Snapdragon Elite · Titanium · S-Pen', features: ['12GB / 256GB / 512GB', 'Galaxy AI', 'S-Pen Included', 'Box Pack'] },
            { name: 'S24 Ultra', tagline: '200MP · Built-in S-Pen', features: ['12GB / 256GB', 'Titanium Frame', 'S-Pen Included'] },
            { name: 'A55 5G', tagline: 'Metal Frame · IP67', features: ['8GB / 256GB', 'Dual SIM', 'Original Charger'] },
            { name: 'Tab S10', tagline: 'AMOLED Tablet + S-Pen', features: ['256GB', 'S-Pen in Box'] },
          ],
        },
        {
          name: 'Xiaomi / Redmi',
          iconKey: 'xiaomi',
          easyHint: 'Xiaomi 15, Note 14 Pro, Poco',
          popularModels: ['Xiaomi 15', 'Redmi Note 14 Pro', 'Poco X7 Pro'],
          brandFeatures: ['67W/120W Fast Charger', 'HyperOS', 'Complete Box'],
        },
        {
          name: 'Google Pixel',
          iconKey: 'google',
          easyHint: 'Best AI camera & clean Android',
          popularModels: ['Pixel 9 Pro', 'Pixel 9', 'Pixel 8a'],
          brandFeatures: ['OEM Unlocked', '7-Yr OS Updates', 'Clean Screen'],
        },
        {
          name: 'OnePlus / Oppo / Vivo',
          iconKey: 'oneplus',
          easyHint: 'OnePlus 13, Reno 13 & V40',
          popularModels: ['OnePlus 13', 'Oppo Reno 13', 'Vivo V40 Pro'],
          brandFeatures: ['SuperVOOC Charger', 'AMOLED 120Hz', 'Original Box'],
        },
      ],
      quickDetails: ['Factory Unlocked', 'Box & Cable', '128GB', '256GB', '512GB', '90%+ Battery', 'Official Warranty'],
    },
    'Computers & Gaming': {
      detailLabel: 'Laptop & Console Brands',
      brands: [
        {
          name: 'Apple Mac',
          iconKey: 'apple',
          easyHint: 'M1 / M2 / M3 MacBooks',
          popularModels: ['MacBook Pro M3', 'MacBook Air M2', 'Mac Mini'],
          brandFeatures: ['Low Battery Cycles', 'MagSafe Charger', 'No MDM Lock'],
        },
        {
          name: 'Dell / HP / Lenovo',
          iconKey: 'dell',
          easyHint: 'Business & Ultrabooks',
          popularModels: ['XPS 13', 'ThinkPad X1', 'Spectre x360', 'Legion 5'],
          brandFeatures: ['Backlit Keyboard', 'Touchscreen', 'Original Adapter'],
        },
        {
          name: 'ASUS / MSI / Acer',
          iconKey: 'hp',
          easyHint: 'RTX Gaming Laptops',
          popularModels: ['ROG Zephyrus', 'TUF Gaming', 'Predator Helios'],
          brandFeatures: ['RTX Graphics', '144Hz+ Screen', 'Box Available'],
        },
        {
          name: 'Sony PlayStation / Xbox / Nintendo',
          iconKey: 'sony',
          easyHint: 'Consoles & Controllers',
          popularModels: ['PS5 Slim', 'Xbox Series X', 'Switch OLED'],
          brandFeatures: ['2 Controllers', 'Disc Edition', 'Never Repaired'],
        },
      ],
      quickDetails: ['16GB RAM', '512GB SSD', '1TB SSD', 'Original Box', 'Under Warranty', 'Mint Condition'],
    },
    Appliances: {
      detailLabel: 'Home Appliance Brands',
      brands: [
        {
          name: 'LG / Samsung',
          iconKey: 'lg',
          easyHint: 'Inverter Fridges, ACs, Washers',
          popularModels: ['Inverter Fridge', 'Front-Load Washer', 'Dual Inverter AC'],
          brandFeatures: ['Inverter Compressor', 'Energy Saver', 'Under Warranty'],
        },
        {
          name: 'Bosch / Whirlpool',
          iconKey: 'generic',
          brandColor: '#334155',
          easyHint: 'Dishwashers & Dryers',
          popularModels: ['Dishwasher', 'Washer Dryer', 'Double Door Fridge'],
          brandFeatures: ['Silent Motor', 'Tested Working', 'Delivery Available'],
        },
        {
          name: 'Dyson / Philips / Breville',
          iconKey: 'generic',
          brandColor: '#7C3AED',
          easyHint: 'Kitchen & Vacuum Tech',
          popularModels: ['V15 Vacuum', 'Air Fryer XXL', 'Espresso Barista'],
          brandFeatures: ['Original Attachments', 'Clean Filter', 'Box & Manual'],
        },
      ],
      quickDetails: ['Energy Inverter', 'Box & Manual', 'Under Warranty', 'Delivery Available', 'Tested Working'],
    },
    'Agriculture & Solar': {
      detailLabel: 'Solar & Inverter Brands',
      brands: [
        {
          name: 'Longi / Jinko / Canadian Solar',
          iconKey: 'inverex',
          easyHint: 'N-Type Bifacial Panels',
          popularModels: ['585W Bifacial N-Type', '550W Mono PERC'],
          brandFeatures: ['Tier-1 Documented', 'Original Barcode', '25-Yr Performance'],
        },
        {
          name: 'Huawei / Deye / Growatt',
          iconKey: 'gree',
          easyHint: 'Hybrid & On-Grid Inverters',
          popularModels: ['5kW Hybrid Inverter', '10kW On-Grid', '6kW IP65'],
          brandFeatures: ['IP65 Waterproof', 'Dual MPPT', 'Wi-Fi App Monitoring'],
        },
        {
          name: 'Pylontech / BYD Battery',
          iconKey: 'byd',
          easyHint: 'LiFePO4 Solar Batteries',
          popularModels: ['48V 100Ah Lithium', '5kWh LiFePO4 Wall'],
          brandFeatures: ['6000+ Cycles', 'BMS Communication', 'Warranty Active'],
        },
      ],
      quickDetails: ['N-Type Bifacial', 'Net Metering Ready', 'MPPT Hybrid', 'Warranty Card', 'Installation Available'],
    },
    Electronics: {
      detailLabel: 'TVs, Soundbars & Smart Tech',
      easyPostingTip: 'Pick your electronics brand and highlight warranty & condition.',
      brands: [
        { name: 'Sony / LG', shortName: 'Sony / LG', iconKey: 'sony', easyHint: '4K OLED & Bravia TVs', popularModels: ['Bravia 55" 4K', 'LG C3 OLED', 'Soundbar Atmos'], brandFeatures: ['4K UHD HDR', 'Original Remote', 'HDMI 2.1'] },
        { name: 'Samsung / TCL / Hisense', shortName: 'Samsung / TCL', iconKey: 'tv_shortcut', brandColor: '#1428A0', easyHint: 'QLED & Google Smart TVs', popularModels: ['QLED 55" Smart TV', 'TCL C645 QLED', '4K UHD Google TV'], brandFeatures: ['Google TV OS', 'Wall Mount Included', 'Zero Dead Pixels'] },
        { name: 'Epson / Anker / Hikvision', shortName: 'Epson / Hikvision', iconKey: 'camera_shortcut', easyHint: 'Projectors, CCTV & Routers', popularModels: ['4K Projector', 'CCTV 4-Cam Kit', 'TP-Link Wi-Fi 6'], brandFeatures: ['Complete Cables', 'Tested Working', 'Box & Adapter'] },
      ],
      quickDetails: ['Original Remote & Stand', 'Zero Dead Pixels', 'Official Warranty', 'Original Box', 'Tested Working'],
    },
    'Home & Living': {
      detailLabel: 'Furniture & Living Styles',
      easyPostingTip: 'Select wood/material & size highlights buyers look for.',
      brands: [
        { name: 'IKEA / Modern Home', shortName: 'IKEA / Modern', iconKey: 'ikea', easyHint: 'Minimalist Desks, Sofas & Beds', popularModels: ['L-Shape Sectional Sofa', 'Queen Storage Bed', 'Ergonomic Office Desk'], brandFeatures: ['Clean Upholstery', 'Zero Scratches', 'Easy Disassembly'] },
        { name: 'Solid Wood / Artisan Crafted', shortName: 'Solid Wood', iconKey: 'sofa_shortcut', brandColor: '#7C2D12', easyHint: 'Sheesham, Teak & Oak Sets', popularModels: ['6-Seater Dining Table', 'Chiniot Sofa Set', 'King Carved Bed'], brandFeatures: ['100% Solid Wood', 'Termite Treated', 'Fresh Polish'] },
      ],
      quickDetails: ['Solid Wood', 'Clean Fabric (No Stains)', 'Pet-Free / Smoke-Free', 'Minor Wear Only', 'Delivery Help Available'],
    },
    Fashion: {
      detailLabel: 'Clothing, Shoes, Watches & Bags',
      easyPostingTip: 'Mention exact size, fabric or authenticity proof.',
      brands: [
        { name: 'Nike / Adidas / Puma', shortName: 'Nike / Adidas', iconKey: 'nike', easyHint: 'Sneakers & Activewear', popularModels: ['Air Force 1', 'Ultraboost', 'Running Trainers'], brandFeatures: ['100% Original Pair', 'Clean Soles', 'Size Tag Clear'] },
        { name: 'Seiko / Tissot / Casio', shortName: 'Seiko / Casio', iconKey: 'rolex', easyHint: 'Original Watches & Timepieces', popularModels: ['Seiko 5 Automatic', 'G-Shock', 'Tissot PRX'], brandFeatures: ['Original Box & Links', 'Working Perfectly', 'Scratchless Glass'] },
        { name: 'Zara / H&M / Unstitched', shortName: 'Apparel & Couture', iconKey: 'fashion_shortcut', easyHint: 'Jackets, Kurtas, Bridal & Bags', popularModels: ['Bridal / Festive Dress', 'Winter Coat', 'Leather Tote Bag'], brandFeatures: ['Brand New With Tags', 'Worn Once', 'Original Packing'] },
      ],
      quickDetails: ['100% Authentic', 'Brand New With Tags', 'Worn Once Only', 'Size Checked', 'Original Pouch / Box'],
    },
    'Health & Beauty': {
      detailLabel: 'Skincare, Fragrances & Wellness',
      easyPostingTip: 'Buyers check seal, batch code & expiry date first.',
      brands: [
        { name: 'Perfumes & Fragrances', shortName: 'Original Scents', iconKey: 'beauty_shortcut', easyHint: 'Eau de Parfum & Attar', popularModels: ['100ml Sealed EDP', 'Gift Set', 'Concentrated Oud'], brandFeatures: ['Batch Code Verifiable', 'Sealed / Boxed', 'Long Lasting'] },
        { name: 'Philips / Braun / Dyson', shortName: 'Grooming & Hair', iconKey: 'beauty_shortcut', brandColor: '#0284C7', easyHint: 'Trimmers, Dryers & Skincare', popularModels: ['Airwrap Styler', 'Beard Trimmer Pro', 'IPL Hair Removal'], brandFeatures: ['Sanitized & Clean', 'Original Attachments', 'Dual Voltage'] },
      ],
      quickDetails: ['Sealed & Unused', '100% Original Batch Code', 'Long Expiry Date', 'Complete Gift Box'],
    },
    'Kids, Baby & Toys': {
      detailLabel: 'Strollers, Cribs & Educational Toys',
      easyPostingTip: 'Highlight safety, cleanliness & age suitability.',
      brands: [
        { name: 'Graco / Chicco / Joie', shortName: 'Graco / Chicco', iconKey: 'baby_shortcut', easyHint: 'Strollers, Car Seats & Cribs', popularModels: ['Travel System Stroller', 'Wooden Baby Cot', 'ISOFIX Car Seat'], brandFeatures: ['Washable Liner', 'Safety Harness Checked', 'Foldable Frame'] },
        { name: 'LEGO / Hot Wheels / Kids Cycle', shortName: 'LEGO / Toys', iconKey: 'baby_shortcut', brandColor: '#EA580C', easyHint: 'Ride-On Cars, Building Sets', popularModels: ['LEGO Complete Set', '12V Ride-On Car', 'Balance Bike'], brandFeatures: ['All Pieces Complete', 'Battery Charger Ready', 'Sanitized Clean'] },
      ],
      quickDetails: ['Sanitized & Clean', 'Safety Locks Tested', 'All Parts Complete', 'Gently Used', 'Smoke-Free Home'],
    },
    'Cameras & Audio': {
      detailLabel: 'Cameras, Lenses, Drones & Audio',
      easyPostingTip: 'Add shutter count, lens clean status or battery cycle count.',
      brands: [
        { name: 'Sony Alpha / Canon / Nikon', shortName: 'Sony / Canon', iconKey: 'canon', easyHint: 'DSLR, Mirrorless & Lenses', popularModels: ['Sony A7 IV', 'Canon EOS R6', '50mm f/1.8 Lens'], brandFeatures: ['Low Shutter Count', 'No Sensor Dust', 'No Fungus in Lens'] },
        { name: 'DJI / GoPro', shortName: 'DJI / GoPro', iconKey: 'dji', easyHint: 'Drones, Gimbals & Action Cams', popularModels: ['DJI Mini 4 Pro', 'Osmo Pocket 3', 'GoPro Hero 12'], brandFeatures: ['Fly More Combo', 'Never Crashed', 'Extra Batteries'] },
        { name: 'JBL / Bose / Sony Audio', shortName: 'JBL / Bose', iconKey: 'audio_shortcut', easyHint: 'ANC Headphones & Party Speakers', popularModels: ['Sony WH-1000XM5', 'JBL PartyBox', 'AirPods Pro 2'], brandFeatures: ['Original ANC Audio', 'Long Battery Life', 'Carrying Case'] },
      ],
      quickDetails: ['No Fungus / Clean Glass', 'Low Shutter Count', 'Original Charger & Strap', 'Never Repaired', 'Carry Bag Included'],
    },
    Sports: {
      detailLabel: 'Fitness Machines, Cricket & Outdoor',
      easyPostingTip: 'Add weight capacity, dimensions or accessories included.',
      brands: [
        { name: 'Treadmills & Home Gym', shortName: 'Gym & Weights', iconKey: 'sport_shortcut', easyHint: 'Treadmills, Dumbbells & Benches', popularModels: ['Motorized Treadmill', '20kg Adjustable Dumbbells', 'Spin Bike'], brandFeatures: ['Silent Motor', 'Incline Working', 'Heavy Duty Frame'] },
        { name: 'CA / Gray-Nicolls / Yonex', shortName: 'CA / Yonex', iconKey: 'sport_shortcut', brandColor: '#0D4A47', easyHint: 'English Willow Bats & Rackets', popularModels: ['Grade-A English Willow', 'Padel / Tennis Racket', 'Camping Tent 4-Person'], brandFeatures: ['Knocked & Ready', 'Zero Cracks', 'Kit Bag Included'] },
      ],
      quickDetails: ['Clean & Sanitized', 'Zero Cracks / Welds', 'Accessories Included', 'Home Pickup Ready'],
    },
    'Books & Media': {
      detailLabel: 'Books, Study Guides & Stationery',
      easyPostingTip: 'Mention edition year, syllabus match & page condition.',
      brands: [],
      quickDetails: ['Latest Edition', 'Clean Pages (No Marking)', 'Original Print (Not Pirated)', 'Complete Volume Set', 'Bundle Discount'],
    },
    'Musical Instruments': {
      detailLabel: 'Guitars, Keyboards, Folk & Studio',
      easyPostingTip: 'Pick instrument family & highlight tuning, pickups or gig bag.',
      brands: [
        { name: 'Yamaha / Roland / Casio', shortName: 'Yamaha / Roland', iconKey: 'music_shortcut', easyHint: 'Keyboards, Acoustic & Drums', popularModels: ['Yamaha PSR-E373', 'Yamaha F310 Guitar', 'Roland Electronic Kit'], brandFeatures: ['Clean Fretboard / Keys', 'Fresh Strings', 'Adapter & Stand'] },
        { name: 'Fender / Gibson / Traditional', shortName: 'Fender / Folk', iconKey: 'music_shortcut', brandColor: '#B45309', easyHint: 'Electric Guitars, Rabab & Tabla', popularModels: ['Fender Stratocaster', 'Handcrafted Rabab', 'Studio Audio Interface'], brandFeatures: ['Straight Neck', 'Original Pickups', 'Hard Case / Bag'] },
      ],
      quickDetails: ['Straight Neck & Action', 'All Keys / Strings Working', 'Gig Bag Included', 'Power Adapter Included'],
    },
    'Art & Collectibles': {
      detailLabel: 'Canvas Art, Calligraphy & Antiques',
      easyPostingTip: 'Specify frame size, medium (oil/acrylic/brass) or era.',
      brands: [],
      quickDetails: ['Handcrafted Original', 'Framed & Ready to Hang', 'Certificate of Authenticity', 'Safe Bubble-Wrap Delivery'],
    },
    'Groceries & Fresh Food': {
      detailLabel: 'Farm Fresh, Organic & Pantry Highlights',
      easyPostingTip: 'Specify net weight (kg/g), harvest batch & packaging.',
      brands: [],
      quickDetails: ['100% Pure & Organic', 'Fresh Harvest Batch', 'Hygienically Packed', 'Sealed Food-Grade Jar', 'Same-Day Local Delivery'],
    },
    'Pets & Animals': {
      detailLabel: 'Pet Health, Vaccination & Care Details',
      easyPostingTip: 'Share age, breed clarity, vaccination card & diet habits.',
      brands: [],
      quickDetails: ['Vaccinated (Card Available)', 'Vet Health Checked', 'Litter / Potty Trained', 'Tame & Playful', 'Starter Food Included'],
    },
    'Tools & Hardware': {
      detailLabel: 'Power Tools, Generators & Workshop',
      easyPostingTip: 'Pick tool brand & confirm battery health, voltage or amperage.',
      brands: [
        { name: 'Bosch / Makita / DeWalt', shortName: 'Bosch / Makita', iconKey: 'bosch', easyHint: 'Cordless Drills, Grinders & Saws', popularModels: ['18V Brushless Drill', 'Angle Grinder', 'Laser Level Kit'], brandFeatures: ['Original Charger & 2 Batteries', 'Brushless Motor', 'Hard Case Included'] },
        { name: 'Honda / Hyundai / Total Generators', shortName: 'Generators & Tools', iconKey: 'tools_shortcut', brandColor: '#EA580C', easyHint: 'Pure Copper Generators & Toolboxes', popularModels: ['3.5kVA Pure Copper Gen', 'Welding Inverter', '100-Pc Mechanic Kit'], brandFeatures: ['100% Copper Winding', 'Fresh Oil Service', 'Starts on First Pull'] },
      ],
      quickDetails: ['100% Copper Winding', 'Original Batteries & Charger', 'Tested Under Load', 'Carry Case Included'],
    },
    'Business & Industrial': {
      detailLabel: 'Commercial, Shop & Restaurant Gear',
      easyPostingTip: 'Highlight production capacity, power phase & inspection availability.',
      brands: [],
      quickDetails: ['Commercial Grade Steel', 'Single / 3-Phase Ready', 'Demo Available On Site', 'Service History Kept', 'Bulk / Wholesale Option'],
    },
    'Jobs & Freelance': {
      detailLabel: 'Hiring Department, Role & Shift Mode',
      easyPostingTip: 'Select department & role — clear monthly/hourly salary, shift timing & remote mode boost applications.',
      brands: [
        {
          name: 'IT, AI & Remote Tech',
          shortName: 'Tech / Remote',
          iconKey: 'jobs_shortcut',
          easyHint: 'Software, UI/UX, Support & E-Commerce',
          popularModels: ['Frontend / React Dev', 'Digital Marketing Specialist', 'E-Commerce Store Manager', 'Graphic & Video Editor'],
          brandFeatures: ['Remote / Work From Home', 'Flexible Hours', 'Monthly Paid'],
        },
        {
          name: 'Sales, Retail & Operations',
          shortName: 'Sales / Office',
          iconKey: 'jobs_shortcut',
          brandColor: '#0D4A47',
          easyHint: 'Showroom, Cashiers, Office Admin',
          popularModels: ['Sales Executive', 'Accounts & Cashier', 'Showroom Supervisor', 'Call Center Agent'],
          brandFeatures: ['Fixed Salary + Commission', 'Full-Time', 'Training Provided'],
        },
        {
          name: 'Drivers, Riders & Technicians',
          shortName: 'Riders / Skilled',
          iconKey: 'bike_shortcut',
          brandColor: '#EA580C',
          easyHint: 'Delivery Riders, AC/Solar Tech, Chefs',
          popularModels: ['Delivery Rider (Bike)', 'Car / Van Driver', 'AC & Solar Technician', 'Restaurant Chef / Barista'],
          brandFeatures: ['Fuel / Meals Allowance', 'Weekly or Monthly Pay', 'Immediate Joining'],
        },
      ],
      quickDetails: ['Full-Time', 'Part-Time', 'Remote / Work From Home', 'On-Site', 'Hybrid', 'Urgent Hiring', 'Training Provided', 'Salary + Bonus'],
    },
    'Services & Repairs': {
      detailLabel: 'Service Guarantees & Coverage',
      easyPostingTip: 'Highlight inspection fee, warranty on labor & home-visit hours.',
      brands: [],
      quickDetails: ['Home Visit Available', 'Same-Day Service', 'Certified Technician', 'Work Warranty Included', 'Upfront Estimate', 'Emergency 24/7'],
    },
    'Apartments & Flats': {
      detailLabel: 'Apartment Features & Building Amenities',
      brands: [],
      quickDetails: ['Corner / Sunlit Flat', 'Reserved Parking', '24/7 Lift & Backup', 'Gated Security', 'Metro / Transit Nearby', 'Ready to Move'],
    },
    'Houses & Villas': {
      detailLabel: 'House Features & Utilities',
      brands: [],
      quickDetails: ['Direct Owner', 'Corner Unit', 'Covered Car Porch', 'Servant Quarter', 'Possession Ready', 'Near Park & Mosque'],
    },
    'Land & Plots': {
      detailLabel: 'Plot Status & Paperwork',
      brands: [],
      quickDetails: ['Possession Ready', 'Corner Plot', 'Main Boulevard Facing', 'Clear Title / Registry', 'Utilities Available Nearby'],
    },
    'Commercial & Offices': {
      detailLabel: 'Commercial Space Highlights',
      brands: [],
      quickDetails: ['Main Road Frontage', 'High Footfall Area', 'Backup Generator', 'Dedicated Parking', 'Glass Partition Ready'],
    },
    'Rooms & Rentals': {
      detailLabel: 'Room & Rental Comforts',
      brands: [],
      quickDetails: ['Furnished Room', 'Attached Bath', 'High-Speed Wi-Fi', 'Bills Included', 'Separate Entrance', 'Near University / Metro'],
    },
    'Agricultural & Farm Land': {
      detailLabel: 'Farm Land & Water Access',
      brands: [],
      quickDetails: ['Canal + Tube Well Water', 'Fertile Loam Soil', 'Solar Tube Well', 'Paved Road Access', 'Clear Ownership Papers'],
    },
    'Warehouses & Industrial': {
      detailLabel: 'Warehouse & Factory Specs',
      brands: [],
      quickDetails: ['3-Phase Industrial Meter', '40ft Container Access', 'High Roof / Mezzanine', 'Loading Dock', '24/7 Security Gate'],
    },
    'Bicycles & E-Bikes': {
      detailLabel: 'Bicycle & E-Bike Brands & Specs',
      brands: [
        { name: 'Giant / Trek / Specialized', shortName: 'Giant / Trek', iconKey: 'bicycle_shortcut', easyHint: 'Alloy MTB & Road Cycles', popularModels: ['29" Hydraulic MTB', '700c Road Bike', 'Gravel Hybrid'], brandFeatures: ['Shimano Gears', 'Hydraulic Disc Brakes', 'Alloy Frame'] },
        { name: 'E-Bike / Folding Cycles', shortName: 'E-Bikes', iconKey: 'ev_shortcut', brandColor: '#059669', easyHint: 'Pedal-Assist Electric Cycles', popularModels: ['36V City E-Bike', 'Folding Commuter E-Bike'], brandFeatures: ['Removable Battery', 'Charger Included', 'Shimano 7-Speed'] },
      ],
      quickDetails: ['Alloy Lightweight Frame', 'Shimano Gear Set', 'Disc Brakes', 'Zero Rust / Straight Rims', 'Helmet / Lock Included'],
    },
    'Auto Parts': {
      detailLabel: 'Auto Parts, Tires, Batteries & Audio',
      brands: [
        { name: 'Yokohama / Michelin / Bridgestone', shortName: 'Tires & Rims', iconKey: 'car_shortcut', easyHint: 'Fresh Date Tyres & Alloy Rims', popularModels: ['Yokohama BlueEarth', 'Alloy Rims 16"/17"', '4x4 Off-Road Tyres'], brandFeatures: ['90%+ Tread Left', 'No Punctures / Patches', 'Fresh Manufacturing Date'] },
        { name: 'Android Panels / Dashcams / LEDs', shortName: 'Car Audio & Tech', iconKey: 'audio_shortcut', easyHint: 'Apple CarPlay, Android IPS, 70mai', popularModels: ['IPS CarPlay Screen', '70mai Dashcam', 'H4/H11 LED Projector'], brandFeatures: ['Plug & Play Frame', 'Reverse Camera Included', 'Tested Working'] },
      ],
      quickDetails: ['Genuine OEM Part', 'Tested Working', 'Zero Cracks / Repairs', 'Direct Fitment'],
    },
    'Commercial & Heavy Vehicles': {
      detailLabel: 'Cargo Pickups, Trucks, Buses & Loaders',
      brands: [
        { name: 'Isuzu / Hino / Mazda / Hyundai', shortName: 'Hino / Isuzu', iconKey: 'truck_shortcut', easyHint: 'Cargo Trucks, Shehzore & Coaster', popularModels: ['Hino 300 Box Truck', 'Isuzu NPR', 'Mazda T3500', 'Hyundai Porter'], brandFeatures: ['Original Engine Sealed', 'Heavy Duty Chassis', 'Route Permit Valid'] },
        { name: 'Suzuki Ravi / Changan / Qingqi', shortName: 'Mini Loaders', iconKey: 'truck_shortcut', brandColor: '#0F766E', easyHint: 'Pickup Vans & Loader Rickshaws', popularModels: ['Suzuki Ravi Pickup', 'Changan Karvaan', '200cc Cargo Loader'], brandFeatures: ['Commercial Passed', 'Fresh Tyres', '1st Owner'] },
      ],
      quickDetails: ['Passing & Fitness Valid', 'Original Chassis & Engine', '1st Owner', 'Ready for Route'],
    },
    'Tractors & Farm Machinery': {
      detailLabel: 'Tractors & Agricultural Machinery',
      brands: [
        { name: 'Massey Ferguson / New Holland / John Deere', shortName: 'Massey / NH', iconKey: 'millat', easyHint: '50HP–85HP Farm Tractors', popularModels: ['MF-385', 'Fiat 640', 'John Deere 5055D'], brandFeatures: ['Sealed Diesel Engine', 'Strong PTO & Hydraulics', 'Clean Tires'] },
      ],
      quickDetails: ['1st Owner', 'Original Sealed Engine', 'Strong Hydraulics', 'All Documents Clear'],
    },
    'Boats & Marine': {
      detailLabel: 'Boats, Jet Skis & Outboard Motors',
      brands: [
        { name: 'Yamaha Marine / Sea-Doo / Suzuki Marine', shortName: 'Yamaha Marine', iconKey: 'boat_shortcut', easyHint: 'Outboards, Jet Skis & Cruisers', popularModels: ['Yamaha 4-Stroke Outboard', 'Sea-Doo Spark', 'Fiberglass Speedboat'], brandFeatures: ['Low Engine Hours', 'Freshwater Flushed', 'Galvanized Trailer Included'] },
      ],
      quickDetails: ['Low Engine Hours', 'Clean Hull (No Osmosis)', 'Trailer Included', 'Registration Clear'],
    },
  },
  verticalFallbackPresets: {
    products: {
      detailLabel: 'Quick Item Details',
      brands: [],
      quickDetails: ['Ready for Pickup', 'Delivery Available', 'Receipts / Invoice Kept', 'Warranty Active'],
    },
    real_estate: {
      detailLabel: 'Property Quick Features',
      brands: [],
      quickDetails: ['Possession Ready', 'Parking Included', 'Corner Unit', 'Furnished', 'Near Transit', 'Direct Owner'],
    },
    auto: {
      detailLabel: 'Vehicle Quick Details',
      brands: [],
      quickDetails: ['1st Owner', 'Original Documents', 'Low Mileage', 'Service History', 'Title Ready'],
    },
  },
};

export const COUNTRY_MARKET_CATALOGS: Record<string, CountryMarketCatalog> = {
  PK: {
    countryCode: 'PK',
    countryLabel: 'Pakistan Top Brands & Easy Words',
    quickShortcuts: [
      {
        id: 'pk_bike',
        label: 'Bike / Motorcycle',
        easySub: 'Honda 70/125, YBR, Suzuki',
        iconKey: 'bike_shortcut',
        color: '#CC0000',
        vertical: 'auto',
        category: 'Motorcycles & Scooters',
        defaultFuelType: 'Petrol',
      },
      {
        id: 'pk_ev',
        label: 'EV Scooty (Bijli Wali)',
        easySub: 'Yadea, Jolta, Metro, Evee',
        iconKey: 'ev_shortcut',
        color: '#0D9488',
        vertical: 'auto',
        category: 'Electric Vehicles',
        defaultFuelType: 'Electric',
      },
      {
        id: 'pk_car',
        label: 'Car / Gaari',
        easySub: 'Corolla, Civic, Alto, Cultus',
        iconKey: 'car_shortcut',
        color: '#1D4ED8',
        vertical: 'auto',
        category: 'Cars & Sedans',
        defaultFuelType: 'Petrol',
      },
      {
        id: 'pk_mobile',
        label: 'Mobile Phone',
        easySub: 'PTA / Non-PTA · iPhone, Infinix',
        iconKey: 'phone_shortcut',
        color: '#1428A0',
        vertical: 'products',
        category: 'Mobile Phones & Tablets',
      },
      {
        id: 'pk_solar',
        label: 'Solar & Inverter',
        easySub: 'Inverex, Longi, Jinko, Batteries',
        iconKey: 'solar_shortcut',
        color: '#EA580C',
        vertical: 'products',
        category: 'Agriculture & Solar',
      },
      {
        id: 'pk_house',
        label: 'Ghar / Plot (Marla)',
        easySub: 'DHA, Bahria, 5/10 Marla',
        iconKey: 'home_shortcut',
        color: '#0D4A47',
        vertical: 'real_estate',
        category: 'Houses & Villas',
      },
      {
        id: 'pk_jobs',
        label: 'Jobs / Naukri',
        easySub: 'Office, Rider, Remote, Tech',
        iconKey: 'jobs_shortcut',
        color: '#7C3AED',
        vertical: 'products',
        category: 'Jobs & Freelance',
      },
    ],
    categoryPresets: {
      'Motorcycles & Scooters': {
        detailLabel: 'Pakistan Bike Companies & Easy Details',
        easyPostingTip: 'Apni bike ki company aur model tap karein — Smart Card, Biometric aur specs khud add ho jayenge.',
        brands: [
          {
            name: 'Honda Atlas',
            shortName: 'Honda',
            iconKey: 'honda',
            easyHint: 'Sab se zyada resale · CD 70 / CG 125',
            popularModels: ['CD 70', 'CD 70 Dream', 'Pridor 100', 'CG 125', 'CG 125 Gold', 'CB 125F', 'CB 150F'],
            brandFeatures: ['Original Tanky Tapay', 'Sealed Engine (Non-Opened)', 'Kick Start', 'Parts Har Jagah Available'],
            modelSpecs: [
              { name: 'CD 70', tagline: '60+ km/L Petrol Average · 4-Speed', features: ['Kick Start', 'Red / Black Color', '60+ km/L Average', 'Lightweight Frame'] },
              { name: 'CD 70 Dream', tagline: 'Sporty Visor & Comfort Seat', features: ['Kick Start', 'Fuel Saver', 'Digital/Sporty Meter'] },
              { name: 'Pridor 100', tagline: '100cc Smooth Family Ride', features: ['Long Seat', 'Bright Headlight', 'Heavy Shocks'] },
              { name: 'CG 125', tagline: 'High Pick · Euro II Engine', features: ['Original Sound', '4-Speed Classic', 'Self/Kick Option', 'Mint Tanky Tapay'] },
              { name: 'CG 125 Gold', tagline: 'Self Start + Alloy Rims · 5-Speed', features: ['Self Start Button', 'Gold Alloy Rims', '5-Speed Gear', 'Special Edition'] },
              { name: 'CB 125F', tagline: 'Self Start + Front Disc Brake', features: ['Self Start', 'Front Disc Brake', 'Alloy Rims', '5-Speed'] },
              { name: 'CB 150F', tagline: 'Touring Sport · Self Start + Disc', features: ['150cc Balancer Engine', 'Self Start', 'Disc Brake', 'Dipper & Kill Switch'] },
            ],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Yamaha Pakistan',
            shortName: 'Yamaha',
            iconKey: 'yamaha',
            easyHint: 'Self Start + Alloy Rims · YBR / YB',
            popularModels: ['YBR 125', 'YBR 125G', 'YB 125Z', 'YB 125Z DX'],
            brandFeatures: ['Self Start', 'Engine Balancer (Zero Vibration)', 'Digital Gear Indicator'],
            modelSpecs: [
              { name: 'YBR 125', tagline: 'Alloy Rims · Front Disc · Self Start', features: ['Self Start', 'Front Disc Brake', 'Alloy Rims', 'Fuel Gauge + Gear Meter'] },
              { name: 'YBR 125G', tagline: 'Matte / Off-Road Tyres + Guard', features: ['Self Start', 'Off-Road Tyres', 'Round Headlight + Visor', 'High Clearance'] },
              { name: 'YB 125Z', tagline: 'Durable Family 125cc', features: ['Kick / Self Start', 'Heavy Carrier', 'High Mileage'] },
              { name: 'YB 125Z DX', tagline: 'Self Start + Alloy Rims + Disc', features: ['Self Start', 'Alloy Rims', 'Disc Brake'] },
            ],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Suzuki Pakistan',
            shortName: 'Suzuki',
            iconKey: 'suzuki',
            easyHint: 'Soft suspension · GD 110S / GS 150',
            popularModels: ['GD 110S', 'GS 150', 'GR 150', 'GSX 125'],
            brandFeatures: ['Self Start', 'Soft Shocks', '4-Stroke Japanese Tech'],
            modelSpecs: [
              { name: 'GD 110S', tagline: '110cc Alloy Rims + Self Start', features: ['Self Start', 'Alloy Rims', '50+ km/L Average', 'Soft Seat'] },
              { name: 'GS 150', tagline: 'Touring King · 150cc', features: ['Self Start', 'Powerful Pickup', 'Long Tour Ready'] },
              { name: 'GR 150', tagline: 'Executive 150cc · Disc Brake', features: ['Self Start', 'Front Disc', 'Heavy Comfort Frame'] },
              { name: 'GSX 125', tagline: 'Twin-Cylinder Style · Digital Meter', features: ['Self Start', 'Front Disc', 'Tubeless Tyres', '5-Speed'] },
            ],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'United Motorcycles',
            shortName: 'United',
            iconKey: 'united',
            easyHint: 'Budget 70cc / 100cc / 125cc',
            popularModels: ['US 70', 'US 100 Jazba', 'US 125'],
            brandFeatures: ['Sasta & Mazboot', 'Parts Easily Available', 'Good Fuel Average'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Road Prince',
            shortName: 'Road Prince',
            iconKey: 'road_prince',
            easyHint: 'RP 70 / Wego 150 / RX3',
            popularModels: ['RP 70 Passion', 'RP 110 Jackpot', 'Wego 150', 'RX3'],
            brandFeatures: ['Low Fuel Cost', 'Clean Papers', 'Ready to Ride'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Super Power',
            shortName: 'Super Power',
            iconKey: 'super_power',
            easyHint: 'SP 70 / Archii 150 / Sultan 250',
            popularModels: ['SP 70', 'SP 110 Cheetah', 'Archii 150', 'Sultan 250'],
            brandFeatures: ['Sports Look', 'Alloy Rims', 'Smooth Gear'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Unique Motorcycles',
            shortName: 'Unique',
            iconKey: 'united',
            brandColor: '#B45309',
            easyHint: 'Karachi & Sindh favorite 70/125',
            popularModels: ['UD 70', 'UD 100', 'UD 125'],
            brandFeatures: ['Sealed Engine', 'Original Papers', 'Daily Commute Ready'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Hi-Speed / Benelli',
            shortName: 'Hi-Speed / Benelli',
            iconKey: 'generic',
            brandColor: '#1E293B',
            easyHint: 'Cafe Racer & Heavy Bikes',
            popularModels: ['Infinity 150', 'Freedom 200', 'Benelli TNT 150i'],
            brandFeatures: ['Cafe Racer / EFI', 'Dual Disc', 'Showroom Condition'],
            defaultFuelType: 'Petrol',
          },
        ],
        quickDetails: [
          'Original Smart Card',
          'Excise File Complete',
          'Biometric On Spot',
          '1st Owner',
          'Non-Accidental / Sealed Engine',
          'Lahore / Islamabad / Karachi No.',
          'Zero Meter / Lush Condition',
        ],
      },
      'Electric Vehicles': {
        detailLabel: 'Pakistan EV Scooty (Bijli Wali) & EV Cars',
        easyPostingTip: 'EV Scooty ya Electric Car select karein — Range, Battery aur Ghar-Pe-Charging details ek tap mein lagayein.',
        brands: [
          {
            name: 'Yadea Pakistan',
            shortName: 'Yadea EV',
            iconKey: 'yadea',
            easyHint: 'No.1 EV Scooty · Graphene Battery',
            popularModels: ['Yadea T5', 'Yadea G5', 'Yadea M6', 'Yadea Ruibin', 'Yadea E8S Pro'],
            brandFeatures: ['Ghar Ke Socket Se Charge', 'Zero Petrol Kharcha', 'Reverse Gear + Anti-Theft Alarm'],
            modelSpecs: [
              { name: 'Yadea T5', tagline: '80–90 km Range · 2000W · 72V Graphene', features: ['80-90 km/Charge', '2000W Motor', 'Front & Rear Disc', 'Original Charger + Warranty'] },
              { name: 'Yadea G5', tagline: '90+ km Range · Sleek Smart Scooty', features: ['Digital LED Display', 'Cruise Control', 'Under-Seat Helmet Space', 'No Registration Hassle'] },
              { name: 'Yadea M6', tagline: '65–75 km Range · Easy City Scooty', features: ['Graphene Battery', 'Comfortable Footrest', 'Anti-Theft Remote Lock'] },
              { name: 'Yadea Ruibin', tagline: 'Compact Light Scooty · 60km Range', features: ['Lightweight Body', 'Reverse Gear', 'Home Charging (3-4 Hrs)'] },
              { name: 'Yadea E8S Pro', tagline: '100+ km Long Range · 3000W TTFAR', features: ['100+ km/Charge', 'TTFAR Energy Recovery', 'Dual Disc Brakes'] },
            ],
            defaultFuelType: 'Electric',
          },
          {
            name: 'Jolta Electric',
            shortName: 'Jolta EV',
            iconKey: 'jolta',
            easyHint: '70cc/125cc Look EV Bikes & Scooty',
            popularModels: ['JE-70L', 'JE-100L', 'JE-125L', 'Jolta Scooty'],
            brandFeatures: ['Lithium Battery', '1 Unit Bijli = 70km+', 'No Engine Oil / Tuning'],
            modelSpecs: [
              { name: 'JE-70L', tagline: 'CD-70 Look · Lithium Removable Battery', features: ['70-80 km/Charge', 'Removable Lithium Battery', 'Fast Charger Included'] },
              { name: 'JE-100L', tagline: '80–100 km Range · Heavy Frame', features: ['Lithium Battery', '3 Speed Modes', 'Reverse Mode'] },
              { name: 'JE-125L', tagline: 'Sporty 125 Look · 100 km Range', features: ['2000W Hub Motor', 'Digital Speedometer', 'Tubeless Tyres'] },
              { name: 'Jolta Scooty', tagline: 'Step-Through Ladies/Family EV', features: ['Automatic No-Gear', 'Front Basket / Storage', 'Home Socket Charge'] },
            ],
            defaultFuelType: 'Electric',
          },
          {
            name: 'Metro Electric EV',
            shortName: 'Metro EV',
            iconKey: 'metro_ev',
            easyHint: 'E8S Pro, T9 & M6 Scooties',
            popularModels: ['Metro E8S Pro', 'Metro T9', 'Metro M6', 'Metro Thrill'],
            brandFeatures: ['Graphene Battery', 'Official Metro Warranty', 'Low Charging Cost'],
            modelSpecs: [
              { name: 'Metro E8S Pro', tagline: '90–105 km Range · Family EV Scooty', features: ['72V 38Ah Graphene', 'Dual Disc Brakes', 'Cruise + Reverse Gear'] },
              { name: 'Metro T9', tagline: '80 km Range · High Ground Clearance', features: ['1500W Motor', 'Wide Footboard', 'Original Charger'] },
              { name: 'Metro M6', tagline: '65 km Range · Budget EV Scooty', features: ['Digital Meter', 'Remote Key Lock', 'Low Mileage'] },
              { name: 'Metro Thrill', tagline: 'Sporty Compact Scooty', features: ['Tubeless Tyres', 'LED Projector Light', 'Warranty Card'] },
            ],
            defaultFuelType: 'Electric',
          },
          {
            name: 'Evee Electric',
            shortName: 'Evee EV',
            iconKey: 'evee',
            easyHint: 'Popular Pakistani EV Scooty brand',
            popularModels: ['Evee C1', 'Evee C1 Air', 'Evee Nisa', 'Evee S1', 'Evee Gen-Z'],
            brandFeatures: ['72V Graphene Battery', 'Zero Maintenance', 'Official Warranty'],
            modelSpecs: [
              { name: 'Evee C1', tagline: '60–70 km Range · Classic Family Scooty', features: ['1200W Motor', 'Reverse Gear', 'Anti-Theft System'] },
              { name: 'Evee C1 Air', tagline: '90 km Range · 2000W Upgraded', features: ['72V 32Ah Graphene', 'Front & Rear Disc', 'NFC Card Unlock'] },
              { name: 'Evee Nisa', tagline: 'Compact Easy-Ride EV Scooty', features: ['Lightweight Frame', 'Under-Seat Box', 'Home Charging'] },
              { name: 'Evee S1', tagline: 'Sporty 100 km Range · Digital', features: ['2000W Motor', 'Alloy Wheels', 'Fast Charger'] },
              { name: 'Evee Gen-Z', tagline: 'Sleek Modern City Scooty', features: ['60 km Range', 'LED DRL Lights', 'Reverse Gear'] },
            ],
            defaultFuelType: 'Electric',
          },
          {
            name: 'Vlektra',
            shortName: 'Vlektra EV',
            iconKey: 'vlektra',
            easyHint: 'Cafe Racer & Retro EV Bikes',
            popularModels: ['Vlektra Retro', 'Vlektra Bolt', 'Vlektra 1969'],
            brandFeatures: ['Removable Lithium Battery', 'Fast 3-Hr Charge', 'Cafe Racer Styling'],
            modelSpecs: [
              { name: 'Vlektra Retro', tagline: '70–90 km Range · Lithium EV', features: ['Removable Battery', '3-Hr Fast Charge', 'Dual Disc Brakes'] },
              { name: 'Vlektra Bolt', tagline: '100 km Range · Sport EV Bike', features: ['3000W Motor', 'Digital TFT Display', '90 km/h Top Speed'] },
              { name: 'Vlektra 1969', tagline: 'Classic Scrambler EV', features: ['Lithium Pack', 'Warranty Active', 'Zero Petrol'] },
            ],
            defaultFuelType: 'Electric',
          },
          {
            name: 'Crown / Ecodost / Road King EV',
            shortName: 'Crown / Ecodost',
            iconKey: 'jolta',
            brandColor: '#047857',
            easyHint: 'Budget EV Scooty & Rickshaw',
            popularModels: ['Crown Benling', 'Ecodost ED-70', 'Super Star EV Scooty'],
            brandFeatures: ['Ghar Pe Charge', '18-Month Battery Warranty', 'Original Charger'],
            defaultFuelType: 'Electric',
          },
          {
            name: 'BYD / Deepal / MG / Honri',
            shortName: 'BYD / Deepal / Honri',
            iconKey: 'byd',
            easyHint: 'Pakistan Electric Cars',
            popularModels: ['BYD Atto 3', 'BYD Seal', 'Deepal S07', 'MG4 EV', 'Honri Ve 2.0'],
            brandFeatures: ['Home Wallbox Included', '400+ km Range', 'Warranty Active'],
            defaultFuelType: 'Electric',
          },
        ],
        quickDetails: [
          'Graphene / Lithium Battery',
          '80–120 km Range/Charge',
          'Ghar Pe Charge (220V)',
          'Original Charger Included',
          'Battery Warranty Active',
          'Reverse Gear + Remote Lock',
          'Zero Meter / No Petrol',
        ],
      },
      'Cars & Sedans': {
        detailLabel: 'Pakistan Car Companies & Local Terms',
        easyPostingTip: 'Apni car ki company aur model chunein — Bumper to Bumper, Biometric aur Token details 1 tap mein lagayein.',
        brands: [
          {
            name: 'Toyota Indus',
            shortName: 'Toyota',
            iconKey: 'toyota',
            easyHint: 'Corolla, Yaris, Aqua, Prius',
            popularModels: ['Corolla Altis', 'Corolla Grande', 'Yaris ATIV', 'Aqua Hybrid', 'Prius'],
            brandFeatures: ['Toyota Authorized History', 'Original Paint', 'Biometric Ready'],
            modelSpecs: [
              { name: 'Corolla Altis', tagline: '1.6 Automatic · Family Sedan', features: ['Automatic', 'Alloy Rims', 'Original Book + File'] },
              { name: 'Corolla Grande', tagline: '1.8 CVT · Sunroof + Paddle Shift', features: ['Sunroof', 'Climate Control', 'Cruise Control', 'Biometric On Spot'] },
              { name: 'Yaris ATIV', tagline: '1.3 / 1.5 CVT · Push Start', features: ['Great Fuel Average', 'Push Start', 'First Owner'] },
              { name: 'Aqua Hybrid', tagline: 'JDM Hybrid · 24+ km/L City', features: ['Hybrid Battery 90%+', 'ABS Good', 'Auction Sheet Verified'] },
              { name: 'Prius', tagline: '1.8 Hybrid · Spacious Sedan', features: ['Hybrid Health 100%', 'Original Airbags', 'Smart Key'] },
            ],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Honda Atlas',
            shortName: 'Honda',
            iconKey: 'honda',
            easyHint: 'Civic Oriel/RS, City, Vezel',
            popularModels: ['Civic RS / Oriel', 'City Aspire', 'Vezel Hybrid', 'Accord'],
            brandFeatures: ['Sunroof / Push Start', 'Original Body', 'Token Paid'],
            modelSpecs: [
              { name: 'Civic RS / Oriel', tagline: '1.5 Turbo / 1.8 i-VTEC · Sunroof', features: ['Sunroof', 'Honda Sensing', 'Cruise Control', '1st Owner'] },
              { name: 'City Aspire', tagline: '1.5 Automatic · Navigation Screen', features: ['Touchscreen + Cam', 'Fuel Average 14-16 km/L', 'Smart Card'] },
              { name: 'Vezel Hybrid', tagline: 'JDM Crossover · Hybrid Z', features: ['Dual-Clutch Checked', 'Heated Seats', 'Auction Sheet'] },
              { name: 'Accord', tagline: 'Luxury Sedan', features: ['Leather Interior', 'Sunroof', 'Clean History'] },
            ],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Pak Suzuki',
            shortName: 'Suzuki',
            iconKey: 'suzuki',
            easyHint: 'Alto 660cc, Cultus, WagonR, Swift',
            popularModels: ['Alto VXR / VXL AGS', 'Cultus VXL', 'WagonR', 'Swift GLX CVT', 'Every'],
            brandFeatures: ['High Fuel Average', 'Low Maintenance', 'Biometric Ready'],
            modelSpecs: [
              { name: 'Alto VXR / VXL AGS', tagline: '660cc · 20–24 km/L Fuel Saver', features: ['Auto AGS / Manual', 'Chilling AC', 'Power Windows', '1st Owner'] },
              { name: 'Cultus VXL', tagline: '1000cc K-Series · Alloy Rims', features: ['ABS + Airbags', 'Power Steering', 'Original Paint'] },
              { name: 'WagonR', tagline: 'Spacious 1000cc Family Hatch', features: ['Clean Interior', 'Good Tyre Condition', 'Token Up to Date'] },
              { name: 'Swift GLX CVT', tagline: '1200cc · Cruise + 6 Airbags', features: ['Push Start', 'Projector LED', 'CVT Automatic'] },
              { name: 'Every', tagline: 'JDM 660cc Family Van', features: ['Auto Gear', 'Power Sliding Doors', 'Auction Sheet'] },
            ],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Changan / Proton / MG',
            shortName: 'Changan / MG',
            iconKey: 'generic',
            brandColor: '#0F766E',
            easyHint: 'Alsvin Lumiere, Saga, MG5',
            popularModels: ['Changan Alsvin Lumiere', 'Saga', 'MG5'],
            brandFeatures: ['Sunroof', 'Cruise Control', 'Company Maintained'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Hyundai Nishat / Kia',
            shortName: 'Hyundai / Kia',
            iconKey: 'hyundai',
            easyHint: 'Elantra, Picanto, Stonic',
            popularModels: ['Elantra GLS', 'Picanto AT', 'Stonic EX+'],
            brandFeatures: ['Wireless Charger', 'Warranty Active', '1st Owner'],
            defaultFuelType: 'Petrol',
          },
        ],
        quickDetails: [
          'Bumper to Bumper Genuine',
          'Biometric On Spot',
          'Auction Sheet Verified',
          '1st Owner',
          'Lahore / Islamabad / Karachi Reg',
          'Token Tax Paid',
          'Bank Leased Cleared',
        ],
      },
      'SUVs & Trucks': {
        detailLabel: 'Pakistan 4x4, SUV & Pickup Brands',
        brands: [
          {
            name: 'Toyota Indus',
            shortName: 'Toyota SUV',
            iconKey: 'toyota',
            easyHint: 'Fortuner, Hilux Revo, Prado',
            popularModels: ['Fortuner Sigma 4', 'Hilux Revo Rocco', 'Land Cruiser Prado', 'Corolla Cross'],
            brandFeatures: ['4x4 Sigma / Rocco', 'Biometric On Spot', '1st Owner'],
            defaultFuelType: 'Diesel',
          },
          {
            name: 'Kia Lucky Motors',
            shortName: 'Kia',
            iconKey: 'kia',
            easyHint: 'Sportage AWD, Sorento, Carnival',
            popularModels: ['Sportage AWD / Alpha', 'Sorento', 'Carnival'],
            brandFeatures: ['Panoramic Sunroof', 'Kia Service Log', 'Original Body'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Hyundai Nishat',
            shortName: 'Hyundai',
            iconKey: 'hyundai',
            easyHint: 'Tucson AWD & Santa Fe Hybrid',
            popularModels: ['Tucson AWD', 'Santa Fe Hybrid'],
            brandFeatures: ['Panoramic Roof', 'Smart Tailgate', 'First Owner'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Haval / Changan / MG / Suzuki',
            shortName: 'Haval / MG / Oshan',
            iconKey: 'generic',
            brandColor: '#1E293B',
            easyHint: 'Haval H6 HEV, Oshan X7, MG HS',
            popularModels: ['Haval H6 HEV', 'Haval Jolion', 'Oshan X7', 'MG HS', 'Suzuki Bolan / Ravi'],
            brandFeatures: ['360° Camera', 'ADAS / Sunroof', 'Warranty Active'],
            defaultFuelType: 'Hybrid',
          },
        ],
        quickDetails: ['4x4 / AWD', 'Panoramic Sunroof', 'Bumper to Bumper', 'Biometric Ready', '1st Owner'],
      },
      'Tractors & Farm Machinery': {
        detailLabel: 'Pakistan Tractor Companies',
        brands: [
          {
            name: 'Millat (Massey Ferguson)',
            shortName: 'Millat MF',
            iconKey: 'millat',
            easyHint: 'MF-240, MF-375, MF-385',
            popularModels: ['MF-240', 'MF-260', 'MF-375', 'MF-385 4WD'],
            brandFeatures: ['Original Engine Sealed', 'Heavy Duty Hydraulics', 'Clean Copy'],
            defaultFuelType: 'Diesel',
          },
          {
            name: 'Al-Ghazi (Fiat New Holland)',
            shortName: 'Al-Ghazi Fiat',
            iconKey: 'alghazi',
            easyHint: 'Fiat 480S, 640, Ghazi 65HP',
            popularModels: ['Fiat 480S', 'Fiat 640', 'Ghazi 65HP', 'NH Dabung 85HP'],
            brandFeatures: ['Diesel Saver', 'Trolley Ready', 'Excise Copy Complete'],
            defaultFuelType: 'Diesel',
          },
        ],
        quickDetails: ['1st Owner', 'Original Engine Sealed', 'Trolley Ready', 'Excise Copy Complete'],
      },
      'Mobile Phones & Tablets': {
        detailLabel: 'Pakistan Mobile Brands & PTA Options',
        easyPostingTip: 'Phone company & model select karein — PTA Approved, Non-PTA/JV, Box Pack aur Battery Health ek tap mein add karein.',
        brands: [
          {
            name: 'Apple iPhone',
            shortName: 'iPhone',
            iconKey: 'apple',
            easyHint: 'PTA Approved / Non-PTA / JV',
            popularModels: ['iPhone 15 Pro Max', 'iPhone 14 Pro', 'iPhone 13', 'iPhone 11'],
            brandFeatures: ['Face ID 100% Working', 'Waterpack Original', 'No Parts Changed'],
            modelSpecs: [
              { name: 'iPhone 15 Pro Max', tagline: '256GB / 512GB · Titanium', features: ['PTA Approved', 'Non-PTA (Factory)', 'JV Chip', 'Battery 92%+'] },
              { name: 'iPhone 14 Pro', tagline: 'Dynamic Island · 120Hz', features: ['128GB / 256GB', 'PTA Approved', 'Non-PTA', 'Original Box'] },
              { name: 'iPhone 13', tagline: 'Best Value · 128GB / 256GB', features: ['PTA Official', 'Non-PTA', 'Battery 87%+', 'TrueTone On'] },
              { name: 'iPhone 11', tagline: '64GB / 128GB · Clean Kit', features: ['PTA Approved', 'Non-PTA / JV', 'Face ID OK'] },
            ],
          },
          {
            name: 'Samsung',
            shortName: 'Samsung',
            iconKey: 'samsung',
            easyHint: 'Official PTA / CPID · S & A Series',
            popularModels: ['Galaxy S24 Ultra', 'Galaxy A55', 'Galaxy A35', 'Galaxy A15'],
            brandFeatures: ['Official PTA Approved', 'CPID Dual SIM', 'Original AMOLED'],
            modelSpecs: [
              { name: 'Galaxy S24 Ultra', tagline: '12GB/256GB · S-Pen + 200MP', features: ['Official PTA', 'CPID Server', 'S-Pen Original', 'Box & Cable'] },
              { name: 'Galaxy A55', tagline: '8GB/256GB · Metal Frame · 5G', features: ['Official PTA Warranty', 'Waterproof IP67', 'Pin Pack / Mint'] },
              { name: 'Galaxy A35', tagline: '8GB/256GB · AMOLED 120Hz', features: ['PTA Approved', 'Box Pack', 'Fast Charger Included'] },
              { name: 'Galaxy A15', tagline: '6GB/128GB or 8GB/256GB', features: ['PTA Approved', 'Official Warranty', 'Clean Condition'] },
            ],
          },
          {
            name: 'Infinix / Tecno',
            shortName: 'Infinix / Tecno',
            iconKey: 'infinix',
            easyHint: 'Budget King · Box Pack & Warranty',
            popularModels: ['Note 40 Pro', 'Hot 40 Pro', 'Camon 30', 'Spark 20'],
            brandFeatures: ['Official PTA Approved', 'Fast Charger in Box', 'Carlcare Warranty'],
            modelSpecs: [
              { name: 'Note 40 Pro', tagline: '8GB/256GB · MagCharge + 120Hz', features: ['Wireless MagPad', '45W Fast Charge', '10 Months Warranty'] },
              { name: 'Hot 40 Pro', tagline: '8GB/256GB · 108MP Gaming', features: ['120Hz Display', 'Official Box', 'Mint Condition'] },
              { name: 'Camon 30', tagline: '8GB/256GB · 70W Ultra Charge', features: ['AMOLED Screen', 'PTA Approved', 'Complete Box'] },
              { name: 'Spark 20', tagline: '8GB/256GB · Clean Budget Phone', features: ['PTA Approved', 'Dual Speaker', 'Box Available'] },
            ],
          },
          {
            name: 'Xiaomi / Redmi / Poco',
            shortName: 'Redmi / Poco',
            iconKey: 'xiaomi',
            easyHint: 'Note 13 Pro, Redmi 13C, Poco X6',
            popularModels: ['Redmi Note 13 Pro', 'Redmi 13C', 'Poco X6 Pro'],
            brandFeatures: ['Official PTA Approved', '67W Turbo Charger', 'Clean Screen'],
          },
          {
            name: 'Vivo / Oppo / Realme',
            shortName: 'Vivo / Oppo',
            iconKey: 'vivo',
            easyHint: 'Aura Light Camera & SuperVOOC',
            popularModels: ['Vivo V30', 'Oppo Reno 11', 'Realme C67', '12 Pro+'],
            brandFeatures: ['Official PTA Warranty', 'Box + Original Charger', 'Zero Faults'],
          },
          {
            name: 'Google Pixel / OnePlus',
            shortName: 'Pixel / OnePlus',
            iconKey: 'google',
            easyHint: 'Pixel 8/7 & OnePlus 11',
            popularModels: ['Pixel 8 Pro', 'Pixel 7', 'OnePlus 11'],
            brandFeatures: ['PTA / CPID Approved', 'OEM Unlocked', 'Clean Display (No Shade)'],
          },
        ],
        quickDetails: ['PTA Approved', 'Non-PTA / JV', 'Box Pack Sealed', 'Waterpack Original', '128GB', '256GB', 'Official Warranty'],
      },
      Appliances: {
        detailLabel: 'Pakistan Home Appliances',
        brands: [
          { name: 'Haier Pakistan', shortName: 'Haier', iconKey: 'haier', easyHint: 'DC Inverter AC & Fridge', popularModels: ['DC Inverter AC 1.5 Ton', 'Twin Tub Washer', 'E-Star Fridge'], brandFeatures: ['T3 Compressor', '10-Yr Compressor Warranty'] },
          { name: 'Dawlance', shortName: 'Dawlance', iconKey: 'dawlance', easyHint: 'Reliable Ghar Ke Appliances', popularModels: ['Chrome Inverter AC', '9191 Avante Fridge', 'Automatic Washer'], brandFeatures: ['Low Voltage Start', 'Official Warranty Card'] },
          { name: 'Gree / Orient / Kenwood', shortName: 'Gree / Orient', iconKey: 'gree', easyHint: 'Fairy / Ultron Inverter ACs', popularModels: ['Gree Fairy Inverter', 'Orient Ultron', 'Kenwood eSmart'], brandFeatures: ['1.5 Ton Heat & Cool', 'Copper Pipe Included'] },
          { name: 'PEL / Waves / Super Asia', shortName: 'PEL / Waves', iconKey: 'dawlance', brandColor: '#0284C7', easyHint: 'Fridges, Freezers & Room Coolers', popularModels: ['PEL InverterOn Fridge', 'Waves Deep Freezer', 'Super Asia Cooler'], brandFeatures: ['Low Bijli Kharcha', 'Tested & Working'] },
        ],
        quickDetails: ['DC Inverter T3 Compressor', 'Official Warranty Card', 'Low Voltage Start', 'Energy Saver'],
      },
      'Agriculture & Solar': {
        detailLabel: 'Pakistan Solar & Inverter Companies',
        brands: [
          { name: 'Inverex Solar', shortName: 'Inverex', iconKey: 'inverex', easyHint: 'No.1 Hybrid Solar Inverter', popularModels: ['Nitrox 6kW IP65 Hybrid', 'Veyron II 4kW', 'Aerox 6kW', 'PowerWall Lithium'], brandFeatures: ['5-Yr Official Warranty', 'Net Metering Ready', 'IP65 Waterproof'] },
          { name: 'Crown Micro / Homage / Fronus', shortName: 'Crown / Fronus', iconKey: 'inverex', brandColor: '#D97706', easyHint: 'Hybrid & UPS Inverters', popularModels: ['Crown York 6kW', 'Fronus PV 7200', 'Homage Vertex'], brandFeatures: ['Dual Output', 'Pure Sine Wave', 'Warranty Active'] },
          { name: 'Longi / Jinko / Canadian Solar', shortName: 'Longi / Jinko', iconKey: 'solar_shortcut', brandColor: '#059669', easyHint: 'A-Grade Documented Solar Plates', popularModels: ['Longi Hi-MO 7 585W', 'Jinko N-Type 580W', 'Canadian TopCon 585W'], brandFeatures: ['A-Grade Verified', 'Original Serial Barcode', 'N-Type Bifacial'] },
          { name: 'AGS / Osaka / Phoenix / Narada', shortName: 'AGS / Osaka', iconKey: 'ev_shortcut', brandColor: '#1E40AF', easyHint: 'Tubular & Lithium Batteries', popularModels: ['Tubular Battery 1800', 'Osaka Tall Tubular', '48V 100Ah Lithium'], brandFeatures: ['Full Backup Health', 'Warranty Card', 'No Acid Leak'] },
        ],
        quickDetails: ['A-Grade Documented', 'Dual Output Hybrid', 'Net Metering Compatible', 'Official Warranty', 'Cash on Delivery'],
      },
      'Houses & Villas': {
        detailLabel: 'Pakistan Societies & House Sizes',
        brands: [
          { name: 'DHA / Bahria Town', shortName: 'DHA / Bahria', iconKey: 'dha', easyHint: 'Gated Luxury Houses', popularModels: ['5 Marla Brand New', '10 Marla Double Unit', '1 Kanal Designer'], brandFeatures: ['24/7 Security', 'Underground Bijli', 'Direct Transfer'] },
          { name: 'CDA / LDA / KDA Sectors', shortName: 'City Sectors', iconKey: 'dha', brandColor: '#0F766E', easyHint: 'Islamabad, Lahore, Karachi', popularModels: ['Sector E-11 / F-11', 'Model Town / Johar Town', 'Gulshan / Clifton'], brandFeatures: ['Gas & Electricity Installed', 'Registry / Inteqal', 'Main Road Near'] },
        ],
        quickDetails: ['5 Marla', '10 Marla', '1 Kanal', 'Corner Plot', 'Possession Ready', 'Gas & Bijli Installed', 'Registry / Inteqal'],
      },
      'Land & Plots': {
        detailLabel: 'Pakistan Plot Sizes & Files',
        brands: [
          { name: 'DHA / Bahria Plots & Files', shortName: 'DHA / Bahria', iconKey: 'dha', popularModels: ['5 Marla Plot', '10 Marla Plot', '1 Kanal Plot'] },
          { name: 'Housing Society Files', shortName: 'Society Files', iconKey: 'dha', brandColor: '#1E3A8A', popularModels: ['Balloted Plot', 'Allocation File', 'Commercial 4 Marla'] },
        ],
        quickDetails: ['5 Marla', '10 Marla', '1 Kanal', 'Balloted', 'Possession Ready', 'Main Boulevard'],
      },
      'Jobs & Freelance': {
        detailLabel: 'Pakistan Hiring Sectors & Shifts',
        easyPostingTip: 'Role & salary range (PKR/Month) select karein — Remote, Full-Time ya Rider jobs tezi se fill karein.',
        brands: [
          { name: 'Tech, Software & E-Commerce', shortName: 'IT & Remote', iconKey: 'jobs_shortcut', easyHint: 'Remote & Software Houses (Lahore/ISB/KHI)', popularModels: ['Web / React Developer', 'Shopify / Amazon VA', 'Graphic & Video Editor', 'Customer Support (Night/Day)'], brandFeatures: ['Work From Home', 'Salary PKR + Bonus', 'Weekends Off'] },
          { name: 'Sales, Rider & Office Staff', shortName: 'Sales & Riders', iconKey: 'bike_shortcut', brandColor: '#0D4A47', easyHint: 'Delivery Riders, Showroom & Accounts', popularModels: ['Bike Delivery Rider', 'Office Accountant', 'Real Estate Sales Agent', 'Solar Technician'], brandFeatures: ['Fuel Allowance', 'Fixed Monthly Salary', 'Immediate Joining'] },
        ],
        quickDetails: ['Full-Time', 'Part-Time', 'Remote / WFH', 'Day Shift', 'Night Shift', 'Fuel Allowance', 'Urgent Hiring'],
      },
      Electronics: {
        detailLabel: 'Pakistan Smart TVs & Electronics',
        brands: [
          { name: 'TCL / Haier / Samsung / Sony', shortName: 'TCL / Haier', iconKey: 'tv_shortcut', easyHint: '4K QLED & Google Smart TVs', popularModels: ['TCL 55" QLED', 'Haier Google TV 43"', 'Samsung Crystal 4K'], brandFeatures: ['Original Panel (Zero Spots)', 'Original Remote & Box', 'Official Warranty'] },
          { name: 'Hikvision / Dahua / TP-Link', shortName: 'CCTV & Wi-Fi', iconKey: 'camera_shortcut', easyHint: 'Security Cameras & Fiber Routers', popularModels: ['4-Camera ColorVu Kit', 'Wi-Fi 6 Dual Band', '4K Mini Projector'], brandFeatures: ['Complete DVR & Cables', 'Night Vision Color', 'App Live View'] },
        ],
        quickDetails: ['Original Panel (Zero Spots)', 'Original Remote & Box', 'Official Warranty', 'Cash on Delivery'],
      },
      'Home & Living': {
        detailLabel: 'Pakistan Furniture & Decor Styles',
        brands: [
          { name: 'Interwood / Habitt / Chiniot Wood', shortName: 'Interwood / Chiniot', iconKey: 'sofa_shortcut', easyHint: 'Sheesham Beds, Sofas & Dining', popularModels: ['Chiniot Sheesham Bed Set', 'L-Shape 6-Seater Sofa', '6-Seater Marble Dining'], brandFeatures: ['100% Pure Sheesham', 'Turkish Velvet Fabric', 'High-Density Master Foam'] },
        ],
        quickDetails: ['100% Pure Sheesham', 'Fresh Polish & Foam', 'No Termite', 'Home Delivery Option'],
      },
      Fashion: {
        detailLabel: 'Pakistan Fashion, Suits & Watches',
        brands: [
          { name: 'Khaadi / J. / Sapphire / Sana Safinaz', shortName: 'Khaadi / J.', iconKey: 'khaadi', easyHint: '3-Piece Suits, Kurta & Pret', popularModels: ['Unstitched 3-Pc Lawn', 'J. Kurta Pajama', 'Festive Chiffon Suit'], brandFeatures: ['100% Original Brand', 'Unused With Tags', 'Original Pouch'] },
          { name: 'Servis / Ndure / Bata / Outfitters', shortName: 'Outfitters / Servis', iconKey: 'fashion_shortcut', easyHint: 'Peshawari Chappal, Sneakers & Jackets', popularModels: ['Handmade Leather Peshawari', 'Winter Jacket', 'Original Sneakers'], brandFeatures: ['Pure Cow Leather', 'Brand New Boxed', 'Size Available'] },
        ],
        quickDetails: ['100% Original Brand', 'Unused With Tag', 'Cash on Delivery', 'Original Gift Packing'],
      },
      'Auto Parts': {
        detailLabel: 'Pakistan Tyres, Batteries & Car Androids',
        brands: [
          { name: 'Yokohama / General Tyre / Dunlop', shortName: 'Yokohama / General', iconKey: 'car_shortcut', easyHint: 'Japanese Fresh Date Tyres & Rims', popularModels: ['Yokohama BlueEarth 195/65', 'General BG Falcon', '16" Japanese Alloy Rims'], brandFeatures: ['2024/2025 Fresh Date', 'Zero Punctures', '85%+ Tread'] },
          { name: 'AGS / Daewoo Dry Battery / Android IPS', shortName: 'Batteries & Panels', iconKey: 'audio_shortcut', easyHint: 'Dry Car Batteries & CarPlay LCD', popularModels: ['Daewoo DIN/NS60 Dry Battery', '10" CarPlay Android Panel', 'Honda/Toyota Fog Lamps'], brandFeatures: ['Full Gravity & Backup', 'Warranty Card', 'Plug & Play Frame'] },
        ],
        quickDetails: ['Fresh Import / Genuine', 'Zero Repair', 'Fitment Checked', 'Warranty Card'],
      },
      'Bicycles & E-Bikes': {
        detailLabel: 'Pakistan Cycles & Pedal E-Bikes',
        brands: [
          { name: 'Sohrab / Phoenix / Imported MTB', shortName: 'Sohrab / Imported', iconKey: 'bicycle_shortcut', easyHint: 'Japanese/Alloy Cycles & Kids Bikes', popularModels: ['26" Shimano Alloy MTB', '20" Kids BMX', 'Foldable City Cycle'], brandFeatures: ['Shimano 21-Speed', 'Zero Rust', 'New Tyres & Tubes'] },
        ],
        quickDetails: ['Original Shimano Gears', 'Aluminum Frame', 'Smooth Brakes', 'Ready to Ride'],
      },
    },
    verticalFallbackPresets: {
      products: {
        detailLabel: 'Pakistan Product Highlights',
        brands: [],
        quickDetails: ['Cash on Delivery (COD)', 'Genuine Product', 'Same-Day City Delivery'],
      },
      real_estate: {
        detailLabel: 'Pakistan Property Quick Specs',
        brands: [],
        quickDetails: ['Marla / Kanal', 'Registry / Inteqal', 'Gas & Bijli Installed', 'Possession Ready', 'Corner Unit'],
      },
      auto: {
        detailLabel: 'Pakistan Vehicle Highlights',
        brands: [],
        quickDetails: ['Biometric Ready', 'Smart Card', 'Bumper to Bumper', 'First Owner', 'Original File'],
      },
    },
  },
  IN: {
    countryCode: 'IN',
    countryLabel: 'India Top Brands & Easy Words',
    quickShortcuts: [
      { id: 'in_bike', label: 'Bike / Activa', easySub: 'Splendor+, Classic 350, Activa', iconKey: 'bike_shortcut', color: '#CC0000', vertical: 'auto', category: 'Motorcycles & Scooters', defaultFuelType: 'Petrol' },
      { id: 'in_ev', label: 'EV Scooter (Ola/Ather)', easySub: 'Ola S1, Ather 450X, iQube', iconKey: 'ev_shortcut', color: '#16A34A', vertical: 'auto', category: 'Electric Vehicles', defaultFuelType: 'Electric' },
      { id: 'in_car', label: 'Car / SUV', easySub: 'Swift, Nexon, Creta, Scorpio', iconKey: 'car_shortcut', color: '#1D4ED8', vertical: 'auto', category: 'Cars & Sedans', defaultFuelType: 'Petrol' },
      { id: 'in_phone', label: 'Mobile Phone', easySub: 'iPhone, OnePlus, Samsung, Redmi', iconKey: 'phone_shortcut', color: '#1428A0', vertical: 'products', category: 'Mobile Phones & Tablets' },
      { id: 'in_ac', label: 'AC / Fridge / Inverter', easySub: 'Voltas, LG, IFB, Luminous', iconKey: 'appliance_shortcut', color: '#EA580C', vertical: 'products', category: 'Appliances' },
      { id: 'in_flat', label: 'Flat / BHK / Plot', easySub: 'RERA, 2BHK/3BHK, Gated Society', iconKey: 'home_shortcut', color: '#0D4A47', vertical: 'real_estate', category: 'Apartments & Flats' },
    ],
    categoryPresets: {
      'Motorcycles & Scooters': {
        detailLabel: 'India 2-Wheeler Brands & Specs',
        easyPostingTip: 'Select bike/scooter brand & model — RC Book, BS6 & insurance details attach in 1 tap.',
        brands: [
          {
            name: 'Hero MotoCorp',
            shortName: 'Hero',
            iconKey: 'hero',
            easyHint: 'Highest mileage · Splendor+ / Xpulse',
            popularModels: ['Splendor Plus', 'HF Deluxe', 'Xpulse 200 4V', 'Karizma XMR'],
            brandFeatures: ['i3S Idle Stop', '65+ km/L Mileage', 'RC Book Ready'],
            modelSpecs: [
              { name: 'Splendor Plus', tagline: '97cc Mileage King · i3S', features: ['XTEC Digital Meter', 'Self Start', 'Tubeless Tyres'] },
              { name: 'Xpulse 200 4V', tagline: '200cc Adventure Dual-Sport', features: ['Rally Suspension', 'LED + Turn Nav', 'Dual ABS'] },
            ],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Honda 2Wheelers',
            shortName: 'Honda',
            iconKey: 'honda',
            easyHint: 'Activa 6G, Shine 125, CB350',
            popularModels: ['Activa 6G', 'Shine 125', 'SP 125', 'CB350'],
            brandFeatures: ['Silent ACG Start', 'eSP Engine', '1st Owner'],
            modelSpecs: [
              { name: 'Activa 6G', tagline: 'India No.1 Scooter · Smart Key', features: ['Metal Body', 'Silent Start', 'Single Owner'] },
              { name: 'SP 125', tagline: 'Digital Meter · 65 km/L', features: ['Disc Brake', 'Gear Indicator', 'LED Headlight'] },
              { name: 'CB350', tagline: 'Hness / RS Retro Cruiser', features: ['Traction Control', 'Dual ABS', 'Slipper Clutch'] },
            ],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'TVS Motor',
            shortName: 'TVS',
            iconKey: 'tvs',
            easyHint: 'Jupiter, Apache RTR, Raider',
            popularModels: ['Jupiter 125', 'Apache RTR 160', 'Raider 125'],
            brandFeatures: ['SmartXonnect', 'Ride Modes', 'Authorized Service'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Bajaj Auto',
            shortName: 'Bajaj',
            iconKey: 'bajaj',
            easyHint: 'Pulsar 150/NS200, Platina',
            popularModels: ['Pulsar 150', 'Pulsar NS200', 'Platina 110'],
            brandFeatures: ['ABS', 'Fresh Chain Sprocket', 'Comprehensive Insurance'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Royal Enfield',
            shortName: 'Royal Enfield',
            iconKey: 'royal_enfield',
            easyHint: 'Classic 350, Hunter, Himalayan',
            popularModels: ['Classic 350', 'Hunter 350', 'Bullet 350', 'Himalayan 450'],
            brandFeatures: ['J-Series Engine', 'Dual Channel ABS', 'Alloy / Spoke Wheels'],
            defaultFuelType: 'Petrol',
          },
          {
            name: 'Suzuki India',
            shortName: 'Suzuki',
            iconKey: 'suzuki',
            easyHint: 'Access 125, Burgman, Gixxer',
            popularModels: ['Access 125', 'Burgman Street', 'Gixxer SF'],
            brandFeatures: ['Bluetooth Console', 'Smooth Pickup', '1st Owner'],
            defaultFuelType: 'Petrol',
          },
        ],
        quickDetails: ['RC Book Ready', 'BS6 Phase 2', '1st Owner', 'Insurance Valid', 'NOC Available', 'Low Odometer'],
      },
      'Electric Vehicles': {
        detailLabel: 'India EV Scooter & EV Car Brands',
        brands: [
          {
            name: 'Ola Electric',
            shortName: 'Ola EV',
            iconKey: 'ola',
            easyHint: 'S1 Pro, S1 Air, S1 X+',
            popularModels: ['Ola S1 Pro Gen 2', 'Ola S1 Air', 'Ola S1 X+'],
            brandFeatures: ['195km True Range', 'MoveOS Touchscreen', 'Hypercharger Ready'],
            defaultFuelType: 'Electric',
          },
          {
            name: 'Ather Energy',
            shortName: 'Ather EV',
            iconKey: 'ather',
            easyHint: '450X, 450S, Rizta Family EV',
            popularModels: ['Ather 450X', 'Ather 450S', 'Ather Rizta'],
            brandFeatures: ['Google Maps Dashboard', 'Ather Grid Fast Charge', 'Battery Warranty'],
            defaultFuelType: 'Electric',
          },
          {
            name: 'TVS iQube / Bajaj Chetak',
            shortName: 'iQube / Chetak',
            iconKey: 'tvs',
            easyHint: 'Metal-body & family EVs',
            popularModels: ['TVS iQube S', 'Bajaj Chetak 2901', 'Chetak Premium'],
            brandFeatures: ['IP67 Battery', 'Portable Charger Included', 'Reverse Park Assist'],
            defaultFuelType: 'Electric',
          },
          {
            name: 'Tata EV / MG EV',
            shortName: 'Tata / MG EV',
            iconKey: 'tata',
            easyHint: 'Nexon EV, Punch EV, Comet',
            popularModels: ['Tata Nexon EV', 'Tata Punch EV', 'Tata Tiago EV', 'MG Comet EV'],
            brandFeatures: ['Ziptron High Voltage', 'Home Wallbox Included', '8-Yr Battery Warranty'],
            defaultFuelType: 'Electric',
          },
        ],
        quickDetails: ['FAME Subsidy Cleared', 'Portable Charger Included', 'Battery Health 95%+', '1st Owner', 'Zero Tailpipe'],
      },
      'Cars & Sedans': {
        detailLabel: 'India Car Brands & CNG Options',
        brands: [
          { name: 'Maruti Suzuki', shortName: 'Maruti', iconKey: 'maruti', easyHint: 'Swift, Baleno, Dzire, Fronx', popularModels: ['Swift', 'Baleno', 'WagonR', 'Dzire', 'Fronx'], brandFeatures: ['Company CNG Available', 'High Mileage', 'Authorized Service'], defaultFuelType: 'Petrol' },
          { name: 'Tata Motors', shortName: 'Tata', iconKey: 'tata', easyHint: '5-Star GNCAP Safe Cars', popularModels: ['Altroz', 'Tiago', 'Tigor'], brandFeatures: ['5-Star Safety', 'iCNG Twin Cylinder', '1st Owner'], defaultFuelType: 'Petrol' },
          { name: 'Hyundai India', shortName: 'Hyundai', iconKey: 'hyundai', easyHint: 'i20, Nios, Verna', popularModels: ['i20', 'Grand i10 Nios', 'Aura', 'Verna'], brandFeatures: ['Sunroof', 'Ventilated Seats', 'Zero Dep Insurance'], defaultFuelType: 'Petrol' },
          { name: 'Honda Cars India', shortName: 'Honda', iconKey: 'honda', easyHint: 'City, Amaze, Elevate', popularModels: ['City', 'Amaze', 'Elevate'], brandFeatures: ['i-VTEC / e:HEV Hybrid', 'ADAS', 'Clean History'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['1st Owner', 'Comprehensive Insurance', 'Authorized Service Record', 'CNG + Petrol', 'Zero Dep'],
      },
      'SUVs & Trucks': {
        detailLabel: 'India SUV Brands',
        brands: [
          { name: 'Mahindra', shortName: 'Mahindra', iconKey: 'mahindra', easyHint: 'Scorpio-N, Thar 4x4, XUV700', popularModels: ['Scorpio-N', 'Thar 4x4', 'XUV700', 'XUV 3XO'], brandFeatures: ['4XPLOR 4x4', 'ADAS Level 2', 'Panoramic Skyroof'], defaultFuelType: 'Diesel' },
          { name: 'Tata Motors', shortName: 'Tata SUV', iconKey: 'tata', easyHint: 'Nexon, Punch, Harrier, Safari', popularModels: ['Nexon', 'Punch', 'Harrier', 'Safari'], brandFeatures: ['5-Star Safety', 'JBL Audio', 'Sunroof'], defaultFuelType: 'Diesel' },
          { name: 'Hyundai / Kia', shortName: 'Creta / Seltos', iconKey: 'kia', easyHint: 'Creta, Venue, Seltos, Sonet', popularModels: ['Creta', 'Venue', 'Seltos', 'Sonet'], brandFeatures: ['Panoramic Sunroof', '360° Cam', 'Ventilated Seats'], defaultFuelType: 'Petrol' },
          { name: 'Toyota / Maruti', shortName: 'Toyota / Maruti', iconKey: 'toyota', easyHint: 'Fortuner, Hycross, Brezza', popularModels: ['Fortuner', 'Innova Hycross', 'Brezza', 'Grand Vitara'], brandFeatures: ['Strong Hybrid', 'AllGrip AWD', '1st Owner'], defaultFuelType: 'Hybrid' },
        ],
        quickDetails: ['Sunroof', 'ADAS', '1st Owner', 'Service History', 'BS6'],
      },
      'Mobile Phones & Tablets': {
        detailLabel: 'India Phone Brands & GST Bill',
        brands: [
          { name: 'Apple / Samsung', shortName: 'iPhone / Galaxy', iconKey: 'apple', easyHint: 'Indian Unit · GST Bill', popularModels: ['iPhone 15', 'iPhone 14', 'Galaxy S24', 'Galaxy M34'], brandFeatures: ['Indian Unit', 'Original Box & Bill', 'Battery 90%+'] },
          { name: 'OnePlus / Nothing', shortName: 'OnePlus / Nothing', iconKey: 'oneplus', easyHint: '12R, Nord CE 4, Nothing 2a', popularModels: ['OnePlus 12R', 'Nord CE 4', 'Nothing Phone 2a'], brandFeatures: ['SuperVOOC Charger', 'No Green Line', 'Warranty Active'] },
          { name: 'Xiaomi / Redmi / Poco / Realme', shortName: 'Redmi / Realme', iconKey: 'xiaomi', easyHint: '5G Value Kings', popularModels: ['Redmi Note 13 Pro', 'Poco X6', 'Realme 12 Pro'], brandFeatures: ['GST Invoice', 'AMOLED 120Hz', 'Complete Box'] },
        ],
        quickDetails: ['GST Bill & Box', '5G Ready', 'Under Warranty', 'No Scratches', '256GB'],
      },
      Appliances: {
        detailLabel: 'India Appliance Brands',
        brands: [
          { name: 'LG / Voltas / Blue Star', shortName: 'Voltas / LG', iconKey: 'lg', popularModels: ['1.5 Ton 5-Star Split AC', 'Inverter Fridge'] },
          { name: 'Whirlpool / Godrej / IFB', shortName: 'IFB / Whirlpool', iconKey: 'generic', brandColor: '#1E40AF', popularModels: ['IFB Front Load 7kg', 'Frost Free Fridge'] },
          { name: 'Luminous / Microtek / Livguard', shortName: 'Luminous', iconKey: 'inverex', popularModels: ['Sine Wave Inverter + 150Ah Battery'] },
        ],
        quickDetails: ['5-Star Rated', 'Bill & Warranty', 'Home Delivery', 'Stabilizer Free'],
      },
    },
    verticalFallbackPresets: {
      products: {
        detailLabel: 'India Top Product Details',
        brands: [
          { name: 'Apple / Samsung / OnePlus', iconKey: 'apple', popularModels: ['5G Smartphone', 'Smartwatch', 'Tablet'] },
          { name: 'Tata / Voltas / Godrej / IFB', iconKey: 'tata', popularModels: ['5-Star AC', 'Front Load Washer'] },
          { name: 'boAt / Noise / Sony', iconKey: 'sony', popularModels: ['ANC Earbuds', 'Soundbar'] },
        ],
        quickDetails: ['GST Invoice', 'Brand Warranty', 'Cash on Delivery', 'Mint Condition'],
      },
      auto: {
        detailLabel: 'India Top Bike & EV Brands',
        brands: [
          { name: 'Ola / Ather / TVS iQube', iconKey: 'ola', popularModels: ['S1 Pro', '450X', 'iQube S'], defaultFuelType: 'Electric' },
          { name: 'Royal Enfield / Honda / Hero', iconKey: 'royal_enfield', popularModels: ['Classic 350', 'Activa 6G', 'Splendor+'] },
          { name: 'Maruti / Tata / Mahindra', iconKey: 'maruti', popularModels: ['Swift', 'Nexon EV', 'Scorpio-N'] },
        ],
        quickDetails: ['RC Available', '1st Owner', 'Valid Insurance', 'BS6 / EV'],
      },
      real_estate: {
        detailLabel: 'India Property Highlights',
        brands: [
          { name: 'Gated Society Flat', iconKey: 'dha', popularModels: ['2 BHK', '3 BHK', 'Penthouse'] },
          { name: 'Independent House / Plot', iconKey: 'dha', popularModels: ['RERA Approved Plot', 'Duplex Villa'] },
        ],
        quickDetails: ['RERA Registered', 'Ready to Move', 'Covered Parking', 'Gated Society', 'Metro Nearby'],
      },
    },
  },
  AE: {
    countryCode: 'AE',
    countryLabel: 'UAE Top Brands & GCC Specs',
    quickShortcuts: [
      { id: 'ae_suv', label: 'SUV / 4x4', easySub: 'Patrol, Land Cruiser, G63', iconKey: 'car_shortcut', color: '#EB0A1E', vertical: 'auto', category: 'SUVs & Trucks', defaultFuelType: 'Petrol' },
      { id: 'ae_car', label: 'GCC Sedan', easySub: 'Camry, Altima, Mercedes', iconKey: 'car_shortcut', color: '#1D4ED8', vertical: 'auto', category: 'Cars & Sedans', defaultFuelType: 'Petrol' },
      { id: 'ae_ev', label: 'EV & E-Scooter', easySub: 'Tesla, BYD, Ninebot', iconKey: 'ev_shortcut', color: '#0D9488', vertical: 'auto', category: 'Electric Vehicles', defaultFuelType: 'Electric' },
      { id: 'ae_mobile', label: 'Mobile (TRA Spec)', easySub: 'iPhone 16 Pro, S24 Ultra', iconKey: 'phone_shortcut', color: '#1E293B', vertical: 'products', category: 'Mobile Phones & Tablets' },
      { id: 'ae_laptop', label: 'MacBook & Gaming', easySub: 'Apple, ASUS, PS5 Slim', iconKey: 'laptop_shortcut', color: '#334155', vertical: 'products', category: 'Computers & Gaming' },
      { id: 'ae_flat', label: 'Apartment / Villa', easySub: 'Marina, Downtown, JVC', iconKey: 'home_shortcut', color: '#0D4A47', vertical: 'real_estate', category: 'Apartments & Flats' },
    ],
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'UAE GCC Spec Cars',
        brands: [
          { name: 'Toyota / Lexus', shortName: 'Toyota / Lexus', iconKey: 'toyota', easyHint: 'Camry, Corolla, ES 350', popularModels: ['Camry Hybrid', 'Corolla', 'ES 350', 'IS 300'], brandFeatures: ['GCC Specs', 'Al-Futtaim History', 'RTA Passed'], defaultFuelType: 'Petrol' },
          { name: 'Nissan', shortName: 'Nissan', iconKey: 'nissan', easyHint: 'Altima, Sunny, Maxima', popularModels: ['Altima', 'Sunny', 'Maxima'], brandFeatures: ['GCC Specs', 'Chilling AC', 'No Accidents'], defaultFuelType: 'Petrol' },
          { name: 'Mercedes / BMW / Audi', shortName: 'Mercedes / BMW', iconKey: 'mercedes', easyHint: 'C200, E300, 530i, A6', popularModels: ['C200', 'E300', '530i', 'A6'], brandFeatures: ['Agency Maintained', 'Warranty & Service Contract', 'Original Paint'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['GCC Specs', 'RTA Passed', 'Full Agency History', 'No Accidents', 'Warranty Active'],
      },
      'SUVs & Trucks': {
        detailLabel: 'UAE 4x4 & Desert SUVs',
        brands: [
          { name: 'Nissan / Toyota', shortName: 'Patrol / Land Cruiser', iconKey: 'toyota', popularModels: ['Patrol V8 / V6', 'Land Cruiser GXR', 'Prado', 'Fortuner'], defaultFuelType: 'Petrol' },
          { name: 'Range Rover / G-Class / GMC', shortName: 'Range / G-Class', iconKey: 'mercedes', popularModels: ['Range Rover Sport', 'G63 AMG', 'Yukon Denali'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['GCC Specs', 'Agency Maintained', 'Ceramic Coated', 'Under Warranty', 'Clean History'],
      },
      'Electric Vehicles': {
        detailLabel: 'UAE EV & E-Scooter Brands',
        brands: [
          { name: 'Tesla / BYD / Lucid', shortName: 'Tesla / BYD', iconKey: 'tesla', popularModels: ['Tesla Model Y', 'Model 3 Highland', 'BYD Seal', 'BYD Atto 3'], defaultFuelType: 'Electric' },
          { name: 'Segway / Xiaomi Scooter', shortName: 'Ninebot / Xiaomi', iconKey: 'xiaomi', popularModels: ['Ninebot Max G2', 'Xiaomi Electric Scooter 4 Ultra'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['GCC Specs', 'Home Wallbox Included', 'RTA EV Green Sticker', 'Under Battery Warranty'],
      },
      'Mobile Phones & Tablets': {
        detailLabel: 'UAE Mobile Brands (TDRA)',
        brands: [
          { name: 'Apple / Samsung / Huawei', shortName: 'iPhone / Galaxy', iconKey: 'apple', popularModels: ['iPhone 16 Pro Max (TRA)', 'Galaxy S24 Ultra', 'Pura 70'] },
        ],
        quickDetails: ['UAE TDRA / Middle East Spec', 'FaceTime Working', 'AppleCare+', 'Sealed Box'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  SA: {
    countryCode: 'SA',
    countryLabel: 'Saudi Arabia Top Brands & Specs',
    quickShortcuts: [
      { id: 'sa_car', label: 'Sedan / Car', easySub: 'Camry, Elantra, Taurus', iconKey: 'car_shortcut', color: '#1D4ED8', vertical: 'auto', category: 'Cars & Sedans', defaultFuelType: 'Petrol' },
      { id: 'sa_suv', label: '4x4 SUV / Pickup', easySub: 'Land Cruiser, Hilux, Yukon', iconKey: 'car_shortcut', color: '#EB0A1E', vertical: 'auto', category: 'SUVs & Trucks', defaultFuelType: 'Petrol' },
      { id: 'sa_ev', label: 'EV & E-Scooter', easySub: 'Lucid, BYD, Ninebot', iconKey: 'ev_shortcut', color: '#0D9488', vertical: 'auto', category: 'Electric Vehicles', defaultFuelType: 'Electric' },
      { id: 'sa_phone', label: 'Mobile Phone', easySub: 'iPhone, Galaxy, Huawei', iconKey: 'phone_shortcut', color: '#1E293B', vertical: 'products', category: 'Mobile Phones & Tablets' },
      { id: 'sa_ac', label: 'Split AC & Home', easySub: 'LG, Gree, Samsung', iconKey: 'appliance_shortcut', color: '#EA580C', vertical: 'products', category: 'Appliances' },
      { id: 'sa_home', label: 'Villa / Apartment', easySub: 'Riyadh, Jeddah, Dammam', iconKey: 'home_shortcut', color: '#0D4A47', vertical: 'real_estate', category: 'Houses & Villas' },
    ],
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'Saudi Car Brands',
        brands: [
          { name: 'Toyota / Hyundai', shortName: 'Toyota / Hyundai', iconKey: 'toyota', popularModels: ['Camry', 'Corolla', 'Elantra', 'Sonata'], brandFeatures: ['Saudi Agency Specs', 'Fahas Valid', 'Istimara Valid'], defaultFuelType: 'Petrol' },
          { name: 'Changan / Geely / MG', shortName: 'Changan / Geely', iconKey: 'generic', brandColor: '#0F766E', popularModels: ['Changan Eado', 'Geely Emgrand', 'MG GT'], defaultFuelType: 'Petrol' },
          { name: 'Ford / Chevrolet / Lexus', shortName: 'Ford / Lexus', iconKey: 'ford', popularModels: ['Taurus', 'Caprice', 'ES 350'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Saudi Agency Specs', 'Fahas Valid', 'Istimara Valid', 'First Owner', 'Original Body'],
      },
      'SUVs & Trucks': {
        detailLabel: 'Saudi 4x4 & Desert SUVs',
        brands: [
          { name: 'Toyota / Nissan / GMC', shortName: 'Land Cruiser / Hilux', iconKey: 'toyota', popularModels: ['Land Cruiser', 'Hilux 4x4', 'Patrol', 'Yukon', 'Tahoe'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['4x4 Desert Ready', 'Fahas & Istimara Valid', 'Agency Service', 'No Repaint'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  BD: {
    countryCode: 'BD',
    countryLabel: 'Bangladesh Top Brands & Easy Words',
    quickShortcuts: [
      { id: 'bd_bike', label: 'Motorcycle', easySub: 'R15, Gixxer, Pulsar, Apache', iconKey: 'bike_shortcut', color: '#1D4ED8', vertical: 'auto', category: 'Motorcycles & Scooters', defaultFuelType: 'Petrol' },
      { id: 'bd_ev', label: 'EV Scooter / E-Bike', easySub: 'Walton Takyon, Akij, Yadea', iconKey: 'ev_shortcut', color: '#0284C7', vertical: 'auto', category: 'Electric Vehicles', defaultFuelType: 'Electric' },
      { id: 'bd_phone', label: 'Mobile Phone', easySub: 'Official / Unofficial · Box', iconKey: 'phone_shortcut', color: '#1428A0', vertical: 'products', category: 'Mobile Phones & Tablets' },
      { id: 'bd_walton', label: 'Fridge / TV / AC', easySub: 'Walton, Singer, Minister', iconKey: 'appliance_shortcut', color: '#EA580C', vertical: 'products', category: 'Appliances' },
      { id: 'bd_car', label: 'Reconditioned Car', easySub: 'Axio, Premio, Allion, Noah', iconKey: 'car_shortcut', color: '#EB0A1E', vertical: 'auto', category: 'Cars & Sedans', defaultFuelType: 'Hybrid' },
      { id: 'bd_flat', label: 'Flat / Land', easySub: 'Dhaka, Chattogram, Ready Flat', iconKey: 'home_shortcut', color: '#0D4A47', vertical: 'real_estate', category: 'Apartments & Flats' },
    ],
    categoryPresets: {
      'Motorcycles & Scooters': {
        detailLabel: 'Bangladesh Bike Brands',
        brands: [
          { name: 'Yamaha / Suzuki / Honda BD', shortName: 'Yamaha / Suzuki', iconKey: 'yamaha', easyHint: 'R15 V4, Gixxer, Hornet', popularModels: ['Yamaha R15 V4', 'FZS V3', 'Suzuki Gixxer', 'Honda CB Hornet 160R'], brandFeatures: ['FI Engine + ABS', 'BRTA Smart Card', 'First Owner'], defaultFuelType: 'Petrol' },
          { name: 'Bajaj / TVS / Hero / Runner', shortName: 'Bajaj / TVS', iconKey: 'bajaj', easyHint: 'Pulsar, Apache RTR, Runner', popularModels: ['Pulsar 150', 'Apache RTR 160 4V', 'Hero Thriller', 'Runner Knight Rider'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['BRTA Smart Card', '2 Years Tax Token', 'Digital Number Plate', '1st Owner', 'Dhaka Metro Reg'],
      },
      'Electric Vehicles': {
        detailLabel: 'Bangladesh EV Scooters & E-Bikes',
        brands: [
          { name: 'Walton Takyon / Akij / Yadea BD', shortName: 'Walton / Yadea', iconKey: 'walton', popularModels: ['Walton Takyon 1.00', 'Akij Duranta', 'Yadea G5', 'Revoo A11'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['Full Charge 80km', 'Original Charger', 'Warranty Paper', 'No Registration Hassle'],
      },
      Appliances: {
        detailLabel: 'Bangladesh Home Brands',
        brands: [
          { name: 'Walton / Minister / Singer / Vision', shortName: 'Walton / Singer', iconKey: 'walton', popularModels: ['Inverter Fridge', 'Smart LED TV', 'Split AC 1.5 Ton'] },
        ],
        quickDetails: ['Official Showroom Warranty', 'Energy Saving Inverter', 'Cash on Delivery'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  ID: {
    countryCode: 'ID',
    countryLabel: 'Indonesia Top Brands & Specs',
    quickShortcuts: [
      { id: 'id_motor', label: 'Motor & Skutik', easySub: 'Beat, Vario, NMAX, Aerox', iconKey: 'bike_shortcut', color: '#CC0000', vertical: 'auto', category: 'Motorcycles & Scooters', defaultFuelType: 'Petrol' },
      { id: 'id_ev', label: 'Motor Listrik (EV)', easySub: 'Polytron Fox-R, ALVA, Yadea', iconKey: 'ev_shortcut', color: '#DC2626', vertical: 'auto', category: 'Electric Vehicles', defaultFuelType: 'Electric' },
      { id: 'id_car', label: 'Mobil / MPV', easySub: 'Avanza, Brio, Innova, Air EV', iconKey: 'car_shortcut', color: '#1D4ED8', vertical: 'auto', category: 'Cars & Sedans', defaultFuelType: 'Petrol' },
      { id: 'id_hp', label: 'HP & Tablet', easySub: 'Resmi iBox / SEIN / Xiaomi', iconKey: 'phone_shortcut', color: '#1428A0', vertical: 'products', category: 'Mobile Phones & Tablets' },
    ],
    categoryPresets: {
      'Motorcycles & Scooters': {
        detailLabel: 'Indonesia Motor & Skutik',
        brands: [
          { name: 'Honda (AHM)', shortName: 'Honda AHM', iconKey: 'honda', popularModels: ['Beat', 'Vario 160', 'PCX 160', 'Scoopy', 'CRF150L'], defaultFuelType: 'Petrol' },
          { name: 'Yamaha Indonesia', shortName: 'Yamaha', iconKey: 'yamaha', popularModels: ['NMAX 155', 'Aerox 155', 'Fazzio', 'XMAX 250'], defaultFuelType: 'Petrol' },
          { name: 'Kawasaki / Vespa', shortName: 'Kawasaki / Vespa', iconKey: 'generic', brandColor: '#16A34A', popularModels: ['Ninja 250', 'KLX 150', 'Vespa Sprint'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['STNK & BPKB Lengkap', 'Pajak Hidup', 'Tangan Pertama', 'KM Rendah', 'Full Orisinil'],
      },
      'Electric Vehicles': {
        detailLabel: 'Indonesia Motor Listrik & Mobil EV',
        brands: [
          { name: 'Polytron / ALVA / Gesits / Yadea', shortName: 'Polytron / ALVA', iconKey: 'polytron', popularModels: ['Polytron Fox-R', 'ALVA Cervo', 'Gesits G1', 'Yadea E8S Pro'], defaultFuelType: 'Electric' },
          { name: 'Wuling / Hyundai / BYD ID', shortName: 'Wuling / BYD', iconKey: 'byd', popularModels: ['Wuling Air EV', 'BinguoEV', 'Ioniq 5', 'BYD Seal'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['Baterai Garansi Resmi', 'STNK Aktif', 'Termasuk Fast Charger'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  MY: {
    countryCode: 'MY',
    countryLabel: 'Malaysia Top Brands & Specs',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'Malaysia Top Cars',
        brands: [
          { name: 'Perodua / Proton', shortName: 'Perodua / Proton', iconKey: 'perodua', popularModels: ['Myvi', 'Bezza', 'Ativa', 'Proton X50', 'Proton S70', 'Saga'], defaultFuelType: 'Petrol' },
          { name: 'Honda / Toyota MY', shortName: 'Honda / Toyota', iconKey: 'honda', popularModels: ['City', 'Civic', 'Vios', 'Yaris'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Full Service Record', 'Free Accident / Flood', 'Loan Transferable', '1 Owner'],
      },
      'Motorcycles & Scooters': {
        detailLabel: 'Malaysia Kapcai & Scooter Brands',
        brands: [
          { name: 'Yamaha / Honda / Modenas', shortName: 'Yamaha / Honda', iconKey: 'yamaha', popularModels: ['Y15ZR', 'Y16ZR', 'NVX 155', 'RS-X 150', 'Kriss 110'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Geran Original', 'Roadtax Active', 'Standard Kilang'],
      },
      'Electric Vehicles': {
        detailLabel: 'Malaysia EV & E-Scooter Brands',
        brands: [
          { name: 'BYD / Tesla / Blueshark', shortName: 'BYD / Tesla', iconKey: 'byd', popularModels: ['BYD Atto 3', 'BYD Dolphin', 'Tesla Model Y', 'Blueshark R1'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['Official Warranty', 'Home Wallbox', 'Free Flood'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  PH: {
    countryCode: 'PH',
    countryLabel: 'Philippines Top Brands & Specs',
    categoryPresets: {
      'Motorcycles & Scooters': {
        detailLabel: 'Philippines Motorcycle & Scooters',
        brands: [
          { name: 'Honda / Yamaha / Suzuki PH', shortName: 'Honda / Yamaha', iconKey: 'honda', popularModels: ['Click 125i', 'PCX 160', 'NMAX 155', 'Mio Gear', 'Raider R150'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Complete OR/CR', 'Open Deed of Sale', 'Registered', '1st Owner'],
      },
      'Electric Vehicles': {
        detailLabel: 'Philippines E-Bike & EV Brands',
        brands: [
          { name: 'NWOW / TailG / BYD PH', shortName: 'NWOW / BYD', iconKey: 'byd', popularModels: ['NWOW ERV2', 'TailG E-Scooter', 'BYD Atto 3', 'Seagull EV'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['With Charger', 'Good Battery Health', 'Complete Papers'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  US: {
    countryCode: 'US',
    countryLabel: 'United States Top Brands',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'USA Car Brands & Clean Title',
        brands: [
          { name: 'Toyota / Honda / Mazda', shortName: 'Toyota / Honda', iconKey: 'toyota', popularModels: ['Camry', 'Corolla', 'Civic', 'Accord', 'Mazda3'], defaultFuelType: 'Petrol' },
          { name: 'Ford / Chevrolet / Dodge', shortName: 'Ford / Chevy', iconKey: 'ford', popularModels: ['Mustang', 'Malibu', 'Charger'], defaultFuelType: 'Petrol' },
          { name: 'BMW / Mercedes / Lexus', shortName: 'BMW / Mercedes', iconKey: 'bmw', popularModels: ['330i', 'C300', 'ES 350'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Clean Title', 'Carfax Available', '1-Owner', 'Smog Checked', 'Warranty'],
      },
      'SUVs & Trucks': {
        detailLabel: 'USA Trucks & SUVs',
        brands: [
          { name: 'Ford / Chevrolet / RAM / Toyota', shortName: 'Ford / Toyota', iconKey: 'ford', popularModels: ['F-150', 'Silverado 1500', 'Tacoma', 'RAV4', '4Runner'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Clean Title', '4WD / AWD', 'Tow Hitch', 'Carfax Ready'],
      },
      'Electric Vehicles': {
        detailLabel: 'USA EVs & E-Scooters',
        brands: [
          { name: 'Tesla / Rivian / Ford EV', shortName: 'Tesla / Rivian', iconKey: 'tesla', popularModels: ['Model 3', 'Model Y', 'R1S', 'Mustang Mach-E'], defaultFuelType: 'Electric' },
          { name: 'Segway / Rad Power / Super73', shortName: 'Segway / Super73', iconKey: 'metro_ev', popularModels: ['Ninebot Max G2', 'RadRover 6', 'Super73-RX'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['Clean Title', 'Mobile Connector Included', 'Federal Tax Credit Eligible', 'Battery Warranty'],
      },
      'Motorcycles & Scooters': {
        detailLabel: 'USA Motorcycles & Scooters',
        brands: [
          { name: 'Harley-Davidson / Indian', shortName: 'Harley / Indian', iconKey: 'royal_enfield', popularModels: ['Sportster S', 'Street Glide', 'Scout Bobber'], defaultFuelType: 'Petrol' },
          { name: 'Honda / Yamaha / Kawasaki', shortName: 'Honda / Yamaha', iconKey: 'honda', popularModels: ['Rebel 500', 'MT-07', 'Ninja 400'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Clean Title', 'Garage Kept', 'Recent Tires & Oil'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  GB: {
    countryCode: 'GB',
    countryLabel: 'United Kingdom Top Brands & ULEZ',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'UK Car Specs',
        brands: [
          { name: 'Volkswagen / Ford / Vauxhall', shortName: 'VW / Ford', iconKey: 'vw', popularModels: ['Golf', 'Polo', 'Fiesta', 'Focus', 'Corsa'], defaultFuelType: 'Petrol' },
          { name: 'BMW / Audi / Mercedes', shortName: 'BMW / Audi', iconKey: 'audi', popularModels: ['1 Series', 'A3', 'A-Class'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['ULEZ Compliant', 'Full MOT', 'HPI Clear', 'Full Service History', 'V5C Present'],
      },
      'Electric Vehicles': {
        detailLabel: 'UK EVs & E-Bikes',
        brands: [
          { name: 'Tesla / MG / Polestar / BYD', shortName: 'Tesla / MG', iconKey: 'tesla', popularModels: ['Model 3', 'MG4 EV', 'Polestar 2', 'BYD Dolphin'], defaultFuelType: 'Electric' },
          { name: 'Brompton Electric / NIU', shortName: 'Brompton / NIU', iconKey: 'yadea', popularModels: ['Brompton C Line Electric', 'NIU NQi'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['Zero Road Tax / ULEZ Exempt', 'Type 2 Cable Included', 'Battery Certificate'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  TR: {
    countryCode: 'TR',
    countryLabel: 'Türkiye Top Brands & Specs',
    categoryPresets: {
      'Motorcycles & Scooters': {
        detailLabel: 'Türkiye Motosiklet & Scooter',
        brands: [
          { name: 'Honda / Yamaha / Mondial / Küba', shortName: 'Honda / Yamaha', iconKey: 'honda', popularModels: ['PCX 125', 'NMAX 125', 'Mondial Drift L', 'RKS Newlight'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Hasar Kayıtsız (Tramersiz)', 'Muayeneli', 'Tek Elden', 'Ruhsat Hazır'],
      },
      'Electric Vehicles': {
        detailLabel: 'Türkiye EV & Elektrikli Motor',
        brands: [
          { name: 'Togg / Tesla / Volta EV', shortName: 'Togg / Tesla', iconKey: 'togg', popularModels: ['Togg T10X', 'Model Y', 'Volta VS1', 'Yuki Gusto EV'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['Garanti Devam Ediyor', 'Şarj Kablosu Dahil', 'Tramersiz'],
      },
      Appliances: {
        detailLabel: 'Türkiye Beyaz Eşya Markaları',
        brands: [
          { name: 'Arçelik / Beko / Vestel / Bosch', shortName: 'Arçelik / Beko', iconKey: 'generic', brandColor: '#DC2626', popularModels: ['Inverter Klima', 'No-Frost Buzdolabı', 'Çamaşır Makinesi'] },
        ],
        quickDetails: ['Yetkili Servis Garantili', 'A+++ Enerji', 'Faturalı'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  NG: {
    countryCode: 'NG',
    countryLabel: 'Nigeria Top Brands & Specs',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'Nigeria Car Grades',
        brands: [
          { name: 'Toyota / Honda / Lexus', shortName: 'Toyota / Lexus', iconKey: 'toyota', popularModels: ['Corolla', 'Camry', 'Accord', 'ES 350'], defaultFuelType: 'Petrol' },
          { name: 'Mercedes / Hyundai', shortName: 'Mercedes / Hyundai', iconKey: 'mercedes', popularModels: ['C300', 'Elantra'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Tokunbo (Foreign Used)', 'Nigerian Used', 'Custom Duty Paid', 'Buy & Drive', 'AC Chilling'],
      },
      'Motorcycles & Scooters': {
        detailLabel: 'Nigeria Bikes & Dispatch',
        brands: [
          { name: 'Bajaj / TVS / Haojue / Spiro EV', shortName: 'Bajaj / TVS', iconKey: 'bajaj', popularModels: ['Boxer BM150', 'TVS HLX 125', 'Spiro Ekon EV'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Complete Papers', 'Dispatch Ready', 'First Body'],
      },
      'Agriculture & Solar': {
        detailLabel: 'Nigeria Solar & Inverter Brands',
        brands: [
          { name: 'Felicity Solar / Luminous / EcoFlow', shortName: 'Felicity / EcoFlow', iconKey: 'inverex', popularModels: ['5kVA Hybrid Inverter', '5kWh Lithium Battery', 'Delta Pro'] },
        ],
        quickDetails: ['Pure Sine Wave', 'Lithium LiFePO4', 'Warranty Card'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  JP: {
    countryCode: 'JP',
    countryLabel: 'Japan Top Domestic Brands',
    categoryPresets: {
      'Motorcycles & Scooters': {
        detailLabel: 'Japan 2-Wheeler Brands',
        brands: [
          { name: 'Honda / Yamaha / Suzuki / Kawasaki', shortName: 'Honda / Yamaha', iconKey: 'honda', popularModels: ['Super Cub 110', 'PCX', 'NMAX', 'Address 125', 'Ninja 250'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Shaken Valid', 'ETC Equipped', 'One Owner', 'Garage Kept'],
      },
      'Cars & Sedans': {
        detailLabel: 'Japan Kei & Hybrid Cars',
        brands: [
          { name: 'Toyota / Honda / Suzuki / Daihatsu', shortName: 'Toyota / Honda', iconKey: 'toyota', popularModels: ['Prius', 'Aqua', 'N-BOX Kei', 'Tanto', 'Swift'], defaultFuelType: 'Hybrid' },
        ],
        quickDetails: ['Shaken Active', 'Non-Smoking', 'Auction Grade 4.5', 'Hybrid Battery Good'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  CA: {
    countryCode: 'CA',
    countryLabel: 'Canada Top Brands & Winter Specs',
    categoryPresets: {
      'SUVs & Trucks': {
        detailLabel: 'Canada SUV & Truck Specs',
        brands: [
          { name: 'Toyota / Honda / Subaru', shortName: 'Toyota / Subaru', iconKey: 'toyota', popularModels: ['RAV4 AWD', 'CR-V AWD', 'Forester', 'Tacoma'], defaultFuelType: 'Petrol' },
          { name: 'Ford / GMC / RAM', shortName: 'Ford / GMC', iconKey: 'ford', popularModels: ['F-150 4x4', 'Sierra 1500', 'Bronco Sport'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['AWD / 4x4', 'Winter Tires Included', 'Remote Starter', 'Safety Certified', 'Clean Carfax'],
      },
      'Electric Vehicles': {
        detailLabel: 'Canada EVs & E-Scooters',
        brands: [
          { name: 'Tesla / Hyundai / Segway', shortName: 'Tesla / Hyundai', iconKey: 'tesla', popularModels: ['Model Y AWD', 'Model 3', 'Ioniq 5 AWD', 'Ninebot G2'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['Heat Pump Equipped', 'Winter Range Ready', 'Clean Title', 'Safety Certified'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  DE: {
    countryCode: 'DE',
    countryLabel: 'Germany Top Brands & TÜV Specs',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'Germany Auto Brands',
        brands: [
          { name: 'Volkswagen / BMW / Mercedes / Audi', shortName: 'VW / BMW / Audi', iconKey: 'vw', popularModels: ['VW Golf', 'VW Passat', 'BMW 3er', 'Audi A4', 'Mercedes C-Klasse'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['TÜV Neu', 'Scheckheftgepflegt', 'Unfallfrei', '1. Hand', 'Euro 6'],
      },
      'Electric Vehicles': {
        detailLabel: 'Germany EVs & E-Scooters',
        brands: [
          { name: 'VW ID. / Tesla / NIU / Bosch eBike', shortName: 'VW ID. / Tesla', iconKey: 'vw', popularModels: ['VW ID.4', 'Tesla Model Y', 'NIU NQi GTS', 'Cube Bosch E-Bike'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['ABE Straßenzulassung', 'TÜV Aktiv', 'Wärmepumpe', 'Ladekabel Inklusive'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  AU: {
    countryCode: 'AU',
    countryLabel: 'Australia Top Brands & Rego',
    categoryPresets: {
      'SUVs & Trucks': {
        detailLabel: 'Australia Utes & 4WDs',
        brands: [
          { name: 'Toyota / Ford / Isuzu / Mazda', shortName: 'Toyota / Ford', iconKey: 'toyota', popularModels: ['HiLux 4x4', 'LandCruiser', 'Ranger Wildtrak', 'D-MAX', 'BT-50'], defaultFuelType: 'Diesel' },
        ],
        quickDetails: ['RWC Included', 'Long Rego', 'Full Logbook Service', '4x4 Dual Cab'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  FR: {
    countryCode: 'FR',
    countryLabel: 'France Top Brands & Crit’Air',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'France Auto Brands',
        brands: [
          { name: 'Renault / Peugeot / Citroën / Dacia', shortName: 'Renault / Peugeot', iconKey: 'renault', popularModels: ['Clio V', 'Peugeot 208', 'Peugeot 3008', 'Dacia Sandero', 'Citroën C3'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['Contrôle Technique OK', 'Crit’Air 1', '1ère Main', 'Carnet d’entretien'],
      },
      'Electric Vehicles': {
        detailLabel: 'France EV & Trottinettes',
        brands: [
          { name: 'Renault E-Tech / Tesla / Peugeot e-208', shortName: 'Renault / Tesla EV', iconKey: 'tesla', popularModels: ['Renault 5 E-Tech', 'Megane E-Tech', 'Model Y', 'Peugeot e-208'], defaultFuelType: 'Electric' },
        ],
        quickDetails: ['Bonus Éco / Crit’Air 0', 'Batterie Pleine Propriété', 'Câble T2 Inclus'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  EG: {
    countryCode: 'EG',
    countryLabel: 'Egypt Top Brands & Local Specs',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'Egypt Popular Car Brands',
        brands: [
          { name: 'Hyundai / Nissan / Kia / Toyota', shortName: 'Hyundai / Nissan', iconKey: 'hyundai', popularModels: ['Nissan Sunny', 'Hyundai Elantra', 'Kia Cerato', 'Toyota Corolla', 'MG5'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['فابريكا بالكامل', 'رخصة سارية', 'أول مالك', 'صيانات توكيل'],
      },
      'Mobile Phones & Tablets': {
        detailLabel: 'Egypt Top Mobiles (NTRA)',
        brands: [
          { name: 'Apple iPhone / Samsung / Xiaomi / Oppo', shortName: 'iPhone / Samsung', iconKey: 'apple', popularModels: ['iPhone 16 Pro', 'Galaxy S25', 'Galaxy A55', 'Redmi Note 14', 'Oppo Reno 12'] },
        ],
        quickDetails: ['ضمان محلي مسجل NTRA', 'كسر زيرو', 'العلبة والشاحن الأصلي'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  SG: {
    countryCode: 'SG',
    countryLabel: 'Singapore COE & Top Brands',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'Singapore COE & Hybrid Cars',
        brands: [
          { name: 'Toyota / Honda / BYD / Mercedes', shortName: 'Toyota / BYD', iconKey: 'toyota', popularModels: ['Corolla Altis', 'Honda Vezel', 'BYD Atto 3', 'Prius Hybrid'], defaultFuelType: 'Hybrid' },
        ],
        quickDetails: ['COE Valid', 'PARF Car', '1 Owner', 'Agent Serviced'],
      },
      'Apartments & Flats': {
        detailLabel: 'Singapore HDB & Condo Types',
        brands: [
          { name: 'HDB / Private Condo / EC', shortName: 'HDB / Condo', iconKey: 'dha', popularModels: ['HDB 4-Room', 'HDB 5-Room', '2-Bed Condo', 'Penthouse'] },
        ],
        quickDetails: ['Near MRT', 'High Floor', 'Renovated', 'No Agent Fee'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  KR: {
    countryCode: 'KR',
    countryLabel: 'South Korea Top Brands',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'Korea Domestic Auto Brands',
        brands: [
          { name: 'Hyundai / Kia / Genesis', shortName: 'Hyundai / Kia', iconKey: 'hyundai', popularModels: ['Avante (Elantra)', 'Sonata', 'Grandeur', 'K5', 'Sorento Hybrid'], defaultFuelType: 'Hybrid' },
        ],
        quickDetails: ['1인 신조', '무사고', '보험이력 깔끔', '정식 출고'],
      },
      'Mobile Phones & Tablets': {
        detailLabel: 'Korea Top Smartphones',
        brands: [
          { name: 'Samsung Galaxy / Apple iPhone', shortName: 'Galaxy / iPhone', iconKey: 'samsung', popularModels: ['Galaxy S25 Ultra', 'Galaxy Z Fold6', 'Galaxy Z Flip6', 'iPhone 16 Pro'] },
        ],
        quickDetails: ['자급제 완납', '정상해지', '풀박스', 'S급'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
  BR: {
    countryCode: 'BR',
    countryLabel: 'Brazil Top Brands & Tabela FIPE',
    categoryPresets: {
      'Cars & Sedans': {
        detailLabel: 'Brazil Popular Cars (FIPE)',
        brands: [
          { name: 'Chevrolet / VW / Fiat / Toyota / BYD', shortName: 'VW / Fiat / BYD', iconKey: 'vw', popularModels: ['VW Polo', 'Fiat Strada', 'Chevrolet Onix', 'Toyota Corolla', 'BYD Dolphin'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['IPVA Pago', 'Único Dono', 'Abaixo da FIPE', 'Manual e Chave Reserva'],
      },
      'Motorcycles & Scooters': {
        detailLabel: 'Brazil Motos',
        brands: [
          { name: 'Honda / Yamaha Moto', shortName: 'Honda / Yamaha', iconKey: 'honda', popularModels: ['CG 160 Titan', 'Honda Biz 125', 'Yamaha Fazer 250', 'NMAX 160'], defaultFuelType: 'Petrol' },
        ],
        quickDetails: ['IPVA Quitado', 'Doc OK', 'Partida Elétrica'],
      },
    },
    verticalFallbackPresets: GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets,
  },
};

/**
 * Returns country-specific brand & quick-detail presets for any category & vertical,
 * cleanly falling back to global international brands when a country doesn't have an explicit override.
 */
export function getCountryCategoryPreset(
  countryCode: string,
  vertical: MarketplaceVertical,
  category: ListingCategory
): CountryCategoryPreset {
  const code = (countryCode || '').toUpperCase();
  const specific = COUNTRY_MARKET_CATALOGS[code];
  const catPreset =
    specific?.categoryPresets[category] ||
    GLOBAL_DEFAULT_CATALOG.categoryPresets[category];
  if (catPreset) return catPreset;

  return (
    specific?.verticalFallbackPresets[vertical] ||
    GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets[vertical] || {
      brands: [],
      quickDetails: ['Verified Specs', 'Ready for Pickup', 'Delivery Available'],
    }
  );
}

/**
 * Resolves model-specific tagline, features, and fuel type when a seller picks a specific model.
 */
export function getModelSpecForBrand(
  brand: CountryBrandEntry | null,
  modelName: string
): CountryModelSpec | null {
  if (!brand || !modelName) return null;
  const spec = brand.modelSpecs?.find((m) => m.name === modelName);
  if (spec) return spec;
  if (brand.brandFeatures && brand.brandFeatures.length > 0) {
    return {
      name: modelName,
      tagline: brand.easyHint,
      features: brand.brandFeatures,
      defaultFuelType: brand.defaultFuelType,
    };
  }
  return null;
}

/**
 * Returns localized 1-tap category shortcuts for the seller's home country so posting takes seconds.
 */
export function getCountryQuickShortcuts(countryCode: string): CountryQuickShortcut[] {
  const code = (countryCode || '').toUpperCase();
  return COUNTRY_MARKET_CATALOGS[code]?.quickShortcuts || DEFAULT_QUICK_SHORTCUTS;
}

/**
 * Returns top searchable brand chips for a country + vertical so buyers can filter feeds in 1 tap.
 */
export function getTopBrandsForCountryVertical(
  countryCode: string,
  vertical: MarketplaceVertical
): string[] {
  const code = (countryCode || '').toUpperCase();
  const specific = COUNTRY_MARKET_CATALOGS[code] || GLOBAL_DEFAULT_CATALOG;

  const autoCategories: ListingCategory[] = [
    'Motorcycles & Scooters',
    'Electric Vehicles',
    'Cars & Sedans',
    'SUVs & Trucks',
  ];
  const productCategories: ListingCategory[] = [
    'Mobile Phones & Tablets',
    'Appliances',
    'Agriculture & Solar',
    'Computers & Gaming',
  ];

  const collected: string[] = [];
  const targetCats =
    vertical === 'auto'
      ? autoCategories
      : vertical === 'products'
      ? productCategories
      : [];

  for (const cat of targetCats) {
    const preset = specific.categoryPresets[cat] || GLOBAL_DEFAULT_CATALOG.categoryPresets[cat];
    if (preset) {
      for (const b of preset.brands) {
        const short = (b.shortName || b.name).split('/')[0].trim();
        if (short && !collected.includes(short)) {
          collected.push(short);
        }
      }
    }
  }

  if (collected.length === 0) {
    const fb = specific.verticalFallbackPresets[vertical] || GLOBAL_DEFAULT_CATALOG.verticalFallbackPresets[vertical];
    fb?.brands.forEach((b) => {
      const short = (b.shortName || b.name).split('/')[0].trim();
      if (short && !collected.includes(short)) collected.push(short);
    });
  }

  return collected.slice(0, 10);
}

// ============================================================================
// Country-Specific Features, Tools, Payment Rails, Units & Verification Guides
// ============================================================================

export interface CountryPaymentRail {
  id: string;
  label: string;
  kind: 'wallet' | 'bank' | 'card' | 'cod';
  hint: string;
  withdrawPlaceholder?: string;
}

export interface CountryLandUnitOption {
  id: string;
  label: string;
  shortUnit: string;
  sqFtFactor: number;
}

export interface CountryVerificationCheck {
  id: string;
  vertical: MarketplaceVertical | 'all';
  title: string;
  authority: string;
  quickStep: string;
}

export interface CountryMarketToolkit {
  countryCode: string;
  countryName: string;
  defaultCurrency: CurrencyCode;
  recommendedLanguages: LanguageCode[];
  distanceUnit: 'km' | 'mi';
  phoneExample: string;
  ibanOrBankHint: string;
  codLabel: string;
  codHint: string;
  courierPartners: string[];
  safeMeetupHint: string;
  landUnits: CountryLandUnitOption[];
  paymentRails: CountryPaymentRail[];
  verificationChecks: CountryVerificationCheck[];
}

export type PreferredUnitSystem = 'auto' | 'metric' | 'south_asia' | 'imperial';

const UNIT_PREF_STORAGE_KEY = 'bikay_preferred_unit_system_v1';

export function getStoredUnitSystem(): PreferredUnitSystem {
  try {
    const val = localStorage.getItem(UNIT_PREF_STORAGE_KEY);
    if (val === 'metric' || val === 'south_asia' || val === 'imperial' || val === 'auto') {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function setStoredUnitSystem(pref: PreferredUnitSystem): void {
  try {
    localStorage.setItem(UNIT_PREF_STORAGE_KEY, pref);
  } catch {
    // ignore storage errors
  }
}

const STANDARD_SQFT: CountryLandUnitOption = {
  id: 'sqft',
  label: 'Square Feet (sq.ft)',
  shortUnit: 'sq.ft',
  sqFtFactor: 1,
};

const STANDARD_SQM: CountryLandUnitOption = {
  id: 'sqm',
  label: 'Square Meters (m²)',
  shortUnit: 'm²',
  sqFtFactor: 10.7639,
};

const STANDARD_ACRE: CountryLandUnitOption = {
  id: 'acre',
  label: 'Acres',
  shortUnit: 'Acres',
  sqFtFactor: 43560,
};

const COUNTRY_TOOLKIT_OVERRIDES: Record<string, CountryMarketToolkit> = {
  PK: {
    countryCode: 'PK',
    countryName: 'Pakistan',
    defaultCurrency: 'PKR',
    recommendedLanguages: ['en', 'ur'],
    distanceUnit: 'km',
    phoneExample: '0300-1234567',
    ibanOrBankHint: 'PK36MEZN0002810101234567 (24-char IBAN / Raast ID)',
    codLabel: 'Cash on Delivery (Open-Parcel COD)',
    codHint: 'Verify parcel condition or biometric slip before finalizing high-value COD.',
    courierPartners: ['TCS COD', 'Leopards Courier', 'Trax', 'PostEx', 'M&P'],
    safeMeetupHint: 'Meet at bank branches, mall entrances, NADRA e-Sahulat, or Excise biometric desks.',
    landUnits: [
      { id: 'marla', label: 'Marla (272.25 sq.ft)', shortUnit: 'Marla', sqFtFactor: 272.25 },
      { id: 'kanal', label: 'Kanal (20 Marla)', shortUnit: 'Kanal', sqFtFactor: 5445 },
      { id: 'sqyd', label: 'Sq. Yard (Gaj)', shortUnit: 'Sq.Yd', sqFtFactor: 9 },
      STANDARD_SQFT,
      STANDARD_ACRE,
    ],
    paymentRails: [
      { id: 'card', label: 'Debit / Credit Card', kind: 'card', hint: 'Visa / Mastercard · Escrow Safe' },
      { id: 'jazzcash', label: 'JazzCash Mobile Wallet', kind: 'wallet', hint: 'Instant MPIN · Mobile Account', withdrawPlaceholder: '0300-1234567' },
      { id: 'easypaisa', label: 'Easypaisa Wallet', kind: 'wallet', hint: 'Instant Transfer · Mobile Account', withdrawPlaceholder: '0345-1234567' },
      { id: 'sadapay', label: 'SadaPay / NayaPay / Raast', kind: 'bank', hint: 'Zero-fee Raast IBAN rail', withdrawPlaceholder: 'PK36SADA0000003001234567' },
      { id: 'bank_iban', label: 'Bank Account / IBAN', kind: 'bank', hint: 'Meezan, HBL, UBL, Alfalah IBAN', withdrawPlaceholder: 'PK36MEZN0002810101234567' },
    ],
    verificationChecks: [
      {
        id: 'pk_pta',
        vertical: 'products',
        title: 'PTA Approved & IMEI Check',
        authority: 'PTA DIRBS (8484)',
        quickStep: 'Dial *#06# to get the 15-digit IMEI and send it to 8484 or check via PTA DIRBS before paying.',
      },
      {
        id: 'pk_excise',
        vertical: 'auto',
        title: 'Excise File, Smart Card & Biometric',
        authority: 'MTMIS Excise (Punjab / Sindh / KPK / ICT)',
        quickStep: 'Match engine & chassis number against the original book/smart card and do NADRA biometric transfer on handover.',
      },
      {
        id: 'pk_land',
        vertical: 'real_estate',
        title: 'Fard, Registry & Society NOC Verify',
        authority: 'Arazi / DHA / LDA / CDA Portal',
        quickStep: 'Confirm allotment letter / Fard-e-Malkiyat and check society NOC status before placing token money.',
      },
    ],
  },
  IN: {
    countryCode: 'IN',
    countryName: 'India',
    defaultCurrency: 'INR',
    recommendedLanguages: ['en', 'hi'],
    distanceUnit: 'km',
    phoneExample: '+91 98765 43210',
    ibanOrBankHint: 'UPI ID (name@okaxis) or Account + IFSC Code',
    codLabel: 'Cash on Delivery / Pay on Delivery',
    codHint: 'Supports open-box delivery checks & UPI-on-delivery QR.',
    courierPartners: ['Delhivery', 'BlueDart', 'DTDC', 'Porter Local', 'India Post'],
    safeMeetupHint: 'Meet inside metro hubs, bank lobbies, or RTO office counters for vehicle transfers.',
    landUnits: [
      STANDARD_SQFT,
      { id: 'sqyd', label: 'Sq. Yard (Gaj)', shortUnit: 'Gaj', sqFtFactor: 9 },
      { id: 'cent', label: 'Cent (435.6 sq.ft)', shortUnit: 'Cent', sqFtFactor: 435.6 },
      { id: 'guntha', label: 'Guntha (1,089 sq.ft)', shortUnit: 'Guntha', sqFtFactor: 1089 },
      STANDARD_ACRE,
    ],
    paymentRails: [
      { id: 'upi', label: 'UPI (GPay / PhonePe / Paytm)', kind: 'wallet', hint: 'Instant 0% UPI QR & VPA', withdrawPlaceholder: 'name@okicici or 9876543210@ybl' },
      { id: 'card', label: 'RuPay / Visa / Mastercard', kind: 'card', hint: 'Cards & EMI · Escrow Safe' },
      { id: 'bank_iban', label: 'IMPS / NEFT Bank Transfer', kind: 'bank', hint: 'Account No. + IFSC Code', withdrawPlaceholder: 'Ac No + IFSC (e.g. HDFC0001234)' },
      { id: 'cod_upi', label: 'COD / UPI at Doorstep', kind: 'cod', hint: 'Cash or QR scan on arrival' },
    ],
    verificationChecks: [
      {
        id: 'in_imei',
        vertical: 'products',
        title: 'Sanchar Saathi CEIR IMEI Check',
        authority: 'DoT India',
        quickStep: 'Dial *#06# and verify the phone is not blocklisted plus match GST bill serial number.',
      },
      {
        id: 'in_parivahan',
        vertical: 'auto',
        title: 'Parivahan RC, Challan & Hypothecation',
        authority: 'mParivahan / Vahan',
        quickStep: 'Check RC owner serial, pending e-challans, active insurance & bank NOC (Form 35) before deal closure.',
      },
      {
        id: 'in_rera',
        vertical: 'real_estate',
        title: 'State RERA & Encumbrance Check',
        authority: 'State RERA Portal',
        quickStep: 'Verify RERA registration ID for flats/plots and check 7/12 extract or EC certificate.',
      },
    ],
  },
  AE: {
    countryCode: 'AE',
    countryName: 'United Arab Emirates',
    defaultCurrency: 'AED',
    recommendedLanguages: ['en', 'ar'],
    distanceUnit: 'km',
    phoneExample: '+971 50 123 4567',
    ibanOrBankHint: 'AE07 0331 2345 6789 0123 456 (23-char UAE IBAN)',
    codLabel: 'Cash / Card on Delivery',
    codHint: 'Same-day courier delivery across Dubai, Abu Dhabi & Sharjah.',
    courierPartners: ['Aramex', 'Quiqup', 'Fetchr', 'Emirates Post', 'Jeebly'],
    safeMeetupHint: 'Complete car transfers inside RTA Tasjeel / Shamil centers or busy mall concierges.',
    landUnits: [
      STANDARD_SQFT,
      STANDARD_SQM,
      STANDARD_ACRE,
    ],
    paymentRails: [
      { id: 'card', label: 'UAE Visa / Mastercard / Apple Pay', kind: 'card', hint: 'Instant · Escrow Protected' },
      { id: 'tabby', label: 'Tabby / Tamara 4x Split', kind: 'wallet', hint: '0% 4 monthly payments', withdrawPlaceholder: '+971 50 123 4567' },
      { id: 'bank_iban', label: 'UAE Bank IBAN / Aani', kind: 'bank', hint: 'Emirates NBD, ADCB, FAB instant', withdrawPlaceholder: 'AE070331234567890123456' },
    ],
    verificationChecks: [
      {
        id: 'ae_rta',
        vertical: 'auto',
        title: 'RTA Tasjeel Passing & Mulkiya Check',
        authority: 'RTA / EVG UAE',
        quickStep: 'Request RTA comprehensive inspection & check accident/mortgage status by VIN before transfer.',
      },
      {
        id: 'ae_dld',
        vertical: 'real_estate',
        title: 'DLD Title Deed & Ejari Verification',
        authority: 'Dubai REST / DLD / ADM',
        quickStep: 'Verify Trakheesi permit / Title Deed QR code via Dubai REST before paying a booking cheque.',
      },
      {
        id: 'ae_tdra',
        vertical: 'products',
        title: 'TRA Genuine Spec & Warranty Check',
        authority: 'UAE Retailer Warranty',
        quickStep: 'Confirm Middle East TRA spec & official VAT invoice for electronics.',
      },
    ],
  },
  SA: {
    countryCode: 'SA',
    countryName: 'Saudi Arabia',
    defaultCurrency: 'SAR',
    recommendedLanguages: ['ar', 'en'],
    distanceUnit: 'km',
    phoneExample: '+966 50 123 4567',
    ibanOrBankHint: 'SA03 8000 0000 6080 1016 7519 (24-char Saudi IBAN)',
    codLabel: 'Cash on Delivery (الدفع عند الاستلام)',
    codHint: 'Mada mobile POS or cash accepted on courier handover.',
    courierPartners: ['SMSA Express', 'Aramex KSA', 'SPL Saudi Post', 'RedBox Locker'],
    safeMeetupHint: 'Complete vehicle ownership via Absher / Tamm digital transfer only after inspection.',
    landUnits: [
      STANDARD_SQM,
      STANDARD_SQFT,
    ],
    paymentRails: [
      { id: 'mada', label: 'Mada Card / Apple Pay', kind: 'card', hint: 'Instant local Saudi network' },
      { id: 'stcpay', label: 'STC Pay / urpay Wallet', kind: 'wallet', hint: 'Instant mobile transfer', withdrawPlaceholder: '+966 50 123 4567' },
      { id: 'bank_iban', label: 'SARIE / Saudi IBAN', kind: 'bank', hint: 'Al Rajhi, SNB, Riyad Bank', withdrawPlaceholder: 'SA0380000000608010167519' },
    ],
    verificationChecks: [
      {
        id: 'sa_mojaz',
        vertical: 'auto',
        title: 'Mojaz History & Fahas Inspection',
        authority: 'Mojaz / Absher / MVPI',
        quickStep: 'Pull the Mojaz VIN report for mileage & accident history, then complete Absher + Tamm transfer.',
      },
      {
        id: 'sa_ejar',
        vertical: 'real_estate',
        title: 'Ejar Contract & REGA License',
        authority: 'Ejar / REGA Fal',
        quickStep: 'Ensure rental agreements go through official Ejar platform and verify seller Fal license.',
      },
    ],
  },
  BD: {
    countryCode: 'BD',
    countryName: 'Bangladesh',
    defaultCurrency: 'BDT',
    recommendedLanguages: ['bn', 'en'],
    distanceUnit: 'km',
    phoneExample: '01712-345678',
    ibanOrBankHint: 'bKash/Nagad number or BEFTN Bank Account',
    codLabel: 'Cash on Delivery (Inside & Outside Dhaka)',
    codHint: 'Check product in front of delivery rider before releasing payment.',
    courierPartners: ['Steadfast', 'Pathao Courier', 'RedX', 'Sundarban Courier'],
    safeMeetupHint: 'Meet at busy shopping centers or BRTA counters for motorcycle/car paper checks.',
    landUnits: [
      { id: 'katha', label: 'Katha (720 sq.ft)', shortUnit: 'Katha', sqFtFactor: 720 },
      { id: 'decimal', label: 'Shotok / Decimal (435.6 sq.ft)', shortUnit: 'Decimal', sqFtFactor: 435.6 },
      { id: 'bigha', label: 'Bigha (20 Katha)', shortUnit: 'Bigha', sqFtFactor: 14400 },
      STANDARD_SQFT,
    ],
    paymentRails: [
      { id: 'bkash', label: 'bKash Wallet', kind: 'wallet', hint: 'Instant Mobile Payment', withdrawPlaceholder: '01712-345678' },
      { id: 'nagad', label: 'Nagad / Rocket Wallet', kind: 'wallet', hint: 'Instant Mobile Transfer', withdrawPlaceholder: '01812-345678' },
      { id: 'card', label: 'Visa / Mastercard / NexusPay', kind: 'card', hint: 'Local & International Cards' },
      { id: 'bank_iban', label: 'BEFTN / NPSB Bank Transfer', kind: 'bank', hint: 'DBBL, BRAC, City Bank', withdrawPlaceholder: 'Bank Account + Routing' },
    ],
    verificationChecks: [
      {
        id: 'bd_brta',
        vertical: 'auto',
        title: 'BRTA Digital Blue Book & Tax Token',
        authority: 'BRTA',
        quickStep: 'Check smart registration card, updated tax token & name transfer readiness at BRTA.',
      },
      {
        id: 'bd_neir',
        vertical: 'products',
        title: 'BTRC IMEI & Official Warranty Box',
        authority: 'BTRC',
        quickStep: 'Verify phone IMEI status via BTRC KYD SMS and check official dealer cash memo.',
      },
    ],
  },
  ID: {
    countryCode: 'ID',
    countryName: 'Indonesia',
    defaultCurrency: 'IDR',
    recommendedLanguages: ['id', 'en'],
    distanceUnit: 'km',
    phoneExample: '0812-3456-7890',
    ibanOrBankHint: 'BCA / BRI / Mandiri Virtual Account',
    codLabel: 'Bayar di Tempat (COD)',
    codHint: 'Tersedia COD instan kurir lokal & kirim antar-kota.',
    courierPartners: ['JNE', 'J&T Express', 'SiCepat', 'GoSend Instant', 'GrabExpress'],
    safeMeetupHint: 'COD di tempat ramai atau gerai Samsat untuk cek STNK/BPKB kendaraan.',
    landUnits: [
      STANDARD_SQM,
      { id: 'hektar', label: 'Hektar (10,000 m²)', shortUnit: 'Ha', sqFtFactor: 107639 },
      STANDARD_SQFT,
    ],
    paymentRails: [
      { id: 'qris', label: 'QRIS (All E-Wallets & Banks)', kind: 'wallet', hint: 'Scan QR dari GoPay, OVO, DANA, ShopeePay' },
      { id: 'gopay', label: 'GoPay / OVO / DANA', kind: 'wallet', hint: 'Instan Tanpa Biaya Admin', withdrawPlaceholder: '0812-3456-7890' },
      { id: 'bank_iban', label: 'Transfer Bank (BCA / Mandiri / BRI)', kind: 'bank', hint: 'BI-FAST Instan', withdrawPlaceholder: 'No. Rekening + Nama Bank' },
    ],
    verificationChecks: [
      {
        id: 'id_samsat',
        vertical: 'auto',
        title: 'Cek STNK, BPKB & Pajak Samsat',
        authority: 'e-Samsat / Polri',
        quickStep: 'Cocokkan nomor rangka & mesin pada STNK + BPKB asli dan cek status pajak tahunan.',
      },
      {
        id: 'id_imei',
        vertical: 'products',
        title: 'Cek IMEI Resmi Kemenperin / Bea Cukai',
        authority: 'Kemenperin',
        quickStep: 'Pastikan IMEI terdaftar resmi di Kemenperin untuk unit HP garansi resmi.',
      },
    ],
  },
  MY: {
    countryCode: 'MY',
    countryName: 'Malaysia',
    defaultCurrency: 'MYR',
    recommendedLanguages: ['en', 'id'],
    distanceUnit: 'km',
    phoneExample: '+60 12-345 6789',
    ibanOrBankHint: 'Maybank / CIMB / DuitNow Account',
    codLabel: 'COD / Instant Runner Delivery',
    codHint: 'Meet-up or Lalamove / J&T COD supported.',
    courierPartners: ['J&T Malaysia', 'Pos Laju', 'Ninja Van', 'Lalamove'],
    safeMeetupHint: 'Complete JPJ thumbprint transfer at UTC or JPJ branch before releasing full funds.',
    landUnits: [STANDARD_SQFT, STANDARD_SQM, STANDARD_ACRE],
    paymentRails: [
      { id: 'duitnow', label: 'DuitNow QR / FPX Online Banking', kind: 'bank', hint: 'Maybank2u, CIMB, RHB, Public Bank', withdrawPlaceholder: 'Account Number / DuitNow ID' },
      { id: 'tng', label: 'Touch n Go eWallet', kind: 'wallet', hint: 'Instant eWallet transfer', withdrawPlaceholder: '+60 12-345 6789' },
      { id: 'card', label: 'Visa / Mastercard Escrow', kind: 'card', hint: 'Protected checkout' },
    ],
    verificationChecks: [
      {
        id: 'my_puspakom',
        vertical: 'auto',
        title: 'Puspakom B5 & JPJ MySikap Transfer',
        authority: 'JPJ / Puspakom',
        quickStep: 'Inspect Puspakom B5 report, original VOC card, and do JPJ biometric transfer.',
      },
    ],
  },
  PH: {
    countryCode: 'PH',
    countryName: 'Philippines',
    defaultCurrency: 'PHP',
    recommendedLanguages: ['en'],
    distanceUnit: 'km',
    phoneExample: '0917-123-4567',
    ibanOrBankHint: 'InstaPay / PESONet Account Number',
    codLabel: 'Cash on Delivery (LBC / J&T COP/COD)',
    codHint: 'Nationwide COD or Lalamove Kaliwaan inspection.',
    courierPartners: ['LBC Express', 'J&T PH', 'Lalamove', 'Flash Express'],
    safeMeetupHint: 'Meet at mall security desks or LTO offices for Deed of Sale & OR/CR checks.',
    landUnits: [STANDARD_SQM, STANDARD_SQFT],
    paymentRails: [
      { id: 'gcash', label: 'GCash / Maya Wallet', kind: 'wallet', hint: 'Instant QRPh / Mobile Pay', withdrawPlaceholder: '0917-123-4567' },
      { id: 'instapay', label: 'InstaPay Bank (BDO / BPI / UnionBank)', kind: 'bank', hint: 'Real-time local bank transfer', withdrawPlaceholder: 'Bank Name + Account No.' },
      { id: 'card', label: 'Debit / Credit Card', kind: 'card', hint: 'Visa / Mastercard Escrow' },
    ],
    verificationChecks: [
      {
        id: 'ph_lto',
        vertical: 'auto',
        title: 'LTO OR/CR, Open Deed & Alarm Check',
        authority: 'LTO LTMS Portal',
        quickStep: 'Verify original OR/CR and confirm zero LTO alarm via SMS LTO VEHICLE before handover.',
      },
    ],
  },
  US: {
    countryCode: 'US',
    countryName: 'United States',
    defaultCurrency: 'USD',
    recommendedLanguages: ['en', 'es'],
    distanceUnit: 'mi',
    phoneExample: '(555) 234-5678',
    ibanOrBankHint: 'Routing + Account Number (ACH) or Zelle',
    codLabel: 'Escrow Shipping / Police SafeExchange',
    codHint: 'Tracked shipping with Bikay Escrow hold or verified local pickup.',
    courierPartners: ['USPS Priority', 'UPS Ground', 'FedEx', 'Local SafeExchange'],
    safeMeetupHint: 'Meet at Police Station SafeExchange zones or bank lobbies for high-value items.',
    landUnits: [STANDARD_SQFT, STANDARD_ACRE, STANDARD_SQM],
    paymentRails: [
      { id: 'card', label: 'Apple Pay / Credit & Debit Card', kind: 'card', hint: 'Instant · Buyer Escrow Protection' },
      { id: 'ach', label: 'ACH Bank / Zelle Verified', kind: 'bank', hint: 'US Routing + Account No.', withdrawPlaceholder: 'Routing # + Account #' },
      { id: 'wallet_p2p', label: 'Venmo / Bikay Wallet', kind: 'wallet', hint: 'Instant P2P Balance', withdrawPlaceholder: 'Zelle email or @username' },
    ],
    verificationChecks: [
      {
        id: 'us_vin',
        vertical: 'auto',
        title: 'Clean Title, VIN & NHTSA Recall Check',
        authority: 'DMV / NHTSA / Carfax',
        quickStep: 'Verify seller name matches clean paper title (no lienholder) and run the 17-digit VIN check.',
      },
      {
        id: 'us_imei',
        vertical: 'products',
        title: 'Carrier Unlocked & Blacklist IMEI Check',
        authority: 'Carrier / IMEI Checker',
        quickStep: 'Confirm SIM status shows "No SIM restrictions" and Clean ESN/IMEI before payment release.',
      },
    ],
  },
  CA: {
    countryCode: 'CA',
    countryName: 'Canada',
    defaultCurrency: 'CAD',
    recommendedLanguages: ['en', 'fr'],
    distanceUnit: 'km',
    phoneExample: '(416) 555-0192',
    ibanOrBankHint: 'Interac e-Transfer email or Transit/Institution #',
    codLabel: 'Local Safe Pickup & Tracked Shipping',
    codHint: 'Protected via Bikay Escrow or Canada Post.',
    courierPartners: ['Canada Post', 'Purolator', 'UPS Canada'],
    safeMeetupHint: 'Meet at municipal Safe Exchange zones or bank branches.',
    landUnits: [STANDARD_SQFT, STANDARD_ACRE, STANDARD_SQM],
    paymentRails: [
      { id: 'interac', label: 'Interac e-Transfer', kind: 'bank', hint: 'Instant Canadian bank rail', withdrawPlaceholder: 'email@example.ca' },
      { id: 'card', label: 'Visa / Mastercard / Apple Pay', kind: 'card', hint: 'Instant · Buyer Protection' },
    ],
    verificationChecks: [
      {
        id: 'ca_uvip',
        vertical: 'auto',
        title: 'UVIP, Carfax & Safety Certificate',
        authority: 'Provincial Ministry (MTO / ICBC)',
        quickStep: 'Check Used Vehicle Information Package (UVIP) for liens and verify Safety Standards Certificate.',
      },
    ],
  },
  GB: {
    countryCode: 'GB',
    countryName: 'United Kingdom',
    defaultCurrency: 'GBP',
    recommendedLanguages: ['en'],
    distanceUnit: 'mi',
    phoneExample: '07700 900123',
    ibanOrBankHint: '6-digit Sort Code + 8-digit Account No.',
    codLabel: 'Tracked Delivery & Escrow Meetup',
    codHint: 'Buyer funds held safely in escrow until inspection confirms.',
    courierPartners: ['Royal Mail Tracked', 'DPD UK', 'Evri', 'Parcelforce'],
    safeMeetupHint: 'Meet at well-lit public concourses; complete V5C online at GOV.UK immediately.',
    landUnits: [STANDARD_SQFT, STANDARD_SQM, STANDARD_ACRE],
    paymentRails: [
      { id: 'fps', label: 'UK Faster Payments', kind: 'bank', hint: 'Sort Code + Account (Instant)', withdrawPlaceholder: 'Sort Code (00-00-00) + 8-digit Acc' },
      { id: 'card', label: 'Apple Pay / UK Debit & Credit', kind: 'card', hint: 'Visa / Mastercard Escrow' },
    ],
    verificationChecks: [
      {
        id: 'gb_mot',
        vertical: 'auto',
        title: 'GOV.UK MOT History, V5C & HPI Check',
        authority: 'DVLA / GOV.UK',
        quickStep: 'Enter registration plate on GOV.UK to check MOT mileage history, tax, and ULEZ compliance.',
      },
    ],
  },
  DE: {
    countryCode: 'DE',
    countryName: 'Germany',
    defaultCurrency: 'EUR',
    recommendedLanguages: ['de', 'en'],
    distanceUnit: 'km',
    phoneExample: '+49 170 1234567',
    ibanOrBankHint: 'DE89 3704 0044 0532 0130 00 (22-char DE IBAN)',
    codLabel: 'Direkt Kaufen (Treuhand / Bar bei Abholung)',
    codHint: 'Treuhandschutz bei Versand oder sichere Übergabe vor Ort.',
    courierPartners: ['DHL Paket', 'Hermes', 'DPD DE'],
    safeMeetupHint: 'Kfz-Brief (ZB I & II) & Kaufvertrag bei Übergabe prüfen.',
    landUnits: [
      STANDARD_SQM,
      { id: 'hektar', label: 'Hektar (10,000 m²)', shortUnit: 'ha', sqFtFactor: 107639 },
      STANDARD_SQFT,
    ],
    paymentRails: [
      { id: 'sepa', label: 'SEPA Instant Überweisung', kind: 'bank', hint: 'Echtzeit-Überweisung via IBAN', withdrawPlaceholder: 'DE89370400440532013000' },
      { id: 'card', label: 'Visa / Mastercard / Klarna', kind: 'card', hint: 'Käuferschutz aktiv' },
    ],
    verificationChecks: [
      {
        id: 'de_tuv',
        vertical: 'auto',
        title: 'TÜV (HU/AU), ZB I/II & ABE Check',
        authority: 'TÜV / DEKRA / KBA',
        quickStep: 'TÜV-Bericht, Zulassungsbescheinigung Teil I & II sowie ABE bei E-Scootern prüfen.',
      },
    ],
  },
  TR: {
    countryCode: 'TR',
    countryName: 'Turkey',
    defaultCurrency: 'TRY',
    recommendedLanguages: ['tr', 'en'],
    distanceUnit: 'km',
    phoneExample: '0532 123 45 67',
    ibanOrBankHint: 'TR33 0006 1005 1978 6457 8413 26 (26-char TR IBAN)',
    codLabel: 'Kapıda Ödeme / Güvenli Alışveriş',
    codHint: 'Kargo tesliminde kontrol veya Güvenli Hesap koruması.',
    courierPartners: ['Yurtiçi Kargo', 'Aras Kargo', 'MNG', 'Kolay Gelsin'],
    safeMeetupHint: 'Araç devrini sadece Noter huzurunda ve TSE ekspertiz sonrası yapın.',
    landUnits: [
      STANDARD_SQM,
      { id: 'donum', label: 'Dönüm (1,000 m²)', shortUnit: 'Dönüm', sqFtFactor: 10763.9 },
      STANDARD_SQFT,
    ],
    paymentRails: [
      { id: 'fast', label: 'FAST / Havale / TR IBAN', kind: 'bank', hint: '7/24 Anında TL Transferi', withdrawPlaceholder: 'TR330006100519786457841326' },
      { id: 'card', label: 'Troy / Visa / Mastercard', kind: 'card', hint: 'Taksit & Güvenli Ödeme' },
    ],
    verificationChecks: [
      {
        id: 'tr_tramer',
        vertical: 'auto',
        title: 'TSE Ekspertiz, Tramer 5664 & Noter',
        authority: 'E-Devlet / SBM 5664',
        quickStep: 'Plaka/şasi numarasını 5664 SMS ile sorgulayın ve noter satışı öncesi bağımsız ekspertiz yaptırın.',
      },
    ],
  },
  NG: {
    countryCode: 'NG',
    countryName: 'Nigeria',
    defaultCurrency: 'NGN',
    recommendedLanguages: ['en'],
    distanceUnit: 'km',
    phoneExample: '0803 123 4567',
    ibanOrBankHint: '10-digit NUBAN Bank Account + Bank Name',
    codLabel: 'Pay on Delivery / Escrow Inspection',
    codHint: 'Escrow holds payment until physical inspection is confirmed.',
    courierPartners: ['GIG Logistics (GIGL)', 'DHL Nigeria', 'Kwik Delivery', 'Speedaf'],
    safeMeetupHint: 'Meet in open commercial plazas or bank halls; never pay inspection fees upfront.',
    landUnits: [
      { id: 'plot_ng', label: 'Standard Plot (~648 m²)', shortUnit: 'Plot', sqFtFactor: 6975 },
      STANDARD_SQM,
      STANDARD_ACRE,
    ],
    paymentRails: [
      { id: 'nuban', label: 'NIP Instant Bank Transfer', kind: 'bank', hint: 'GTB, Access, Zenith, Kuda', withdrawPlaceholder: '10-digit NUBAN + Bank Name' },
      { id: 'opay', label: 'OPay / PalmPay / Paystack', kind: 'wallet', hint: 'Instant Mobile Wallet', withdrawPlaceholder: '08031234567' },
      { id: 'card', label: 'Verve / Visa / Mastercard', kind: 'card', hint: 'Escrow Protected' },
    ],
    verificationChecks: [
      {
        id: 'ng_customs',
        vertical: 'auto',
        title: 'Custom Duty & VIN History Verification',
        authority: 'NCS / FRSC',
        quickStep: 'Verify genuine Customs C-number duty documents for Tokunbo vehicles and inspect mechanically.',
      },
    ],
  },
  JP: {
    countryCode: 'JP',
    countryName: 'Japan',
    defaultCurrency: 'JPY',
    recommendedLanguages: ['ja', 'en'],
    distanceUnit: 'km',
    phoneExample: '090-1234-5678',
    ibanOrBankHint: 'Zengin Bank Name, Branch & 7-digit Account',
    codLabel: 'Cash on Delivery (代金引換) & Escrow',
    codHint: 'Tracked Kuroneko Yamato / Sagawa doorstep payment.',
    courierPartners: ['Yamato Transport', 'Sagawa Express', 'Japan Post Yu-Pack'],
    safeMeetupHint: 'Meet at station concourses or certified dealers; confirm Shaken validity.',
    landUnits: [
      STANDARD_SQM,
      { id: 'tsubo', label: 'Tsubo (坪 · 3.306 m²)', shortUnit: 'Tsubo', sqFtFactor: 35.58 },
      STANDARD_SQFT,
    ],
    paymentRails: [
      { id: 'paypay', label: 'PayPay / Konbini Pay', kind: 'wallet', hint: 'Instant mobile & store settlement', withdrawPlaceholder: '090-1234-5678' },
      { id: 'furikomi', label: 'Bank Furikomi (振込)', kind: 'bank', hint: 'MUFG, SMBC, Rakuten, Yuucho', withdrawPlaceholder: 'Bank + Branch + 7-digit Acc' },
      { id: 'card', label: 'JCB / Visa / Mastercard', kind: 'card', hint: 'Protected checkout' },
    ],
    verificationChecks: [
      {
        id: 'jp_shaken',
        vertical: 'auto',
        title: 'Shaken (車検) & Auction Sheet Check',
        authority: 'MLIT Japan',
        quickStep: 'Confirm remaining Shaken inspection period, recycling fee receipt, and auction grade sheet.',
      },
    ],
  },
  AU: {
    countryCode: 'AU',
    countryName: 'Australia',
    defaultCurrency: 'AUD',
    recommendedLanguages: ['en'],
    distanceUnit: 'km',
    phoneExample: '0412 345 678',
    ibanOrBankHint: '6-digit BSB + Account Number or PayID',
    codLabel: 'Escrow Shipping & Safe Local Pickup',
    codHint: 'Funds protected until item inspection or AusPost delivery.',
    courierPartners: ['Australia Post', 'Sendle', 'Toll / StarTrack'],
    safeMeetupHint: 'Run a $2 PPSR certificate before inspecting any car, ute, or caravan.',
    landUnits: [STANDARD_SQM, STANDARD_ACRE, STANDARD_SQFT],
    paymentRails: [
      { id: 'payid', label: 'PayID / Osko Bank Transfer', kind: 'bank', hint: 'CommBank, ANZ, NAB, Westpac', withdrawPlaceholder: 'PayID (phone/email) or BSB + Acc' },
      { id: 'card', label: 'Apple Pay / Visa / Mastercard', kind: 'card', hint: 'Escrow Protected' },
    ],
    verificationChecks: [
      {
        id: 'au_ppsr',
        vertical: 'auto',
        title: 'PPSR Certificate & RWC Check',
        authority: 'AFSA PPSR.gov.au',
        quickStep: 'Verify zero finance owing, non-stolen/written-off status via PPSR.gov.au and check Roadworthy (RWC).',
      },
    ],
  },
  FR: {
    countryCode: 'FR',
    countryName: 'France',
    defaultCurrency: 'EUR',
    recommendedLanguages: ['fr', 'en'],
    distanceUnit: 'km',
    phoneExample: '06 12 34 56 78',
    ibanOrBankHint: 'FR76 3000 6000 0112 3456 7890 189 (27-char FR IBAN)',
    codLabel: 'Paiement Sécurisé & Remise en main propre',
    codHint: 'Livraison suivie Mondial Relay / Colissimo avec protection acheteur.',
    courierPartners: ['Colissimo', 'Mondial Relay', 'Chronopost'],
    safeMeetupHint: 'Vérifiez le certificat Histovec, le Contrôle Technique (< 6 mois) et la Carte Grise.',
    landUnits: [STANDARD_SQM, STANDARD_SQFT, STANDARD_ACRE],
    paymentRails: [
      { id: 'sepa', label: 'Virement SEPA Instantané', kind: 'bank', hint: 'IBAN FR gratuit instantané', withdrawPlaceholder: 'FR76...' },
      { id: 'card', label: 'Carte Bancaire / Apple Pay', kind: 'card', hint: 'Protection Escrow' },
    ],
    verificationChecks: [
      { id: 'fr_histovec', vertical: 'auto', title: 'Histovec, Crit’Air & Contrôle Technique', authority: 'ANTS / Histovec.interieur.gouv.fr', quickStep: 'Consultez le rapport Histovec du vendeur et vérifiez le CT de moins de 6 mois.' },
    ],
  },
  ES: {
    countryCode: 'ES',
    countryName: 'Spain',
    defaultCurrency: 'EUR',
    recommendedLanguages: ['es', 'en'],
    distanceUnit: 'km',
    phoneExample: '612 34 56 78',
    ibanOrBankHint: 'ES91 2100 0418 4502 0005 1332 (24-char ES IBAN)',
    codLabel: 'Envío Seguro y Trato en Mano',
    codHint: 'Pago protegido hasta confirmar la recepción del paquete.',
    courierPartners: ['Correos Express', 'SEUR', 'MRW'],
    safeMeetupHint: 'Solicita el informe de la DGT e ITV al día antes de reservar cualquier vehículo.',
    landUnits: [STANDARD_SQM, STANDARD_SQFT],
    paymentRails: [
      { id: 'bizum', label: 'Bizum / Transferencia SEPA', kind: 'wallet', hint: 'Pago móvil instantáneo', withdrawPlaceholder: '612 34 56 78' },
      { id: 'card', label: 'Tarjeta / Apple Pay', kind: 'card', hint: 'Compra Protegida' },
    ],
    verificationChecks: [
      { id: 'es_dgt', vertical: 'auto', title: 'Informe DGT, Etiqueta Ambiental e ITV', authority: 'DGT España', quickStep: 'Verifica cargas y etiqueta ambiental en sede.dgt.gob.es antes de comprar.' },
    ],
  },
  IT: {
    countryCode: 'IT',
    countryName: 'Italy',
    defaultCurrency: 'EUR',
    recommendedLanguages: ['it', 'en'],
    distanceUnit: 'km',
    phoneExample: '347 123 4567',
    ibanOrBankHint: 'IT60 X054 2811 1010 0000 0123 456 (27-char IT IBAN)',
    codLabel: 'Consegna Sicura & Ritiro a Mano',
    codHint: 'Protezione Escrow attiva fino alla verifica dell’articolo.',
    courierPartners: ['Poste Italiane', 'BRT Bartolini', 'GLS Italy'],
    safeMeetupHint: 'Effettua il passaggio di proprietà presso ACI o agenzia pratiche auto ufficiale.',
    landUnits: [STANDARD_SQM, STANDARD_SQFT],
    paymentRails: [
      { id: 'sepa', label: 'Bonifico SEPA / Satispay', kind: 'bank', hint: 'Pagamento immediato', withdrawPlaceholder: 'IT60...' },
      { id: 'card', label: 'Carta / PostePay / Apple Pay', kind: 'card', hint: 'Acquisto Protetto' },
    ],
    verificationChecks: [
      { id: 'it_aci', vertical: 'auto', title: 'Visura PRA, Revisione & Bollo', authority: 'ACI / Portale dell’Automobilista', quickStep: 'Controlla i chilometri dell’ultima revisione e assenza di fermi amministrativi.' },
    ],
  },
  EG: {
    countryCode: 'EG',
    countryName: 'Egypt',
    defaultCurrency: 'EGP',
    recommendedLanguages: ['ar', 'en'],
    distanceUnit: 'km',
    phoneExample: '010 1234 5678',
    ibanOrBankHint: 'InstaPay IPA (name@instapay) or Egyptian IBAN',
    codLabel: 'الدفع عند الاستلام (COD)',
    codHint: 'معاينة المنتج قبل الدفع مع أسرع شركات الشحن في مصر.',
    courierPartners: ['Bosta', 'Aramex Egypt', 'Mylerz'],
    safeMeetupHint: 'افحص السيارة في مركز فحص معتمد وراجع رخصة المرور والتوكيلات في الشهر العقاري.',
    landUnits: [STANDARD_SQM, { id: 'feddan', label: 'Feddan / Qirat', shortUnit: 'm²', sqFtFactor: 10.7639 }, STANDARD_SQFT],
    paymentRails: [
      { id: 'instapay', label: 'InstaPay Egypt', kind: 'bank', hint: 'تحويل لحظي مجاني', withdrawPlaceholder: 'username@instapay' },
      { id: 'vodafone', label: 'Vodafone Cash / Fawry', kind: 'wallet', hint: 'محفظة موبايل فورية', withdrawPlaceholder: '010 1234 5678' },
      { id: 'card', label: 'Meeza / Visa / Mastercard', kind: 'card', hint: 'دفع آمن بالضمان' },
    ],
    verificationChecks: [
      { id: 'eg_ntra', vertical: 'products', title: 'فحص الضمان وتسجيل الهاتف (NTRA)', authority: 'NTRA Egypt', quickStep: 'تأكد من سريان الضمان المحلي وخلو الهاتف من أي حظر ضريبي.' },
    ],
  },
  SG: {
    countryCode: 'SG',
    countryName: 'Singapore',
    defaultCurrency: 'SGD',
    recommendedLanguages: ['en', 'zh'],
    distanceUnit: 'km',
    phoneExample: '9123 4567',
    ibanOrBankHint: 'PayNow Mobile / UEN or DBS/OCBC/UOB Account',
    codLabel: 'Tracked Delivery & MRT Meetup',
    codHint: 'Fast islandwide courier or safe MRT station inspection.',
    courierPartners: ['SingPost', 'Ninja Van SG', 'GrabExpress'],
    safeMeetupHint: 'Verify LTA OneMotoring COE & PARF details before putting a deposit.',
    landUnits: [STANDARD_SQFT, STANDARD_SQM],
    paymentRails: [
      { id: 'paynow', label: 'PayNow / PayLah!', kind: 'wallet', hint: 'Instant SG mobile transfer', withdrawPlaceholder: '9123 4567' },
      { id: 'card', label: 'Visa / Mastercard / Apple Pay', kind: 'card', hint: 'Escrow Protected' },
    ],
    verificationChecks: [
      { id: 'sg_lta', vertical: 'auto', title: 'LTA OneMotoring COE & PARF Check', authority: 'LTA Singapore', quickStep: 'Confirm remaining COE expiry, OMV, and transfer count via OneMotoring.' },
    ],
  },
  KR: {
    countryCode: 'KR',
    countryName: 'South Korea',
    defaultCurrency: 'KRW',
    recommendedLanguages: ['ko', 'en'],
    distanceUnit: 'km',
    phoneExample: '010-1234-5678',
    ibanOrBankHint: 'Korean Bank Account (KakaoBank / KB / Shinhan)',
    codLabel: '안전결제 & 직거래 / 택배',
    codHint: '우체국·CJ대한통운 배송 추적 및 에스크로 보호.',
    courierPartners: ['CJ Logistics', 'Korea Post', 'Lotte Global'],
    safeMeetupHint: '차량 구매 전 자동차365 사고·침수 이력과 성능점검기록부를 확인하세요.',
    landUnits: [{ id: 'pyeong', label: 'Pyeong (평 · 3.306 m²)', shortUnit: '평', sqFtFactor: 35.58 }, STANDARD_SQM],
    paymentRails: [
      { id: 'kakaopay', label: 'KakaoPay / Toss / Naver Pay', kind: 'wallet', hint: '간편 송금', withdrawPlaceholder: '010-1234-5678' },
      { id: 'card', label: '국내 신용/체크카드', kind: 'card', hint: '에스크로 안전결제' },
    ],
    verificationChecks: [
      { id: 'kr_car365', vertical: 'auto', title: '자동차365 이력 & 성능기록부 확인', authority: '국토교통부 Car365', quickStep: '실매물 차량번호로 압류·저당 및 침수·사고 이력을 먼저 조회하세요.' },
    ],
  },
  ZA: {
    countryCode: 'ZA',
    countryName: 'South Africa',
    defaultCurrency: 'ZAR',
    recommendedLanguages: ['en'],
    distanceUnit: 'km',
    phoneExample: '082 123 4567',
    ibanOrBankHint: 'SA Bank Account + Branch Code (FNB / Capitec / Standard)',
    codLabel: 'Courier Guy / Pudo Escrow & Safe Pickup',
    codHint: 'Locker-to-locker delivery across all 9 provinces.',
    courierPartners: ['The Courier Guy', 'Pudo Locker', 'RAM Hand-to-Hand'],
    safeMeetupHint: 'Verify NaTIS registration papers and RWC roadworthy at a licensing desk.',
    landUnits: [STANDARD_SQM, STANDARD_ACRE, STANDARD_SQFT],
    paymentRails: [
      { id: 'eft', label: 'Instant EFT / PayShap', kind: 'bank', hint: 'FNB, Capitec, Standard Bank, Nedbank', withdrawPlaceholder: 'Bank + Account + Branch Code' },
      { id: 'card', label: 'Visa / Mastercard Escrow', kind: 'card', hint: 'Escrow Protected' },
    ],
    verificationChecks: [
      { id: 'za_natis', vertical: 'auto', title: 'eNaTIS Registration & Roadworthy (RWC)', authority: 'RTMC / eNaTIS', quickStep: 'Check VIN matches license disc and request police clearance / roadworthy.' },
    ],
  },
  BR: {
    countryCode: 'BR',
    countryName: 'Brazil',
    defaultCurrency: 'BRL',
    recommendedLanguages: ['pt', 'en'],
    distanceUnit: 'km',
    phoneExample: '(11) 91234-5678',
    ibanOrBankHint: 'Chave PIX (CPF, E-mail ou Celular)',
    codLabel: 'Entrega Segura & Encontro Presencial',
    codHint: 'Pagamento protegido até o comprador confirmar o recebimento.',
    courierPartners: ['Correios SEDEX', 'Jadlog', 'Loggi'],
    safeMeetupHint: 'Consulte o histórico no DETRAN/RENAVAM e finalize o ATPV-e no cartório.',
    landUnits: [STANDARD_SQM, { id: 'hectare', label: 'Hectare (10,000 m²)', shortUnit: 'ha', sqFtFactor: 107639 }],
    paymentRails: [
      { id: 'pix', label: 'PIX Instantâneo', kind: 'bank', hint: 'Zero taxa · 24h por dia', withdrawPlaceholder: 'Chave PIX (CPF / Celular / E-mail)' },
      { id: 'card', label: 'Cartão de Crédito / Débito', kind: 'card', hint: 'Compra Garantida' },
    ],
    verificationChecks: [
      { id: 'br_detran', vertical: 'auto', title: 'Consulta DETRAN, Multas & CRLV-e', authority: 'SENATRAN / DETRAN', quickStep: 'Confirme placa/RENAVAM sem restrição judicial e compare preço na Tabela FIPE.' },
    ],
  },
};

export function getCountryMarketToolkit(countryCode: string): CountryMarketToolkit {
  const cc = (countryCode || 'US').trim().toUpperCase();
  const specific = COUNTRY_TOOLKIT_OVERRIDES[cc];
  if (specific) return specific;

  const world = getWorldCountry(cc);

  // Smart fallback by language/currency cues for all remaining 193 world countries
  const defaultCurrencyMap: Record<string, CurrencyCode> = {
    FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', PL: 'PLN', CH: 'CHF',
    AE: 'AED', QA: 'QAR', KW: 'KWD', OM: 'OMR', BH: 'BHD', EG: 'EGP',
    SG: 'SGD', KR: 'KRW', CN: 'CNY', TH: 'THB', VN: 'VND', NP: 'NPR',
    LK: 'LKR', AF: 'AFN', NZ: 'NZD', ZA: 'ZAR', BR: 'BRL', MX: 'MXN',
    AR: 'ARS', CO: 'COP', CL: 'CLP', PE: 'PEN',
  };
  const recLangMap: Record<string, LanguageCode[]> = {
    FR: ['fr', 'en'], ES: ['es', 'en'], IT: ['it', 'en'], NL: ['nl', 'en'],
    PL: ['pl', 'en'], BR: ['pt', 'en'], MX: ['es', 'en'], AR: ['es', 'en'],
    CO: ['es', 'en'], CL: ['es', 'en'], PE: ['es', 'en'], QA: ['ar', 'en'],
    KW: ['ar', 'en'], OM: ['ar', 'en'], BH: ['ar', 'en'], EG: ['ar', 'en'],
    CN: ['zh', 'en'], KR: ['ko', 'en'], TH: ['th', 'en'], VN: ['vi', 'en'],
    RU: ['ru', 'en'], UA: ['uk', 'en'], KE: ['sw', 'en'], TZ: ['sw', 'en'],
  };

  return {
    countryCode: cc,
    countryName: world.name || cc,
    defaultCurrency: defaultCurrencyMap[cc] || world.currency || 'USD',
    recommendedLanguages: recLangMap[cc] || (world.defaultLanguage !== 'en' ? [world.defaultLanguage, 'en'] : ['en']),
    distanceUnit: 'km',
    phoneExample: '+1 555 234 5678',
    ibanOrBankHint: 'Bank IBAN / Local Account Number',
    codLabel: 'Cash on Delivery & Escrow Protection',
    codHint: 'Verify item condition at handover before releasing payment or code.',
    courierPartners: ['Local Express Courier', 'DHL / FedEx', 'Safe Meetup Pickup'],
    safeMeetupHint: 'Meet in well-lit public bank or mall concourses and verify ID/receipts before handover.',
    landUnits: [STANDARD_SQM, STANDARD_SQFT, STANDARD_ACRE],
    paymentRails: [
      { id: 'card', label: 'Debit / Credit Card', kind: 'card', hint: 'Visa / Mastercard · Escrow Safe' },
      { id: 'bank_iban', label: 'Local Bank / IBAN Wire', kind: 'bank', hint: 'Standard Bank Settlement', withdrawPlaceholder: 'IBAN or Account Number' },
      { id: 'cod_local', label: 'Cash on Delivery (COD)', kind: 'cod', hint: 'Pay upon inspection at delivery' },
    ],
    verificationChecks: [
      {
        id: 'global_auto',
        vertical: 'auto',
        title: 'Title, VIN & Inspection Verification',
        authority: 'Local Vehicle Registry',
        quickStep: 'Verify registration papers match chassis/VIN and test drive in a safe area.',
      },
      {
        id: 'global_property',
        vertical: 'real_estate',
        title: 'Deed / Ownership & Utility Check',
        authority: 'Municipal Land Office',
        quickStep: 'Inspect original title deed and recent utility clearance before placing a deposit.',
      },
      {
        id: 'global_products',
        vertical: 'products',
        title: 'Serial Number & Warranty Check',
        authority: 'Manufacturer Check',
        quickStep: 'Verify serial/IMEI and inspect accessories prior to confirming escrow release.',
      },
    ],
  };
}

export function getCountryMobileQuickFilters(countryCode: string): {
  brands: string[];
  latestModels: string[];
  storageOptions: string[];
  localChecks: string[];
} {
  const cc = (countryCode || 'US').toUpperCase();
  const preset = getCountryCategoryPreset(cc, 'products', 'Mobile Phones & Tablets');
  const brands = preset.brands.map((b) => (b.shortName || b.name).split('/')[0].trim()).slice(0, 6);
  const latestModels = preset.brands.flatMap((b) => b.popularModels.slice(0, 2)).slice(0, 8);
  const localChecksMap: Record<string, string[]> = {
    PK: ['PTA Approved', 'Non-PTA / JV', 'CPID', 'Box Pack'],
    IN: ['GST Bill', '5G Ready', 'Indian Unit', 'Warranty'],
    AE: ['TRA Middle East Spec', 'AppleCare+', 'Box Pack'],
    SA: ['CITC Official', 'Dual SIM', 'Warranty'],
    BD: ['Official BTRC', 'Unofficial / Box', 'Warranty'],
    ID: ['Resmi iBox / SEIN', 'IMEI Terdaftar', 'Fullset'],
    TR: ['TR Cihazı / Kayıtlı', 'Garantili', 'Faturalı'],
    US: ['Factory Unlocked', 'Clean IMEI', 'AppleCare+'],
    GB: ['SIM Free Unlocked', 'Receipt Kept', 'Warranty'],
  };
  return {
    brands,
    latestModels,
    storageOptions: ['128GB', '256GB', '512GB', '1TB'],
    localChecks: localChecksMap[cc] || ['Unlocked', 'Box & Cable', '90%+ Battery', 'Warranty'],
  };
}

export function getCountryRealEstateQuickFilters(countryCode: string): {
  propertyTypes: ListingCategory[];
  plotSizes: string[];
  popularSocieties: string[];
} {
  const cc = (countryCode || 'US').toUpperCase();
  const societiesMap: Record<string, string[]> = {
    PK: ['DHA', 'Bahria Town', 'Gulberg', 'Clifton', 'Sector F / E'],
    IN: ['Bandra / Powai', 'Whitefield / Indiranagar', 'DLF / Sector', 'Banjara Hills'],
    AE: ['Dubai Marina / JVC', 'Palm Jumeirah', 'Downtown', 'Yas Island'],
    SA: ['Al Olaya', 'Al Malqa', 'Al Rawdah', 'Half Moon Bay'],
    BD: ['Gulshan', 'Dhanmondi', 'Uttara', 'Banani'],
    GB: ['London Zones 1-3', 'Manchester', 'Edinburgh', 'Isle of Wight'],
    US: ['Manhattan / Brooklyn', 'Austin', 'Miami', 'San Francisco'],
  };
  const toolkit = getCountryMarketToolkit(cc);
  const plotSizes =
    cc === 'PK'
      ? ['5 Marla', '10 Marla', '1 Kanal', '2 Kanal']
      : cc === 'BD'
      ? ['3 Katha', '5 Katha', '10 Katha', '1 Bigha']
      : cc === 'IN'
      ? ['1000 sq.ft', '2000 sq.ft', '100 Gaj', '250 Gaj']
      : toolkit.landUnits.slice(0, 3).map((u) => u.shortUnit);

  return {
    propertyTypes: ['Houses & Villas', 'Apartments & Flats', 'Land & Plots', 'Commercial & Offices', 'Rooms & Rentals'],
    plotSizes,
    popularSocieties: societiesMap[cc] || ['City Center', 'Waterfront / Island', 'Suburbs', 'Commercial Hub'],
  };
}

export function getCountryJobsQuickFilters(countryCode: string): {
  jobRoles: string[];
  workModes: string[];
  payPeriods: string[];
} {
  const cc = (countryCode || 'US').toUpperCase();
  const preset = getCountryCategoryPreset(cc, 'products', 'Jobs & Freelance');
  const jobRoles = preset.brands.flatMap((b) => b.popularModels.slice(0, 3)).slice(0, 8);
  return {
    jobRoles: jobRoles.length > 0 ? jobRoles : ['Software Developer', 'Sales Executive', 'Delivery Rider', 'Accountant', 'Graphic Designer', 'Customer Support'],
    workModes: ['Full-Time', 'Part-Time', 'Remote / WFH', 'On-Site', 'Hybrid'],
    payPeriods: ['Monthly Salary', 'Weekly Pay', 'Hourly / Shift', 'Project Freelance'],
  };
}

export function convertLandArea(
  value: number,
  fromSqFtFactor: number,
  toSqFtFactor: number
): number {
  if (!Number.isFinite(value) || value <= 0 || fromSqFtFactor <= 0 || toSqFtFactor <= 0) return 0;
  const sqFt = value * fromSqFtFactor;
  return sqFt / toSqFtFactor;
}

export function formatAreaInCountryPrimaryUnit(
  areaSqFt: number,
  countryCode: string,
  unitOverride?: PreferredUnitSystem
): string | null {
  if (!Number.isFinite(areaSqFt) || areaSqFt <= 0) return null;
  const toolkit = getCountryMarketToolkit(countryCode);
  const sys = unitOverride && unitOverride !== 'auto' ? unitOverride : null;

  if (sys === 'south_asia') {
    const marla = areaSqFt / 272.25;
    if (marla >= 20) return `${(marla / 20).toFixed(1)} Kanal`;
    return `${marla.toFixed(1)} Marla`;
  }
  if (sys === 'metric') {
    return `${Math.round(areaSqFt / 10.7639).toLocaleString()} m²`;
  }
  if (sys === 'imperial') {
    return areaSqFt >= 43560
      ? `${(areaSqFt / 43560).toFixed(2)} Acres`
      : `${Math.round(areaSqFt).toLocaleString()} sq.ft`;
  }

  const primary = toolkit.landUnits[0];
  if (!primary || primary.id === 'sqft') return null;
  if (countryCode.toUpperCase() === 'PK' && areaSqFt >= 5445) {
    return `${(areaSqFt / 5445).toFixed(1)} Kanal`;
  }
  const converted = areaSqFt / primary.sqFtFactor;
  return `${converted >= 10 ? Math.round(converted).toLocaleString() : converted.toFixed(1)} ${primary.shortUnit}`;
}

export function formatDistanceForCountry(
  distanceKm: number,
  countryCode: string,
  unitOverride?: PreferredUnitSystem
): string {
  const toolkit = getCountryMarketToolkit(countryCode);
  const useMiles =
    unitOverride === 'imperial'
      ? true
      : unitOverride === 'metric' || unitOverride === 'south_asia'
      ? false
      : toolkit.distanceUnit === 'mi';

  if (useMiles) {
    const miles = distanceKm * 0.621371;
    return miles < 1 ? `${Math.max(0.1, miles).toFixed(1)} mi` : `${Math.round(miles)} mi`;
  }
  return distanceKm < 1 ? `${Math.max(0.1, distanceKm).toFixed(1)} km` : `${Math.round(distanceKm)} km`;
}

export interface CountryPresetSummary {
  id: 'all_on' | 'commerce_core' | 'classifieds_only' | 'maintenance_readonly';
  title: string;
  shortDesc: string;
  enabledSummary: string;
  disabledSummary: string;
}

export const COUNTRY_PRESET_SUMMARIES: CountryPresetSummary[] = [
  {
    id: 'all_on',
    title: `Full Suite (${FEATURE_CATALOG.length} ON)`,
    shortDesc: 'Every feature, wallet tool, COD store, Motors, Property & AI search active.',
    enabledSummary: 'Classifieds, COD Stores, Wallet + Escrow, Voice/Video, Maps, AI Search, Ads',
    disabledSummary: 'None',
  },
  {
    id: 'commerce_core',
    title: 'Commerce Core',
    shortDesc: 'Essential marketplace + COD + Escrow without Wallet or Sponsored Ads.',
    enabledSummary: 'Classifieds, COD Stores, Escrow Checkout, Motors, Property, Chat, Maps, Reviews',
    disabledSummary: 'User Wallet (Deposit/Withdraw/P2P/Gifts), Video/Voice, Ads, AI Search',
  },
  {
    id: 'classifieds_only',
    title: 'Classifieds Only',
    shortDesc: 'Lightweight classifieds & chat (like OLX/Craigslist) without checkout or Wallet.',
    enabledSummary: 'Classifieds Posting, Motors, Property, Chat Offers, Maps, Safety Reporting',
    disabledSummary: 'COD Checkout, Escrow, Wallet, Sponsored Ads, AI Search',
  },
  {
    id: 'maintenance_readonly',
    title: 'Read-Only Safe Mode',
    shortDesc: 'Browse-only maintenance mode — pauses posting, chat & payments safely.',
    enabledSummary: 'Browsing Motors/Property, Maps, Support Tickets, Abuse Reports, Currency/Theme',
    disabledSummary: 'Posting Ads, Checkout, Wallet, Chat, Video/Voice, Ads',
  },
];

export function getPresetKeysForProfile(
  preset: 'all_on' | 'commerce_core' | 'classifieds_only' | 'maintenance_readonly'
): Set<FeatureKey> {
  if (preset === 'all_on') {
    return new Set(FEATURE_CATALOG.map((f) => f.key));
  }
  if (preset === 'commerce_core') {
    return new Set<FeatureKey>([
      'platform_online_status',
      'page_explore',
      'page_shops_directory',
      'page_sell_post',
      'page_messages',
      'page_activity_hub',
      'page_profile_settings',
      'classified_ads_posting',
      'storefront_cod',
      'shop_registration_multi',
      'real_estate_hub',
      'auto_vehicles_hub',
      'chat_offers',
      'escrow_payments',
      'seller_reviews',
      'social_follow_subscribe',
      'abuse_reporting',
      'support_help_center',
      'google_maps_view',
      'saved_alerts_pins',
      'dark_mode_switching',
      'currency_selector',
      'public_profile_discovery',
    ]);
  }
  if (preset === 'classifieds_only') {
    return new Set<FeatureKey>([
      'platform_online_status',
      'page_explore',
      'page_sell_post',
      'page_messages',
      'page_activity_hub',
      'page_profile_settings',
      'classified_ads_posting',
      'real_estate_hub',
      'auto_vehicles_hub',
      'chat_offers',
      'social_follow_subscribe',
      'abuse_reporting',
      'support_help_center',
      'google_maps_view',
      'saved_alerts_pins',
      'dark_mode_switching',
      'currency_selector',
      'public_profile_discovery',
    ]);
  }
  return new Set<FeatureKey>([
    'platform_online_status',
    'page_explore',
    'page_profile_settings',
    'real_estate_hub',
    'auto_vehicles_hub',
    'support_help_center',
    'abuse_reporting',
    'google_maps_view',
    'dark_mode_switching',
    'currency_selector',
  ]);
}


import type { Listing, ListingCategory, MarketplaceVertical } from '../types/marketplace';
import { countryHasIslands, isLandlockedCountry } from './worldLocations';

export interface CategoryMeta {
  category: ListingCategory;
  vertical: MarketplaceVertical;
  shortDesc: string;
  titlePlaceholder: string;
  subcategories: string[];
}

export const CATEGORY_CATALOG: CategoryMeta[] = [
  // ==================== PRODUCTS, STORES, SERVICES & CLASSIFIEDS ====================
  {
    category: 'Mobile Phones & Tablets',
    vertical: 'products',
    shortDesc: 'iPhone, Samsung, Xiaomi, iPads & smartwatches',
    titlePlaceholder: 'e.g. iPhone 16 Pro Max 256GB PTA Approved · Box Pack',
    subcategories: [
      'Flagship 5G Phones (iPhone / Galaxy)',
      'Budget & Mid-Range Android',
      'Foldables & AI Smartphones',
      'Tablets & iPads',
      'Smartwatches & Earbuds',
      'Cases, Chargers & Power Banks',
      'Phone Parts & Repairs',
    ],
  },
  {
    category: 'Electronics',
    vertical: 'products',
    shortDesc: 'Smart TVs, home audio, projectors & gadgets',
    titlePlaceholder: 'e.g. Samsung 55" 4K QLED Smart TV · Sealed Box',
    subcategories: [
      'Smart TVs & 4K Displays',
      'Home Theater & Sound Systems',
      'Projectors & Streaming Boxes',
      'UPS, Stabilizers & Batteries',
      'Smart Home & Security Cameras',
      'Printers, Scanners & Office Tech',
      'Other Electronics',
    ],
  },
  {
    category: 'Computers & Gaming',
    vertical: 'products',
    shortDesc: 'Laptops, desktops, GPUs, PS5/Xbox & accessories',
    titlePlaceholder: 'e.g. MacBook Pro M3 16GB/512GB · Mint Condition',
    subcategories: [
      'Laptops & Ultrabooks',
      'Desktop PCs & Workstations',
      'PlayStation, Xbox & Nintendo',
      'Gaming Monitors & Graphics Cards',
      'Keyboards, Mice & Headsets',
      'Networking, WiFi Routers & SSDs',
      'Other Computers & Gaming',
    ],
  },
  {
    category: 'Home & Living',
    vertical: 'products',
    shortDesc: 'Sofas, beds, dining tables, decor & lighting',
    titlePlaceholder: 'e.g. Solid Sheesham 6-Seater Dining Table Set',
    subcategories: [
      'Sofas & Living Room',
      'Beds, Mattresses & Wardrobes',
      'Dining & Kitchen Furniture',
      'Office Chairs & Desks',
      'Lighting, Chandeliers & Decor',
      'Carpets, Rugs & Curtains',
      'Other Home & Living',
    ],
  },
  {
    category: 'Appliances',
    vertical: 'products',
    shortDesc: 'ACs, fridges, washing machines & kitchen tech',
    titlePlaceholder: 'e.g. Inverter Split AC 1.5 Ton · Heat & Cool',
    subcategories: [
      'Air Conditioners & Air Coolers',
      'Refrigerators & Deep Freezers',
      'Washing Machines & Dryers',
      'Microwaves, Ovens & Stoves',
      'Water Dispensers & Geysers',
      'Blenders, Coffee Makers & Vacuums',
      'Other Appliances',
    ],
  },
  {
    category: 'Fashion',
    vertical: 'products',
    shortDesc: 'Clothing, shoes, bridal wear, watches & bags',
    titlePlaceholder: 'e.g. Seiko Automatic Diver Watch · Original Box',
    subcategories: [
      'Men Clothing & Kurta / Suits',
      'Women Clothing & Unstitched',
      'Footwear & Sneakers',
      'Watches & Fine Jewelry',
      'Handbags, Backpacks & Luggage',
      'Bridal, Formal & Traditional Wear',
      'Sunglasses & Fashion Accessories',
    ],
  },
  {
    category: 'Health & Beauty',
    vertical: 'products',
    shortDesc: 'Skincare, perfumes, grooming & wellness gear',
    titlePlaceholder: 'e.g. Original Designer Eau de Parfum 100ml + Care Set',
    subcategories: [
      'Skincare & Cosmetics',
      'Perfumes & Attar Fragrances',
      'Hair Care & Styling Tools',
      'Men Grooming & Trimmers',
      'Medical Devices & Blood Pressure Monitors',
      'Supplements & Personal Wellness',
      'Other Health & Beauty',
    ],
  },
  {
    category: 'Kids, Baby & Toys',
    vertical: 'products',
    shortDesc: 'Strollers, cribs, baby clothes, toys & school gear',
    titlePlaceholder: 'e.g. Graco Travel System Stroller + Car Seat',
    subcategories: [
      'Strollers, Prams & Car Seats',
      'Baby Cribs, Cots & Furniture',
      'Kids Clothing & Shoes',
      'Educational Toys & LEGO',
      'Ride-On Cars & Scooters',
      'School Bags & Kids Books',
      'Other Kids & Baby',
    ],
  },
  {
    category: 'Cameras & Audio',
    vertical: 'products',
    shortDesc: 'DSLR cameras, lenses, drones, mics & studio',
    titlePlaceholder: 'e.g. Sony A7 IV Mirrorless Body + 24-70mm GM Lens',
    subcategories: [
      'DSLR & Mirrorless Cameras',
      'Camera Lenses & Tripods',
      'Drones & Action Cameras',
      'Headphones & Wireless Earbuds',
      'Speakers & PA Sound Systems',
      'Studio Mics & Audio Interfaces',
      'Other Cameras & Audio',
    ],
  },
  {
    category: 'Sports',
    vertical: 'products',
    shortDesc: 'Cricket gear, gym weights, treadmills & camping',
    titlePlaceholder: 'e.g. Motorized Treadmill + Adjustable Dumbbell Set',
    subcategories: [
      'Treadmills & Home Gym Machines',
      'Weights, Dumbbells & Benches',
      'Cricket, Football & Team Sports',
      'Badminton, Tennis & Padel',
      'Camping, Trekking & Outdoor Gear',
      'Sportswear & Training Shoes',
      'Other Sports',
    ],
  },
  {
    category: 'Books & Media',
    vertical: 'products',
    shortDesc: 'Textbooks, novels, exam guides & stationery',
    titlePlaceholder: 'e.g. Complete Engineering & MDCAT Prep Book Bundle',
    subcategories: [
      'Academic, University & Test Prep',
      'Fiction, History & Literature',
      'Business, Finance & Self-Help',
      'Religious & Islamic Books',
      'Children Books & Comics',
      'Office Stationery & Art Supplies',
      'Other Books & Media',
    ],
  },
  {
    category: 'Musical Instruments',
    vertical: 'products',
    shortDesc: 'Guitars, keyboards, drums, rabab & studio gear',
    titlePlaceholder: 'e.g. Yamaha PSR Keyboard + Stand & Sustain Pedal',
    subcategories: [
      'Acoustic & Electric Guitars',
      'Pianos & Keyboards',
      'Traditional & Folk Instruments',
      'Drums & Percussion',
      'Amplifiers & Effects Pedals',
      'DJ Controllers & Mixers',
      'Other Musical Instruments',
    ],
  },
  {
    category: 'Art & Collectibles',
    vertical: 'products',
    shortDesc: 'Paintings, calligraphy, antiques, coins & crafts',
    titlePlaceholder: 'e.g. Hand-Painted Canvas Calligraphy Frame 36x24',
    subcategories: [
      'Wall Art, Paintings & Calligraphy',
      'Antiques & Vintage Collectibles',
      'Coins, Stamps & Currency',
      'Handmade Pottery & Crafts',
      'Action Figures & Memorabilia',
      'Other Art & Collectibles',
    ],
  },
  {
    category: 'Groceries & Fresh Food',
    vertical: 'products',
    shortDesc: 'Organic honey, dry fruits, dates, pantry & bulk',
    titlePlaceholder: 'e.g. Pure Sidr Honey 1kg + Hunza Dried Apricots',
    subcategories: [
      'Fresh Produce, Fruits & Dates',
      'Honey, Dry Fruits & Nuts',
      'Rice, Flour, Oil & Staples',
      'Spices, Tea & Coffee',
      'Homemade Bakery & Meals',
      'Beverages & Organic Pantry',
      'Other Groceries',
    ],
  },
  {
    category: 'Pets & Animals',
    vertical: 'products',
    shortDesc: 'Cats, dogs, birds, livestock & pet supplies',
    titlePlaceholder: 'e.g. Persian Triple-Coat Kitten + Carrier & Food',
    subcategories: [
      'Cats & Kittens',
      'Dogs & Puppies',
      'Birds, Parrots & Pigeons',
      'Livestock, Goats & Cattle',
      'Fish & Aquariums',
      'Pet Food, Cages & Accessories',
      'Other Pets & Animals',
    ],
  },
  {
    category: 'Tools & Hardware',
    vertical: 'products',
    shortDesc: 'Power drills, generators, plumbing & home tools',
    titlePlaceholder: 'e.g. Bosch 18V Brushless Cordless Drill + Bit Kit',
    subcategories: [
      'Power Tools & Welding',
      'Hand Tools & Toolboxes',
      'Generators & Inverters',
      'Paints, Tiles & Sanitary',
      'Plumbing, Locks & Hardware',
      'Ladders & Workshop Gear',
      'Other Tools & Hardware',
    ],
  },
  {
    category: 'Agriculture & Solar',
    vertical: 'products',
    shortDesc: 'Solar panels, lithium batteries, seeds & tube wells',
    titlePlaceholder: 'e.g. 585W N-Type Bifacial Solar Panel + Hybrid Inverter',
    subcategories: [
      'Solar Panels & Complete Systems',
      'Hybrid Inverters & Lithium Batteries',
      'Seeds, Fertilizers & Soil Care',
      'Irrigation Pumps & Tube Wells',
      'Dairy, Poultry & Farm Equipment',
      'Nursery Plants & Gardening',
      'Other Agriculture & Solar',
    ],
  },
  {
    category: 'Business & Industrial',
    vertical: 'products',
    shortDesc: 'POS machines, shop racks, restaurant & factory gear',
    titlePlaceholder: 'e.g. Commercial Espresso Machine + Shop POS Terminal',
    subcategories: [
      'Restaurant, Cafe & Bakery Equipment',
      'Retail Shop Racks, Counters & POS',
      'Sewing, Textile & Garment Machines',
      'Packaging, Printing & CNC Machines',
      'Medical, Dental & Salon Equipment',
      'Wholesale Lots & Bulk Stock',
      'Other Business & Industrial',
    ],
  },
  {
    category: 'Jobs & Freelance',
    vertical: 'products',
    shortDesc: 'Full-time, remote, hospitality, riders & tech',
    titlePlaceholder: 'e.g. Full-Time Sales Executive / Remote Developer · Salary + Bonus',
    subcategories: [
      'IT, AI, Software & Remote Tech',
      'Sales, Marketing & Retail Staff',
      'Drivers, Riders & Delivery Fleet',
      'Teaching, Tutors & Training',
      'Accounting, Finance & Office Admin',
      'Hospitality, Chefs & Tourism',
      'Skilled Trades, Solar & Electricians',
      'Freelance, Design & Internships',
    ],
  },
  {
    category: 'Services & Repairs',
    vertical: 'products',
    shortDesc: 'AC repair, plumbers, shifting, tutoring & IT',
    titlePlaceholder: 'e.g. Certified AC Installation, Gas Refill & Maintenance',
    subcategories: [
      'AC, Fridge & Appliance Repair',
      'Electricians, Plumbers & Carpenters',
      'Home Shifting, Packers & Movers',
      'Car Detailing & Home Mechanic',
      'Web Design, Repair & IT Services',
      'Tuition, Photography & Events',
      'Other Local Services',
    ],
  },

  // ==================== REAL ESTATE ====================
  {
    category: 'Apartments & Flats',
    vertical: 'real_estate',
    shortDesc: 'Studios, 1–4 BHK flats, condos & penthouses',
    titlePlaceholder: 'e.g. Sunlit 3-Bed Corner Apartment · Elevator & Parking',
    subcategories: [
      'Studio Apartment',
      '1-Bed / 1 BHK Flat',
      '2-Bed / 2 BHK Flat',
      '3+ Bed Family Flat',
      'Penthouse, Loft & Duplex',
      'Serviced & Island Condo',
      'Other Apartment',
    ],
  },
  {
    category: 'Houses & Villas',
    vertical: 'real_estate',
    shortDesc: 'Marla, Kanal, townhomes, villas & beach houses',
    titlePlaceholder: 'e.g. Brand New 10 Marla Double-Unit House / Modern Villa',
    subcategories: [
      '3–5 Marla / Compact House',
      '7–10 Marla Family House',
      '1 Kanal+ Villa & Bungalow',
      'Portion / Upper & Lower Floor',
      'Townhouse & Row House',
      'Waterfront, Island & Beach Villa',
      'Farmhouse & Country Estate',
    ],
  },
  {
    category: 'Land & Plots',
    vertical: 'real_estate',
    shortDesc: 'Residential, commercial, coastal & island plots',
    titlePlaceholder: 'e.g. 10 Marla Residential Corner Plot · Possession Ready',
    subcategories: [
      'Residential Plot (3–10 Marla)',
      'Residential Plot (1 Kanal+)',
      'Commercial Plot',
      'Plot Files & Society Allocations',
      'Main Road / Corner Plot',
      'Waterfront, Coastal & Island Land',
      'Other Land & Plots',
    ],
  },
  {
    category: 'Commercial & Offices',
    vertical: 'real_estate',
    shortDesc: 'Offices, retail shops, plazas & showrooms',
    titlePlaceholder: 'e.g. Main Boulevard Ground-Floor Retail Shop · 900 sq.ft',
    subcategories: [
      'Office Space & Suites',
      'Retail Shop & Showroom',
      'Whole Building & Plaza',
      'Restaurant, Salon & Clinic Space',
      'Co-Working Desk & Studio',
      'Other Commercial',
    ],
  },
  {
    category: 'Rooms & Rentals',
    vertical: 'real_estate',
    shortDesc: 'Private rooms, hostels, flatmates & guest stays',
    titlePlaceholder: 'e.g. Furnished Master Room Near Metro · All Bills Included',
    subcategories: [
      'Private Room',
      'Shared Room & Flatmate',
      'Hostel & PG Accommodation',
      'Guest House & Daily Stay',
      'Student Housing',
      'Parking & Garage Space',
      'Other Rental',
    ],
  },
  {
    category: 'Agricultural & Farm Land',
    vertical: 'real_estate',
    shortDesc: 'Irrigated farmland, orchards & dairy/poultry farms',
    titlePlaceholder: 'e.g. 5 Acre Canal-Irrigated Agricultural Farm + Tube Well',
    subcategories: [
      'Canal-Irrigated Crop Land',
      'Fruit Orchard & Mango/Citrus Farm',
      'Dairy & Cattle Farm Land',
      'Poultry Shed & Agri Land',
      'Pasture & Barren Acreage',
      'Other Agricultural Land',
    ],
  },
  {
    category: 'Warehouses & Industrial',
    vertical: 'real_estate',
    shortDesc: 'Godowns, cold storage, factories & workshops',
    titlePlaceholder: 'e.g. 10,000 sq.ft High-Roof Warehouse on GT Road',
    subcategories: [
      'Godown & Logistics Warehouse',
      'Cold Storage Facility',
      'Industrial Plot & Factory Shed',
      'Workshop & Service Bay',
      'Other Industrial Property',
    ],
  },

  // ==================== AUTO & VEHICLES ====================
  {
    category: 'Cars & Sedans',
    vertical: 'auto',
    shortDesc: 'Hatchbacks, sedans, coupes & Japanese imports',
    titlePlaceholder: 'e.g. 2023 Honda Civic RS Turbo · First Owner · Low Mileage',
    subcategories: [
      'Small City Hatchback (660cc–1000cc)',
      'Compact & Midsize Sedan',
      'Luxury & Executive Sedan',
      'Hybrid & Japanese Import Car',
      'Coupe, Sports & Convertible',
      'Classic & Vintage Car',
      'Other Car',
    ],
  },
  {
    category: 'SUVs & Trucks',
    vertical: 'auto',
    shortDesc: 'Crossovers, 4x4 SUVs, Hilux/Revo & family vans',
    titlePlaceholder: 'e.g. 2022 Toyota Hilux Revo Rocco 4x4 · Bumper to Bumper',
    subcategories: [
      'Compact SUV & Crossover',
      'Full-Size 4x4 SUV / Land Cruiser',
      '4x4 Double Cabin & Pickup Truck',
      'Family Van, Hiace & MPV',
      'Mini-Van & Carry / Bolan',
      'Other SUV / Truck',
    ],
  },
  {
    category: 'Motorcycles & Scooters',
    vertical: 'auto',
    shortDesc: '70cc–150cc commuter bikes, sports bikes & scooters',
    titlePlaceholder: 'e.g. 2024 Honda CB 150F · 4,500 km · Scratchless',
    subcategories: [
      '70cc–125cc Commuter Motorcycle',
      '150cc–250cc Street & Touring',
      'Heavy & Sports Superbike',
      'City Scooter & Step-Through',
      'Off-Road, Trail & Quad Bike',
      'Other Motorcycle',
    ],
  },
  {
    category: 'Electric Vehicles',
    vertical: 'auto',
    shortDesc: 'EV cars, electric scooters, PHEVs & home chargers',
    titlePlaceholder: 'e.g. 2025 BYD Seal / Yadea E8S Pro EV · Home Charger Included',
    subcategories: [
      'Electric Car (EV)',
      'Electric SUV & Crossover',
      'Electric Scooter & E-Moto',
      'Plug-In Hybrid (PHEV) & EREV',
      'Electric Loader & Auto Rickshaw',
      'Home EV Chargers & Adapters',
      'Other EV',
    ],
  },
  {
    category: 'Bicycles & E-Bikes',
    vertical: 'auto',
    shortDesc: 'Electric bikes, mountain MTBs, road & kids cycles',
    titlePlaceholder: 'e.g. Belt-Drive Electric Commuter Bike · 60km Range',
    subcategories: [
      'Electric Commuter E-Bike',
      'Mountain Bike (MTB)',
      'Road & Racing Bicycle',
      'Hybrid & City Bicycle',
      'Folding & Compact Cycle',
      'Kids Bicycle & BMX',
      'Other Bicycle',
    ],
  },
  {
    category: 'Auto Parts',
    vertical: 'auto',
    shortDesc: 'Tires, alloy rims, engine parts, Android panels & gear',
    titlePlaceholder: 'e.g. Yokohama BlueEarth Tires Set of 4 + 17" Alloy Rims',
    subcategories: [
      'Tires, Alloy Wheels & Rims',
      'Engine, Suspension & Brakes',
      'Car Batteries & LED Headlights',
      'Car Audio, Android Panels & Dashcams',
      'Bike Helmets, Jackets & Riding Gear',
      'Body Kits, Seat Covers & Care',
      'Other Auto Parts',
    ],
  },
  {
    category: 'Commercial & Heavy Vehicles',
    vertical: 'auto',
    shortDesc: 'Loader trucks, buses, dumpers, vans & rickshaws',
    titlePlaceholder: 'e.g. 2021 Suzuki Ravi / Mazda T3500 Cargo Truck',
    subcategories: [
      'Mini Cargo & Loader Pickup',
      'Box Truck, Container & Dumper',
      'Passenger Bus, Coaster & Van',
      'Auto Rickshaw & Qingqi Loader',
      'Excavator, Crane & Construction',
      'Other Commercial Vehicle',
    ],
  },
  {
    category: 'Tractors & Farm Machinery',
    vertical: 'auto',
    shortDesc: 'Massey/Fiat tractors, harvesters, trolleys & ploughs',
    titlePlaceholder: 'e.g. Massey Ferguson MF-385 Tractor · First Owner',
    subcategories: [
      'Agricultural Tractors',
      'Combine Harvesters & Threshers',
      'Tractor Trolleys & Trailers',
      'Rotavators, Drills & Ploughs',
      'Other Farm Machinery',
    ],
  },
  {
    category: 'Boats & Marine',
    vertical: 'auto',
    shortDesc: 'Speedboats, fishing boats, jet skis & marine engines',
    titlePlaceholder: 'e.g. 22ft Fiberglass Fishing & Leisure Boat + Outboard',
    subcategories: [
      'Speedboats & Cruisers',
      'Fishing Boats & Trawlers',
      'Jet Skis & Watercraft',
      'Outboard Marine Engines & Gear',
      'Other Marine',
    ],
  },
];

export const CATEGORY_META_MAP: Record<ListingCategory, CategoryMeta> = CATEGORY_CATALOG.reduce(
  (acc, item) => {
    acc[item.category] = item;
    return acc;
  },
  {} as Record<ListingCategory, CategoryMeta>
);

export function getCategoryMeta(category: ListingCategory): CategoryMeta {
  return CATEGORY_META_MAP[category] || CATEGORY_CATALOG[0];
}

const NON_ISLAND_SUBCATEGORY_REPLACEMENTS: Record<string, string> = {
  'Serviced & Island Condo': 'Serviced Apartment / Condo',
  'Waterfront, Island & Beach Villa': 'Luxury Villa & Estate',
  'Waterfront, Coastal & Island Land': 'Premium & Corner Land',
};

const LANDLOCKED_HIDDEN_SUBCATEGORIES = new Set([
  'Waterfront, Coastal & Island Land',
]);

const SUBCATEGORY_CANONICAL_MAP: Record<string, string> = {
  'Serviced Apartment / Condo': 'Serviced & Island Condo',
  'Luxury Villa & Estate': 'Waterfront, Island & Beach Villa',
  'Premium & Corner Land': 'Waterfront, Coastal & Island Land',
};

export function isCategoryRelevantForCountry(
  category: ListingCategory,
  countryCode?: string
): boolean {
  if (!countryCode) return true;
  if (category === 'Boats & Marine' && isLandlockedCountry(countryCode)) {
    return false;
  }
  return true;
}

export function getCategoryShortDescForCountry(
  category: ListingCategory,
  countryCode?: string
): string {
  const meta = getCategoryMeta(category);
  if (!countryCode || countryHasIslands(countryCode)) {
    return meta.shortDesc;
  }
  if (category === 'Land & Plots') {
    return 'Residential, commercial & investment plots';
  }
  if (category === 'Houses & Villas') {
    return 'Marla, Kanal, townhouses, villas & farmhouses';
  }
  return meta.shortDesc;
}

export function getCategoriesMetaForVertical(
  vertical: MarketplaceVertical,
  countryCode?: string
): CategoryMeta[] {
  return CATEGORY_CATALOG.filter(
    (c) => c.vertical === vertical && isCategoryRelevantForCountry(c.category, countryCode)
  ).map((meta) => {
    if (!countryCode || countryHasIslands(countryCode)) return meta;
    return {
      ...meta,
      shortDesc: getCategoryShortDescForCountry(meta.category, countryCode),
      subcategories: getSubcategoriesForCategory(meta.category, countryCode),
    };
  });
}

export function getSubcategoriesForCategory(
  category: ListingCategory | 'All',
  countryCode?: string
): string[] {
  if (category === 'All') return [];
  const base = CATEGORY_META_MAP[category]?.subcategories || [];
  if (!countryCode) return base;
  const hasIslands = countryHasIslands(countryCode);
  const landlocked = isLandlockedCountry(countryCode);
  if (hasIslands && !landlocked) return base;
  const out: string[] = [];
  for (const sub of base) {
    if (landlocked && LANDLOCKED_HIDDEN_SUBCATEGORIES.has(sub)) {
      continue;
    }
    out.push(!hasIslands ? (NON_ISLAND_SUBCATEGORY_REPLACEMENTS[sub] || sub) : sub);
  }
  return out;
}

/**
 * Matches a listing against a selected subcategory.
 * Uses exact `listing.subcategory` when present (including non-island display aliases),
 * and gracefully falls back to keyword matching for legacy items without `subcategory`.
 */
export function matchesSubcategoryFilter(listing: Listing, selectedSubcategory: string): boolean {
  if (!selectedSubcategory || selectedSubcategory === 'All') return true;
  if (listing.subcategory) {
    const selectedCanon = SUBCATEGORY_CANONICAL_MAP[selectedSubcategory] || selectedSubcategory;
    const listingCanon = SUBCATEGORY_CANONICAL_MAP[listing.subcategory] || listing.subcategory;
    return (
      listing.subcategory === selectedSubcategory ||
      listingCanon === selectedCanon
    );
  }
  const haystack = `${listing.title} ${listing.description} ${(listing.seoKeywords || []).join(' ')}`.toLowerCase();
  const tokens = selectedSubcategory
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['and', 'other', 'for', 'with'].includes(w));
  if (tokens.length === 0) return true;
  return tokens.some((tok) => haystack.includes(tok));
}

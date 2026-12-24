/**
 * @fileoverview Versioned Dynamic Listing Form Schemas & Search Filter Schemas v4.0.
 *
 * Powers one reusable schema-driven form engine and filter panel across all
 * 9 hubs and 193 ISO countries with country-specific overrides & conditional logic.
 */

import type { ListingFormSchema, SearchFilterSchema } from '../types/taxonomy';

export const SCHEMA_VERSION = '4.0.0';

const opts = (items: Array<string | [string, string]>) =>
  items.map((item) =>
    Array.isArray(item)
      ? { value: item[0], label: { en: item[1] } }
      : { value: item, label: { en: item } }
  );

// =========================================================================
// LISTING FORM SCHEMAS (BY schemaId)
// =========================================================================

export const LISTING_FORM_SCHEMAS: Record<string, ListingFormSchema> = {
  schema_mobile: {
    id: 'schema_mobile',
    version: SCHEMA_VERSION,
    title: 'Mobiles & Tablets Listing Schema',
    fields: [
      {
        id: 'brand',
        type: 'select',
        label: { en: 'Brand', ur: 'برانڈ', id: 'Merek', bn: 'ব্র্যান্ড', hi: 'ब्रांड', zh: '品牌' },
        required: true,
        visibleInForm: true,
        visibleInDetails: true,
        options: opts([
          'Apple', 'Samsung', 'Xiaomi', 'Redmi', 'POCO', 'OPPO', 'Vivo',
          'Realme', 'Infinix', 'Tecno', 'OnePlus', 'Google Pixel', 'Nokia', 'Huawei', 'Honor', 'Other',
        ]),
        sortOrder: 1,
      },
      {
        id: 'model',
        type: 'text',
        label: { en: 'Model', ur: 'ماڈل', id: 'Model', zh: '型号' },
        placeholder: 'e.g. iPhone 15 Pro Max / Galaxy S24 Ultra',
        required: true,
        visibleInForm: true,
        visibleInDetails: true,
        validation: { minLength: 2, maxLength: 60 },
        sortOrder: 2,
      },
      {
        id: 'variant',
        type: 'text',
        label: { en: 'Variant / Edition', ur: 'ویرینٹ' },
        placeholder: 'e.g. Dual SIM / Global / 5G',
        required: false,
        visibleInForm: true,
        visibleInDetails: true,
        validation: { maxLength: 40 },
        sortOrder: 3,
      },
      {
        id: 'storage',
        type: 'select',
        label: { en: 'Storage', ur: 'اسٹوریج', id: 'Penyimpanan', zh: '存储容量' },
        required: true,
        visibleInForm: true,
        visibleInDetails: true,
        options: opts(['32GB', '64GB', '128GB', '256GB', '512GB', '1TB', '2TB']),
        sortOrder: 4,
      },
      {
        id: 'ram',
        type: 'select',
        label: { en: 'RAM', ur: 'ریم', zh: '运行内存' },
        required: false,
        visibleInForm: true,
        visibleInDetails: true,
        options: opts(['2GB', '3GB', '4GB', '6GB', '8GB', '12GB', '16GB', '24GB']),
        sortOrder: 5,
      },
      {
        id: 'color',
        type: 'text',
        label: { en: 'Color', ur: 'رنگ', zh: '颜色' },
        placeholder: 'e.g. Natural Titanium / Phantom Black',
        required: false,
        visibleInForm: true,
        visibleInDetails: true,
        validation: { maxLength: 32 },
        sortOrder: 6,
      },
      {
        id: 'batteryHealth',
        type: 'number',
        label: { en: 'Battery Health (%)', ur: 'بیٹری ہیلتھ (%)' },
        placeholder: 'e.g. 92',
        required: false,
        visibleInForm: true,
        visibleInDetails: true,
        showWhen: { fieldId: 'brand', equals: 'Apple' },
        validation: { min: 50, max: 100 },
        sortOrder: 7,
      },
      {
        id: 'warranty',
        type: 'select',
        label: { en: 'Warranty', ur: 'وارنٹی', zh: '保修' },
        required: false,
        visibleInForm: true,
        visibleInDetails: true,
        options: opts(['Official Warranty', 'Store Warranty', 'International Warranty', 'No Warranty']),
        sortOrder: 8,
      },
    ],
    countryOverrides: [
      {
        countryCode: 'PK',
        addFields: [
          {
            id: 'ptaStatus',
            type: 'select',
            label: { en: 'PTA Status', ur: 'PTA اسٹیٹس' },
            helpText: 'Seller-declared PTA DIRBS verification status (buyers should confirm via 8484).',
            required: true,
            visibleInForm: true,
            visibleInDetails: true,
            options: opts([
              ['PTA Approved', 'PTA Approved (Official)'],
              ['CPID', 'CPID / Patched'],
              ['Non-PTA Factory', 'Non-PTA (Factory Unlock)'],
              ['JV / Carrier Lock', 'JV / Carrier Locked'],
              ['Not Applicable', 'Not Applicable (Tablet / Accessory)'],
            ]),
            sortOrder: 3,
          },
        ],
      },
    ],
  },

  schema_electronics: {
    id: 'schema_electronics',
    version: SCHEMA_VERSION,
    title: 'Computers, Electronics & Appliances Schema',
    fields: [
      { id: 'brand', type: 'text', label: { en: 'Brand', ur: 'برانڈ', zh: '品牌' }, placeholder: 'e.g. Apple, Dell, Samsung, Sony', required: true, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 50 }, sortOrder: 1 },
      { id: 'model', type: 'text', label: { en: 'Model / Series', ur: 'ماڈل' }, placeholder: 'e.g. MacBook Pro M3 / 55" QLED', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 60 }, sortOrder: 2 },
      { id: 'storage', type: 'text', label: { en: 'Storage / Capacity', ur: 'اسٹوریج / صلاحیت' }, placeholder: 'e.g. 512GB SSD / 1.5 Ton / 16 cu.ft', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 3 },
      { id: 'ram', type: 'text', label: { en: 'RAM / Memory', ur: 'ریم' }, placeholder: 'e.g. 16GB', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 24 }, sortOrder: 4 },
      { id: 'warranty', type: 'select', label: { en: 'Warranty', ur: 'وارنٹی' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Official Brand Warranty', 'Seller Warranty', 'Expired / None']), sortOrder: 5 },
    ],
  },

  schema_solar_energy: {
    id: 'schema_solar_energy',
    version: SCHEMA_VERSION,
    title: 'Solar, Inverters & Energy Schema',
    fields: [
      { id: 'brand', type: 'text', label: { en: 'Brand', ur: 'برانڈ' }, placeholder: 'e.g. Inverex, Longi, Jinko, Canadian Solar', required: true, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 50 }, sortOrder: 1 },
      { id: 'capacityWatt', type: 'text', label: { en: 'Power / Capacity (W / kW / Ah)', ur: 'طاقت / صلاحیت' }, placeholder: 'e.g. 585W / 6kW Hybrid / 100Ah LiFePO4', required: true, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 2 },
      { id: 'systemType', type: 'select', label: { en: 'System Type', ur: 'سسٹم کی قسم' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Hybrid', 'On-Grid', 'Off-Grid', 'Battery Storage', 'Generator']), sortOrder: 3 },
      { id: 'netMeteringReady', type: 'boolean', label: { en: 'Net Metering Ready', ur: 'نیٹ میٹرنگ سپورٹ' }, required: false, visibleInForm: true, visibleInDetails: true, sortOrder: 4 },
      { id: 'warrantyYears', type: 'number', label: { en: 'Warranty (Years)', ur: 'وارنٹی (سال)' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 30 }, sortOrder: 5 },
    ],
  },

  schema_vehicle: {
    id: 'schema_vehicle',
    version: SCHEMA_VERSION,
    title: 'Cars, EVs & Commercial Vehicles Schema',
    fields: [
      {
        id: 'brand',
        type: 'select',
        label: { en: 'Make / Brand', ur: 'کمپنی / برانڈ', id: 'Merek', ms: 'Jenama', zh: '品牌' },
        required: true,
        visibleInForm: true,
        visibleInDetails: true,
        options: opts([
          'Toyota', 'Honda', 'Suzuki', 'Hyundai', 'Kia', 'MG', 'Changan', 'BYD',
          'Daihatsu', 'Nissan', 'Mercedes-Benz', 'BMW', 'Audi', 'Proton', 'Perodua',
          'Mitsubishi', 'Isuzu', 'Ford', 'Tesla', 'Other',
        ]),
        sortOrder: 1,
      },
      { id: 'model', type: 'text', label: { en: 'Model', ur: 'ماڈل' }, placeholder: 'e.g. Corolla / Civic / Alto / Hilux', required: true, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 50 }, sortOrder: 2 },
      { id: 'variant', type: 'text', label: { en: 'Variant / Trim', ur: 'ویرینٹ' }, placeholder: 'e.g. Altis Grande 1.8 / RS Turbo', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 3 },
      { id: 'modelYear', type: 'number', label: { en: 'Model Year', ur: 'سال' }, placeholder: '2022', required: true, visibleInForm: true, visibleInDetails: true, validation: { min: 1950, max: 2030 }, sortOrder: 4 },
      { id: 'mileageKm', type: 'number', label: { en: 'Mileage (km)', ur: 'مائلیج (کلومیٹر)' }, placeholder: '45000', required: true, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 2000000 }, sortOrder: 5 },
      { id: 'fuelType', type: 'select', label: { en: 'Fuel Type', ur: 'ایندھن کی قسم' }, required: true, visibleInForm: true, visibleInDetails: true, options: opts(['Petrol', 'Diesel', 'Hybrid', 'Electric', 'CNG / LPG']), sortOrder: 6 },
      { id: 'transmission', type: 'select', label: { en: 'Transmission', ur: 'گیئر باکس' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Automatic', 'Manual', 'CVT / DCT']), sortOrder: 7 },
      { id: 'engineCapacity', type: 'text', label: { en: 'Engine Capacity (cc / kWh)', ur: 'انجن کی صلاحیت' }, placeholder: 'e.g. 1500cc / 60 kWh', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 24 }, sortOrder: 8 },
      { id: 'bodyType', type: 'select', label: { en: 'Body Type', ur: 'باڈی ٹائپ' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Sedan', 'Hatchback', 'SUV / Crossover', 'Pickup', 'Van / MPV', 'Coupe', 'Truck / Commercial', 'Rickshaw / Loader']), sortOrder: 9 },
    ],
    countryOverrides: [
      {
        countryCode: 'PK',
        addFields: [
          { id: 'registrationCity', type: 'text', label: { en: 'Registration City', ur: 'رجسٹریشن شہر' }, placeholder: 'e.g. Lahore, Islamabad, Karachi, Unregistered', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 10 },
        ],
      },
      {
        countryCode: 'ID',
        addFields: [
          { id: 'vehicleDocuments', type: 'select', label: { en: 'Vehicle Documents', id: 'Kelengkapan Surat' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['STNK & BPKB Lengkap', 'BPKB Only', 'STNK Only', 'Process / Off-the-Road']), sortOrder: 10 },
          { id: 'registrationRegion', type: 'text', label: { en: 'Plate / Registration Region', id: 'Wilayah Plat' }, placeholder: 'e.g. B (Jakarta), D (Bandung)', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 11 },
        ],
      },
      {
        countryCode: 'MY',
        addFields: [
          { id: 'registrationState', type: 'text', label: { en: 'Vehicle Registration', ms: 'Pendaftaran Kenderaan' }, placeholder: 'e.g. W / V (Klang Valley), J (Johor)', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 10 },
        ],
      },
      {
        countryCode: 'SG',
        addFields: [
          {
            id: 'coeCategory',
            type: 'select',
            label: { en: 'COE Category (Review Pending)' },
            helpText: 'Regulated attribute shown for informational drafts pending compliance review.',
            required: false,
            visibleInForm: true,
            visibleInDetails: true,
            requiresComplianceReview: true,
            options: opts(['Cat A (≤1600cc / 110kW)', 'Cat B (>1600cc / 110kW)', 'Cat C (Commercial)', 'Cat D (Motorcycle)', 'Open / Cat E']),
            sortOrder: 10,
          },
          { id: 'coeExpiry', type: 'text', label: { en: 'COE Expiry (MM/YYYY)' }, placeholder: 'e.g. 08/2031', required: false, visibleInForm: true, visibleInDetails: true, requiresComplianceReview: true, validation: { maxLength: 16 }, sortOrder: 11 },
        ],
      },
    ],
  },

  schema_motorcycle: {
    id: 'schema_motorcycle',
    version: SCHEMA_VERSION,
    title: 'Motorcycles & Scooters Schema',
    fields: [
      { id: 'brand', type: 'select', label: { en: 'Brand', ur: 'برانڈ' }, required: true, visibleInForm: true, visibleInDetails: true, options: opts(['Honda', 'Yamaha', 'Suzuki', 'United', 'Road Prince', 'Kawasaki', 'Royal Enfield', 'Bajaj', 'TVS', 'Yadea', 'Vespa', 'Other']), sortOrder: 1 },
      { id: 'model', type: 'text', label: { en: 'Model', ur: 'ماڈل' }, placeholder: 'e.g. CD 70 / CG 125 / YBR 125G', required: true, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 50 }, sortOrder: 2 },
      { id: 'modelYear', type: 'number', label: { en: 'Model Year', ur: 'سال' }, required: true, visibleInForm: true, visibleInDetails: true, validation: { min: 1970, max: 2030 }, sortOrder: 3 },
      { id: 'engineCc', type: 'number', label: { en: 'Engine CC / Watt', ur: 'انجن CC' }, placeholder: '125', required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 3000 }, sortOrder: 4 },
      { id: 'mileageKm', type: 'number', label: { en: 'Mileage (km)', ur: 'مائلیج' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 500000 }, sortOrder: 5 },
      { id: 'fuelType', type: 'select', label: { en: 'Fuel / Power', ur: 'ایندھن' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Petrol', 'Electric']), sortOrder: 6 },
      { id: 'registrationCity', type: 'text', label: { en: 'Registration', ur: 'رجسٹریشن' }, placeholder: 'City / Registered / Applied For', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 7 },
    ],
  },

  schema_property: {
    id: 'schema_property',
    version: SCHEMA_VERSION,
    title: 'Real Estate & Property Schema',
    fields: [
      { id: 'listingIntent', type: 'select', label: { en: 'Purpose', ur: 'مقصد', id: 'Tujuan', zh: '交易类型' }, required: true, visibleInForm: true, visibleInDetails: true, options: opts(['For Sale', 'For Rent']), sortOrder: 1 },
      { id: 'areaSize', type: 'area_with_unit', label: { en: 'Area / Land Size', ur: 'رقبہ / سائز', id: 'Luas Tanah/Bangunan', zh: '面积' }, required: true, visibleInForm: true, visibleInDetails: true, sortOrder: 2 },
      { id: 'bedrooms', type: 'number', label: { en: 'Bedrooms', ur: 'کمرے (بیڈروم)' }, placeholder: '3', required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 30 }, sortOrder: 3 },
      { id: 'bathrooms', type: 'number', label: { en: 'Bathrooms', ur: 'باتھ روم' }, placeholder: '3', required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 30 }, sortOrder: 4 },
      { id: 'furnishing', type: 'select', label: { en: 'Furnishing', ur: 'فرنشنگ', ms: 'Perabot' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Unfurnished', 'Semi-Furnished', 'Fully Furnished']), sortOrder: 5 },
      { id: 'securityDeposit', type: 'number', label: { en: 'Security Deposit', ur: 'سیکیورٹی ڈپازٹ' }, required: false, visibleInForm: true, visibleInDetails: true, showWhen: { fieldId: 'listingIntent', equals: 'For Rent' }, validation: { min: 0, max: 100000000 }, sortOrder: 6 },
    ],
    countryOverrides: [
      {
        countryCode: 'ID',
        addFields: [
          { id: 'buildingAreaSqm', type: 'number', label: { en: 'Building Area (m²)', id: 'Luas Bangunan (m²)' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 1000000 }, sortOrder: 3 },
          { id: 'ownershipType', type: 'select', label: { en: 'Ownership Type', id: 'Sertifikat / Kepemilikan' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['SHM (Freehold)', 'HGB (Building Right)', 'Strata Title', 'Leasehold / Sewa']), sortOrder: 7 },
        ],
      },
      {
        countryCode: 'MY',
        addFields: [
          { id: 'propertyTenure', type: 'select', label: { en: 'Tenure', ms: 'Tempoh Pegangan' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Freehold', 'Leasehold', 'Malay Reserve']), sortOrder: 7 },
          { id: 'builtUpSqft', type: 'number', label: { en: 'Built-Up Area (sq.ft)', ms: 'Keluasan Binaan (kps)' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 1000000 }, sortOrder: 3 },
        ],
      },
      {
        countryCode: 'SG',
        addFields: [
          {
            id: 'sgPropertyType',
            type: 'select',
            label: { en: 'SG Property Classification' },
            required: false,
            visibleInForm: true,
            visibleInDetails: true,
            requiresComplianceReview: true,
            options: opts(['HDB Flat', 'Condominium', 'Private Apartment', 'Landed Property', 'Commercial']),
            sortOrder: 0,
          },
        ],
      },
    ],
  },

  schema_job: {
    id: 'schema_job',
    version: SCHEMA_VERSION,
    title: 'Jobs & Careers Schema',
    fields: [
      { id: 'employmentType', type: 'select', label: { en: 'Employment Type', ur: 'ملازمت کی قسم', zh: '工作类型' }, required: true, visibleInForm: true, visibleInDetails: true, options: opts(['Full-Time', 'Part-Time', 'Remote', 'Hybrid', 'Contract', 'Internship']), sortOrder: 1 },
      { id: 'salaryMin', type: 'number', label: { en: 'Salary Min (Monthly)', ur: 'کم از کم تنخواہ' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 100000000 }, sortOrder: 2 },
      { id: 'salaryMax', type: 'number', label: { en: 'Salary Max (Monthly)', ur: 'زیادہ سے زیادہ تنخواہ' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 100000000 }, sortOrder: 3 },
      { id: 'experience', type: 'select', label: { en: 'Experience Level', ur: 'تجربہ' }, required: true, visibleInForm: true, visibleInDetails: true, options: opts(['Fresher / Entry', '1–2 Years', '3–5 Years', '5–10 Years', '10+ Years']), sortOrder: 4 },
      { id: 'companyName', type: 'text', label: { en: 'Company / Employer', ur: 'کمپنی کا نام' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 64 }, sortOrder: 5 },
    ],
  },

  schema_service: {
    id: 'schema_service',
    version: SCHEMA_VERSION,
    title: 'Professional & Local Services Schema',
    fields: [
      { id: 'serviceType', type: 'text', label: { en: 'Service Specialty', ur: 'سروس کی قسم' }, placeholder: 'e.g. AC Gas Refill / React Development / Legal Filing', required: true, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 64 }, sortOrder: 1 },
      { id: 'experienceYears', type: 'number', label: { en: 'Experience (Years)', ur: 'تجربہ (سال)' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 0, max: 60 }, sortOrder: 2 },
      { id: 'pricingBasis', type: 'select', label: { en: 'Pricing Basis', ur: 'قیمت کا طریقہ' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Fixed Quote', 'Per Hour', 'Per Visit', 'Monthly Retainer']), sortOrder: 3 },
      { id: 'serviceArea', type: 'text', label: { en: 'Service Area', ur: 'سروس کا علاقہ' }, placeholder: 'e.g. Citywide / Remote Worldwide', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 64 }, sortOrder: 4 },
    ],
  },

  schema_fashion: {
    id: 'schema_fashion',
    version: SCHEMA_VERSION,
    title: 'Fashion & Clothing Schema',
    fields: [
      { id: 'brand', type: 'text', label: { en: 'Brand / Designer', ur: 'برانڈ' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 50 }, sortOrder: 1 },
      { id: 'size', type: 'select', label: { en: 'Size', ur: 'سائز' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Unstitched', 'Free Size']), sortOrder: 2 },
      { id: 'gender', type: 'select', label: { en: 'For', ur: 'قسم' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Men', 'Women', 'Unisex', 'Kids']), sortOrder: 3 },
      { id: 'fabric', type: 'text', label: { en: 'Fabric / Material', ur: 'کپڑا / میٹریل' }, placeholder: 'e.g. Lawn, Cotton, Silk, Leather', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 4 },
    ],
  },

  schema_business: {
    id: 'schema_business',
    version: SCHEMA_VERSION,
    title: 'Business, Wholesale & Industrial Schema',
    fields: [
      { id: 'brand', type: 'text', label: { en: 'Manufacturer / Brand' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 60 }, sortOrder: 1 },
      { id: 'moq', type: 'number', label: { en: 'Min Order Qty (MOQ)' }, placeholder: '1', required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 1, max: 1000000 }, sortOrder: 2 },
      { id: 'supplyMode', type: 'select', label: { en: 'Supply Mode' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Single Unit', 'Wholesale Lot', 'Factory Direct / OEM', 'Business Transfer']), sortOrder: 3 },
    ],
  },

  schema_agriculture: {
    id: 'schema_agriculture',
    version: SCHEMA_VERSION,
    title: 'Agriculture, Farming & Permitted Livestock Schema',
    fields: [
      { id: 'itemVariety', type: 'text', label: { en: 'Variety / Breed / Model', ur: 'قسم / نسل / ماڈل' }, placeholder: 'e.g. MF-385 / Basmati / Sahiwal Cow', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 60 }, sortOrder: 1 },
      { id: 'quantityLabel', type: 'text', label: { en: 'Quantity / Weight', ur: 'مقدار / وزن' }, placeholder: 'e.g. 50 kg bag / 100 mounds / 1 unit', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 2 },
      { id: 'originRegion', type: 'text', label: { en: 'Origin / District', ur: 'علاقہ' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 40 }, sortOrder: 3 },
      { id: 'complianceConfirmed', type: 'boolean', label: { en: 'Lawful & Welfare-Compliant Listing' }, required: false, visibleInForm: true, visibleInDetails: true, sortOrder: 4 },
    ],
  },

  schema_lifestyle: {
    id: 'schema_lifestyle',
    version: SCHEMA_VERSION,
    title: 'Lifestyle, Travel & Events Schema',
    fields: [
      { id: 'packageType', type: 'select', label: { en: 'Booking / Listing Type' }, required: false, visibleInForm: true, visibleInDetails: true, options: opts(['Per Night', 'Per Person', 'Full Event Package', 'Rental Per Day']), sortOrder: 1 },
      { id: 'capacity', type: 'number', label: { en: 'Guest Capacity' }, required: false, visibleInForm: true, visibleInDetails: true, validation: { min: 1, max: 10000 }, sortOrder: 2 },
      { id: 'availabilityNote', type: 'text', label: { en: 'Availability / Season' }, placeholder: 'e.g. Year-round / Weekends / May–Oct', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 60 }, sortOrder: 3 },
    ],
  },

  schema_community: {
    id: 'schema_community',
    version: SCHEMA_VERSION,
    title: 'Community, Free Items & Charity Schema',
    fields: [
      { id: 'communityType', type: 'select', label: { en: 'Post Type', ur: 'پوسٹ کی قسم' }, required: true, visibleInForm: true, visibleInDetails: true, options: opts(['Free Item', 'Giveaway', 'Lost', 'Found', 'Community Activity', 'Approved Charity']), sortOrder: 1 },
      { id: 'pickupNote', type: 'text', label: { en: 'Pickup / Contact Window' }, placeholder: 'e.g. Pickup anytime after 5pm', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 80 }, sortOrder: 2 },
    ],
  },

  schema_product_general: {
    id: 'schema_product_general',
    version: SCHEMA_VERSION,
    title: 'General Product Schema',
    fields: [
      { id: 'brand', type: 'text', label: { en: 'Brand / Maker', ur: 'برانڈ' }, placeholder: 'Optional brand name', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 50 }, sortOrder: 1 },
      { id: 'material', type: 'text', label: { en: 'Material / Specs' }, placeholder: 'Optional key spec', required: false, visibleInForm: true, visibleInDetails: true, validation: { maxLength: 60 }, sortOrder: 2 },
    ],
  },
};

// =========================================================================
// SEARCH FILTER SCHEMAS (BY filterSchemaId)
// =========================================================================

export const SEARCH_FILTER_SCHEMAS: Record<string, SearchFilterSchema> = {
  filter_mobile: {
    id: 'filter_mobile',
    version: SCHEMA_VERSION,
    title: 'Mobile Filters',
    filters: [
      { id: 'f_brand', fieldId: 'brand', label: { en: 'Brand', ur: 'برانڈ' }, widget: 'select', options: opts(['Apple', 'Samsung', 'Xiaomi', 'Redmi', 'POCO', 'OPPO', 'Vivo', 'Realme', 'Infinix', 'Tecno', 'OnePlus', 'Google Pixel']), sortOrder: 1 },
      { id: 'f_storage', fieldId: 'storage', label: { en: 'Storage', ur: 'اسٹوریج' }, widget: 'chips', options: opts(['64GB', '128GB', '256GB', '512GB', '1TB']), sortOrder: 2 },
      { id: 'f_ram', fieldId: 'ram', label: { en: 'RAM', ur: 'ریم' }, widget: 'chips', options: opts(['4GB', '6GB', '8GB', '12GB', '16GB']), sortOrder: 3 },
      { id: 'f_pta', fieldId: 'ptaStatus', label: { en: 'PTA Status', ur: 'PTA اسٹیٹس' }, widget: 'select', countryCodes: ['PK'], options: opts(['PTA Approved', 'CPID', 'Non-PTA Factory', 'JV / Carrier Lock']), sortOrder: 4 },
    ],
  },
  filter_electronics: {
    id: 'filter_electronics',
    version: SCHEMA_VERSION,
    title: 'Electronics Filters',
    filters: [
      { id: 'f_brand', fieldId: 'brand', label: { en: 'Brand' }, widget: 'text', sortOrder: 1 },
      { id: 'f_warranty', fieldId: 'warranty', label: { en: 'Warranty' }, widget: 'select', options: opts(['Official Brand Warranty', 'Seller Warranty', 'Expired / None']), sortOrder: 2 },
    ],
  },
  filter_solar_energy: {
    id: 'filter_solar_energy',
    version: SCHEMA_VERSION,
    title: 'Solar & Energy Filters',
    filters: [
      { id: 'f_brand', fieldId: 'brand', label: { en: 'Brand' }, widget: 'text', sortOrder: 1 },
      { id: 'f_sys', fieldId: 'systemType', label: { en: 'System Type' }, widget: 'select', options: opts(['Hybrid', 'On-Grid', 'Off-Grid', 'Battery Storage', 'Generator']), sortOrder: 2 },
      { id: 'f_net', fieldId: 'netMeteringReady', label: { en: 'Net Metering' }, widget: 'boolean', sortOrder: 3 },
    ],
  },
  filter_vehicle: {
    id: 'filter_vehicle',
    version: SCHEMA_VERSION,
    title: 'Vehicle Filters',
    filters: [
      { id: 'f_brand', fieldId: 'brand', label: { en: 'Make / Brand' }, widget: 'select', options: opts(['Toyota', 'Honda', 'Suzuki', 'Hyundai', 'Kia', 'MG', 'Changan', 'BYD', 'Daihatsu', 'Nissan', 'Proton', 'Perodua', 'Tesla']), sortOrder: 1 },
      { id: 'f_year', fieldId: 'modelYear', label: { en: 'Model Year' }, widget: 'range', min: 1990, max: 2027, step: 1, sortOrder: 2 },
      { id: 'f_mileage', fieldId: 'mileageKm', label: { en: 'Mileage' }, widget: 'range', rangeUnit: 'km', min: 0, max: 300000, step: 5000, sortOrder: 3 },
      { id: 'f_fuel', fieldId: 'fuelType', label: { en: 'Fuel Type' }, widget: 'select', options: opts(['Petrol', 'Diesel', 'Hybrid', 'Electric', 'CNG / LPG']), sortOrder: 4 },
      { id: 'f_trans', fieldId: 'transmission', label: { en: 'Transmission' }, widget: 'chips', options: opts(['Automatic', 'Manual', 'CVT / DCT']), sortOrder: 5 },
      { id: 'f_reg_pk', fieldId: 'registrationCity', label: { en: 'Registration City' }, widget: 'text', countryCodes: ['PK'], sortOrder: 6 },
    ],
  },
  filter_motorcycle: {
    id: 'filter_motorcycle',
    version: SCHEMA_VERSION,
    title: 'Motorcycle & Scooter Filters',
    filters: [
      { id: 'f_brand', fieldId: 'brand', label: { en: 'Brand' }, widget: 'select', options: opts(['Honda', 'Yamaha', 'Suzuki', 'United', 'Road Prince', 'Kawasaki', 'TVS', 'Bajaj', 'Yadea', 'Vespa']), sortOrder: 1 },
      { id: 'f_year', fieldId: 'modelYear', label: { en: 'Model Year' }, widget: 'range', min: 1995, max: 2027, step: 1, sortOrder: 2 },
      { id: 'f_fuel', fieldId: 'fuelType', label: { en: 'Power' }, widget: 'chips', options: opts(['Petrol', 'Electric']), sortOrder: 3 },
    ],
  },
  filter_property: {
    id: 'filter_property',
    version: SCHEMA_VERSION,
    title: 'Real Estate Filters',
    filters: [
      { id: 'f_intent', fieldId: 'listingIntent', label: { en: 'Purpose' }, widget: 'chips', options: opts(['For Sale', 'For Rent']), sortOrder: 1 },
      { id: 'f_beds', fieldId: 'bedrooms', label: { en: 'Bedrooms' }, widget: 'range', min: 0, max: 12, step: 1, sortOrder: 2 },
      { id: 'f_baths', fieldId: 'bathrooms', label: { en: 'Bathrooms' }, widget: 'range', min: 0, max: 12, step: 1, sortOrder: 3 },
      { id: 'f_furnish', fieldId: 'furnishing', label: { en: 'Furnishing' }, widget: 'select', options: opts(['Unfurnished', 'Semi-Furnished', 'Fully Furnished']), sortOrder: 4 },
      { id: 'f_tenure_my', fieldId: 'propertyTenure', label: { en: 'Tenure' }, widget: 'select', countryCodes: ['MY'], options: opts(['Freehold', 'Leasehold', 'Malay Reserve']), sortOrder: 5 },
      { id: 'f_sg_type', fieldId: 'sgPropertyType', label: { en: 'SG Type' }, widget: 'select', countryCodes: ['SG'], options: opts(['HDB Flat', 'Condominium', 'Private Apartment', 'Landed Property', 'Commercial']), sortOrder: 5 },
    ],
  },
  filter_job: {
    id: 'filter_job',
    version: SCHEMA_VERSION,
    title: 'Job Filters',
    filters: [
      { id: 'f_emp', fieldId: 'employmentType', label: { en: 'Employment Type' }, widget: 'chips', options: opts(['Full-Time', 'Part-Time', 'Remote', 'Hybrid', 'Contract', 'Internship']), sortOrder: 1 },
      { id: 'f_exp', fieldId: 'experience', label: { en: 'Experience' }, widget: 'select', options: opts(['Fresher / Entry', '1–2 Years', '3–5 Years', '5–10 Years', '10+ Years']), sortOrder: 2 },
      { id: 'f_sal', fieldId: 'salaryMin', label: { en: 'Min Salary' }, widget: 'range', min: 0, max: 1000000, step: 10000, sortOrder: 3 },
    ],
  },
  filter_service: {
    id: 'filter_service',
    version: SCHEMA_VERSION,
    title: 'Service Filters',
    filters: [
      { id: 'f_basis', fieldId: 'pricingBasis', label: { en: 'Pricing Basis' }, widget: 'select', options: opts(['Fixed Quote', 'Per Hour', 'Per Visit', 'Monthly Retainer']), sortOrder: 1 },
    ],
  },
  filter_fashion: {
    id: 'filter_fashion',
    version: SCHEMA_VERSION,
    title: 'Fashion Filters',
    filters: [
      { id: 'f_gender', fieldId: 'gender', label: { en: 'For' }, widget: 'chips', options: opts(['Men', 'Women', 'Unisex', 'Kids']), sortOrder: 1 },
      { id: 'f_size', fieldId: 'size', label: { en: 'Size' }, widget: 'chips', options: opts(['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Unstitched']), sortOrder: 2 },
    ],
  },
  filter_business: {
    id: 'filter_business',
    version: SCHEMA_VERSION,
    title: 'Business & Wholesale Filters',
    filters: [
      { id: 'f_supply', fieldId: 'supplyMode', label: { en: 'Supply Mode' }, widget: 'select', options: opts(['Single Unit', 'Wholesale Lot', 'Factory Direct / OEM', 'Business Transfer']), sortOrder: 1 },
    ],
  },
  filter_agriculture: {
    id: 'filter_agriculture',
    version: SCHEMA_VERSION,
    title: 'Agriculture Filters',
    filters: [
      { id: 'f_var', fieldId: 'itemVariety', label: { en: 'Variety / Breed' }, widget: 'text', sortOrder: 1 },
      { id: 'f_comp', fieldId: 'complianceConfirmed', label: { en: 'Compliance Declared' }, widget: 'boolean', sortOrder: 2 },
    ],
  },
  filter_lifestyle: {
    id: 'filter_lifestyle',
    version: SCHEMA_VERSION,
    title: 'Lifestyle & Travel Filters',
    filters: [
      { id: 'f_pkg', fieldId: 'packageType', label: { en: 'Booking Type' }, widget: 'select', options: opts(['Per Night', 'Per Person', 'Full Event Package', 'Rental Per Day']), sortOrder: 1 },
    ],
  },
  filter_community: {
    id: 'filter_community',
    version: SCHEMA_VERSION,
    title: 'Community Filters',
    filters: [
      { id: 'f_ctype', fieldId: 'communityType', label: { en: 'Post Type' }, widget: 'chips', options: opts(['Free Item', 'Giveaway', 'Lost', 'Found', 'Community Activity', 'Approved Charity']), sortOrder: 1 },
    ],
  },
  filter_product_general: {
    id: 'filter_product_general',
    version: SCHEMA_VERSION,
    title: 'Product Filters',
    filters: [
      { id: 'f_brand', fieldId: 'brand', label: { en: 'Brand' }, widget: 'text', sortOrder: 1 },
    ],
  },
};

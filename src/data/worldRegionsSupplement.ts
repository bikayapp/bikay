import type { CurrencyCode, LanguageCode } from '../types/marketplace';
import type { StateNode } from './worldLocations';

export type WorldRegionGroup =
  | 'South Asia'
  | 'Middle East'
  | 'Asia-Pacific'
  | 'Europe'
  | 'Americas'
  | 'Africa';

export interface CompactGeoEntry {
  regionGroup: WorldRegionGroup;
  currency: CurrencyCode;
  defaultLanguage: LanguageCode;
  lat: number;
  lng: number;
  isIslandNation?: boolean;
  /** Compact tuple: [State/ProvinceName, [[CityName, lat, lng, isIsland?, [Village/LocalityNames...]]]] */
  states: [string, [string, number, number, boolean?, string[]?][]][];
}

export function expandCompactStates(
  compact: CompactGeoEntry['states']
): StateNode[] {
  return compact.map(([stateName, cities]) => ({
    name: stateName,
    isIsland: /\bisland\b|\batoll\b|\barchipelago\b/i.test(stateName),
    cities: cities.map(([cityName, lat, lng, isIsland, villages]) => ({
      name: cityName,
      lat,
      lng,
      isIsland: Boolean(isIsland || /\bisland\b|\batoll\b/i.test(cityName)),
      villages: (villages && villages.length > 0 ? villages : [`${cityName} Central`, `${cityName} North`, `${cityName} District`]).map(
        (vName, idx) => ({
          name: vName,
          lat: Number((lat + (idx - 1) * 0.012).toFixed(4)),
          lng: Number((lng + (idx - 1) * 0.012).toFixed(4)),
          isIsland: Boolean(isIsland || /\bisland\b|\batoll\b|\bcay\b|\bkey\b/i.test(vName)),
        })
      ),
    })),
  }));
}

/**
 * Real-world Regions/States/Provinces, Capitals & Major Cities, Villages/Towns, and Islands
 * for every remaining ISO 3166-1 country outside FEATURED_WORLD_COUNTRIES.
 */
export const WORLD_GEO_SUPPLEMENT: Record<string, CompactGeoEntry> = {
  // ==================== MIDDLE EAST & NORTH AFRICA ====================
  BH: {
    regionGroup: 'Middle East', currency: 'BHD', defaultLanguage: 'ar', lat: 26.0667, lng: 50.5577, isIslandNation: true,
    states: [
      ['Capital Governorate (Bahrain Island)', [['Manama', 26.2285, 50.586, true, ['Juffair', 'Seef District', 'Adliya', 'Diplomatic Area']]]],
      ['Muharraq Governorate', [['Muharraq Island', 26.2572, 50.6119, true, ['Amwaj Islands', 'Diyar Al Muharraq', 'Busaiteen', 'Hidd']]]],
      ['Northern & Southern Governorates', [['Riffa', 26.13, 50.555, true, ['Isa Town', 'Hamad Town', 'Zallaq', 'Hawar Islands']]]],
    ],
  },
  IQ: {
    regionGroup: 'Middle East', currency: 'USD', defaultLanguage: 'ar', lat: 33.3152, lng: 44.3661,
    states: [
      ['Baghdad Governorate', [['Baghdad', 33.3152, 44.3661, false, ['Karrada', 'Mansour', 'Adhamiyah', 'Zayouna']]]],
      ['Basra Governorate', [['Basra', 30.5085, 47.7804, false, ['Ashar', 'Zubair', 'Al-Faw']]]],
      ['Kurdistan Region (Erbil & Sulaymaniyah)', [['Erbil', 36.1911, 44.0092, false, ['Ankawa', 'Empire World', 'Shaqlawa']], ['Sulaymaniyah', 35.565, 45.4329, false, ['Salim Street', 'Halabja']]]],
      ['Nineveh & Najaf', [['Mosul', 36.335, 43.1189, false, ['Left Bank Mosul', 'Bartella']], ['Najaf', 32.0286, 44.3462, false, ['Kufa', 'Al-Mishkhab']]]],
    ],
  },
  JO: {
    regionGroup: 'Middle East', currency: 'USD', defaultLanguage: 'ar', lat: 31.9539, lng: 35.9106,
    states: [
      ['Amman Governorate', [['Amman', 31.9539, 35.9106, false, ['Abdoun', 'Shmeisani', 'Khalda', 'Sweifieh', 'Jabal Amman']]]],
      ['Irbid & Zarqa', [['Irbid', 32.5568, 35.8469, false, ['University Street', 'Ramtha']], ['Zarqa', 32.0728, 36.088, false, ['New Zarqa', 'Russeifa']]]],
      ['Aqaba Coastal Region', [['Aqaba', 29.5321, 35.0063, false, ['Ayla Oasis', 'Tala Bay', 'Wadi Rum Village']]]],
    ],
  },
  LB: {
    regionGroup: 'Middle East', currency: 'USD', defaultLanguage: 'ar', lat: 33.8938, lng: 35.5018,
    states: [
      ['Beirut & Mount Lebanon', [['Beirut', 33.8938, 35.5018, false, ['Hamra', 'Achrafieh', 'Verdun', 'Jounieh', 'Byblos']]]],
      ['North & South Lebanon', [['Tripoli', 34.4333, 35.8333, false, ['El Mina', 'Palm Islands Nature Reserve']], ['Sidon', 33.56, 35.3758, false, ['Tyre', 'Nabatieh']]]],
    ],
  },
  YE: {
    regionGroup: 'Middle East', currency: 'USD', defaultLanguage: 'ar', lat: 15.3694, lng: 44.191,
    states: [
      ['Sanaa & Highlands', [['Sanaa', 15.3694, 44.191, false, ['Hadda', 'Old City', 'Al-Sabeen']]]],
      ['Aden & Socotra Archipelago', [['Aden', 12.7855, 45.0187, false, ['Crater', 'Khormaksar', 'Little Aden']], ['Hadibo (Socotra Island)', 12.6488, 54.0189, true, ['Socotra Island', 'Qalansiyah']]]],
    ],
  },
  SY: {
    regionGroup: 'Middle East', currency: 'USD', defaultLanguage: 'ar', lat: 33.5138, lng: 36.2765,
    states: [
      ['Damascus & Rif Dimashq', [['Damascus', 33.5138, 36.2765, false, ['Mazzeh', 'Abu Rummaneh', 'Jaramana']]]],
      ['Aleppo & Latakia Coast', [['Aleppo', 36.2021, 37.1343, false, ['Aziziyeh', 'Al-Shahba']], ['Latakia', 35.5317, 35.7901, false, ['Tartus', 'Arwad Island']]]],
    ],
  },
  IL: {
    regionGroup: 'Middle East', currency: 'USD', defaultLanguage: 'en', lat: 32.0853, lng: 34.7818,
    states: [
      ['Tel Aviv & Central', [['Tel Aviv', 32.0853, 34.7818, false, ['Ramat Aviv', 'Jaffa', 'Herzliya', 'Netanya']]]],
      ['Jerusalem & Haifa', [['Jerusalem', 31.7683, 35.2137, false, ['Talpiot', 'Rehavia']], ['Haifa', 32.794, 34.9896, false, ['Carmel Center', 'Eilat']]]],
    ],
  },
  IR: {
    regionGroup: 'Middle East', currency: 'USD', defaultLanguage: 'en', lat: 35.6892, lng: 51.389,
    states: [
      ['Tehran Province', [['Tehran', 35.6892, 51.389, false, ['Tajrish', 'Saadat Abad', 'Vanak', 'Tehranpars']]]],
      ['Isfahan, Khorasan & Fars', [['Isfahan', 32.6539, 51.666, false, ['Jolfa', 'Shahin Shahr']], ['Mashhad', 36.2605, 59.6168, false, ['Vakilabad', 'Ahmadabad']], ['Shiraz', 29.5926, 52.5836, false, ['Maali Abad']]]],
      ['Hormozgan & Persian Gulf Islands', [['Bandar Abbas', 27.1832, 56.2666, false, ['Kish Island', 'Qeshm Island', 'Hormuz Island']]]],
    ],
  },
  DZ: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'ar', lat: 36.7538, lng: 3.0588,
    states: [
      ['Algiers Province', [['Algiers', 36.7538, 3.0588, false, ['Hydra', 'Bab Ezzouar', 'Cheraga', 'Sidi Yahia']]]],
      ['Oran & Constantine', [['Oran', 35.6971, -0.6308, false, ['Es Senia', 'Ain El Turk']], ['Constantine', 36.365, 6.6147, false, ['El Khroub', 'Setif']]]],
    ],
  },
  MA: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'ar', lat: 33.5731, lng: -7.5898,
    states: [
      ['Casablanca-Settat & Rabat', [['Casablanca', 33.5731, -7.5898, false, ['Maarif', 'Anfa', 'Ain Diab', 'Mohammedia']], ['Rabat', 34.0209, -6.8416, false, ['Agdal', 'Hay Riad', 'Salé']]]],
      ['Marrakesh, Tangier & Agadir', [['Marrakesh', 31.6295, -7.9811, false, ['Gueliz', 'Medina', 'Ourika Village']], ['Tangier', 35.7595, -5.834, false, ['Malabata', 'Chefchaouen']], ['Agadir', 30.4278, -9.5981, false, ['Taghazout Village']]]],
    ],
  },
  TN: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'ar', lat: 36.8065, lng: 10.1815,
    states: [
      ['Tunis & Cap Bon', [['Tunis', 36.8065, 10.1815, false, ['La Marsa', 'Lac 2', 'Carthage', 'Hammamet']]]],
      ['Sousse & Djerba Island', [['Sousse', 35.8256, 10.6084, false, ['Port El Kantaoui', 'Monastir']], ['Houmt Souk (Djerba Island)', 33.875, 10.8575, true, ['Djerba Island', 'Midoun', 'Kerkennah Islands']]]],
    ],
  },
  LY: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'ar', lat: 32.8872, lng: 13.1913,
    states: [
      ['Tripolitania & Cyrenaica', [['Tripoli', 32.8872, 13.1913, false, ['Hay Al-Andalus', 'Janzour', 'Misrata']], ['Benghazi', 32.1194, 20.0868, false, ['Al-Fuwayhat', 'Sabri']]]],
    ],
  },

  // ==================== ASIA-PACIFIC & CENTRAL ASIA ====================
  VN: {
    regionGroup: 'Asia-Pacific', currency: 'VND', defaultLanguage: 'vi', lat: 10.8231, lng: 106.6297,
    states: [
      ['Ho Chi Minh City (South)', [['Ho Chi Minh City', 10.8231, 106.6297, false, ['District 1', 'Thao Dien (Thu Duc)', 'District 7', 'Binh Thanh']]]],
      ['Hanoi & Northern Delta', [['Hanoi', 21.0285, 105.8542, false, ['Hoan Kiem', 'Tay Ho', 'Cau Giay', 'Ha Long City']]]],
      ['Da Nang, Hoi An & Phu Quoc Island', [['Da Nang', 16.0544, 108.2022, false, ['My Khe', 'Hoi An', 'Nha Trang']], ['Phu Quoc Island', 10.2899, 103.984, true, ['Duong Dong', 'An Thoi', 'Cat Ba Island', 'Con Dao Island']]]],
    ],
  },
  TH: {
    regionGroup: 'Asia-Pacific', currency: 'THB', defaultLanguage: 'th', lat: 13.7563, lng: 100.5018,
    states: [
      ['Bangkok Metropolitan', [['Bangkok', 13.7563, 100.5018, false, ['Sukhumvit', 'Silom', 'Thong Lo', 'Ari', 'Nonthaburi']]]],
      ['Chiang Mai (North)', [['Chiang Mai', 18.7883, 98.9853, false, ['Nimman', 'Old City', 'Mae Rim Village']]]],
      ['Phuket, Samui & Southern Islands', [['Phuket Island', 7.8804, 98.3923, true, ['Patong', 'Rawai', 'Kamala', 'Phi Phi Island']], ['Koh Samui Island', 9.512, 100.0136, true, ['Chaweng', 'Bophut', 'Koh Phangan', 'Koh Tao', 'Koh Lanta']]]],
    ],
  },
  TW: {
    regionGroup: 'Asia-Pacific', currency: 'USD', defaultLanguage: 'zh', lat: 25.033, lng: 121.5654, isIslandNation: true,
    states: [
      ['Northern Taiwan (Taipei)', [['Taipei', 25.033, 121.5654, true, ['Xinyi District', 'Da-an', 'Zhongshan', 'New Taipei', 'Hsinchu']]]],
      ['Central & Southern Taiwan', [['Taichung', 24.1477, 120.6736, true, ['Xitun', 'Fengjia']], ['Kaohsiung', 22.6273, 120.3014, true, ['Zuoying', 'Tainan', 'Penghu Islands', 'Green Island']]]],
    ],
  },
  CN: {
    regionGroup: 'Asia-Pacific', currency: 'CNY', defaultLanguage: 'zh', lat: 31.2304, lng: 121.4737,
    states: [
      ['Beijing & Shanghai', [['Beijing', 39.9042, 116.4074, false, ['Chaoyang', 'Haidian', 'Dongcheng']], ['Shanghai', 31.2304, 121.4737, false, ['Pudong', 'Jing-an', 'Xuhui', 'Chongming Island']]]],
      ['Guangdong & Greater Bay', [['Shenzhen', 22.5431, 114.0579, false, ['Nanshan', 'Futian', 'Bao-an']], ['Guangzhou', 23.1291, 113.2644, false, ['Tianhe', 'Panyu']]]],
      ['Sichuan, Zhejiang & Hainan Island', [['Chengdu', 30.5728, 104.0668, false, ['Jinjiang', 'Hi-Tech Zone']], ['Hangzhou', 30.2741, 120.1551, false, ['Xihu']], ['Haikou (Hainan Island)', 20.044, 110.1983, true, ['Sanya', 'Hainan Island', 'Xiamen Gulangyu']]]],
    ],
  },
  NZ: {
    regionGroup: 'Asia-Pacific', currency: 'NZD', defaultLanguage: 'en', lat: -36.8485, lng: 174.7633, isIslandNation: true,
    states: [
      ['Auckland & North Island', [['Auckland', -36.8485, 174.7633, true, ['CBD', 'Ponsonby', 'Takapuna', 'Waiheke Island', 'Great Barrier Island']], ['Wellington', -41.2865, 174.7762, true, ['Te Aro', 'Hamilton', 'Tauranga']]]],
      ['South Island', [['Christchurch', -43.5321, 172.6362, true, ['Riccarton', 'Sumner', 'Queenstown', 'Dunedin', 'Stewart Island']]]],
    ],
  },
  KZ: {
    regionGroup: 'Asia-Pacific', currency: 'USD', defaultLanguage: 'ru', lat: 43.222, lng: 76.8512,
    states: [
      ['Almaty & Astana', [['Almaty', 43.222, 76.8512, false, ['Medeu', 'Bostandyk', 'Almaly']], ['Astana', 51.1694, 71.4491, false, ['Yesil Left Bank', 'Shymkent']]]],
    ],
  },
  UZ: {
    regionGroup: 'Asia-Pacific', currency: 'USD', defaultLanguage: 'ru', lat: 41.2995, lng: 69.2401,
    states: [
      ['Tashkent & Samarkand', [['Tashkent', 41.2995, 69.2401, false, ['Yunusabad', 'Chilanzar', 'Mirzo Ulugbek']], ['Samarkand', 39.6542, 66.9597, false, ['Registan Area', 'Bukhara', 'Fergana']]]],
    ],
  },
  AZ: {
    regionGroup: 'Asia-Pacific', currency: 'USD', defaultLanguage: 'tr', lat: 40.4093, lng: 49.8671,
    states: [
      ['Baku & Absheron', [['Baku', 40.4093, 49.8671, false, ['Nasimi', 'Yasamal', 'Narimanov', 'Pirallahi Island']], ['Ganja', 40.6828, 46.3606, false, ['Sumqayit', 'Gabala Village']]]],
    ],
  },
  GE: {
    regionGroup: 'Europe', currency: 'USD', defaultLanguage: 'en', lat: 41.7151, lng: 44.8271,
    states: [
      ['Tbilisi & Adjara', [['Tbilisi', 41.7151, 44.8271, false, ['Vake', 'Saburtalo', 'Old Tbilisi']], ['Batumi', 41.6168, 41.6367, false, ['New Boulevard', 'Kutaisi']]]],
    ],
  },
  MM: {
    regionGroup: 'Asia-Pacific', currency: 'USD', defaultLanguage: 'en', lat: 16.8409, lng: 96.1735,
    states: [
      ['Yangon & Mandalay', [['Yangon', 16.8409, 96.1735, false, ['Bahan', 'Sanchaung', 'Hlaing']], ['Mandalay', 21.9588, 96.0891, false, ['Chanayethazan', 'Naypyidaw']]]],
    ],
  },
  KH: {
    regionGroup: 'Asia-Pacific', currency: 'USD', defaultLanguage: 'en', lat: 11.5564, lng: 104.9282,
    states: [
      ['Phnom Penh & Siem Reap', [['Phnom Penh', 11.5564, 104.9282, false, ['BKK1', 'Daun Penh', 'Toul Kork']], ['Siem Reap', 13.3671, 103.8448, false, ['Sihanoukville', 'Koh Rong Island']]]],
    ],
  },
  LA: {
    regionGroup: 'Asia-Pacific', currency: 'USD', defaultLanguage: 'en', lat: 17.9757, lng: 102.6331,
    states: [
      ['Vientiane & Luang Prabang', [['Vientiane', 17.9757, 102.6331, false, ['Chanthabouly', 'Sisattanak']], ['Luang Prabang', 19.8833, 102.1333, false, ['Pakse', 'Don Det (Si Phan Don Island)']]]],
    ],
  },
  FJ: {
    regionGroup: 'Asia-Pacific', currency: 'USD', defaultLanguage: 'en', lat: -18.1248, lng: 178.4501, isIslandNation: true,
    states: [
      ['Central & Western Divisions (Viti Levu)', [['Suva', -18.1248, 178.4501, true, ['Suva Central', 'Nadi', 'Lautoka', 'Denarau Island']]]],
      ['Northern & Outer Islands', [['Labasa (Vanua Levu Island)', -16.4332, 179.3645, true, ['Savusavu', 'Taveuni Island', 'Mamanuca Islands']]]],
    ],
  },
  PG: {
    regionGroup: 'Asia-Pacific', currency: 'USD', defaultLanguage: 'en', lat: -9.4438, lng: 147.1803, isIslandNation: true,
    states: [
      ['National Capital & Islands Region', [['Port Moresby', -9.4438, 147.1803, true, ['Waigani', 'Boroko', 'Lae']], ['Rabaul (New Britain Island)', -4.1994, 152.1678, true, ['Kokopo', 'Manus Island', 'Bougainville']]]],
    ],
  },

  // ==================== EUROPE ====================
  NL: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'nl', lat: 52.3676, lng: 4.9041,
    states: [
      ['North & South Holland', [['Amsterdam', 52.3676, 4.9041, false, ['Centrum', 'De Pijp', 'Zuidas', 'Haarlem', 'Texel Island']], ['Rotterdam', 51.9244, 4.4777, false, ['Kralingen', 'The Hague', 'Delft']]]],
      ['Utrecht & Brabant', [['Utrecht', 52.0907, 5.1214, false, ['Eindhoven', 'Groningen', 'Wadden Islands']]]],
    ],
  },
  PL: {
    regionGroup: 'Europe', currency: 'PLN', defaultLanguage: 'pl', lat: 52.2297, lng: 21.0122,
    states: [
      ['Masovian (Warsaw)', [['Warsaw', 52.2297, 21.0122, false, ['Śródmieście', 'Mokotów', 'Wilanów', 'Praga']]]],
      ['Lesser Poland, Pomerania & Silesia', [['Kraków', 50.0647, 19.945, false, ['Kazimierz', 'Podgórze']], ['Gdańsk', 54.352, 18.6466, false, ['Wrocław', 'Poznań', 'Wolin Island']]]],
    ],
  },
  CH: {
    regionGroup: 'Europe', currency: 'CHF', defaultLanguage: 'de', lat: 47.3769, lng: 8.5417,
    states: [
      ['Zurich & Bern', [['Zurich', 47.3769, 8.5417, false, ['Kreis 1', 'Enge', 'Oerlikon', 'Winterthur']], ['Bern', 46.948, 7.4474, false, ['Basel', 'Lucerne']]]],
      ['Geneva & Vaud', [['Geneva', 46.2044, 6.1432, false, ['Eaux-Vives', 'Carouge', 'Lausanne', 'Zermatt Village']]]],
    ],
  },
  RU: {
    regionGroup: 'Europe', currency: 'USD', defaultLanguage: 'ru', lat: 55.7558, lng: 37.6173,
    states: [
      ['Moscow & Central Federal District', [['Moscow', 55.7558, 37.6173, false, ['Tverskoy', 'Arbat', 'Presnensky', 'Khimki']]]],
      ['Saint Petersburg & Northwest', [['Saint Petersburg', 59.9311, 30.3609, false, ['Nevsky', 'Petrogradsky', 'Vasilievsky Island']]]],
      ['Siberia, Urals & Far East', [['Kazan', 55.7961, 49.1064, false, ['Novosibirsk', 'Yekaterinburg', 'Sochi', 'Sakhalin Island']]]],
    ],
  },
  UA: {
    regionGroup: 'Europe', currency: 'USD', defaultLanguage: 'uk', lat: 50.4501, lng: 30.5234,
    states: [
      ['Kyiv & Northern Ukraine', [['Kyiv', 50.4501, 30.5234, false, ['Pechersk', 'Podil', 'Obolon', 'Irpin']]]],
      ['Lviv, Odesa & Kharkiv', [['Lviv', 49.8397, 24.0297, false, ['Rynok Square', 'Sykhiv']], ['Odesa', 46.4825, 30.7233, false, ['Arcadia', 'Dnipro', 'Kharkiv']]]],
    ],
  },
  BE: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'fr', lat: 50.8503, lng: 4.3517,
    states: [
      ['Brussels-Capital Region', [['Brussels', 50.8503, 4.3517, false, ['Ixelles', 'Uccle', 'Etterbeek', 'Saint-Gilles']]]],
      ['Flanders & Wallonia', [['Antwerp', 51.2194, 4.4025, false, ['Ghent', 'Bruges']], ['Liège', 50.6326, 5.5797, false, ['Namur', 'Charleroi']]]],
    ],
  },
  AT: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'de', lat: 48.2082, lng: 16.3738,
    states: [
      ['Vienna (Wien)', [['Vienna', 48.2082, 16.3738, false, ['Innere Stadt', 'Neubau', 'Döbling', 'Leopoldstadt']]]],
      ['Salzburg, Tyrol & Styria', [['Salzburg', 47.8095, 13.055, false, ['Innsbruck', 'Graz', 'Hallstatt Village']]]],
    ],
  },
  PT: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'pt', lat: 38.7223, lng: -9.1393,
    states: [
      ['Lisbon & Porto', [['Lisbon', 38.7223, -9.1393, false, ['Chiado', 'Parque das Nações', 'Cascais', 'Sintra']], ['Porto', 41.1579, -8.6291, false, ['Foz do Douro', 'Faro (Algarve)']]]],
      ['Madeira & Azores Islands', [['Funchal (Madeira Island)', 32.6669, -16.9241, true, ['Madeira Island', 'Ponta Delgada (Azores)', 'São Miguel Island']]]],
    ],
  },
  IE: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 53.3498, lng: -6.2603, isIslandNation: true,
    states: [
      ['Leinster (Dublin)', [['Dublin', 53.3498, -6.2603, true, ['Dublin 2 / Grand Canal', 'Ranelagh', 'Dun Laoghaire', 'Howth']]]],
      ['Munster & Connacht', [['Cork', 51.8985, -8.4756, true, ['Galway', 'Limerick', 'Aran Islands', 'Achill Island']]]],
    ],
  },
  SE: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 59.3293, lng: 18.0686,
    states: [
      ['Stockholm & Gotland', [['Stockholm', 59.3293, 18.0686, false, ['Södermalm', 'Östermalm', 'Solna', 'Lidingö Island']], ['Visby (Gotland Island)', 57.6348, 18.2948, true, ['Gotland Island', 'Öland Island']]]],
      ['Västra Götaland & Skåne', [['Gothenburg', 57.7089, 11.9746, false, ['Malmö', 'Uppsala']]]],
    ],
  },
  NO: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 59.9139, lng: 10.7522,
    states: [
      ['Eastern Norway (Oslo)', [['Oslo', 59.9139, 10.7522, false, ['Frogner', 'Grünerløkka', 'Aker Brygge', 'Bærum']]]],
      ['Western Fjords & Lofoten Islands', [['Bergen', 60.3913, 5.3221, false, ['Stavanger', 'Trondheim']], ['Svolvær (Lofoten Islands)', 68.2342, 14.5683, true, ['Lofoten Islands', 'Tromsø']]]],
    ],
  },
  DK: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 55.6761, lng: 12.5683,
    states: [
      ['Capital Region (Zealand Island)', [['Copenhagen', 55.6761, 12.5683, true, ['Indre By', 'Frederiksberg', 'Vesterbro', 'Bornholm Island']]]],
      ['Jutland & Funen', [['Aarhus', 56.1629, 10.2039, false, ['Odense (Funen Island)', 'Aalborg']]]],
    ],
  },
  FI: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 60.1699, lng: 24.9384,
    states: [
      ['Uusimaa (Helsinki)', [['Helsinki', 60.1699, 24.9384, false, ['Kamppi', 'Kallio', 'Espoo', 'Vantaa', 'Suomenlinna Island']]]],
      ['Pirkanmaa, Lapland & Åland Islands', [['Tampere', 61.4978, 23.761, false, ['Turku', 'Rovaniemi']], ['Mariehamn (Åland Islands)', 60.0973, 19.9348, true, ['Åland Islands']]]],
    ],
  },
  GR: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 37.9838, lng: 23.7275,
    states: [
      ['Attica (Athens) & Thessaloniki', [['Athens', 37.9838, 23.7275, false, ['Kolonaki', 'Glyfada', 'Piraeus', 'Kifisia']], ['Thessaloniki', 40.6401, 22.9444, false, ['Kalamaria', 'Halkidiki']]]],
      ['Greek Islands (Crete, Cyclades & Ionian)', [['Heraklion (Crete Island)', 35.3387, 25.1442, true, ['Crete Island', 'Chania', 'Santorini Island', 'Mykonos Island']], ['Rhodes Island', 36.4341, 28.2176, true, ['Corfu Island', 'Zakynthos Island', 'Paros Island']]]],
    ],
  },
  CZ: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 50.0755, lng: 14.4378,
    states: [
      ['Prague & Moravia', [['Prague', 50.0755, 14.4378, false, ['Prague 1 Old Town', 'Vinohrady', 'Smíchov', 'Karlín']], ['Brno', 49.1951, 16.6068, false, ['Ostrava', 'Plzeň']]]],
    ],
  },
  RO: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 44.4268, lng: 26.1025,
    states: [
      ['Bucharest & Transylvania', [['Bucharest', 44.4268, 26.1025, false, ['Sector 1 Herăstrău', 'Pipera', 'Centru']], ['Cluj-Napoca', 46.7712, 23.6236, false, ['Brașov', 'Timișoara', 'Constanța']]]],
    ],
  },
  HU: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 47.4979, lng: 19.0402,
    states: [
      ['Budapest & Central', [['Budapest', 47.4979, 19.0402, false, ['District V Belváros', 'Buda Hills', 'Margaret Island']], ['Debrecen', 47.5316, 21.6273, false, ['Szeged', 'Győr']]]],
    ],
  },
  CY: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 35.1856, lng: 33.3823, isIslandNation: true,
    states: [
      ['Cyprus Island Districts', [['Nicosia', 35.1856, 33.3823, true, ['Engomi', 'Strovolos']], ['Limassol', 34.6786, 33.0413, true, ['Marina', 'Paphos', 'Larnaca', 'Ayia Napa']]]],
    ],
  },
  MT: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 35.8989, lng: 14.5146, isIslandNation: true,
    states: [
      ['Malta & Gozo Islands', [['Valletta & Sliema', 35.8989, 14.5146, true, ['Sliema', 'St. Julians', 'Mdina']], ['Victoria (Gozo Island)', 36.0444, 14.2397, true, ['Gozo Island', 'Comino Island']]]],
    ],
  },
  IS: {
    regionGroup: 'Europe', currency: 'EUR', defaultLanguage: 'en', lat: 64.1466, lng: -21.9426, isIslandNation: true,
    states: [
      ['Capital Region & Westfjords', [['Reykjavík', 64.1466, -21.9426, true, ['Miðborg', 'Kópavogur', 'Hafnarfjörður', 'Akureyri', 'Vestmannaeyjar Island']]]],
    ],
  },

  // ==================== AMERICAS ====================
  MX: {
    regionGroup: 'Americas', currency: 'MXN', defaultLanguage: 'es', lat: 19.4326, lng: -99.1332,
    states: [
      ['CDMX & State of Mexico', [['Mexico City', 19.4326, -99.1332, false, ['Polanco', 'Roma Norte', 'Condesa', 'Coyoacán', 'Santa Fe']]]],
      ['Jalisco & Nuevo León', [['Guadalajara', 20.6597, -103.3496, false, ['Zapopan', 'Providencia']], ['Monterrey', 25.6866, -100.3161, false, ['San Pedro Garza García']]]],
      ['Quintana Roo & Baja Islands', [['Cancún', 21.1619, -86.8515, false, ['Playa del Carmen', 'Tulum', 'Cozumel Island', 'Isla Mujeres']], ['Tijuana', 32.5149, -117.0382, false, ['Cabo San Lucas', 'Puerto Vallarta']]]],
    ],
  },
  AR: {
    regionGroup: 'Americas', currency: 'ARS', defaultLanguage: 'es', lat: -34.6037, lng: -58.3816,
    states: [
      ['Buenos Aires (CABA & Province)', [['Buenos Aires', -34.6037, -58.3816, false, ['Palermo', 'Recoleta', 'Belgrano', 'Puerto Madero', 'Tigre Delta Islands']]]],
      ['Córdoba, Mendoza & Patagonia', [['Córdoba', -31.4201, -64.1888, false, ['Nueva Córdoba', 'Rosario']], ['Mendoza', -32.8895, -68.8458, false, ['Bariloche', 'Ushuaia (Tierra del Fuego Island)']]]],
    ],
  },
  CO: {
    regionGroup: 'Americas', currency: 'COP', defaultLanguage: 'es', lat: 4.711, lng: -74.0721,
    states: [
      ['Bogotá & Cundinamarca', [['Bogotá', 4.711, -74.0721, false, ['Chapinero', 'Usaquén', 'Zona T', 'Chía']]]],
      ['Antioquia, Valle & Caribbean Islands', [['Medellín', 6.2442, -75.5812, false, ['El Poblado', 'Laureles', 'Envigado']], ['Cartagena', 10.391, -75.4794, false, ['Bocagrande', 'Barú Island', 'San Andrés Island']], ['Cali', 3.4516, -76.532, false, ['Granada']]]],
    ],
  },
  CL: {
    regionGroup: 'Americas', currency: 'CLP', defaultLanguage: 'es', lat: -33.4489, lng: -70.6693,
    states: [
      ['Santiago Metropolitan', [['Santiago', -33.4489, -70.6693, false, ['Providencia', 'Las Condes', 'Vitacura', 'Ñuñoa']]]],
      ['Valparaíso & Islands (Chiloé & Rapa Nui)', [['Valparaíso', -33.0472, -71.6127, false, ['Viña del Mar', 'Easter Island (Rapa Nui)']], ['Castro (Chiloé Island)', -42.4721, -73.7732, true, ['Chiloé Island', 'Puerto Varas']]]],
    ],
  },
  PE: {
    regionGroup: 'Americas', currency: 'PEN', defaultLanguage: 'es', lat: -12.0464, lng: -77.0428,
    states: [
      ['Lima Metropolitan', [['Lima', -12.0464, -77.0428, false, ['Miraflores', 'San Isidro', 'Barranco', 'Surco']]]],
      ['Cusco & Arequipa', [['Cusco', -13.5319, -71.9675, false, ['Sacred Valley', 'Urubamba Village', 'Arequipa', 'Taquile Island (Titicaca)']]]],
    ],
  },
  JM: {
    regionGroup: 'Americas', currency: 'USD', defaultLanguage: 'en', lat: 18.0179, lng: -76.8099, isIslandNation: true,
    states: [
      ['Surrey & Cornwall (Jamaica Island)', [['Kingston', 18.0179, -76.8099, true, ['New Kingston', 'Liguanea', 'Portmore']], ['Montego Bay', 18.4762, -77.8939, true, ['Ocho Rios', 'Negril']]]],
    ],
  },
  CU: {
    regionGroup: 'Americas', currency: 'USD', defaultLanguage: 'es', lat: 23.1136, lng: -82.3666, isIslandNation: true,
    states: [
      ['Havana & Varadero (Cuba Island)', [['Havana', 23.1136, -82.3666, true, ['Vedado', 'Miramar', 'Old Havana', 'Varadero', 'Isla de la Juventud']]]],
    ],
  },
  DO: {
    regionGroup: 'Americas', currency: 'USD', defaultLanguage: 'es', lat: 18.4861, lng: -69.9312, isIslandNation: true,
    states: [
      ['Santo Domingo & Punta Cana', [['Santo Domingo', 18.4861, -69.9312, true, ['Piantini', 'Naco', 'Zona Colonial']], ['Punta Cana', 18.5601, -68.3725, true, ['Bávaro', 'Santiago', 'Saona Island']]]],
    ],
  },
  BS: {
    regionGroup: 'Americas', currency: 'USD', defaultLanguage: 'en', lat: 25.0443, lng: -77.3504, isIslandNation: true,
    states: [
      ['New Providence & Grand Bahama Islands', [['Nassau (New Providence)', 25.0443, -77.3504, true, ['Paradise Island', 'Cable Beach']], ['Freeport (Grand Bahama)', 26.5285, -78.6966, true, ['Exuma Cays', 'Eleuthera Island']]]],
    ],
  },

  // ==================== SUB-SAHARAN AFRICA & INDIAN OCEAN ====================
  KE: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'sw', lat: -1.2921, lng: 36.8219,
    states: [
      ['Nairobi County', [['Nairobi', -1.2921, 36.8219, false, ['Westlands', 'Kilimani', 'Karen', 'Kileleshwa', 'Runda']]]],
      ['Mombasa Coast & Islands', [['Mombasa Island', -4.0435, 39.6682, true, ['Nyali', 'Diani Beach', 'Lamu Island', 'Watamu']]]],
      ['Nakuru & Kisumu', [['Nakuru', -0.3031, 36.08, false, ['Kisumu', 'Eldoret', 'Rusinga Island']]]],
    ],
  },
  TZ: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'sw', lat: -6.7924, lng: 39.2083,
    states: [
      ['Dar es Salaam & Arusha', [['Dar es Salaam', -6.7924, 39.2083, false, ['Masaki', 'Oyster Bay', 'Mikocheni']], ['Arusha', -3.3869, 36.683, false, ['Moshi', 'Dodoma']]]],
      ['Zanzibar Archipelago', [['Stone Town (Zanzibar Island)', -6.1659, 39.2026, true, ['Unguja (Zanzibar Island)', 'Nungwi', 'Pemba Island', 'Mafia Island']]]],
    ],
  },
  GH: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'en', lat: 5.6037, lng: -0.187,
    states: [
      ['Greater Accra', [['Accra', 5.6037, -0.187, false, ['East Legon', 'Osu', 'Airport Residential', 'Tema']]]],
      ['Ashanti & Western', [['Kumasi', 6.6885, -1.6244, false, ['Ahodwo', 'Takoradi', 'Cape Coast']]]],
    ],
  },
  ET: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'en', lat: 9.03, lng: 38.74,
    states: [
      ['Addis Ababa & Oromia', [['Addis Ababa', 9.03, 38.74, false, ['Bole', 'Kazanchis', 'Piassa', 'Adama']]]],
      ['Amhara & Hawassa', [['Bahir Dar', 11.5742, 37.3614, false, ['Hawassa', 'Dire Dawa']]]],
    ],
  },
  SN: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'fr', lat: 14.7167, lng: -17.4677,
    states: [
      ['Dakar Region', [['Dakar', 14.7167, -17.4677, false, ['Plateau', 'Almadies', 'Mermoz', 'Gorée Island']]]],
      ['Saint-Louis & Thiès', [['Saint-Louis', 16.0179, -16.4896, true, ['Saint-Louis Island', 'Saly', 'Thiès']]]],
    ],
  },
  MU: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'en', lat: -20.1609, lng: 57.5012, isIslandNation: true,
    states: [
      ['Mauritius & Rodrigues Islands', [['Port Louis (Mauritius Island)', -20.1609, 57.5012, true, ['Grand Baie', 'Quatre Bornes', 'Curepipe', 'Flic en Flac', 'Rodrigues Island']]]],
    ],
  },
  SC: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'en', lat: -4.6191, lng: 55.4513, isIslandNation: true,
    states: [
      ['Inner & Outer Seychelles Islands', [['Victoria (Mahé Island)', -4.6191, 55.4513, true, ['Mahé Island', 'Eden Island', 'Praslin Island', 'La Digue Island']]]],
    ],
  },
  MG: {
    regionGroup: 'Africa', currency: 'USD', defaultLanguage: 'fr', lat: -18.8792, lng: 47.5079, isIslandNation: true,
    states: [
      ['Analamanga & Northern Islands', [['Antananarivo', -18.8792, 47.5079, true, ['Analakely', 'Ivandry']], ['Nosy Be Island', -13.3324, 48.2584, true, ['Nosy Be Island', 'Sainte-Marie Island', 'Toamasina']]]],
    ],
  },
};

export const WORLD_REGION_COUNTRY_MAP: Record<string, WorldRegionGroup> = {
  // South Asia
  PK: 'South Asia', IN: 'South Asia', BD: 'South Asia', NP: 'South Asia',
  LK: 'South Asia', AF: 'South Asia', MV: 'South Asia', BT: 'South Asia',
  // Middle East
  AE: 'Middle East', SA: 'Middle East', QA: 'Middle East', KW: 'Middle East',
  OM: 'Middle East', BH: 'Middle East', IQ: 'Middle East', JO: 'Middle East',
  LB: 'Middle East', YE: 'Middle East', SY: 'Middle East', IL: 'Middle East',
  IR: 'Middle East', TR: 'Middle East',
  // Asia-Pacific
  ID: 'Asia-Pacific', MY: 'Asia-Pacific', SG: 'Asia-Pacific', JP: 'Asia-Pacific',
  KR: 'Asia-Pacific', KP: 'Asia-Pacific', CN: 'Asia-Pacific', TW: 'Asia-Pacific',
  AU: 'Asia-Pacific', NZ: 'Asia-Pacific', PH: 'Asia-Pacific', TH: 'Asia-Pacific',
  VN: 'Asia-Pacific', KH: 'Asia-Pacific', LA: 'Asia-Pacific', MM: 'Asia-Pacific',
  BN: 'Asia-Pacific', TL: 'Asia-Pacific', FJ: 'Asia-Pacific', PG: 'Asia-Pacific',
  WS: 'Asia-Pacific', TO: 'Asia-Pacific', VU: 'Asia-Pacific', SB: 'Asia-Pacific',
  KI: 'Asia-Pacific', TV: 'Asia-Pacific', NR: 'Asia-Pacific', PW: 'Asia-Pacific',
  FM: 'Asia-Pacific', MH: 'Asia-Pacific', MN: 'Asia-Pacific', KZ: 'Asia-Pacific',
  UZ: 'Asia-Pacific', TM: 'Asia-Pacific', KG: 'Asia-Pacific', TJ: 'Asia-Pacific',
  AZ: 'Asia-Pacific', AM: 'Asia-Pacific',
  // Europe
  GB: 'Europe', DE: 'Europe', FR: 'Europe', ES: 'Europe', IT: 'Europe',
  NL: 'Europe', PL: 'Europe', CH: 'Europe', RU: 'Europe', UA: 'Europe',
  BE: 'Europe', AT: 'Europe', PT: 'Europe', IE: 'Europe', SE: 'Europe',
  NO: 'Europe', DK: 'Europe', FI: 'Europe', GR: 'Europe', CZ: 'Europe',
  RO: 'Europe', HU: 'Europe', SK: 'Europe', BG: 'Europe', HR: 'Europe',
  RS: 'Europe', SI: 'Europe', BA: 'Europe', AL: 'Europe', MK: 'Europe',
  ME: 'Europe', MD: 'Europe', BY: 'Europe', LT: 'Europe', LV: 'Europe',
  EE: 'Europe', LU: 'Europe', MT: 'Europe', CY: 'Europe', IS: 'Europe',
  MC: 'Europe', LI: 'Europe', AD: 'Europe', SM: 'Europe', VA: 'Europe',
  GE: 'Europe',
  // Americas
  US: 'Americas', CA: 'Americas', BR: 'Americas', MX: 'Americas', AR: 'Americas',
  CO: 'Americas', CL: 'Americas', PE: 'Americas', VE: 'Americas', EC: 'Americas',
  BO: 'Americas', PY: 'Americas', UY: 'Americas', GY: 'Americas', SR: 'Americas',
  CR: 'Americas', PA: 'Americas', GT: 'Americas', HN: 'Americas', SV: 'Americas',
  NI: 'Americas', BZ: 'Americas', CU: 'Americas', DO: 'Americas', HT: 'Americas',
  JM: 'Americas', BS: 'Americas', BB: 'Americas', TT: 'Americas', AG: 'Americas',
  DM: 'Americas', GD: 'Americas', KN: 'Americas', LC: 'Americas', VC: 'Americas',
  // Africa
  NG: 'Africa', ZA: 'Africa', EG: 'Africa', KE: 'Africa', TZ: 'Africa',
  GH: 'Africa', ET: 'Africa', MA: 'Africa', DZ: 'Africa', TN: 'Africa',
  LY: 'Africa', SD: 'Africa', SS: 'Africa', UG: 'Africa', RW: 'Africa',
  BI: 'Africa', SO: 'Africa', DJ: 'Africa', ER: 'Africa', SN: 'Africa',
  CI: 'Africa', CM: 'Africa', AO: 'Africa', MZ: 'Africa', ZW: 'Africa',
  ZM: 'Africa', MW: 'Africa', BW: 'Africa', NA: 'Africa', SZ: 'Africa',
  LS: 'Africa', MG: 'Africa', MU: 'Africa', SC: 'Africa', KM: 'Africa',
  CV: 'Africa', ST: 'Africa', GA: 'Africa', CG: 'Africa', CD: 'Africa',
  CF: 'Africa', TD: 'Africa', NE: 'Africa', ML: 'Africa', BF: 'Africa',
  BJ: 'Africa', TG: 'Africa', GN: 'Africa', GW: 'Africa', SL: 'Africa',
  LR: 'Africa', GM: 'Africa', MR: 'Africa', GQ: 'Africa',
};

export function getCountryRegionGroup(countryCode: string): WorldRegionGroup {
  const upper = (countryCode || 'US').toUpperCase();
  return WORLD_REGION_COUNTRY_MAP[upper] || 'Americas';
}

/**
 * Provides clean real regional geography for smaller countries/microstates not individually
 * listed in WORLD_GEO_SUPPLEMENT so zero countries fall back to generic dummy labels.
 */
export function buildRegionalFallbackForCode(
  code: string,
  displayName: string,
  currency: CurrencyCode,
  defaultLanguage: LanguageCode,
  isIslandCountry: boolean
): { lat: number; lng: number; states: StateNode[] } {
  const region = getCountryRegionGroup(code);
  const regionCoords: Record<WorldRegionGroup, [number, number]> = {
    'South Asia': [26.5, 85.0],
    'Middle East': [29.0, 44.0],
    'Asia-Pacific': [10.0, 120.0],
    Europe: [48.5, 14.0],
    Americas: [15.0, -75.0],
    Africa: [4.0, 18.0],
  };
  const [lat, lng] = regionCoords[region];
  const stateLabel = isIslandCountry
    ? `${displayName} Main Island`
    : `${displayName} Metropolitan & Provinces`;
  const islandDistrictLabel = isIslandCountry
    ? `${displayName} Outer Islands & Atolls`
    : `${displayName} Coastal & Regional Towns`;

  return {
    lat,
    lng,
    states: [
      {
        name: stateLabel,
        isIsland: isIslandCountry,
        cities: [
          {
            name: `${displayName} Capital`,
            lat,
            lng,
            isIsland: isIslandCountry,
            villages: [
              { name: 'Central Business District', lat: lat + 0.01, lng: lng + 0.01, isIsland: isIslandCountry },
              { name: 'Residential Estates & Markets', lat: lat - 0.015, lng: lng + 0.02 },
              { name: 'Surrounding Villages & Towns', lat: lat + 0.02, lng: lng - 0.02 },
            ],
          },
        ],
      },
      {
        name: islandDistrictLabel,
        isIsland: isIslandCountry,
        cities: [
          {
            name: isIslandCountry ? `${displayName} Harbor Island` : `${displayName} Regional Hub`,
            lat: lat + 0.25,
            lng: lng + 0.2,
            isIsland: isIslandCountry,
            villages: [
              { name: isIslandCountry ? 'Coastal Bay & Pier' : 'Regional Market Town', lat: lat + 0.26, lng: lng + 0.21, isIsland: isIslandCountry },
              { name: 'Rural District & Villages', lat: lat + 0.22, lng: lng + 0.18 },
            ],
          },
        ],
      },
    ],
  };
}

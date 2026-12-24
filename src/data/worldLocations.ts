/**
 * @fileoverview Worldwide country catalog, timezone-to-country auto-detector,
 * and hierarchical State/Province -> City -> Village/Locality datasets.
 */

import type { CurrencyCode, LanguageCode } from '../types/marketplace';
import {
  WORLD_GEO_SUPPLEMENT,
  buildRegionalFallbackForCode,
  expandCompactStates,
  getCountryRegionGroup,
  type WorldRegionGroup,
} from './worldRegionsSupplement';

export type { WorldRegionGroup };
export { getCountryRegionGroup };

export interface VillageNode {
  name: string;
  lat: number;
  lng: number;
  isIsland?: boolean;
}

export interface CityNode {
  name: string;
  lat: number;
  lng: number;
  isIsland?: boolean;
  villages: VillageNode[];
}

export interface StateNode {
  name: string;
  isIsland?: boolean;
  cities: CityNode[];
}

export interface WorldCountry {
  code: string;
  name: string;
  currency: CurrencyCode;
  defaultLanguage: LanguageCode;
  lat: number;
  lng: number;
  states: StateNode[];
}

/**
 * Rich hierarchical administrative directory (States/Provinces -> Cities/Towns -> Villages/Localities)
 * for global markets, paired with full ISO 3166-1 worldwide coverage below.
 */
export const FEATURED_WORLD_COUNTRIES: WorldCountry[] = [
  {
    code: 'PK',
    name: 'Pakistan',
    currency: 'PKR',
    defaultLanguage: 'ur',
    lat: 30.3753,
    lng: 69.3451,
    states: [
      {
        name: 'Punjab',
        cities: [
          {
            name: 'Lahore',
            lat: 31.5204,
            lng: 74.3587,
            villages: [
              { name: 'Model Town', lat: 31.4838, lng: 74.3264 },
              { name: 'DHA Phase 5', lat: 31.4622, lng: 74.4085 },
              { name: 'DHA Phase 6 & 8', lat: 31.4712, lng: 74.4511 },
              { name: 'Gulberg III', lat: 31.5102, lng: 74.3441 },
              { name: 'Johar Town', lat: 31.4697, lng: 74.2728 },
              { name: 'Bahria Town Lahore', lat: 31.3679, lng: 74.1815 },
              { name: 'Wapda Town', lat: 31.4348, lng: 74.2644 },
              { name: 'Iqbal Town', lat: 31.5121, lng: 74.2896 },
              { name: 'Cantt / Cavalry Ground', lat: 31.5008, lng: 74.3692 },
              { name: 'Shahdara Town', lat: 31.6167, lng: 74.2947 },
              { name: 'Raiwind Village', lat: 31.2489, lng: 74.2156 },
              { name: 'Kahna Nau', lat: 31.3688, lng: 74.3631 },
            ],
          },
          {
            name: 'Rawalpindi',
            lat: 33.5651,
            lng: 73.0169,
            villages: [
              { name: 'Saddar', lat: 33.5973, lng: 73.0522 },
              { name: 'Bahria Town Rawalpindi', lat: 33.4958, lng: 73.1128 },
              { name: 'Chaklala Scheme III', lat: 33.5819, lng: 73.0954 },
              { name: 'Satellite Town Rawalpindi', lat: 33.6352, lng: 73.0714 },
              { name: 'Adiala Road', lat: 33.5419, lng: 73.0398 },
              { name: 'Taxila', lat: 33.7463, lng: 72.8397 },
              { name: 'Wah Cantt', lat: 33.7715, lng: 72.7511 },
              { name: 'Gujar Khan', lat: 33.2557, lng: 73.3049 },
              { name: 'Kahuta', lat: 33.5917, lng: 73.3869 },
              { name: 'Kallar Syedan', lat: 33.4128, lng: 73.3772 },
            ],
          },
          {
            name: 'Faisalabad',
            lat: 31.4504,
            lng: 73.135,
            villages: [
              { name: 'Peoples Colony', lat: 31.4094, lng: 73.1051 },
              { name: 'D Ground', lat: 31.4097, lng: 73.1087 },
              { name: 'Madina Town', lat: 31.4222, lng: 73.1167 },
              { name: 'Jaranwala', lat: 31.3342, lng: 73.4194 },
              { name: 'Samundri', lat: 31.0631, lng: 72.9547 },
              { name: 'Chak Jhumra', lat: 31.5681, lng: 73.1831 },
              { name: 'Tandlianwala', lat: 31.0339, lng: 73.1322 },
            ],
          },
          {
            name: 'Multan',
            lat: 30.1575,
            lng: 71.5249,
            villages: [
              { name: 'Multan Cantt', lat: 30.1912, lng: 71.4481 },
              { name: 'DHA Multan', lat: 30.2581, lng: 71.5472 },
              { name: 'Model Town Multan', lat: 30.2191, lng: 71.4718 },
              { name: 'Shah Rukn-e-Alam Colony', lat: 30.1815, lng: 71.4847 },
              { name: 'Shujabad', lat: 29.8806, lng: 71.2939 },
              { name: 'Jalalpur Pirwala', lat: 29.5056, lng: 71.2219 },
            ],
          },
          {
            name: 'Gujranwala',
            lat: 32.1877,
            lng: 74.1945,
            villages: [
              { name: 'Satellite Town', lat: 32.1667, lng: 74.1904 },
              { name: 'Model Town Gujranwala', lat: 32.1768, lng: 74.1846 },
              { name: 'DC Colony / Cantt', lat: 32.2289, lng: 74.1617 },
              { name: 'Wazirabad', lat: 32.4432, lng: 74.12 },
              { name: 'Kamoke', lat: 31.9765, lng: 74.2229 },
              { name: 'Nowshera Virkan', lat: 31.9628, lng: 73.9722 },
            ],
          },
          {
            name: 'Sialkot',
            lat: 32.4945,
            lng: 74.5229,
            villages: [
              { name: 'Sialkot Cantt', lat: 32.5112, lng: 74.5441 },
              { name: 'Model Town Sialkot', lat: 32.4881, lng: 74.5133 },
              { name: 'Sambrial', lat: 32.4783, lng: 74.3536 },
              { name: 'Daska', lat: 32.3242, lng: 74.3504 },
              { name: 'Pasrur', lat: 32.2628, lng: 74.6631 },
            ],
          },
          {
            name: 'Bahawalpur',
            lat: 29.3544,
            lng: 71.6911,
            villages: [
              { name: 'Model Town A', lat: 29.3924, lng: 71.6761 },
              { name: 'Satellite Town Bahawalpur', lat: 29.3812, lng: 71.7114 },
              { name: 'Yazman', lat: 29.1211, lng: 71.7445 },
              { name: 'Ahmadpur East', lat: 29.1431, lng: 71.2617 },
              { name: 'Hasilpur', lat: 29.6967, lng: 72.5536 },
            ],
          },
          {
            name: 'Sargodha',
            lat: 32.074,
            lng: 72.6861,
            villages: [
              { name: 'Satellite Town Sargodha', lat: 32.0672, lng: 72.6889 },
              { name: 'University Road Sargodha', lat: 32.0715, lng: 72.6712 },
              { name: 'Bhalwal', lat: 32.2653, lng: 72.9022 },
              { name: 'Sillanwali', lat: 31.8256, lng: 72.5406 },
              { name: 'Shahpur', lat: 32.2753, lng: 72.4631 },
            ],
          },
          {
            name: 'Gujrat',
            lat: 32.5731,
            lng: 74.1005,
            villages: [
              { name: 'Model Town Gujrat', lat: 32.5764, lng: 74.0842 },
              { name: 'Kharian', lat: 32.811, lng: 73.865 },
              { name: 'Lalamusa', lat: 32.7006, lng: 73.9574 },
              { name: 'Sarai Alamgir', lat: 32.9022, lng: 73.755 },
            ],
          },
          {
            name: 'Sahiwal',
            lat: 30.6682,
            lng: 73.1114,
            villages: [
              { name: 'Farid Town', lat: 30.6634, lng: 73.0954 },
              { name: 'Shadman Town', lat: 30.6741, lng: 73.1204 },
              { name: 'Chichawatni', lat: 30.5333, lng: 72.7 },
              { name: 'Harappa Village', lat: 30.6289, lng: 72.8639 },
            ],
          },
          {
            name: 'Rahim Yar Khan',
            lat: 28.4212,
            lng: 70.2989,
            villages: [
              { name: 'Model Town RYK', lat: 28.4195, lng: 70.3122 },
              { name: 'Sadiqabad', lat: 28.3062, lng: 70.1306 },
              { name: 'Khanpur', lat: 28.6453, lng: 70.6567 },
              { name: 'Liaquatpur', lat: 28.9333, lng: 70.9506 },
            ],
          },
          {
            name: 'Sheikhupura',
            lat: 31.7167,
            lng: 73.985,
            villages: [
              { name: 'Civil Lines Sheikhupura', lat: 31.7131, lng: 73.9794 },
              { name: 'Ferozewala', lat: 31.6531, lng: 74.2611 },
              { name: 'Muridke', lat: 31.8025, lng: 74.255 },
            ],
          },
          {
            name: 'Kasur',
            lat: 31.1179,
            lng: 74.4408,
            villages: [
              { name: 'Kasur City', lat: 31.1167, lng: 74.45 },
              { name: 'Pattoki', lat: 31.0214, lng: 73.8528 },
              { name: 'Chunian', lat: 30.9669, lng: 73.9806 },
              { name: 'Kot Radha Kishan', lat: 31.17, lng: 74.1011 },
            ],
          },
          {
            name: 'Okara',
            lat: 30.809,
            lng: 73.4508,
            villages: [
              { name: 'Okara Cantt', lat: 30.7428, lng: 73.3461 },
              { name: 'Renala Khurd', lat: 30.8781, lng: 73.5975 },
              { name: 'Depalpur', lat: 30.6694, lng: 73.6531 },
            ],
          },
          {
            name: 'Jhelum',
            lat: 32.9425,
            lng: 73.7257,
            villages: [
              { name: 'Jhelum Cantt', lat: 32.9311, lng: 73.7336 },
              { name: 'Citi Housing Jhelum', lat: 32.9681, lng: 73.6714 },
              { name: 'Dina', lat: 33.0289, lng: 73.6003 },
              { name: 'Pind Dadan Khan', lat: 32.5872, lng: 73.0442 },
            ],
          },
          {
            name: 'Chakwal',
            lat: 32.9328,
            lng: 72.863,
            villages: [
              { name: 'Chakwal City', lat: 32.9301, lng: 72.8531 },
              { name: 'Talagang', lat: 32.9278, lng: 72.4158 },
              { name: 'Kallar Kahar', lat: 32.7806, lng: 72.7078 },
              { name: 'Choa Saidan Shah', lat: 32.7192, lng: 72.9869 },
            ],
          },
          {
            name: 'Attock',
            lat: 33.766,
            lng: 72.3609,
            villages: [
              { name: 'Kamra Cantt', lat: 33.8542, lng: 72.4006 },
              { name: 'Hazro', lat: 33.9094, lng: 72.4917 },
              { name: 'Hassan Abdal', lat: 33.8195, lng: 72.689 },
              { name: 'Fateh Jang', lat: 33.5667, lng: 72.6431 },
            ],
          },
          {
            name: 'Murree',
            lat: 33.907,
            lng: 73.3943,
            villages: [
              { name: 'Mall Road Murree', lat: 33.9078, lng: 73.3911 },
              { name: 'Bhurban', lat: 33.9553, lng: 73.4519 },
              { name: 'Patriata Village', lat: 33.8544, lng: 73.4731 },
            ],
          },
          {
            name: 'Dera Ghazi Khan',
            lat: 30.0489,
            lng: 70.6455,
            villages: [
              { name: 'Model Town D.G. Khan', lat: 30.0561, lng: 70.6347 },
              { name: 'Taunsa Sharif', lat: 30.7031, lng: 70.6514 },
              { name: 'Fort Munro', lat: 29.9275, lng: 69.9839 },
            ],
          },
          {
            name: 'Mianwali',
            lat: 32.5839,
            lng: 71.537,
            villages: [
              { name: 'Mianwali City', lat: 32.5831, lng: 71.54 },
              { name: 'Isakhel', lat: 32.6778, lng: 71.2811 },
              { name: 'Piplan', lat: 32.2756, lng: 71.3519 },
            ],
          },
          {
            name: 'Jhang',
            lat: 31.2781,
            lng: 72.3317,
            villages: [
              { name: 'Jhang Saddar', lat: 31.2681, lng: 72.3189 },
              { name: 'Shorkot', lat: 30.8264, lng: 72.0789 },
              { name: 'Ahmadpur Sial', lat: 30.6744, lng: 71.7444 },
            ],
          },
          {
            name: 'Toba Tek Singh',
            lat: 30.9711,
            lng: 72.4828,
            villages: [
              { name: 'Toba Tek Singh City', lat: 30.9719, lng: 72.4833 },
              { name: 'Gojra', lat: 31.1489, lng: 72.6833 },
              { name: 'Kamalia', lat: 30.7278, lng: 72.6461 },
            ],
          },
          {
            name: 'Vehari',
            lat: 30.0452,
            lng: 72.3489,
            villages: [
              { name: 'Vehari City', lat: 30.0442, lng: 72.3531 },
              { name: 'Burewala', lat: 30.1667, lng: 72.65 },
              { name: 'Mailsi', lat: 29.8, lng: 72.1756 },
            ],
          },
          {
            name: 'Khanewal',
            lat: 30.3017,
            lng: 71.9321,
            villages: [
              { name: 'Khanewal City', lat: 30.3025, lng: 71.9319 },
              { name: 'Mian Channu', lat: 30.4397, lng: 72.3561 },
              { name: 'Kabirwala', lat: 30.4056, lng: 71.8639 },
            ],
          },
          {
            name: 'Mandi Bahauddin',
            lat: 32.5862,
            lng: 73.4917,
            villages: [
              { name: 'Mandi Bahauddin City', lat: 32.5861, lng: 73.4912 },
              { name: 'Phalia', lat: 32.4314, lng: 73.5789 },
              { name: 'Malikwal', lat: 32.5508, lng: 73.2131 },
            ],
          },
          {
            name: 'Hafizabad',
            lat: 32.0712,
            lng: 73.6894,
            villages: [
              { name: 'Hafizabad City', lat: 32.071, lng: 73.6885 },
              { name: 'Pindi Bhattian', lat: 31.8975, lng: 73.2731 },
              { name: 'Jalalpur Bhattian', lat: 32.0339, lng: 73.3728 },
              { name: 'Sukhike Mandi', lat: 31.8658, lng: 73.5042 },
            ],
          },
          {
            name: 'Narowal',
            lat: 32.1014,
            lng: 74.873,
            villages: [
              { name: 'Narowal City', lat: 32.1022, lng: 74.8725 },
              { name: 'Shakargarh', lat: 32.2628, lng: 75.16 },
              { name: 'Zafarwal', lat: 32.3444, lng: 74.9006 },
            ],
          },
          {
            name: 'Chiniot',
            lat: 31.72,
            lng: 72.9789,
            villages: [
              { name: 'Chiniot City', lat: 31.7203, lng: 72.9785 },
              { name: 'Lalian', lat: 31.825, lng: 72.8011 },
              { name: 'Bhowana', lat: 31.5681, lng: 72.6461 },
            ],
          },
          {
            name: 'Pakpattan',
            lat: 30.3431,
            lng: 73.3894,
            villages: [
              { name: 'Pakpattan City', lat: 30.3435, lng: 73.3892 },
              { name: 'Arifwala', lat: 30.2906, lng: 73.0656 },
              { name: 'Qaboola', lat: 30.1567, lng: 73.0017 },
              { name: 'Malka Hans', lat: 30.4222, lng: 73.2856 },
            ],
          },
          {
            name: 'Bahawalnagar',
            lat: 29.9987,
            lng: 73.2536,
            villages: [
              { name: 'Bahawalnagar City', lat: 29.9981, lng: 73.2531 },
              { name: 'Chishtian', lat: 29.7958, lng: 72.8578 },
              { name: 'Haroonabad', lat: 29.6108, lng: 73.1389 },
            ],
          },
          {
            name: 'Muzaffargarh',
            lat: 30.0703,
            lng: 71.1933,
            villages: [
              { name: 'Muzaffargarh City', lat: 30.0705, lng: 71.193 },
              { name: 'Kot Addu', lat: 30.4694, lng: 70.9669 },
              { name: 'Alipur', lat: 29.3844, lng: 70.9114 },
            ],
          },
          {
            name: 'Layyah',
            lat: 30.9613,
            lng: 70.939,
            villages: [
              { name: 'Layyah City', lat: 30.961, lng: 70.94 },
              { name: 'Karor Lal Esan', lat: 31.2256, lng: 70.9508 },
              { name: 'Chobara', lat: 30.9167, lng: 71.5167 },
            ],
          },
          {
            name: 'Khushab',
            lat: 32.2967,
            lng: 72.3525,
            villages: [
              { name: 'Jauharabad', lat: 32.2906, lng: 72.2817 },
              { name: 'Noorpur Thal', lat: 31.9761, lng: 71.9089 },
              { name: 'Khushab City', lat: 32.2967, lng: 72.3525 },
              { name: 'Quaidabad', lat: 32.3017, lng: 71.8839 },
            ],
          },
          {
            name: 'Bhakkar',
            lat: 31.6253,
            lng: 71.0657,
            villages: [
              { name: 'Bhakkar City', lat: 31.625, lng: 71.066 },
              { name: 'Kallurkot', lat: 32.1558, lng: 71.2614 },
              { name: 'Darya Khan', lat: 31.7897, lng: 71.1011 },
            ],
          },
          {
            name: 'Nankana Sahib',
            lat: 31.4475,
            lng: 73.7065,
            villages: [
              { name: 'Nankana City', lat: 31.447, lng: 73.706 },
              { name: 'Sangla Hill', lat: 31.7167, lng: 73.3833 },
              { name: 'Shahkot', lat: 31.5764, lng: 73.4803 },
            ],
          },
          {
            name: 'Lodhran',
            lat: 29.5405,
            lng: 71.6336,
            villages: [
              { name: 'Lodhran City', lat: 29.5401, lng: 71.6331 },
              { name: 'Dunyapur', lat: 29.8, lng: 71.72 },
              { name: 'Kahror Pacca', lat: 29.6244, lng: 71.9156 },
            ],
          },
          {
            name: 'Rajanpur',
            lat: 29.1035,
            lng: 70.3297,
            villages: [
              { name: 'Rajanpur City', lat: 29.103, lng: 70.33 },
              { name: 'Jampur', lat: 29.6422, lng: 70.5956 },
              { name: 'Rojhan', lat: 28.6869, lng: 69.9531 },
            ],
          },
        ],
      },
      {
        name: 'Sindh',
        cities: [
          {
            name: 'Karachi',
            lat: 24.8607,
            lng: 67.0011,
            villages: [
              { name: 'Clifton Block 5', lat: 24.8138, lng: 67.0299 },
              { name: 'DHA Phase 6 & 8 Karachi', lat: 24.7937, lng: 67.0644 },
              { name: 'Gulshan-e-Iqbal', lat: 24.92, lng: 67.0928 },
              { name: 'Gulistan-e-Johar', lat: 24.9182, lng: 67.1315 },
              { name: 'North Nazimabad', lat: 24.9403, lng: 67.0398 },
              { name: 'PECHS & Tariq Road', lat: 24.8712, lng: 67.0598 },
              { name: 'Saddar Town', lat: 24.8559, lng: 67.0273 },
              { name: 'Bahria Town Karachi', lat: 25.0085, lng: 67.3188 },
              { name: 'Korangi & Landhi', lat: 24.8351, lng: 67.1419 },
              { name: 'Malir Cantt', lat: 24.9407, lng: 67.2069 },
              { name: 'Gadap Village', lat: 25.0419, lng: 67.2244 },
              { name: 'Manora Island', lat: 24.7958, lng: 66.9746, isIsland: true },
              { name: 'Baba & Bhit Islands', lat: 24.8195, lng: 66.9712, isIsland: true },
              { name: 'Bundle Island (Bhandar)', lat: 24.7501, lng: 67.1255, isIsland: true },
              { name: 'Churna Island', lat: 24.8961, lng: 66.6056, isIsland: true },
            ],
          },
          {
            name: 'Hyderabad',
            lat: 25.396,
            lng: 68.3578,
            villages: [
              { name: 'Latifabad', lat: 25.3652, lng: 68.3489 },
              { name: 'Qasimabad', lat: 25.3917, lng: 68.3292 },
              { name: 'Auto Bhan Road', lat: 25.3772, lng: 68.3381 },
              { name: 'Tando Jam', lat: 25.4281, lng: 68.5292 },
              { name: 'Matiari', lat: 25.5971, lng: 68.4467 },
            ],
          },
          {
            name: 'Sukkur',
            lat: 27.7052,
            lng: 68.8574,
            villages: [
              { name: 'Military Road', lat: 27.7131, lng: 68.8482 },
              { name: 'Rohri', lat: 27.6921, lng: 68.895 },
              { name: 'Pano Akil', lat: 27.8562, lng: 69.1112 },
            ],
          },
          {
            name: 'Larkana',
            lat: 27.559,
            lng: 68.212,
            villages: [
              { name: 'Civil Lines Larkana', lat: 27.5608, lng: 68.2111 },
              { name: 'Ratodero', lat: 27.8022, lng: 68.289 },
              { name: 'Dokri', lat: 27.3741, lng: 68.0972 },
            ],
          },
          {
            name: 'Mirpurkhas',
            lat: 25.5276,
            lng: 69.0159,
            villages: [
              { name: 'Satellite Town Mirpurkhas', lat: 25.525, lng: 69.012 },
              { name: 'Digri', lat: 25.1566, lng: 69.1109 },
              { name: 'Kot Ghulam Muhammad', lat: 25.2975, lng: 69.2594 },
            ],
          },
          {
            name: 'Nawabshah',
            lat: 26.2442,
            lng: 68.41,
            villages: [
              { name: 'Civil Lines Nawabshah', lat: 26.2483, lng: 68.4095 },
              { name: 'Sakrand', lat: 26.1384, lng: 68.2736 },
              { name: 'Kazi Ahmed', lat: 26.3067, lng: 68.1056 },
            ],
          },
          {
            name: 'Thatta',
            lat: 24.7461,
            lng: 67.9243,
            villages: [
              { name: 'Makli Town', lat: 24.7478, lng: 67.8994 },
              { name: 'Gharo', lat: 24.7406, lng: 67.5794 },
              { name: 'Sujawal', lat: 24.6039, lng: 68.0711 },
            ],
          },
          {
            name: 'Badin',
            lat: 24.656,
            lng: 68.837,
            villages: [
              { name: 'Badin City', lat: 24.6558, lng: 68.8383 },
              { name: 'Matli', lat: 25.0431, lng: 68.6558 },
              { name: 'Tando Bago', lat: 24.7897, lng: 68.9669 },
            ],
          },
          {
            name: 'Jacobabad',
            lat: 28.2819,
            lng: 68.4376,
            villages: [
              { name: 'Jacobabad City', lat: 28.282, lng: 68.438 },
              { name: 'Thul', lat: 28.2414, lng: 68.7753 },
              { name: 'Kandhkot', lat: 28.2458, lng: 69.1819 },
            ],
          },
          {
            name: 'Shikarpur',
            lat: 27.9571,
            lng: 68.6379,
            villages: [
              { name: 'Shikarpur City', lat: 27.957, lng: 68.638 },
              { name: 'Lakhi Ghulam Shah', lat: 27.8667, lng: 68.7 },
              { name: 'Garhi Yasin', lat: 27.9061, lng: 68.5131 },
            ],
          },
          {
            name: 'Khairpur',
            lat: 27.5295,
            lng: 68.7592,
            villages: [
              { name: 'Khairpur City', lat: 27.529, lng: 68.76 },
              { name: 'Ranipur', lat: 27.2872, lng: 68.5061 },
              { name: 'Gambat', lat: 27.3514, lng: 68.5214 },
            ],
          },
          {
            name: 'Dadu',
            lat: 26.7319,
            lng: 67.775,
            villages: [
              { name: 'Dadu City', lat: 26.732, lng: 67.775 },
              { name: 'Mehar', lat: 27.1811, lng: 67.8206 },
              { name: 'Sehwan Sharif', lat: 26.4256, lng: 67.8614 },
            ],
          },
          {
            name: 'Ghotki',
            lat: 28.006,
            lng: 69.3161,
            villages: [
              { name: 'Mirpur Mathelo', lat: 28.0211, lng: 69.5489 },
              { name: 'Daharki', lat: 28.0469, lng: 69.6714 },
              { name: 'Ubauro', lat: 28.1656, lng: 69.7314 },
            ],
          },
          {
            name: 'Sanghar',
            lat: 26.0466,
            lng: 68.9481,
            villages: [
              { name: 'Sanghar City', lat: 26.046, lng: 68.948 },
              { name: 'Shahdadpur', lat: 25.9253, lng: 68.6228 },
              { name: 'Tando Adam', lat: 25.7681, lng: 68.6619 },
            ],
          },
          {
            name: 'Umerkot',
            lat: 25.3616,
            lng: 69.7362,
            villages: [
              { name: 'Umerkot City', lat: 25.361, lng: 69.736 },
              { name: 'Kunri', lat: 25.1786, lng: 69.5694 },
              { name: 'Samaro', lat: 25.2814, lng: 69.3964 },
            ],
          },
          {
            name: 'Tharparkar (Mithi)',
            lat: 24.74,
            lng: 69.806,
            villages: [
              { name: 'Mithi Town', lat: 24.7372, lng: 69.7972 },
              { name: 'Islamkot', lat: 24.6994, lng: 70.1775 },
              { name: 'Nagarparkar', lat: 24.3572, lng: 70.7556 },
            ],
          },
          {
            name: 'Jamshoro',
            lat: 25.4292,
            lng: 68.2683,
            villages: [
              { name: 'Kotri', lat: 25.3658, lng: 68.3083 },
              { name: 'Nooriabad', lat: 25.1342, lng: 67.8569 },
              { name: 'Jamshoro Colony', lat: 25.4306, lng: 68.2689 },
              { name: 'Sehwan Sharif', lat: 26.4258, lng: 67.8619 },
            ],
          },
        ],
      },
      {
        name: 'Khyber Pakhtunkhwa',
        cities: [
          {
            name: 'Peshawar',
            lat: 34.0151,
            lng: 71.5249,
            villages: [
              { name: 'Hayatabad', lat: 33.9721, lng: 71.4488 },
              { name: 'University Town', lat: 33.9985, lng: 71.4919 },
              { name: 'DHA Peshawar', lat: 34.0342, lng: 71.4256 },
              { name: 'Saddar Peshawar', lat: 34.0005, lng: 71.543 },
              { name: 'Warsak Village', lat: 34.1494, lng: 71.4044 },
              { name: 'Chamkani', lat: 33.9978, lng: 71.6353 },
            ],
          },
          {
            name: 'Abbottabad',
            lat: 34.1688,
            lng: 73.2215,
            villages: [
              { name: 'Mandian', lat: 34.1897, lng: 73.2314 },
              { name: 'Jinnahabad', lat: 34.1981, lng: 73.2412 },
              { name: 'Havelian', lat: 34.0547, lng: 73.1558 },
              { name: 'Nathiagali', lat: 34.0728, lng: 73.3812 },
              { name: 'Bara Gali', lat: 34.1011, lng: 73.3472 },
            ],
          },
          {
            name: 'Swat',
            lat: 35.2227,
            lng: 72.4258,
            villages: [
              { name: 'Mingora', lat: 34.7717, lng: 72.36 },
              { name: 'Saidu Sharif', lat: 34.7495, lng: 72.3571 },
              { name: 'Matta', lat: 34.9317, lng: 72.4167 },
              { name: 'Malam Jabba', lat: 34.7999, lng: 72.5724 },
              { name: 'Kalam Valley', lat: 35.4898, lng: 72.5877 },
            ],
          },
          {
            name: 'Mardan',
            lat: 34.1986,
            lng: 72.0404,
            villages: [
              { name: 'Sheikh Maltoon Town', lat: 34.1722, lng: 72.0258 },
              { name: 'Takht Bhai', lat: 34.2825, lng: 71.9394 },
              { name: 'Katlang', lat: 34.3611, lng: 72.075 },
            ],
          },
          {
            name: 'Mansehra',
            lat: 34.3313,
            lng: 73.198,
            villages: [
              { name: 'Ghazikot Township', lat: 34.3241, lng: 73.1922 },
              { name: 'Shinkiari', lat: 34.4744, lng: 73.2711 },
              { name: 'Balakot', lat: 34.5478, lng: 73.3531 },
              { name: 'Oghi', lat: 34.5022, lng: 73.0125 },
            ],
          },
          {
            name: 'Dera Ismail Khan',
            lat: 31.8626,
            lng: 70.9019,
            villages: [
              { name: 'Cantt D.I. Khan', lat: 31.8328, lng: 70.9012 },
              { name: 'Paharpur', lat: 32.1036, lng: 70.9711 },
              { name: 'Kulachi', lat: 31.9297, lng: 70.4594 },
            ],
          },
          {
            name: 'Kohat',
            lat: 33.5889,
            lng: 71.4429,
            villages: [
              { name: 'KDA Kohat', lat: 33.5912, lng: 71.4711 },
              { name: 'Kohat Cantt', lat: 33.5719, lng: 71.4461 },
              { name: 'Lachi', lat: 33.3831, lng: 71.3372 },
            ],
          },
          {
            name: 'Nowshera',
            lat: 34.0153,
            lng: 71.9747,
            villages: [
              { name: 'Nowshera Cantt', lat: 34.0061, lng: 71.9944 },
              { name: 'Pabbi', lat: 34.0094, lng: 71.7972 },
              { name: 'Jehangira', lat: 33.9681, lng: 72.2167 },
            ],
          },
          {
            name: 'Charsadda',
            lat: 34.1482,
            lng: 71.7406,
            villages: [
              { name: 'Charsadda City', lat: 34.148, lng: 71.74 },
              { name: 'Tangi', lat: 34.3008, lng: 71.6531 },
              { name: 'Shabqadar', lat: 34.2161, lng: 71.5631 },
            ],
          },
          {
            name: 'Swabi',
            lat: 34.1202,
            lng: 72.4698,
            villages: [
              { name: 'Swabi Town', lat: 34.12, lng: 72.47 },
              { name: 'Topi', lat: 34.0706, lng: 72.6231 },
              { name: 'Lahor (Swabi)', lat: 34.0489, lng: 72.3656 },
            ],
          },
          {
            name: 'Haripur',
            lat: 33.9942,
            lng: 72.9333,
            villages: [
              { name: 'TIP Colony / City', lat: 33.9912, lng: 72.9344 },
              { name: 'Khalabat Township', lat: 34.0419, lng: 72.8856 },
              { name: 'Khanpur Village', lat: 33.8167, lng: 72.9333 },
            ],
          },
          {
            name: 'Bannu',
            lat: 32.9889,
            lng: 70.6056,
            villages: [
              { name: 'Bannu Township', lat: 32.9861, lng: 70.625 },
              { name: 'Domel', lat: 32.95, lng: 70.5167 },
              { name: 'Bannu City Bazaar', lat: 32.9889, lng: 70.6056 },
              { name: 'Mandan', lat: 33.0156, lng: 70.5944 },
            ],
          },
          {
            name: 'Chitral',
            lat: 35.8518,
            lng: 71.7864,
            villages: [
              { name: 'Chitral Bazaar', lat: 35.8511, lng: 71.7869 },
              { name: 'Kalash / Bamburet', lat: 35.7, lng: 71.6667 },
              { name: 'Mastuj', lat: 36.2833, lng: 72.5167 },
            ],
          },
          {
            name: 'Dir (Timergara & Upper)',
            lat: 34.8278,
            lng: 71.8419,
            villages: [
              { name: 'Timergara', lat: 34.8278, lng: 71.8419 },
              { name: 'Chakdara', lat: 34.6556, lng: 72.0278 },
              { name: 'Upper Dir Town', lat: 35.2069, lng: 71.8764 },
            ],
          },
          {
            name: 'Buner & Malakand',
            lat: 34.5031,
            lng: 72.4828,
            villages: [
              { name: 'Daggar (Buner)', lat: 34.5108, lng: 72.4828 },
              { name: 'Batkhela', lat: 34.6167, lng: 71.9711 },
              { name: 'Dargai', lat: 34.5042, lng: 71.8986 },
            ],
          },
          {
            name: 'Karak & Lakki Marwat',
            lat: 33.1167,
            lng: 71.0933,
            villages: [
              { name: 'Karak City', lat: 33.116, lng: 71.093 },
              { name: 'Lakki Marwat', lat: 32.6078, lng: 70.9114 },
              { name: 'Serai Naurang', lat: 32.8256, lng: 70.7814 },
            ],
          },
        ],
      },
      {
        name: 'Balochistan',
        cities: [
          {
            name: 'Quetta',
            lat: 30.1798,
            lng: 66.975,
            villages: [
              { name: 'Jinnah Town', lat: 30.1945, lng: 66.9885 },
              { name: 'Model Town Quetta', lat: 30.1967, lng: 67.0014 },
              { name: 'Satellite Town Quetta', lat: 30.1714, lng: 67.0294 },
              { name: 'Shahbaz Town', lat: 30.2056, lng: 66.9681 },
              { name: 'Hanna Urak Valley', lat: 30.2644, lng: 67.1511 },
              { name: 'Kuchlak', lat: 30.3269, lng: 66.9531 },
            ],
          },
          {
            name: 'Gwadar',
            lat: 25.1264,
            lng: 62.3225,
            villages: [
              { name: 'Marine Drive', lat: 25.1216, lng: 62.3256 },
              { name: 'Sangar Housing', lat: 25.1338, lng: 62.3397 },
              { name: 'Jiwani', lat: 25.0489, lng: 61.7458 },
              { name: 'Pasni', lat: 25.2631, lng: 63.4711 },
              { name: 'Astola Island', lat: 25.1228, lng: 63.8481, isIsland: true },
            ],
          },
          {
            name: 'Turbat',
            lat: 26.0028,
            lng: 63.044,
            villages: [
              { name: 'Turbat Bazaar', lat: 26.0031, lng: 63.0451 },
              { name: 'Tump Village', lat: 26.0917, lng: 62.3458 },
              { name: 'Buleda', lat: 26.25, lng: 62.95 },
            ],
          },
          {
            name: 'Khuzdar',
            lat: 27.8165,
            lng: 66.6177,
            villages: [
              { name: 'Civil Lines Khuzdar', lat: 27.8012, lng: 66.6144 },
              { name: 'Wadh', lat: 27.3456, lng: 66.3711 },
              { name: 'Khuzdar Bazaar', lat: 27.8165, lng: 66.6177 },
              { name: 'Zehri', lat: 28.0278, lng: 66.8542 },
            ],
          },
          {
            name: 'Hub',
            lat: 25.0528,
            lng: 66.8906,
            villages: [
              { name: 'Hub Chowki', lat: 25.0211, lng: 66.8902 },
              { name: 'Gadani Beach Village', lat: 25.1186, lng: 66.7278 },
              { name: 'Uthal', lat: 25.8072, lng: 66.6219 },
            ],
          },
          {
            name: 'Chaman',
            lat: 30.921,
            lng: 66.4597,
            villages: [
              { name: 'Chaman City', lat: 30.921, lng: 66.459 },
              { name: 'Qila Abdullah', lat: 30.7281, lng: 66.6611 },
              { name: 'Gulistan', lat: 30.6058, lng: 66.5881 },
              { name: 'Boghra Road', lat: 30.928, lng: 66.447 },
            ],
          },
          {
            name: 'Sibi',
            lat: 29.543,
            lng: 67.8773,
            villages: [
              { name: 'Sibi Town', lat: 29.543, lng: 67.877 },
              { name: 'Dhadar', lat: 29.4747, lng: 67.6514 },
              { name: 'Harnai', lat: 30.1008, lng: 67.9378 },
              { name: 'Bhag', lat: 29.0419, lng: 67.8239 },
            ],
          },
          {
            name: 'Zhob & Loralai',
            lat: 31.3417,
            lng: 69.4486,
            villages: [
              { name: 'Zhob Cantt', lat: 31.341, lng: 69.449 },
              { name: 'Loralai City', lat: 30.3705, lng: 68.5979 },
              { name: 'Qila Saifullah', lat: 30.7008, lng: 68.3597 },
              { name: 'Duki', lat: 30.1539, lng: 68.5736 },
            ],
          },
          {
            name: 'Dera Murad Jamali',
            lat: 28.5466,
            lng: 68.2231,
            villages: [
              { name: 'D.M. Jamali Town', lat: 28.546, lng: 68.223 },
              { name: 'Usta Muhammad', lat: 28.1794, lng: 68.0444 },
              { name: 'Jhatpat', lat: 28.4317, lng: 68.3611 },
              { name: 'Sohbatpur', lat: 28.52, lng: 68.54 },
            ],
          },
          {
            name: 'Pishin & Ziarat',
            lat: 30.5833,
            lng: 67.0,
            villages: [
              { name: 'Pishin Town', lat: 30.583, lng: 67.0 },
              { name: 'Ziarat Valley', lat: 30.3822, lng: 67.7256 },
              { name: 'Saranan', lat: 30.5586, lng: 66.9122 },
              { name: 'Yaru', lat: 30.4539, lng: 66.9686 },
            ],
          },
          {
            name: 'Kalat & Mastung',
            lat: 29.0266,
            lng: 66.5936,
            villages: [
              { name: 'Kalat Town', lat: 29.026, lng: 66.593 },
              { name: 'Mastung', lat: 29.7997, lng: 66.8453 },
              { name: 'Surab', lat: 28.4914, lng: 66.2583 },
              { name: 'Dasht', lat: 29.9394, lng: 66.9061 },
            ],
          },
          {
            name: 'Panjgur',
            lat: 26.9719,
            lng: 64.0944,
            villages: [
              { name: 'Chitkan Bazaar', lat: 26.971, lng: 64.095 },
              { name: 'Paroom', lat: 26.5, lng: 63.9 },
              { name: 'Tasp', lat: 26.9889, lng: 64.1119 },
              { name: 'Gichk', lat: 26.7833, lng: 64.2833 },
            ],
          },
        ],
      },
      {
        name: 'Islamabad Capital Territory',
        cities: [
          {
            name: 'Islamabad',
            lat: 33.6844,
            lng: 73.0479,
            villages: [
              { name: 'Sector F-6 Markaz', lat: 33.7294, lng: 73.0749 },
              { name: 'Sector F-7 Jinnah Super', lat: 33.7205, lng: 73.0558 },
              { name: 'Sector F-10 Markaz', lat: 33.6946, lng: 73.0124 },
              { name: 'Sector F-11 Markaz', lat: 33.6845, lng: 72.9896 },
              { name: 'Sector E-11', lat: 33.7024, lng: 72.9765 },
              { name: 'Sector G-9 & G-10', lat: 33.6881, lng: 73.0308 },
              { name: 'Sector G-11 & G-13', lat: 33.6687, lng: 72.9968 },
              { name: 'Sector I-8 & I-10', lat: 33.6667, lng: 73.0731 },
              { name: 'DHA Islamabad', lat: 33.5326, lng: 73.1558 },
              { name: 'Bahria Enclave', lat: 33.6929, lng: 73.2266 },
              { name: 'Bani Gala', lat: 33.7136, lng: 73.1589 },
              { name: 'Chak Shahzad', lat: 33.6716, lng: 73.1497 },
              { name: 'Bhara Kahu', lat: 33.7392, lng: 73.1753 },
              { name: 'Tarnol & D-17', lat: 33.6497, lng: 72.9094 },
              { name: 'Saidpur Village', lat: 33.7429, lng: 73.0686 },
              { name: 'Rawat & Sihala', lat: 33.5019, lng: 73.2044 },
            ],
          },
        ],
      },
      {
        name: 'Gilgit-Baltistan',
        cities: [
          {
            name: 'Gilgit',
            lat: 35.9208,
            lng: 74.308,
            villages: [
              { name: 'Jutial', lat: 35.9022, lng: 74.3311 },
              { name: 'Danyore', lat: 35.9203, lng: 74.3844 },
              { name: 'Nomal Village', lat: 36.0772, lng: 74.2817 },
              { name: 'Juglot', lat: 35.6917, lng: 74.6181 },
            ],
          },
          {
            name: 'Skardu',
            lat: 35.2971,
            lng: 75.6333,
            villages: [
              { name: 'Skardu Bazaar', lat: 35.2952, lng: 75.6338 },
              { name: 'Shigar Valley', lat: 35.4253, lng: 75.7444 },
              { name: 'Khaplu (Ghanche)', lat: 35.1611, lng: 76.3369 },
              { name: 'Kharmang', lat: 34.9389, lng: 76.2211 },
            ],
          },
          {
            name: 'Hunza & Nagar',
            lat: 36.3167,
            lng: 74.65,
            villages: [
              { name: 'Karimabad', lat: 36.3264, lng: 74.6642 },
              { name: 'Aliabad', lat: 36.3069, lng: 74.6181 },
              { name: 'Gulmit Village', lat: 36.3867, lng: 74.8722 },
              { name: 'Nagar Khas', lat: 36.2719, lng: 74.7367 },
            ],
          },
          {
            name: 'Chilas (Diamer)',
            lat: 35.4206,
            lng: 74.0967,
            villages: [
              { name: 'Chilas Bazaar', lat: 35.42, lng: 74.097 },
              { name: 'Fairy Meadows / Raikot', lat: 35.3886, lng: 74.5789 },
              { name: 'Babusar Top Road', lat: 35.1469, lng: 74.0472 },
              { name: 'Darel Valley', lat: 35.6167, lng: 73.7167 },
            ],
          },
          {
            name: 'Ghizer & Astore',
            lat: 36.1764,
            lng: 73.7658,
            villages: [
              { name: 'Gahkuch (Ghizer)', lat: 36.1764, lng: 73.7658 },
              { name: 'Astore Valley', lat: 35.3667, lng: 74.85 },
              { name: 'Phander Valley', lat: 36.1753, lng: 72.9422 },
              { name: 'Rama Meadows', lat: 35.3522, lng: 74.8125 },
            ],
          },
        ],
      },
      {
        name: 'Azad Jammu & Kashmir',
        cities: [
          {
            name: 'Muzaffarabad',
            lat: 34.37,
            lng: 73.4711,
            villages: [
              { name: 'Chattar Kalas', lat: 34.2367, lng: 73.4894 },
              { name: 'Chehla Bandi', lat: 34.3878, lng: 73.4719 },
              { name: 'Garhi Dupatta', lat: 34.2256, lng: 73.6192 },
              { name: 'Neelum / Athmuqam', lat: 34.5881, lng: 73.9114 },
            ],
          },
          {
            name: 'Mirpur',
            lat: 33.1484,
            lng: 73.7518,
            villages: [
              { name: 'Sector F-1 Mirpur', lat: 33.1444, lng: 73.7481 },
              { name: 'Dadyal', lat: 33.3469, lng: 73.6939 },
              { name: 'Chakswari', lat: 33.2572, lng: 73.7775 },
              { name: 'Islamgarh', lat: 33.1889, lng: 73.8356 },
            ],
          },
          {
            name: 'Rawalakot',
            lat: 33.8578,
            lng: 73.7604,
            villages: [
              { name: 'Rawalakot Town', lat: 33.8589, lng: 73.7586 },
              { name: 'Banjosa Village', lat: 33.8106, lng: 73.8161 },
              { name: 'Hajira', lat: 33.7711, lng: 73.8961 },
            ],
          },
          {
            name: 'Kotli',
            lat: 33.5156,
            lng: 73.9019,
            villages: [
              { name: 'Kotli City', lat: 33.516, lng: 73.902 },
              { name: 'Khuiratta', lat: 33.3631, lng: 74.0314 },
              { name: 'Sehnsa', lat: 33.4956, lng: 73.7733 },
            ],
          },
          {
            name: 'Bhimber & Bagh',
            lat: 32.9747,
            lng: 74.0792,
            villages: [
              { name: 'Bhimber City', lat: 32.975, lng: 74.079 },
              { name: 'Bagh Town', lat: 33.9803, lng: 73.7747 },
              { name: 'Barnala', lat: 32.8936, lng: 74.2772 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'IN',
    name: 'India',
    currency: 'INR',
    defaultLanguage: 'hi',
    lat: 20.5937,
    lng: 78.9629,
    states: [
      {
        name: 'Maharashtra',
        cities: [
          {
            name: 'Mumbai',
            lat: 19.076,
            lng: 72.8777,
            villages: [
              { name: 'Bandra West', lat: 19.0596, lng: 72.8295 },
              { name: 'Andheri East', lat: 19.1136, lng: 72.8697 },
              { name: 'Powai', lat: 19.1176, lng: 72.906 },
              { name: 'Gorai Village', lat: 19.242, lng: 72.7858 },
              { name: 'Madh Island', lat: 19.1322, lng: 72.7947, isIsland: true },
              { name: 'Elephanta Island', lat: 18.9633, lng: 72.9315, isIsland: true },
            ],
          },
          {
            name: 'Pune',
            lat: 18.5204,
            lng: 73.8567,
            villages: [
              { name: 'Kothrud', lat: 18.5074, lng: 73.8077 },
              { name: 'Hinjewadi', lat: 18.5913, lng: 73.7389 },
              { name: 'Mulshi Village', lat: 18.5008, lng: 73.5133 },
            ],
          },
          {
            name: 'Nagpur',
            lat: 21.1458,
            lng: 79.0882,
            villages: [
              { name: 'Dharampeth', lat: 21.1397, lng: 79.0604 },
              { name: 'Kamptee', lat: 21.2244, lng: 79.1931 },
            ],
          },
        ],
      },
      {
        name: 'Karnataka',
        cities: [
          {
            name: 'Bengaluru',
            lat: 12.9716,
            lng: 77.5946,
            villages: [
              { name: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
              { name: 'Whitefield', lat: 12.9698, lng: 77.75 },
              { name: 'Devanahalli', lat: 13.2473, lng: 77.7131 },
            ],
          },
          {
            name: 'Mysuru',
            lat: 12.2958,
            lng: 76.6394,
            villages: [
              { name: 'Gokulam', lat: 12.3266, lng: 76.6258 },
              { name: 'Nanjangud', lat: 12.1194, lng: 76.6821 },
            ],
          },
        ],
      },
      {
        name: 'Delhi NCR',
        cities: [
          {
            name: 'New Delhi',
            lat: 28.6139,
            lng: 77.209,
            villages: [
              { name: 'Hauz Khas Village', lat: 28.5535, lng: 77.1942 },
              { name: 'Dwarka Sector 12', lat: 28.5921, lng: 77.046 },
              { name: 'Mehrauli', lat: 28.5245, lng: 77.1855 },
            ],
          },
        ],
      },
      {
        name: 'Uttar Pradesh',
        cities: [
          {
            name: 'Lucknow',
            lat: 26.8467,
            lng: 80.9462,
            villages: [
              { name: 'Gomti Nagar', lat: 26.8496, lng: 81.0017 },
              { name: 'Chinhat', lat: 26.8819, lng: 81.0442 },
              { name: 'Kakori', lat: 26.876, lng: 80.7931 },
            ],
          },
          {
            name: 'Noida',
            lat: 28.5355,
            lng: 77.391,
            villages: [
              { name: 'Sector 18', lat: 28.5708, lng: 77.3261 },
              { name: 'Dadri Village', lat: 28.5522, lng: 77.5542 },
            ],
          },
        ],
      },
      {
        name: 'Tamil Nadu',
        cities: [
          {
            name: 'Chennai',
            lat: 13.0827,
            lng: 80.2707,
            villages: [
              { name: 'Adyar', lat: 13.0012, lng: 80.2565 },
              { name: 'Anna Nagar', lat: 13.085, lng: 80.2101 },
              { name: 'Mahabalipuram', lat: 12.6269, lng: 80.1927 },
            ],
          },
          {
            name: 'Coimbatore',
            lat: 11.0168,
            lng: 76.9558,
            villages: [
              { name: 'RS Puram', lat: 11.0085, lng: 76.9511 },
              { name: 'Pollachi', lat: 10.6588, lng: 77.0087 },
            ],
          },
        ],
      },
      {
        name: 'Gujarat',
        cities: [
          {
            name: 'Ahmedabad',
            lat: 23.0225,
            lng: 72.5714,
            villages: [
              { name: 'Satellite', lat: 23.0303, lng: 72.5178 },
              { name: 'Sanand Village', lat: 22.9917, lng: 72.3814 },
            ],
          },
          {
            name: 'Surat',
            lat: 21.1702,
            lng: 72.8311,
            villages: [
              { name: 'Vesu', lat: 21.1418, lng: 72.7709 },
              { name: 'Bardoli', lat: 21.1249, lng: 73.1127 },
            ],
          },
        ],
      },
      {
        name: 'Telangana',
        cities: [
          {
            name: 'Hyderabad',
            lat: 17.385,
            lng: 78.4867,
            villages: [
              { name: 'Banjara Hills', lat: 17.4156, lng: 78.4347 },
              { name: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
              { name: 'Shamirpet Village', lat: 17.5961, lng: 78.5739 },
            ],
          },
        ],
      },
      {
        name: 'West Bengal',
        cities: [
          {
            name: 'Kolkata',
            lat: 22.5726,
            lng: 88.3639,
            villages: [
              { name: 'Salt Lake City', lat: 22.5867, lng: 88.4172 },
              { name: 'Ballygunge', lat: 22.528, lng: 88.3659 },
              { name: 'Baruipur', lat: 22.3597, lng: 88.4319 },
            ],
          },
        ],
      },
      {
        name: 'Andaman & Nicobar Islands',
        isIsland: true,
        cities: [
          {
            name: 'Port Blair',
            lat: 11.6234,
            lng: 92.7265,
            isIsland: true,
            villages: [
              { name: 'Havelock Island (Swaraj Dweep)', lat: 11.9761, lng: 92.9876, isIsland: true },
              { name: 'Neil Island (Shaheed Dweep)', lat: 11.8326, lng: 93.0472, isIsland: true },
              { name: 'Little Andaman Island', lat: 10.7449, lng: 92.4954, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Lakshadweep Islands',
        isIsland: true,
        cities: [
          {
            name: 'Kavaratti Island',
            lat: 10.5669,
            lng: 72.642,
            isIsland: true,
            villages: [
              { name: 'Kavaratti Island', lat: 10.5669, lng: 72.642, isIsland: true },
              { name: 'Agatti Island', lat: 10.8562, lng: 72.1942, isIsland: true },
              { name: 'Minicoy Island', lat: 8.2833, lng: 73.05, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'SA',
    name: 'Saudi Arabia',
    currency: 'SAR',
    defaultLanguage: 'ar',
    lat: 23.8859,
    lng: 45.0792,
    states: [
      {
        name: 'Riyadh Province',
        cities: [
          {
            name: 'Riyadh',
            lat: 24.7136,
            lng: 46.6753,
            villages: [
              { name: 'Al Olaya', lat: 24.6947, lng: 46.6852 },
              { name: 'Al Malqa', lat: 24.7989, lng: 46.615 },
              { name: 'Diriyah', lat: 24.7343, lng: 46.5725 },
              { name: 'Al Kharj', lat: 24.1556, lng: 47.3119 },
            ],
          },
        ],
      },
      {
        name: 'Makkah Province',
        cities: [
          {
            name: 'Jeddah',
            lat: 21.4858,
            lng: 39.1925,
            villages: [
              { name: 'Al Rawdah', lat: 21.5612, lng: 39.1528 },
              { name: 'Al Hamra', lat: 21.5222, lng: 39.1672 },
              { name: 'Thuwal Village', lat: 22.2839, lng: 39.1053 },
            ],
          },
          {
            name: 'Makkah',
            lat: 21.3891,
            lng: 39.8579,
            villages: [
              { name: 'Al Aziziyah', lat: 21.4047, lng: 39.8692 },
              { name: 'Al Shawqiyah', lat: 21.3728, lng: 39.8056 },
            ],
          },
        ],
      },
      {
        name: 'Eastern Province',
        cities: [
          {
            name: 'Dammam',
            lat: 26.4207,
            lng: 50.0888,
            villages: [
              { name: 'Al Faisaliyah', lat: 26.3924, lng: 50.0566 },
              { name: 'Saihat', lat: 26.475, lng: 50.0369 },
            ],
          },
          {
            name: 'Al Khobar',
            lat: 26.2172,
            lng: 50.1971,
            villages: [
              { name: 'Al Corniche', lat: 26.2925, lng: 50.2144 },
              { name: 'Half Moon Bay', lat: 26.1444, lng: 50.075 },
              { name: 'Tarout Island (Qatif)', lat: 26.5717, lng: 50.0686, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Red Sea & Jazan Islands',
        isIsland: true,
        cities: [
          {
            name: 'Farasan Island',
            lat: 16.7014,
            lng: 42.1172,
            isIsland: true,
            villages: [
              { name: 'Farasan Island', lat: 16.7014, lng: 42.1172, isIsland: true },
              { name: 'Sindalah Island (NEOM)', lat: 28.0461, lng: 34.7069, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'AE',
    name: 'United Arab Emirates',
    currency: 'AED',
    defaultLanguage: 'ar',
    lat: 23.4241,
    lng: 53.8478,
    states: [
      {
        name: 'Dubai',
        cities: [
          {
            name: 'Dubai',
            lat: 25.2048,
            lng: 55.2708,
            villages: [
              { name: 'Jumeirah Village Circle', lat: 25.0553, lng: 55.2095 },
              { name: 'Al Barsha', lat: 25.1112, lng: 55.2016 },
              { name: 'Deira', lat: 25.2712, lng: 55.3292 },
              { name: 'Hatta Village', lat: 24.8019, lng: 56.1264 },
              { name: 'Palm Jumeirah Island', lat: 25.1124, lng: 55.139, isIsland: true },
              { name: 'Bluewaters Island', lat: 25.0793, lng: 55.1225, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Abu Dhabi',
        cities: [
          {
            name: 'Abu Dhabi',
            lat: 24.4539,
            lng: 54.3773,
            villages: [
              { name: 'Al Reem Island', lat: 24.4988, lng: 54.4052, isIsland: true },
              { name: 'Yas Island', lat: 24.4979, lng: 54.6054, isIsland: true },
              { name: 'Saadiyat Island', lat: 24.5446, lng: 54.4426, isIsland: true },
              { name: 'Khalifa City', lat: 24.4201, lng: 54.5764 },
            ],
          },
          {
            name: 'Al Ain',
            lat: 24.1302,
            lng: 55.8023,
            villages: [
              { name: 'Al Jimi', lat: 24.245, lng: 55.7364 },
              { name: 'Al Hili', lat: 24.2739, lng: 55.7744 },
            ],
          },
        ],
      },
      {
        name: 'Sharjah',
        cities: [
          {
            name: 'Sharjah',
            lat: 25.3463,
            lng: 55.4209,
            villages: [
              { name: 'Al Majaz', lat: 25.3292, lng: 55.3886 },
              { name: 'Muwaileh', lat: 25.3025, lng: 55.4622 },
              { name: 'Khor Fakkan', lat: 25.3313, lng: 56.342 },
            ],
          },
        ],
      },
      {
        name: 'Ajman',
        cities: [
          {
            name: 'Ajman',
            lat: 25.4052,
            lng: 55.5136,
            villages: [
              { name: 'Al Nuaimiya', lat: 25.3944, lng: 55.4581 },
              { name: 'Masfout Village', lat: 24.8122, lng: 56.0914 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'BD',
    name: 'Bangladesh',
    currency: 'BDT',
    defaultLanguage: 'bn',
    lat: 23.685,
    lng: 90.3563,
    states: [
      {
        name: 'Dhaka Division',
        cities: [
          {
            name: 'Dhaka',
            lat: 23.8103,
            lng: 90.4125,
            villages: [
              { name: 'Gulshan', lat: 23.7925, lng: 90.4078 },
              { name: 'Banani', lat: 23.7937, lng: 90.4066 },
              { name: 'Bashundhara R/A', lat: 23.8191, lng: 90.4526 },
              { name: 'Dhanmondi', lat: 23.7461, lng: 90.3742 },
              { name: 'Mirpur', lat: 23.8223, lng: 90.3654 },
              { name: 'Mohammadpur', lat: 23.7658, lng: 90.3584 },
              { name: 'Uttara', lat: 23.8759, lng: 90.3795 },
              { name: 'Motijheel', lat: 23.733, lng: 90.4172 },
              { name: 'Savar', lat: 23.8583, lng: 90.2667 },
            ],
          },
          {
            name: 'Gazipur',
            lat: 23.9999,
            lng: 90.4203,
            villages: [
              { name: 'Tongi', lat: 23.8915, lng: 90.4023 },
              { name: 'Joydebpur', lat: 23.9999, lng: 90.4203 },
              { name: 'Sreepur', lat: 24.2028, lng: 90.4836 },
            ],
          },
          {
            name: 'Narayanganj',
            lat: 23.6238,
            lng: 90.5,
            villages: [
              { name: 'Chashara', lat: 23.6226, lng: 90.4998 },
              { name: 'Fatullah', lat: 23.6353, lng: 90.4718 },
              { name: 'Siddhirganj', lat: 23.6797, lng: 90.5117 },
              { name: 'Sonargaon', lat: 23.65, lng: 90.6 },
            ],
          },
        ],
      },
      {
        name: 'Chattogram Division',
        cities: [
          {
            name: 'Chattogram',
            lat: 22.3569,
            lng: 91.7832,
            villages: [
              { name: 'GEC Circle', lat: 22.3591, lng: 91.8215 },
              { name: 'Khulshi', lat: 22.362, lng: 91.8048 },
              { name: 'Nasirabad', lat: 22.3646, lng: 91.8199 },
              { name: 'Agrabad', lat: 22.3247, lng: 91.8136 },
              { name: 'Halishahar', lat: 22.3338, lng: 91.7732 },
              { name: 'Pahartali', lat: 22.3694, lng: 91.7747 },
              { name: 'Sitakunda', lat: 22.62, lng: 91.6594 },
            ],
          },
          {
            name: 'Cox’s Bazar',
            lat: 21.4272,
            lng: 92.0058,
            villages: [
              { name: 'Kolatoli', lat: 21.4158, lng: 91.9841 },
              { name: 'Laboni Beach Point', lat: 21.4274, lng: 91.9708 },
              { name: 'Ramu Village', lat: 21.4306, lng: 92.1044 },
              { name: 'Saint Martin’s Island', lat: 20.6272, lng: 92.3231, isIsland: true },
              { name: 'Maheshkhali Island', lat: 21.55, lng: 91.95, isIsland: true },
            ],
          },
          {
            name: 'Cumilla (Comilla)',
            lat: 23.4607,
            lng: 91.1809,
            villages: [
              { name: 'Kandirpar', lat: 23.4619, lng: 91.1809 },
              { name: 'Jhawtola', lat: 23.4578, lng: 91.1844 },
              { name: 'Kotbari', lat: 23.4317, lng: 91.1328 },
            ],
          },
        ],
      },
      {
        name: 'Sylhet Division',
        cities: [
          {
            name: 'Sylhet',
            lat: 24.8949,
            lng: 91.8687,
            villages: [
              { name: 'Zindabazar', lat: 24.8958, lng: 91.8699 },
              { name: 'Amberkhana', lat: 24.9048, lng: 91.8705 },
              { name: 'Shahjalal Uposhohor', lat: 24.8825, lng: 91.8834 },
              { name: 'Beanibazar', lat: 24.8256, lng: 92.1647 },
            ],
          },
        ],
      },
      {
        name: 'Rajshahi Division',
        cities: [
          {
            name: 'Rajshahi',
            lat: 24.3745,
            lng: 88.6042,
            villages: [
              { name: 'Shaheb Bazar', lat: 24.3679, lng: 88.5999 },
              { name: 'Uposhohor', lat: 24.3765, lng: 88.5877 },
              { name: 'Padma Residential', lat: 24.3822, lng: 88.6225 },
              { name: 'Motihar', lat: 24.3694, lng: 88.6368 },
            ],
          },
          {
            name: 'Bogura',
            lat: 24.8465,
            lng: 89.3773,
            villages: [
              { name: 'Satmatha', lat: 24.8482, lng: 89.3711 },
              { name: 'Jaleswaritola', lat: 24.8427, lng: 89.3773 },
              { name: 'Sherpur', lat: 24.6667, lng: 89.4167 },
            ],
          },
        ],
      },
      {
        name: 'Khulna Division',
        cities: [
          {
            name: 'Khulna',
            lat: 22.8456,
            lng: 89.5403,
            villages: [
              { name: 'Sonadanga', lat: 22.8153, lng: 89.5416 },
              { name: 'Khalishpur', lat: 22.851, lng: 89.5387 },
              { name: 'Shibbari More', lat: 22.8206, lng: 89.5536 },
              { name: 'Daulatpur', lat: 22.8744, lng: 89.5206 },
            ],
          },
        ],
      },
      {
        name: 'Rangpur Division',
        cities: [
          {
            name: 'Rangpur',
            lat: 25.7439,
            lng: 89.2752,
            villages: [
              { name: 'Jahaj Company More', lat: 25.7484, lng: 89.2512 },
              { name: 'Dhap', lat: 25.7586, lng: 89.2397 },
              { name: 'Lalbagh', lat: 25.7219, lng: 89.2564 },
            ],
          },
        ],
      },
      {
        name: 'Mymensingh Division',
        cities: [
          {
            name: 'Mymensingh',
            lat: 24.7471,
            lng: 90.4203,
            villages: [
              { name: 'Ganginarpar', lat: 24.7564, lng: 90.4064 },
              { name: 'Charpara', lat: 24.7433, lng: 90.4106 },
              { name: 'Kewatkhali', lat: 24.7258, lng: 90.4267 },
            ],
          },
        ],
      },
      {
        name: 'Barishal Division',
        cities: [
          {
            name: 'Barishal',
            lat: 22.701,
            lng: 90.3535,
            villages: [
              { name: 'Sadar Road', lat: 22.7029, lng: 90.3694 },
              { name: 'Nathullabad', lat: 22.7164, lng: 90.3556 },
              { name: 'Rupatoli', lat: 22.6819, lng: 90.3478 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'US',
    name: 'United States',
    currency: 'USD',
    defaultLanguage: 'en',
    lat: 37.0902,
    lng: -95.7129,
    states: [
      {
        name: 'California',
        cities: [
          {
            name: 'San Francisco',
            lat: 37.7749,
            lng: -122.4194,
            villages: [
              { name: 'Mission District', lat: 37.7599, lng: -122.4148 },
              { name: 'Noe Valley', lat: 37.7502, lng: -122.4337 },
              { name: 'Sunset District', lat: 37.7535, lng: -122.495 },
            ],
          },
          {
            name: 'Los Angeles',
            lat: 34.0522,
            lng: -118.2437,
            villages: [
              { name: 'Silver Lake', lat: 34.0869, lng: -118.2702 },
              { name: 'Venice', lat: 33.985, lng: -118.4695 },
              { name: 'Pasadena', lat: 34.1478, lng: -118.1445 },
            ],
          },
        ],
      },
      {
        name: 'New York',
        cities: [
          {
            name: 'New York City',
            lat: 40.7128,
            lng: -74.006,
            villages: [
              { name: 'Greenwich Village', lat: 40.7336, lng: -74.0027 },
              { name: 'Williamsburg', lat: 40.7081, lng: -73.9571 },
              { name: 'Astoria', lat: 40.7644, lng: -73.9235 },
              { name: 'Manhattan Island', lat: 40.7831, lng: -73.9712, isIsland: true },
              { name: 'Staten Island', lat: 40.5795, lng: -74.1502, isIsland: true },
            ],
          },
          {
            name: 'Buffalo',
            lat: 42.8864,
            lng: -78.8784,
            villages: [
              { name: 'Elmwood Village', lat: 42.9178, lng: -78.8772 },
              { name: 'Williamsville', lat: 42.9639, lng: -78.7378 },
            ],
          },
        ],
      },
      {
        name: 'Texas',
        cities: [
          {
            name: 'Austin',
            lat: 30.2672,
            lng: -97.7431,
            villages: [
              { name: 'South Congress', lat: 30.2494, lng: -97.7498 },
              { name: 'Round Rock', lat: 30.5083, lng: -97.6789 },
            ],
          },
          {
            name: 'Houston',
            lat: 29.7604,
            lng: -95.3698,
            villages: [
              { name: 'Montrose', lat: 29.7429, lng: -95.3907 },
              { name: 'Katy', lat: 29.7858, lng: -95.8245 },
            ],
          },
        ],
      },
      {
        name: 'Florida',
        cities: [
          {
            name: 'Miami',
            lat: 25.7617,
            lng: -80.1918,
            villages: [
              { name: 'Coconut Grove', lat: 25.7271, lng: -80.2414 },
              { name: 'Coral Gables', lat: 25.7215, lng: -80.2684 },
              { name: 'Key West Island', lat: 24.5551, lng: -81.78, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Hawaii',
        isIsland: true,
        cities: [
          {
            name: 'Honolulu (Oahu Island)',
            lat: 21.3069,
            lng: -157.8583,
            isIsland: true,
            villages: [
              { name: 'Waikiki (Oahu Island)', lat: 21.2793, lng: -157.8292, isIsland: true },
              { name: 'Kailua', lat: 21.4022, lng: -157.7394, isIsland: true },
            ],
          },
          {
            name: 'Maui Island',
            lat: 20.7984,
            lng: -156.3319,
            isIsland: true,
            villages: [
              { name: 'Kahului', lat: 20.8893, lng: -156.4729, isIsland: true },
              { name: 'Lahaina', lat: 20.8783, lng: -156.6825, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'GB',
    name: 'United Kingdom',
    currency: 'GBP',
    defaultLanguage: 'en',
    lat: 55.3781,
    lng: -3.436,
    states: [
      {
        name: 'England',
        cities: [
          {
            name: 'London',
            lat: 51.5072,
            lng: -0.1276,
            villages: [
              { name: 'Hampstead Village', lat: 51.5556, lng: -0.1762 },
              { name: 'Shoreditch', lat: 51.5246, lng: -0.0785 },
              { name: 'Greenwich', lat: 51.4826, lng: -0.0077 },
            ],
          },
          {
            name: 'Manchester',
            lat: 53.4808,
            lng: -2.2426,
            villages: [
              { name: 'Didsbury Village', lat: 53.4175, lng: -2.2314 },
              { name: 'Chorlton', lat: 53.4408, lng: -2.2725 },
            ],
          },
          {
            name: 'Birmingham',
            lat: 52.4862,
            lng: -1.8904,
            villages: [
              { name: 'Moseley Village', lat: 52.4465, lng: -1.8891 },
              { name: 'Edgbaston', lat: 52.467, lng: -1.9195 },
            ],
          },
          {
            name: 'Isle of Wight',
            lat: 50.6938,
            lng: -1.3047,
            isIsland: true,
            villages: [
              { name: 'Newport (Isle of Wight)', lat: 50.7003, lng: -1.2925, isIsland: true },
              { name: 'Cowes Island Port', lat: 50.7616, lng: -1.3007, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Scotland',
        cities: [
          {
            name: 'Edinburgh',
            lat: 55.9533,
            lng: -3.1883,
            villages: [
              { name: 'Dean Village', lat: 55.9522, lng: -3.218 },
              { name: 'Stockbridge', lat: 55.9587, lng: -3.2089 },
            ],
          },
          {
            name: 'Glasgow',
            lat: 55.8642,
            lng: -4.2518,
            villages: [
              { name: 'West End', lat: 55.8756, lng: -4.2923 },
              { name: 'Shawlands', lat: 55.8306, lng: -4.2839 },
            ],
          },
          {
            name: 'Isle of Skye',
            lat: 57.4125,
            lng: -6.196,
            isIsland: true,
            villages: [
              { name: 'Portree (Isle of Skye)', lat: 57.4125, lng: -6.196, isIsland: true },
              { name: 'Stornoway (Isle of Lewis)', lat: 58.2094, lng: -6.3849, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Wales',
        cities: [
          {
            name: 'Cardiff',
            lat: 51.4816,
            lng: -3.1791,
            villages: [
              { name: 'Llandaff Village', lat: 51.4955, lng: -3.2136 },
              { name: 'Pontcanna', lat: 51.485, lng: -3.197 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'CA',
    name: 'Canada',
    currency: 'CAD',
    defaultLanguage: 'en',
    lat: 56.1304,
    lng: -106.3468,
    states: [
      {
        name: 'Ontario',
        cities: [
          {
            name: 'Toronto',
            lat: 43.6532,
            lng: -79.3832,
            villages: [
              { name: 'Yorkville', lat: 43.6709, lng: -79.3933 },
              { name: 'Liberty Village', lat: 43.6381, lng: -79.4209 },
              { name: 'Mississauga', lat: 43.589, lng: -79.6441 },
            ],
          },
          {
            name: 'Ottawa',
            lat: 45.4215,
            lng: -75.6972,
            villages: [
              { name: 'The Glebe', lat: 45.402, lng: -75.6894 },
              { name: 'Kanata', lat: 45.3088, lng: -75.8987 },
            ],
          },
        ],
      },
      {
        name: 'British Columbia',
        cities: [
          {
            name: 'Vancouver',
            lat: 49.2827,
            lng: -123.1207,
            villages: [
              { name: 'Kitsilano', lat: 49.2684, lng: -123.1683 },
              { name: 'Steveston Village', lat: 49.1249, lng: -123.1823 },
            ],
          },
          {
            name: 'Victoria (Vancouver Island)',
            lat: 48.4284,
            lng: -123.3656,
            isIsland: true,
            villages: [
              { name: 'Vancouver Island', lat: 49.6506, lng: -125.4494, isIsland: true },
              { name: 'Tofino', lat: 49.153, lng: -125.9066, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Alberta & Atlantic Islands',
        cities: [
          {
            name: 'Calgary',
            lat: 51.0447,
            lng: -114.0719,
            villages: [
              { name: 'Kensington', lat: 51.0522, lng: -114.0865 },
              { name: 'Cochrane', lat: 51.189, lng: -114.4667 },
            ],
          },
          {
            name: 'Charlottetown (Prince Edward Island)',
            lat: 46.2382,
            lng: -63.1311,
            isIsland: true,
            villages: [
              { name: 'Prince Edward Island', lat: 46.5107, lng: -63.4168, isIsland: true },
              { name: 'Cape Breton Island', lat: 46.1351, lng: -60.1831, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'DE',
    name: 'Germany',
    currency: 'EUR',
    defaultLanguage: 'de',
    lat: 51.1657,
    lng: 10.4515,
    states: [
      {
        name: 'Berlin',
        cities: [
          {
            name: 'Berlin',
            lat: 52.52,
            lng: 13.405,
            villages: [
              { name: 'Kreuzberg', lat: 52.4986, lng: 13.4033 },
              { name: 'Prenzlauer Berg', lat: 52.5388, lng: 13.4244 },
              { name: 'Lübars Village', lat: 52.6203, lng: 13.3569 },
            ],
          },
        ],
      },
      {
        name: 'Bavaria',
        cities: [
          {
            name: 'Munich',
            lat: 48.1351,
            lng: 11.582,
            villages: [
              { name: 'Schwabing', lat: 48.1667, lng: 11.5833 },
              { name: 'Grünwald', lat: 48.0462, lng: 11.5293 },
            ],
          },
        ],
      },
      {
        name: 'North Rhine-Westphalia',
        cities: [
          {
            name: 'Cologne',
            lat: 50.9375,
            lng: 6.9603,
            villages: [
              { name: 'Ehrenfeld', lat: 50.9491, lng: 6.9175 },
              { name: 'Rodenkirchen', lat: 50.8926, lng: 6.9939 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'FR',
    name: 'France',
    currency: 'EUR',
    defaultLanguage: 'fr',
    lat: 46.2276,
    lng: 2.2137,
    states: [
      {
        name: 'Île-de-France',
        cities: [
          {
            name: 'Paris',
            lat: 48.8566,
            lng: 2.3522,
            villages: [
              { name: 'Montmartre', lat: 48.8867, lng: 2.3431 },
              { name: 'Le Marais', lat: 48.8575, lng: 2.3584 },
            ],
          },
        ],
      },
      {
        name: 'Provence-Alpes-Côte d\'Azur',
        cities: [
          {
            name: 'Nice',
            lat: 43.7102,
            lng: 7.262,
            villages: [
              { name: 'Èze Village', lat: 43.7279, lng: 7.3618 },
              { name: 'Villefranche-sur-Mer', lat: 43.7044, lng: 7.3114 },
            ],
          },
        ],
      },
      {
        name: 'Auvergne-Rhône-Alpes',
        cities: [
          {
            name: 'Lyon',
            lat: 45.764,
            lng: 4.8357,
            villages: [
              { name: 'Croix-Rousse', lat: 45.7746, lng: 4.8321 },
              { name: 'Pérouges Village', lat: 45.9036, lng: 5.1794 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'ES',
    name: 'Spain',
    currency: 'EUR',
    defaultLanguage: 'es',
    lat: 40.4637,
    lng: -3.7492,
    states: [
      {
        name: 'Community of Madrid',
        cities: [
          {
            name: 'Madrid',
            lat: 40.4168,
            lng: -3.7038,
            villages: [
              { name: 'Malasaña', lat: 40.4267, lng: -3.7042 },
              { name: 'Chinchón', lat: 40.1408, lng: -3.4227 },
            ],
          },
        ],
      },
      {
        name: 'Catalonia',
        cities: [
          {
            name: 'Barcelona',
            lat: 41.3874,
            lng: 2.1686,
            villages: [
              { name: 'Gràcia', lat: 41.4036, lng: 2.1561 },
              { name: 'Sitges', lat: 41.2372, lng: 1.8059 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'IT',
    name: 'Italy',
    currency: 'EUR',
    defaultLanguage: 'it',
    lat: 41.8719,
    lng: 12.5674,
    states: [
      {
        name: 'Lombardy',
        cities: [
          {
            name: 'Milan',
            lat: 45.4642,
            lng: 9.19,
            villages: [
              { name: 'Brera', lat: 45.4722, lng: 9.1879 },
              { name: 'Navigli', lat: 45.4519, lng: 9.1774 },
            ],
          },
        ],
      },
      {
        name: 'Lazio',
        cities: [
          {
            name: 'Rome',
            lat: 41.9028,
            lng: 12.4964,
            villages: [
              { name: 'Trastevere', lat: 41.8897, lng: 12.4706 },
              { name: 'Frascati', lat: 41.8075, lng: 12.6819 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'TR',
    name: 'Türkiye',
    currency: 'TRY',
    defaultLanguage: 'tr',
    lat: 38.9637,
    lng: 35.2433,
    states: [
      {
        name: 'Istanbul Province',
        cities: [
          {
            name: 'Istanbul',
            lat: 41.0082,
            lng: 28.9784,
            villages: [
              { name: 'Kadıköy', lat: 40.9819, lng: 29.0294 },
              { name: 'Beşiktaş', lat: 41.0422, lng: 29.0067 },
              { name: 'Polonezköy Village', lat: 41.1144, lng: 29.2117 },
              { name: 'Büyükada (Princes’ Islands)', lat: 40.8586, lng: 29.1247, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Ankara & Aegean Islands',
        cities: [
          {
            name: 'Ankara',
            lat: 39.9334,
            lng: 32.8597,
            villages: [
              { name: 'Çankaya', lat: 39.9179, lng: 32.8627 },
              { name: 'Beypazarı', lat: 40.1675, lng: 31.9214 },
            ],
          },
          {
            name: 'Izmir & Çanakkale',
            lat: 38.4237,
            lng: 27.1428,
            villages: [
              { name: 'Bozcaada Island', lat: 39.8358, lng: 26.0706, isIsland: true },
              { name: 'Gökçeada Island', lat: 40.1628, lng: 25.8428, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'ID',
    name: 'Indonesia',
    currency: 'IDR',
    defaultLanguage: 'id',
    lat: -0.7893,
    lng: 113.9213,
    states: [
      {
        name: 'DKI Jakarta',
        cities: [
          {
            name: 'Jakarta',
            lat: -6.2088,
            lng: 106.8456,
            villages: [
              { name: 'Kemang', lat: -6.2606, lng: 106.8154 },
              { name: 'Menteng', lat: -6.1947, lng: 106.8357 },
              { name: 'Sudirman / SCBD', lat: -6.2248, lng: 106.8094 },
              { name: 'Senayan', lat: -6.2275, lng: 106.7985 },
              { name: 'Kelapa Gading', lat: -6.1586, lng: 106.9062 },
              { name: 'Pondok Indah', lat: -6.2655, lng: 106.7834 },
              { name: 'PIK (Pantai Indah Kapuk)', lat: -6.1088, lng: 106.7405 },
              { name: 'Central Jakarta', lat: -6.1805, lng: 106.8284 },
              { name: 'West Jakarta', lat: -6.1674, lng: 106.7637 },
              { name: 'East Jakarta', lat: -6.225, lng: 106.9004 },
            ],
          },
        ],
      },
      {
        name: 'West Java',
        cities: [
          {
            name: 'Bandung',
            lat: -6.9175,
            lng: 107.6191,
            villages: [
              { name: 'Dago', lat: -6.8794, lng: 107.6161 },
              { name: 'Cihampelas', lat: -6.8936, lng: 107.6038 },
              { name: 'Setiabudi', lat: -6.8634, lng: 107.594 },
              { name: 'Buah Batu', lat: -6.9478, lng: 107.6383 },
              { name: 'Pasteur', lat: -6.8947, lng: 107.5861 },
              { name: 'Lembang Village', lat: -6.8117, lng: 107.6175 },
            ],
          },
          {
            name: 'Bekasi',
            lat: -6.2383,
            lng: 106.9756,
            villages: [
              { name: 'Summarecon Bekasi', lat: -6.2255, lng: 107.0011 },
              { name: 'Grand Galaxy', lat: -6.2683, lng: 106.9722 },
              { name: 'Harapan Indah', lat: -6.1856, lng: 106.9754 },
            ],
          },
          {
            name: 'Depok',
            lat: -6.4025,
            lng: 106.7942,
            villages: [
              { name: 'Margonda', lat: -6.3728, lng: 106.8323 },
              { name: 'Cinere', lat: -6.3378, lng: 106.7844 },
              { name: 'Cibubur', lat: -6.3694, lng: 106.8961 },
            ],
          },
        ],
      },
      {
        name: 'Banten',
        cities: [
          {
            name: 'Tangerang',
            lat: -6.1783,
            lng: 106.6319,
            villages: [
              { name: 'BSD City', lat: -6.3016, lng: 106.652 },
              { name: 'Gading Serpong', lat: -6.2442, lng: 106.6253 },
              { name: 'Alam Sutera', lat: -6.2229, lng: 106.6566 },
              { name: 'Bintaro', lat: -6.2775, lng: 106.7261 },
            ],
          },
        ],
      },
      {
        name: 'East Java',
        cities: [
          {
            name: 'Surabaya',
            lat: -7.2575,
            lng: 112.7521,
            villages: [
              { name: 'Gubeng', lat: -7.2654, lng: 112.7522 },
              { name: 'Tegalsari', lat: -7.2747, lng: 112.7375 },
              { name: 'Pakuwon / West Surabaya', lat: -7.2896, lng: 112.6752 },
              { name: 'Rungkut', lat: -7.3216, lng: 112.7689 },
            ],
          },
          {
            name: 'Malang',
            lat: -7.9666,
            lng: 112.6326,
            villages: [
              { name: 'Lowokwaru', lat: -7.9436, lng: 112.6156 },
              { name: 'Ijen Boulevard', lat: -7.9718, lng: 112.6231 },
              { name: 'Batu', lat: -7.8671, lng: 112.5239 },
            ],
          },
        ],
      },
      {
        name: 'Central Java & Yogyakarta',
        cities: [
          {
            name: 'Semarang',
            lat: -6.9667,
            lng: 110.4167,
            villages: [
              { name: 'Simpang Lima', lat: -6.9904, lng: 110.4229 },
              { name: 'Banyumanik', lat: -7.0672, lng: 110.4264 },
              { name: 'Tembalang', lat: -7.0539, lng: 110.4408 },
            ],
          },
          {
            name: 'Yogyakarta',
            lat: -7.7956,
            lng: 110.3695,
            villages: [
              { name: 'Malioboro', lat: -7.7926, lng: 110.3658 },
              { name: 'Sleman', lat: -7.716, lng: 110.3556 },
              { name: 'Bantul', lat: -7.8878, lng: 110.3289 },
            ],
          },
        ],
      },
      {
        name: 'North Sumatra',
        cities: [
          {
            name: 'Medan',
            lat: 3.5952,
            lng: 98.6722,
            villages: [
              { name: 'Medan Petisah', lat: 3.5889, lng: 98.6589 },
              { name: 'Medan Polonia', lat: 3.5625, lng: 98.6722 },
              { name: 'Medan Johor', lat: 3.5328, lng: 98.665 },
            ],
          },
        ],
      },
      {
        name: 'South Sulawesi',
        cities: [
          {
            name: 'Makassar',
            lat: -5.1477,
            lng: 119.4327,
            villages: [
              { name: 'Panakkukang', lat: -5.1525, lng: 119.4461 },
              { name: 'Losari Waterfront', lat: -5.1436, lng: 119.4078 },
              { name: 'Tamalanrea', lat: -5.1342, lng: 119.4936 },
            ],
          },
        ],
      },
      {
        name: 'Riau Islands',
        isIsland: true,
        cities: [
          {
            name: 'Batam',
            lat: 1.0456,
            lng: 104.0305,
            isIsland: true,
            villages: [
              { name: 'Nagoya', lat: 1.1478, lng: 104.0119, isIsland: true },
              { name: 'Batam Center', lat: 1.1301, lng: 104.0529, isIsland: true },
              { name: 'Bintan Island', lat: 1.0919, lng: 104.4822, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Bali',
        isIsland: true,
        cities: [
          {
            name: 'Denpasar',
            lat: -8.6705,
            lng: 115.2126,
            isIsland: true,
            villages: [
              { name: 'Ubud Village', lat: -8.5069, lng: 115.2625, isIsland: true },
              { name: 'Canggu', lat: -8.6478, lng: 115.1385, isIsland: true },
              { name: 'Seminyak', lat: -8.6913, lng: 115.1682, isIsland: true },
              { name: 'Kuta', lat: -8.7185, lng: 115.1686, isIsland: true },
              { name: 'Sanur', lat: -8.6783, lng: 115.2639, isIsland: true },
              { name: 'Nusa Penida Island', lat: -8.7278, lng: 115.5444, isIsland: true },
              { name: 'Gili Trawangan Island', lat: -8.3483, lng: 116.0384, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'MY',
    name: 'Malaysia',
    currency: 'MYR',
    defaultLanguage: 'en',
    lat: 4.2105,
    lng: 101.9758,
    states: [
      {
        name: 'Kuala Lumpur',
        cities: [
          {
            name: 'Kuala Lumpur',
            lat: 3.139,
            lng: 101.6869,
            villages: [
              { name: 'KLCC', lat: 3.1579, lng: 101.7116 },
              { name: 'Bukit Bintang', lat: 3.1466, lng: 101.7113 },
              { name: 'Bangsar', lat: 3.1292, lng: 101.6713 },
              { name: 'Mont Kiara', lat: 3.1714, lng: 101.6528 },
              { name: 'Cheras', lat: 3.1068, lng: 101.7259 },
              { name: 'Setapak', lat: 3.2044, lng: 101.7153 },
              { name: 'Kampung Baru', lat: 3.1642, lng: 101.7034 },
            ],
          },
        ],
      },
      {
        name: 'Putrajaya',
        cities: [
          {
            name: 'Putrajaya',
            lat: 2.9264,
            lng: 101.6964,
            villages: [
              { name: 'Precinct 1', lat: 2.9369, lng: 101.6928 },
              { name: 'Precinct 8', lat: 2.9292, lng: 101.6797 },
              { name: 'Precinct 15', lat: 2.9425, lng: 101.7222 },
            ],
          },
        ],
      },
      {
        name: 'Selangor',
        cities: [
          {
            name: 'Petaling Jaya',
            lat: 3.1073,
            lng: 101.6067,
            villages: [
              { name: 'Damansara Utama', lat: 3.1384, lng: 101.6227 },
              { name: 'Subang Jaya', lat: 3.0567, lng: 101.5851 },
              { name: 'Sunway', lat: 3.0731, lng: 101.6067 },
              { name: 'Puchong', lat: 3.0327, lng: 101.6188 },
            ],
          },
          {
            name: 'Shah Alam',
            lat: 3.0733,
            lng: 101.5185,
            villages: [
              { name: 'Section 7', lat: 3.0706, lng: 101.4912 },
              { name: 'Setia Alam', lat: 3.1003, lng: 101.4549 },
              { name: 'Kota Kemuning', lat: 3.0056, lng: 101.5353 },
            ],
          },
          {
            name: 'Klang',
            lat: 3.0449,
            lng: 101.4456,
            villages: [
              { name: 'Bandar Bukit Tinggi', lat: 3.0072, lng: 101.4383 },
              { name: 'Port Klang', lat: 3.0, lng: 101.3917 },
              { name: 'Klang Town', lat: 3.0449, lng: 101.4456 },
            ],
          },
          {
            name: 'Kajang & Cyberjaya',
            lat: 2.9935,
            lng: 101.7874,
            villages: [
              { name: 'Cyberjaya', lat: 2.9213, lng: 101.6559 },
              { name: 'Bangi', lat: 2.9522, lng: 101.7586 },
              { name: 'Kajang Town', lat: 2.9935, lng: 101.7874 },
            ],
          },
        ],
      },
      {
        name: 'Johor',
        cities: [
          {
            name: 'Johor Bahru',
            lat: 1.4927,
            lng: 103.7414,
            villages: [
              { name: 'JB City Center', lat: 1.4626, lng: 103.7631 },
              { name: 'Iskandar Puteri', lat: 1.4239, lng: 103.6358 },
              { name: 'Skudai', lat: 1.5389, lng: 103.6578 },
              { name: 'Mount Austin', lat: 1.5642, lng: 103.7764 },
            ],
          },
        ],
      },
      {
        name: 'Perak',
        cities: [
          {
            name: 'Ipoh',
            lat: 4.5975,
            lng: 101.0901,
            villages: [
              { name: 'Ipoh Old Town', lat: 4.5974, lng: 101.0764 },
              { name: 'Greentown', lat: 4.5994, lng: 101.0958 },
              { name: 'Station 18', lat: 4.5453, lng: 101.0706 },
            ],
          },
        ],
      },
      {
        name: 'Melaka',
        cities: [
          {
            name: 'Melaka City',
            lat: 2.1896,
            lng: 102.2501,
            villages: [
              { name: 'Jonker Street', lat: 2.1952, lng: 102.2481 },
              { name: 'Ayer Keroh', lat: 2.2734, lng: 102.2889 },
              { name: 'Bandar Hilir', lat: 2.1896, lng: 102.2501 },
            ],
          },
        ],
      },
      {
        name: 'Penang',
        isIsland: true,
        cities: [
          {
            name: 'George Town (Penang Island)',
            lat: 5.4141,
            lng: 100.3288,
            isIsland: true,
            villages: [
              { name: 'Gurney Drive', lat: 5.4375, lng: 100.3099, isIsland: true },
              { name: 'Bayan Lepas', lat: 5.2946, lng: 100.2654, isIsland: true },
              { name: 'Batu Ferringhi', lat: 5.4737, lng: 100.2454, isIsland: true },
              { name: 'Balik Pulau', lat: 5.3514, lng: 100.2367, isIsland: true },
              { name: 'Langkawi Island', lat: 6.35, lng: 99.8, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Sabah',
        cities: [
          {
            name: 'Kota Kinabalu',
            lat: 5.9804,
            lng: 116.0735,
            villages: [
              { name: 'Gaya Street', lat: 5.9844, lng: 116.0772 },
              { name: 'Luyang', lat: 5.9597, lng: 116.0875 },
              { name: 'Penampang', lat: 5.9219, lng: 116.1031 },
            ],
          },
        ],
      },
      {
        name: 'Sarawak',
        cities: [
          {
            name: 'Kuching',
            lat: 1.5533,
            lng: 110.3592,
            villages: [
              { name: 'Kuching Waterfront', lat: 1.559, lng: 110.3458 },
              { name: 'Pending', lat: 1.5472, lng: 110.3867 },
              { name: 'Tabuan Jaya', lat: 1.5194, lng: 110.3811 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'SG',
    name: 'Singapore',
    currency: 'SGD',
    defaultLanguage: 'en',
    lat: 1.3521,
    lng: 103.8198,
    states: [
      {
        name: 'Central Region',
        isIsland: true,
        cities: [
          {
            name: 'Singapore',
            lat: 1.3521,
            lng: 103.8198,
            isIsland: true,
            villages: [
              { name: 'Orchard', lat: 1.3048, lng: 103.8318 },
              { name: 'Marina Bay', lat: 1.2834, lng: 103.8607 },
              { name: 'Bugis', lat: 1.3008, lng: 103.856 },
              { name: 'Tiong Bahru', lat: 1.2862, lng: 103.8273 },
              { name: 'Kampong Glam', lat: 1.3022, lng: 103.8596 },
              { name: 'Holland Village', lat: 1.3119, lng: 103.7962 },
              { name: 'Bishan', lat: 1.3526, lng: 103.8352 },
              { name: 'Ang Mo Kio', lat: 1.3691, lng: 103.8454 },
              { name: 'Serangoon', lat: 1.3554, lng: 103.8679 },
              { name: 'Sentosa Island', lat: 1.2494, lng: 103.8303, isIsland: true },
              { name: 'Pulau Ubin Island', lat: 1.4126, lng: 103.9577, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'East Region',
        isIsland: true,
        cities: [
          {
            name: 'Tampines & Bedok',
            lat: 1.3496,
            lng: 103.9568,
            isIsland: true,
            villages: [
              { name: 'Tampines', lat: 1.3496, lng: 103.9568 },
              { name: 'Bedok', lat: 1.3236, lng: 103.9273 },
              { name: 'Pasir Ris', lat: 1.3721, lng: 103.9474 },
              { name: 'Changi', lat: 1.3644, lng: 103.9915 },
            ],
          },
        ],
      },
      {
        name: 'West Region',
        isIsland: true,
        cities: [
          {
            name: 'Jurong & Clementi',
            lat: 1.3329,
            lng: 103.7436,
            isIsland: true,
            villages: [
              { name: 'Jurong East', lat: 1.3329, lng: 103.7436 },
              { name: 'Clementi', lat: 1.3162, lng: 103.7649 },
              { name: 'Bukit Batok', lat: 1.359, lng: 103.7637 },
            ],
          },
        ],
      },
      {
        name: 'North & North-East Region',
        isIsland: true,
        cities: [
          {
            name: 'Woodlands & Punggol',
            lat: 1.4382,
            lng: 103.789,
            isIsland: true,
            villages: [
              { name: 'Woodlands', lat: 1.4382, lng: 103.789 },
              { name: 'Yishun', lat: 1.4304, lng: 103.8354 },
              { name: 'Hougang', lat: 1.3612, lng: 103.8863 },
              { name: 'Punggol', lat: 1.3984, lng: 103.9072 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'JP',
    name: 'Japan',
    currency: 'JPY',
    defaultLanguage: 'ja',
    lat: 36.2048,
    lng: 138.2529,
    states: [
      {
        name: 'Tokyo Metropolis',
        cities: [
          {
            name: 'Tokyo',
            lat: 35.6762,
            lng: 139.6503,
            villages: [
              { name: 'Shimokitazawa', lat: 35.6616, lng: 139.6682 },
              { name: 'Daikanyama', lat: 35.6481, lng: 139.7032 },
              { name: 'Okutama Village', lat: 35.8092, lng: 139.0956 },
              { name: 'Odaiba Island', lat: 35.6272, lng: 139.7764, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Osaka Prefecture',
        cities: [
          {
            name: 'Osaka',
            lat: 34.6937,
            lng: 135.5023,
            villages: [
              { name: 'Namba', lat: 34.6659, lng: 135.5013 },
              { name: 'Nakazakicho', lat: 34.7069, lng: 135.5048 },
            ],
          },
        ],
      },
      {
        name: 'Okinawa Islands',
        isIsland: true,
        cities: [
          {
            name: 'Naha (Okinawa Island)',
            lat: 26.2124,
            lng: 127.6809,
            isIsland: true,
            villages: [
              { name: 'Okinawa Island', lat: 26.3344, lng: 127.8056, isIsland: true },
              { name: 'Ishigaki Island', lat: 24.3407, lng: 124.1556, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'KR',
    name: 'South Korea',
    currency: 'KRW',
    defaultLanguage: 'ko',
    lat: 35.9078,
    lng: 127.7669,
    states: [
      {
        name: 'Seoul',
        cities: [
          {
            name: 'Seoul',
            lat: 37.5665,
            lng: 126.978,
            villages: [
              { name: 'Gangnam-gu', lat: 37.5172, lng: 127.0473 },
              { name: 'Bukchon Hanok Village', lat: 37.5826, lng: 126.983 },
            ],
          },
        ],
      },
      {
        name: 'Busan',
        cities: [
          {
            name: 'Busan',
            lat: 35.1796,
            lng: 129.0756,
            villages: [
              { name: 'Haeundae', lat: 35.1631, lng: 129.1635 },
              { name: 'Gamcheon Culture Village', lat: 35.0975, lng: 129.0106 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'AU',
    name: 'Australia',
    currency: 'AUD',
    defaultLanguage: 'en',
    lat: -25.2744,
    lng: 133.7751,
    states: [
      {
        name: 'New South Wales',
        cities: [
          {
            name: 'Sydney',
            lat: -33.8688,
            lng: 151.2093,
            villages: [
              { name: 'Surry Hills', lat: -33.8846, lng: 151.2121 },
              { name: 'Paddington', lat: -33.8846, lng: 151.2266 },
            ],
          },
        ],
      },
      {
        name: 'Victoria',
        cities: [
          {
            name: 'Melbourne',
            lat: -37.8136,
            lng: 144.9631,
            villages: [
              { name: 'Fitzroy', lat: -37.7982, lng: 144.9787 },
              { name: 'Daylesford', lat: -37.3472, lng: 144.1422 },
              { name: 'Phillip Island', lat: -38.4899, lng: 145.2038, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Tasmania & Australian Islands',
        isIsland: true,
        cities: [
          {
            name: 'Hobart (Tasmania Island)',
            lat: -42.8821,
            lng: 147.3272,
            isIsland: true,
            villages: [
              { name: 'Tasmania Island', lat: -42.0409, lng: 146.8087, isIsland: true },
              { name: 'Kangaroo Island', lat: -35.7752, lng: 137.2142, isIsland: true },
              { name: 'Hamilton Island', lat: -20.3478, lng: 148.9571, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'BR',
    name: 'Brazil',
    currency: 'BRL',
    defaultLanguage: 'pt',
    lat: -14.235,
    lng: -51.9253,
    states: [
      {
        name: 'São Paulo',
        cities: [
          {
            name: 'São Paulo',
            lat: -23.5505,
            lng: -46.6333,
            villages: [
              { name: 'Vila Madalena', lat: -23.5558, lng: -46.6915 },
              { name: 'Pinheiros', lat: -23.5671, lng: -46.6931 },
            ],
          },
        ],
      },
      {
        name: 'Rio de Janeiro',
        cities: [
          {
            name: 'Rio de Janeiro',
            lat: -22.9068,
            lng: -43.1729,
            villages: [
              { name: 'Ipanema', lat: -22.9838, lng: -43.2044 },
              { name: 'Santa Teresa', lat: -22.9219, lng: -43.1869 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'NG',
    name: 'Nigeria',
    currency: 'NGN',
    defaultLanguage: 'en',
    lat: 9.082,
    lng: 8.6753,
    states: [
      {
        name: 'Lagos State',
        cities: [
          {
            name: 'Lagos',
            lat: 6.5244,
            lng: 3.3792,
            villages: [
              { name: 'Lekki Phase 1', lat: 6.4478, lng: 3.4723 },
              { name: 'Ikeja', lat: 6.6018, lng: 3.3515 },
              { name: 'Badagry', lat: 6.415, lng: 2.8813 },
            ],
          },
        ],
      },
      {
        name: 'Federal Capital Territory',
        cities: [
          {
            name: 'Abuja',
            lat: 9.0765,
            lng: 7.3986,
            villages: [
              { name: 'Wuse II', lat: 9.0765, lng: 7.4793 },
              { name: 'Gwarinpa', lat: 9.1088, lng: 7.4044 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'ZA',
    name: 'South Africa',
    currency: 'ZAR',
    defaultLanguage: 'en',
    lat: -30.5595,
    lng: 22.9375,
    states: [
      {
        name: 'Gauteng',
        cities: [
          {
            name: 'Johannesburg',
            lat: -26.2041,
            lng: 28.0473,
            villages: [
              { name: 'Sandton', lat: -26.1076, lng: 28.0567 },
              { name: 'Rosebank', lat: -26.1467, lng: 28.0414 },
            ],
          },
        ],
      },
      {
        name: 'Western Cape',
        cities: [
          {
            name: 'Cape Town',
            lat: -33.9249,
            lng: 18.4241,
            villages: [
              { name: 'Sea Point', lat: -33.9169, lng: 18.3879 },
              { name: 'Constantia', lat: -34.0315, lng: 18.4193 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'EG',
    name: 'Egypt',
    currency: 'EGP',
    defaultLanguage: 'ar',
    lat: 26.8206,
    lng: 30.8025,
    states: [
      {
        name: 'Cairo Governorate',
        cities: [
          {
            name: 'Cairo',
            lat: 30.0444,
            lng: 31.2357,
            villages: [
              { name: 'Zamalek', lat: 30.0609, lng: 31.2197 },
              { name: 'Maadi', lat: 29.9602, lng: 31.2569 },
              { name: 'New Cairo', lat: 30.0074, lng: 31.4913 },
            ],
          },
        ],
      },
      {
        name: 'Alexandria Governorate',
        cities: [
          {
            name: 'Alexandria',
            lat: 31.2001,
            lng: 29.9187,
            villages: [
              { name: 'Smouha', lat: 31.2147, lng: 29.9469 },
              { name: 'Montaza', lat: 31.2886, lng: 30.0156 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'PH',
    name: 'Philippines',
    currency: 'PHP',
    defaultLanguage: 'en',
    lat: 12.8797,
    lng: 121.774,
    states: [
      {
        name: 'Metro Manila',
        cities: [
          {
            name: 'Manila',
            lat: 14.5995,
            lng: 120.9842,
            villages: [
              { name: 'Makati Poblacion', lat: 14.5649, lng: 121.031 },
              { name: 'Bonifacio Global City', lat: 14.5509, lng: 121.0499 },
            ],
          },
        ],
      },
      {
        name: 'Central Visayas',
        isIsland: true,
        cities: [
          {
            name: 'Cebu City',
            lat: 10.3157,
            lng: 123.8854,
            isIsland: true,
            villages: [
              { name: 'Lahug', lat: 10.3304, lng: 123.8981 },
              { name: 'Banilad', lat: 10.3401, lng: 123.9114 },
              { name: 'Mactan Island', lat: 10.2994, lng: 123.9639, isIsland: true },
              { name: 'Bantayan Island', lat: 11.167, lng: 123.7204, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Palawan & Visayas Islands',
        isIsland: true,
        cities: [
          {
            name: 'Boracay & Palawan',
            lat: 11.9674,
            lng: 121.9248,
            isIsland: true,
            villages: [
              { name: 'Boracay Island', lat: 11.9674, lng: 121.9248, isIsland: true },
              { name: 'El Nido (Palawan Island)', lat: 11.1956, lng: 119.4075, isIsland: true },
              { name: 'Siargao Island', lat: 9.8482, lng: 126.0458, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'NP',
    name: 'Nepal',
    currency: 'NPR',
    defaultLanguage: 'en',
    lat: 28.3949,
    lng: 84.124,
    states: [
      {
        name: 'Bagmati Province',
        cities: [
          {
            name: 'Kathmandu',
            lat: 27.7172,
            lng: 85.324,
            villages: [
              { name: 'Thamel', lat: 27.7154, lng: 85.3123 },
              { name: 'Baneshwor', lat: 27.6915, lng: 85.342 },
              { name: 'Maharajgunj', lat: 27.7368, lng: 85.33 },
              { name: 'Lazimpat', lat: 27.7219, lng: 85.3219 },
              { name: 'Boudha', lat: 27.7215, lng: 85.362 },
              { name: 'Koteshwor', lat: 27.6756, lng: 85.3459 },
              { name: 'Kalanki', lat: 27.6933, lng: 85.2816 },
              { name: 'Bhaktapur', lat: 27.671, lng: 85.4298 },
            ],
          },
          {
            name: 'Lalitpur',
            lat: 27.6588,
            lng: 85.3247,
            villages: [
              { name: 'Patan', lat: 27.6766, lng: 85.3247 },
              { name: 'Jawalakhel', lat: 27.6725, lng: 85.3131 },
              { name: 'Kupondole', lat: 27.6869, lng: 85.3161 },
              { name: 'Jhamsikhel', lat: 27.6797, lng: 85.3089 },
            ],
          },
          {
            name: 'Bharatpur (Chitwan)',
            lat: 27.6833,
            lng: 84.4333,
            villages: [
              { name: 'Narayangarh', lat: 27.7, lng: 84.4167 },
              { name: 'Chaubiskothi', lat: 27.6792, lng: 84.4328 },
              { name: 'Sauraha', lat: 27.575, lng: 84.4944 },
            ],
          },
        ],
      },
      {
        name: 'Gandaki Province',
        cities: [
          {
            name: 'Pokhara',
            lat: 28.2096,
            lng: 83.9856,
            villages: [
              { name: 'Lakeside', lat: 28.209, lng: 83.9595 },
              { name: 'Mahendrapul', lat: 28.2219, lng: 83.9886 },
              { name: 'Chipledhunga', lat: 28.2244, lng: 83.9856 },
              { name: 'Damside', lat: 28.1981, lng: 83.9631 },
              { name: 'Sarangkot Village', lat: 28.2442, lng: 83.9478 },
            ],
          },
        ],
      },
      {
        name: 'Koshi Province',
        cities: [
          {
            name: 'Biratnagar',
            lat: 26.4525,
            lng: 87.2718,
            villages: [
              { name: 'Traffic Chowk', lat: 26.4547, lng: 87.2797 },
              { name: 'Rani', lat: 26.4056, lng: 87.2833 },
              { name: 'Bargachhi', lat: 26.4733, lng: 87.2775 },
            ],
          },
          {
            name: 'Dharan',
            lat: 26.812,
            lng: 87.2836,
            villages: [
              { name: 'Bhanu Chowk', lat: 26.8136, lng: 87.2831 },
              { name: 'Putali Line', lat: 26.8172, lng: 87.2806 },
              { name: 'Ghopa', lat: 26.8133, lng: 87.2694 },
            ],
          },
        ],
      },
      {
        name: 'Madhesh Province',
        cities: [
          {
            name: 'Birgunj',
            lat: 27.0104,
            lng: 84.8774,
            villages: [
              { name: 'Ghantaghar', lat: 27.0117, lng: 84.8794 },
              { name: 'Adarshanagar', lat: 27.0072, lng: 84.8831 },
              { name: 'Raxaul Border', lat: 26.9822, lng: 84.8539 },
            ],
          },
        ],
      },
      {
        name: 'Lumbini Province',
        cities: [
          {
            name: 'Butwal',
            lat: 27.7006,
            lng: 83.4483,
            villages: [
              { name: 'Traffic Chowk Butwal', lat: 27.6994, lng: 83.4644 },
              { name: 'Milanchowk', lat: 27.6828, lng: 83.4658 },
              { name: 'Golpark', lat: 27.7069, lng: 83.4628 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'LK',
    name: 'Sri Lanka',
    currency: 'LKR',
    defaultLanguage: 'en',
    lat: 7.8731,
    lng: 80.7718,
    states: [
      {
        name: 'Western Province',
        isIsland: true,
        cities: [
          {
            name: 'Colombo',
            lat: 6.9271,
            lng: 79.8612,
            isIsland: true,
            villages: [
              { name: 'Kollupitiya (Colombo 03)', lat: 6.9061, lng: 79.8529 },
              { name: 'Bambalapitiya (Colombo 04)', lat: 6.8935, lng: 79.8554 },
              { name: 'Cinnamon Gardens (Colombo 07)', lat: 6.912, lng: 79.8648 },
              { name: 'Wellawatte', lat: 6.8741, lng: 79.8606 },
              { name: 'Dehiwala', lat: 6.8511, lng: 79.8659 },
              { name: 'Mount Lavinia', lat: 6.8301, lng: 79.865 },
              { name: 'Rajagiriya', lat: 6.9094, lng: 79.8958 },
              { name: 'Maharagama', lat: 6.848, lng: 79.9265 },
            ],
          },
          {
            name: 'Negombo',
            lat: 7.2008,
            lng: 79.8737,
            isIsland: true,
            villages: [
              { name: 'Negombo Town', lat: 7.2083, lng: 79.8358 },
              { name: 'Lewis Place', lat: 7.2325, lng: 79.8414 },
              { name: 'Duwa Island', lat: 7.2067, lng: 79.8264, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Central Province',
        cities: [
          {
            name: 'Kandy',
            lat: 7.2906,
            lng: 80.6337,
            villages: [
              { name: 'Kandy City Center', lat: 7.2925, lng: 80.6369 },
              { name: 'Peradeniya', lat: 7.2698, lng: 80.5938 },
              { name: 'Katugastota', lat: 7.3347, lng: 80.6256 },
            ],
          },
        ],
      },
      {
        name: 'Southern Province',
        cities: [
          {
            name: 'Galle',
            lat: 6.0535,
            lng: 80.221,
            villages: [
              { name: 'Galle Fort', lat: 6.0267, lng: 80.217 },
              { name: 'Unawatuna', lat: 6.0174, lng: 80.2489 },
              { name: 'Karapitiya', lat: 6.0669, lng: 80.2256 },
            ],
          },
        ],
      },
      {
        name: 'Northern Province',
        isIsland: true,
        cities: [
          {
            name: 'Jaffna',
            lat: 9.6615,
            lng: 80.0255,
            isIsland: true,
            villages: [
              { name: 'Jaffna Town', lat: 9.6615, lng: 80.0255 },
              { name: 'Nallur', lat: 9.6744, lng: 80.0294 },
              { name: 'Kayts Island', lat: 9.6992, lng: 79.865, isIsland: true },
              { name: 'Mannar Island', lat: 8.981, lng: 79.9044, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'QA',
    name: 'Qatar',
    currency: 'QAR',
    defaultLanguage: 'ar',
    lat: 25.3548,
    lng: 51.1839,
    states: [
      {
        name: 'Ad Dawhah',
        cities: [
          {
            name: 'Doha',
            lat: 25.2854,
            lng: 51.531,
            villages: [
              { name: 'West Bay', lat: 25.3247, lng: 51.5295 },
              { name: 'The Pearl', lat: 25.3711, lng: 51.5519 },
              { name: 'Al Wakrah', lat: 25.1715, lng: 51.6034 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'KW',
    name: 'Kuwait',
    currency: 'KWD',
    defaultLanguage: 'ar',
    lat: 29.3117,
    lng: 47.4818,
    states: [
      {
        name: 'Al Asimah Governorate',
        cities: [
          {
            name: 'Kuwait City',
            lat: 29.3759,
            lng: 47.9774,
            villages: [
              { name: 'Salmiya', lat: 29.3339, lng: 48.0761 },
              { name: 'Hawalli', lat: 29.3328, lng: 48.0286 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'OM',
    name: 'Oman',
    currency: 'OMR',
    defaultLanguage: 'ar',
    lat: 21.4735,
    lng: 55.9754,
    states: [
      {
        name: 'Muscat Governorate',
        cities: [
          {
            name: 'Muscat',
            lat: 23.588,
            lng: 58.3829,
            villages: [
              { name: 'Qurum', lat: 23.6061, lng: 58.4728 },
              { name: 'Seeb', lat: 23.6703, lng: 58.1891 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'AF',
    name: 'Afghanistan',
    currency: 'AFN',
    defaultLanguage: 'ur',
    lat: 33.9391,
    lng: 67.71,
    states: [
      {
        name: 'Kabul Province',
        cities: [
          {
            name: 'Kabul',
            lat: 34.5553,
            lng: 69.2075,
            villages: [
              { name: 'Shahr-e-Naw', lat: 34.5342, lng: 69.1706 },
              { name: 'Wazir Akbar Khan', lat: 34.5382, lng: 69.1887 },
              { name: 'Kart-e-Char', lat: 34.5042, lng: 69.1319 },
              { name: 'Macroyan', lat: 34.5325, lng: 69.2236 },
              { name: 'Khair Khana', lat: 34.5764, lng: 69.1372 },
              { name: 'Dasht-e-Barchi', lat: 34.5008, lng: 69.0928 },
              { name: 'Taimani', lat: 34.5494, lng: 69.1528 },
              { name: 'Paghman Village', lat: 34.5889, lng: 68.9522 },
            ],
          },
        ],
      },
      {
        name: 'Herat Province',
        cities: [
          {
            name: 'Herat',
            lat: 34.3529,
            lng: 62.204,
            villages: [
              { name: 'Shahr-e-Naw Herat', lat: 34.3497, lng: 62.2108 },
              { name: 'Darb-e-Malik', lat: 34.3458, lng: 62.1928 },
              { name: 'District 1 (Old City)', lat: 34.3419, lng: 62.1997 },
              { name: 'Injil', lat: 34.3033, lng: 62.2442 },
            ],
          },
        ],
      },
      {
        name: 'Balkh Province',
        cities: [
          {
            name: 'Mazar-i-Sharif',
            lat: 36.709,
            lng: 67.1109,
            villages: [
              { name: 'Blue Mosque District', lat: 36.7081, lng: 67.1108 },
              { name: 'Kart-e-Sulh', lat: 36.6956, lng: 67.1219 },
              { name: 'Balkh Town', lat: 36.7564, lng: 66.8975 },
            ],
          },
        ],
      },
      {
        name: 'Kandahar Province',
        cities: [
          {
            name: 'Kandahar',
            lat: 31.6289,
            lng: 65.7372,
            villages: [
              { name: 'Shahr-e-Naw Kandahar', lat: 31.6175, lng: 65.7106 },
              { name: 'Aino Mina', lat: 31.635, lng: 65.7689 },
              { name: 'Arghandab', lat: 31.6667, lng: 65.65 },
            ],
          },
        ],
      },
      {
        name: 'Nangarhar Province',
        cities: [
          {
            name: 'Jalalabad',
            lat: 34.4341,
            lng: 70.4479,
            villages: [
              { name: 'District 1 Bazaar', lat: 34.4281, lng: 70.4519 },
              { name: 'Behsud', lat: 34.4517, lng: 70.455 },
              { name: 'Surkh Rod', lat: 34.4256, lng: 70.3519 },
            ],
          },
        ],
      },
      {
        name: 'Kunduz Province',
        cities: [
          {
            name: 'Kunduz',
            lat: 36.7289,
            lng: 68.857,
            villages: [
              { name: 'Kunduz Center', lat: 36.7289, lng: 68.857 },
              { name: 'Khanabad', lat: 36.6825, lng: 69.1156 },
              { name: 'Imam Sahib', lat: 37.1889, lng: 68.9364 },
            ],
          },
        ],
      },
    ],
  },
  {
    code: 'MV',
    name: 'Maldives',
    currency: 'USD',
    defaultLanguage: 'en',
    lat: 4.1755,
    lng: 73.5093,
    states: [
      {
        name: 'Kaafu Atoll (Malé)',
        isIsland: true,
        cities: [
          {
            name: 'Malé Island',
            lat: 4.1755,
            lng: 73.5093,
            isIsland: true,
            villages: [
              { name: 'Malé Island', lat: 4.1755, lng: 73.5093, isIsland: true },
              { name: 'Hulhumalé Island', lat: 4.2137, lng: 73.5403, isIsland: true },
              { name: 'Maafushi Island', lat: 3.9422, lng: 73.4908, isIsland: true },
            ],
          },
        ],
      },
      {
        name: 'Addu Atoll',
        isIsland: true,
        cities: [
          {
            name: 'Addu City (Gan Island)',
            lat: -0.6929,
            lng: 73.1558,
            isIsland: true,
            villages: [
              { name: 'Gan Island', lat: -0.6929, lng: 73.1558, isIsland: true },
              { name: 'Hithadhoo Island', lat: -0.6061, lng: 73.0894, isIsland: true },
            ],
          },
        ],
      },
    ],
  },
];

/**
 * Full ISO 3166-1 alpha-2 country list so Bikay recognizes every country on Earth.
 */
export const ALL_ISO_REGION_CODES: string[] = [
  'AF','AL','DZ','AD','AO','AG','AR','AM','AU','AT','AZ','BS','BH','BD','BB','BY','BE','BZ','BJ','BT',
  'BO','BA','BW','BR','BN','BG','BF','BI','CV','KH','CM','CA','CF','TD','CL','CN','CO','KM','CG','CD',
  'CR','CI','HR','CU','CY','CZ','DK','DJ','DM','DO','EC','EG','SV','GQ','ER','EE','SZ','ET','FJ','FI',
  'FR','GA','GM','GE','DE','GH','GR','GD','GT','GN','GW','GY','HT','HN','HU','IS','IN','ID','IR','IQ',
  'IE','IL','IT','JM','JP','JO','KZ','KE','KI','KP','KR','KW','KG','LA','LV','LB','LS','LR','LY','LI',
  'LT','LU','MG','MW','MY','MV','ML','MT','MH','MR','MU','MX','FM','MD','MC','MN','ME','MA','MZ','MM',
  'NA','NR','NP','NL','NZ','NI','NE','NG','MK','NO','OM','PK','PW','PA','PG','PY','PE','PH','PL','PT',
  'QA','RO','RU','RW','KN','LC','VC','WS','SM','ST','SA','SN','RS','SC','SL','SG','SK','SI','SB','SO',
  'ZA','SS','ES','LK','SD','SR','SE','CH','SY','TW','TJ','TZ','TH','TL','TG','TO','TT','TN','TR','TM',
  'TV','UG','UA','AE','GB','US','UY','UZ','VU','VA','VE','VN','YE','ZM','ZW',
];

const regionFormatter =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames !== 'undefined'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

const FEATURED_MAP = new Map<string, WorldCountry>(
  FEATURED_WORLD_COUNTRIES.map((c) => [c.code, c])
);

const DEFAULT_CURRENCY_BY_COUNTRY: Record<string, CurrencyCode> = {
  US: 'USD', CA: 'CAD', GB: 'GBP', IN: 'INR', AE: 'AED', JP: 'JPY',
  AU: 'AUD', NZ: 'NZD', BR: 'BRL', SG: 'SGD', CH: 'CHF', CN: 'CNY',
  KR: 'KRW', MX: 'MXN', SA: 'SAR', PK: 'PKR', BD: 'BDT', ID: 'IDR',
  TR: 'TRY', NG: 'NGN', ZA: 'ZAR', MY: 'MYR', PH: 'PHP',
  TH: 'THB', VN: 'VND', EG: 'EGP', NP: 'NPR', LK: 'LKR', QA: 'QAR',
  KW: 'KWD', OM: 'OMR', BH: 'BHD', AF: 'AFN', PL: 'PLN', AR: 'ARS',
  CO: 'COP', CL: 'CLP', PE: 'PEN',
  DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR',
  PT: 'EUR', AT: 'EUR', IE: 'EUR', FI: 'EUR', GR: 'EUR', SK: 'EUR',
  SI: 'EUR', LV: 'EUR', LT: 'EUR', EE: 'EUR', CY: 'EUR', MT: 'EUR',
  HR: 'EUR', LU: 'EUR', MC: 'EUR', SM: 'EUR', VA: 'EUR', AD: 'EUR',
  LI: 'CHF', NO: 'EUR', SE: 'EUR', DK: 'EUR', IS: 'EUR', CZ: 'EUR',
  RO: 'EUR', HU: 'EUR', BG: 'EUR',
};

const DEFAULT_LANGUAGE_BY_COUNTRY: Record<string, LanguageCode> = {
  IN: 'hi', ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es',
  UY: 'es', PY: 'es', EC: 'es', BO: 'es', VE: 'es', CU: 'es', DO: 'es',
  CR: 'es', PA: 'es', GT: 'es', HN: 'es', SV: 'es', NI: 'es',
  FR: 'fr', BE: 'fr', MC: 'fr', SN: 'fr', CI: 'fr', CM: 'fr', MG: 'fr',
  DE: 'de', AT: 'de', CH: 'de', LI: 'de',
  AE: 'ar', SA: 'ar', EG: 'ar', QA: 'ar', KW: 'ar', OM: 'ar', BH: 'ar',
  MA: 'ar', DZ: 'ar', TN: 'ar', LY: 'ar', IQ: 'ar', JO: 'ar', LB: 'ar',
  YE: 'ar', SY: 'ar', SD: 'ar',
  BR: 'pt', PT: 'pt', AO: 'pt', MZ: 'pt', CV: 'pt',
  JP: 'ja', CN: 'zh', TW: 'zh', KR: 'ko',
  RU: 'ru', BY: 'ru', KZ: 'ru', UZ: 'ru', KG: 'ru',
  IT: 'it', SM: 'it', TR: 'tr', AZ: 'tr', ID: 'id', BD: 'bn', PK: 'ur',
  AF: 'ur', VN: 'vi', TH: 'th', NL: 'nl', SR: 'nl', PL: 'pl', UA: 'uk',
  KE: 'sw', TZ: 'sw', UG: 'sw',
};

const ISLAND_NATION_CODES = new Set([
  'AG','BS','BH','BB','BN','CV','KM','CU','CY','DM','DO','FJ','GD','HT','IS','ID','IE',
  'JM','JP','KI','MG','MV','MT','MH','MU','FM','NR','NZ','PW','PG','PH','KN','LC','VC',
  'WS','ST','SC','SG','SB','LK','TW','TL','TO','TT','TV','GB','VU',
]);

/**
 * Resolves any ISO country code into a complete WorldCountry object with real
 * geographic States/Provinces -> Cities -> Villages -> Islands across all 193 countries.
 */
export function getWorldCountry(code: string): WorldCountry {
  const upper = (code || 'US').toUpperCase();
  const featured = FEATURED_MAP.get(upper);
  if (featured) return featured;

  const displayName = regionFormatter?.of(upper) || upper;
  const supplement = WORLD_GEO_SUPPLEMENT[upper];
  if (supplement) {
    return {
      code: upper,
      name: displayName,
      currency: supplement.currency,
      defaultLanguage: supplement.defaultLanguage,
      lat: supplement.lat,
      lng: supplement.lng,
      states: expandCompactStates(supplement.states),
    };
  }

  const currency = DEFAULT_CURRENCY_BY_COUNTRY[upper] || 'USD';
  const defaultLanguage = DEFAULT_LANGUAGE_BY_COUNTRY[upper] || 'en';
  const isIslandCountry = ISLAND_NATION_CODES.has(upper);
  const regional = buildRegionalFallbackForCode(
    upper,
    displayName,
    currency,
    defaultLanguage,
    isIslandCountry
  );

  return {
    code: upper,
    name: displayName,
    currency,
    defaultLanguage,
    lat: regional.lat,
    lng: regional.lng,
    states: regional.states,
  };
}

export const ALL_WORLD_COUNTRIES: WorldCountry[] = ALL_ISO_REGION_CODES.map((code) =>
  getWorldCountry(code)
).sort((a, b) => a.name.localeCompare(b.name));

export function getCountriesByRegionGroup(regionGroup: WorldRegionGroup | 'ALL'): WorldCountry[] {
  if (regionGroup === 'ALL') return ALL_WORLD_COUNTRIES;
  return ALL_WORLD_COUNTRIES.filter((c) => getCountryRegionGroup(c.code) === regionGroup);
}

const LANDLOCKED_COUNTRY_CODES = new Set([
  'AF','AD','AM','AT','AZ','BY','BT','BO','BW','BF','BI','CF','TD','CZ','ET',
  'HU','KZ','KG','LA','LS','LI','LU','MW','ML','MD','MN','NP','NE','MK','PY',
  'RW','SM','RS','SK','SS','CH','TJ','TM','UG','UZ','VA','ZM','ZW',
]);

export function isLandlockedCountry(countryCode: string): boolean {
  return LANDLOCKED_COUNTRY_CODES.has((countryCode || '').toUpperCase());
}

export function isIslandNationCode(countryCode: string): boolean {
  return ISLAND_NATION_CODES.has((countryCode || '').toUpperCase());
}

/**
 * Returns true only if the given country is an island nation or has catalogued
 * sea/coastal islands. Prevents showing irrelevant "Island" fields in countries
 * like Afghanistan, Nepal, Switzerland, Kazakhstan, etc.
 */
export function countryHasIslands(countryCode: string): boolean {
  const upper = (countryCode || '').toUpperCase();
  if (!upper || LANDLOCKED_COUNTRY_CODES.has(upper)) return false;
  if (ISLAND_NATION_CODES.has(upper)) return true;
  return getCountryIslands(upper).length > 0;
}

export function getCountryGeoStats(countryCode: string): {
  regionGroup: WorldRegionGroup;
  statesCount: number;
  citiesCount: number;
  villagesCount: number;
  islandsCount: number;
  isIslandNation: boolean;
} {
  const country = getWorldCountry(countryCode);
  let citiesCount = 0;
  let villagesCount = 0;
  for (const st of country.states) {
    citiesCount += st.cities.length;
    for (const ct of st.cities) {
      villagesCount += ct.villages.length;
    }
  }
  const islandsCount = getCountryIslands(countryCode).length;
  return {
    regionGroup: getCountryRegionGroup(countryCode),
    statesCount: country.states.length,
    citiesCount,
    villagesCount,
    islandsCount,
    isIslandNation: ISLAND_NATION_CODES.has(country.code),
  };
}

/**
 * Timezone prefix / city mapping to country code for deterministic zero-click Auto Location Detection.
 */
const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Dubai': 'AE',
  'Asia/Tokyo': 'JP',
  'Asia/Singapore': 'SG',
  'Asia/Seoul': 'KR',
  'Asia/Shanghai': 'CN',
  'Asia/Taipei': 'TW',
  'Asia/Karachi': 'PK',
  'Asia/Dhaka': 'BD',
  'Asia/Jakarta': 'ID',
  'Asia/Makassar': 'ID',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Bangkok': 'TH',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Manila': 'PH',
  'Asia/Kathmandu': 'NP',
  'Asia/Colombo': 'LK',
  'Asia/Kabul': 'AF',
  'Asia/Riyadh': 'SA',
  'Asia/Qatar': 'QA',
  'Asia/Kuwait': 'KW',
  'Asia/Muscat': 'OM',
  'Asia/Bahrain': 'BH',
  'Asia/Amman': 'JO',
  'Asia/Beirut': 'LB',
  'Asia/Baghdad': 'IQ',
  'Asia/Tehran': 'IR',
  'Asia/Nicosia': 'CY',
  'Asia/Baku': 'AZ',
  'Asia/Almaty': 'KZ',
  'Asia/Tashkent': 'UZ',
  'Indian/Maldives': 'MV',
  'Indian/Mauritius': 'MU',
  'Africa/Cairo': 'EG',
  'Africa/Lagos': 'NG',
  'Africa/Johannesburg': 'ZA',
  'Africa/Nairobi': 'KE',
  'Africa/Accra': 'GH',
  'Africa/Casablanca': 'MA',
  'Africa/Algiers': 'DZ',
  'Africa/Tunis': 'TN',
  'Africa/Addis_Ababa': 'ET',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Lisbon': 'PT',
  'Europe/Vienna': 'AT',
  'Europe/Brussels': 'BE',
  'Europe/Athens': 'GR',
  'Europe/Prague': 'CZ',
  'Europe/Budapest': 'HU',
  'Europe/Bucharest': 'RO',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/Copenhagen': 'DK',
  'Europe/Helsinki': 'FI',
  'Europe/Istanbul': 'TR',
  'Europe/Amsterdam': 'NL',
  'Europe/Zurich': 'CH',
  'Europe/Warsaw': 'PL',
  'Europe/Moscow': 'RU',
  'Europe/Kyiv': 'UA',
  'Europe/Kiev': 'UA',
  'Europe/Malta': 'MT',
  'Atlantic/Reykjavik': 'IS',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'Pacific/Honolulu': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Sao_Paulo': 'BR',
  'America/Mexico_City': 'MX',
  'America/Jamaica': 'JM',
  'America/Bogota': 'CO',
  'America/Lima': 'PE',
  'America/Santiago': 'CL',
  'America/Argentina/Buenos_Aires': 'AR',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Pacific/Auckland': 'NZ',
  'Pacific/Fiji': 'FJ',
};

const TIMEZONE_LOCAL_HINTS: Record<
  string,
  { stateName?: string; cityName?: string; villageName?: string; islandName?: string }
> = {
  'Asia/Karachi': { stateName: 'Sindh', cityName: 'Karachi', villageName: 'Clifton Block 5' },
  'Asia/Makassar': { stateName: 'Bali', cityName: 'Denpasar', villageName: 'Ubud Village', islandName: 'Bali' },
  'Pacific/Honolulu': {
    stateName: 'Hawaii',
    cityName: 'Honolulu (Oahu Island)',
    villageName: 'Waikiki (Oahu Island)',
    islandName: 'Honolulu (Oahu Island)',
  },
  'Indian/Maldives': {
    stateName: 'Kaafu Atoll (Malé)',
    cityName: 'Malé Island',
    villageName: 'Malé Island',
    islandName: 'Malé Island',
  },
};

export interface AutoDetectedLocation {
  countryCode: string;
  countryName: string;
  stateName: string;
  cityName: string;
  villageName: string;
  islandName?: string;
  lat: number;
  lng: number;
  method: 'gps' | 'timezone_locale';
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function detectIslandLabel(
  state: StateNode,
  city: CityNode,
  village: VillageNode
): string {
  if (village.isIsland || /\bisland\b|\batoll\b/i.test(village.name)) return village.name;
  if (city.isIsland || /\bisland\b|\batoll\b/i.test(city.name)) return city.name;
  if (state.isIsland || /\bisland\b|\batoll\b/i.test(state.name)) return state.name;
  return '';
}

/**
 * Automatically detects the user's country, state/province, city, village, and island
 * from GPS coordinates (if supplied) or browser timezone + locale.
 */
export function autoDetectLocationFromSignals(coords?: {
  lat: number;
  lng: number;
}): AutoDetectedLocation {
  if (coords) {
    let bestCountry = ALL_WORLD_COUNTRIES[0];
    let bestState = bestCountry.states[0];
    let bestCity = bestState.cities[0];
    let bestVillage = bestCity.villages[0];
    let minDist = Infinity;

    for (const country of ALL_WORLD_COUNTRIES) {
      for (const state of country.states) {
        for (const city of state.cities) {
          const cityDist = haversineKm(coords.lat, coords.lng, city.lat, city.lng);
          if (cityDist < minDist && city.villages.length > 0) {
            minDist = cityDist;
            bestCountry = country;
            bestState = state;
            bestCity = city;
            bestVillage = city.villages[0];
          }
          for (const village of city.villages) {
            const d = haversineKm(coords.lat, coords.lng, village.lat, village.lng);
            if (d < minDist) {
              minDist = d;
              bestCountry = country;
              bestState = state;
              bestCity = city;
              bestVillage = village;
            }
          }
        }
      }
    }

    const islandName = detectIslandLabel(bestState, bestCity, bestVillage);
    return {
      countryCode: bestCountry.code,
      countryName: bestCountry.name,
      stateName: bestState.name,
      cityName: bestCity.name,
      villageName: bestVillage.name,
      islandName,
      lat: coords.lat,
      lng: coords.lng,
      method: 'gps',
    };
  }

  let detectedCode = 'US';
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz && TIMEZONE_TO_COUNTRY[tz]) {
      detectedCode = TIMEZONE_TO_COUNTRY[tz];
    } else if (typeof navigator !== 'undefined' && navigator.language.includes('-')) {
      const regionPart = navigator.language.split('-')[1]?.toUpperCase();
      if (regionPart && ALL_ISO_REGION_CODES.includes(regionPart)) {
        detectedCode = regionPart;
      }
    }
  } catch {
    detectedCode = 'US';
  }

  const country = getWorldCountry(detectedCode);
  const hint = tz ? TIMEZONE_LOCAL_HINTS[tz] : undefined;
  const state = (hint?.stateName && country.states.find((s) => s.name === hint.stateName)) || country.states[0];
  const city = (hint?.cityName && state.cities.find((c) => c.name === hint.cityName)) || state.cities[0];
  const village = (hint?.villageName && city.villages.find((v) => v.name === hint.villageName)) || city.villages[0];
  const islandName = hint?.islandName || detectIslandLabel(state, city, village);

  return {
    countryCode: country.code,
    countryName: country.name,
    stateName: state.name,
    cityName: city.name,
    villageName: village.name,
    islandName,
    lat: village.lat,
    lng: village.lng,
    method: 'timezone_locale',
  };
}

export interface IslandOption {
  name: string;
  stateName: string;
  cityName: string;
  lat: number;
  lng: number;
}

/**
 * Returns all known Islands for a given country (optionally scoped to a state/province).
 */
export function getCountryIslands(countryCode: string, stateName?: string): IslandOption[] {
  const country = getWorldCountry(countryCode);
  const seen = new Set<string>();
  const list: IslandOption[] = [];

  for (const st of country.states) {
    if (stateName && stateName !== 'ALL' && st.name !== stateName) continue;
    for (const ct of st.cities) {
      if (ct.isIsland && !seen.has(ct.name)) {
        seen.add(ct.name);
        list.push({ name: ct.name, stateName: st.name, cityName: ct.name, lat: ct.lat, lng: ct.lng });
      }
      for (const v of ct.villages) {
        if ((v.isIsland || /\bisland\b|\batoll\b/i.test(v.name)) && !seen.has(v.name)) {
          seen.add(v.name);
          list.push({ name: v.name, stateName: st.name, cityName: ct.name, lat: v.lat, lng: v.lng });
        }
      }
    }
  }
  return list;
}

export interface LocationQuickMatch {
  countryCode: string;
  countryName: string;
  stateName: string;
  cityName: string;
  villageName: string;
  islandName?: string;
  isIsland?: boolean;
  lat: number;
  lng: number;
  displayLabel: string;
}

/**
 * Unified instant location search across Countries, Provinces/States, Cities/Villages,
 * Islands, and Nearest Areas/Localities. Prioritizes the active country first.
 */
export function searchGlobalLocationHierarchy(
  query: string,
  priorityCountryCode?: string,
  limit = 16
): LocationQuickMatch[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];

  const matches: { score: number; item: LocationQuickMatch }[] = [];
  const prio = (priorityCountryCode || '').toUpperCase();

  for (const country of ALL_WORLD_COUNTRIES) {
    const isPrio = country.code === prio;
    const countryBonus = isPrio ? 50 : 0;
    const isIslandNation = ISLAND_NATION_CODES.has(country.code);

    if (
      country.name.toLowerCase().includes(needle) ||
      country.code.toLowerCase() === needle ||
      (needle === 'island' && isIslandNation)
    ) {
      const st = country.states[0];
      const ct = st?.cities[0];
      matches.push({
        score: 90 + countryBonus,
        item: {
          countryCode: country.code,
          countryName: country.name,
          stateName: 'ALL',
          cityName: 'ALL',
          villageName: 'ALL',
          islandName: isIslandNation ? country.name : undefined,
          isIsland: isIslandNation,
          lat: ct?.lat ?? country.lat,
          lng: ct?.lng ?? country.lng,
          displayLabel: `${country.name} (${country.code}) · ${isIslandNation ? 'Island Nation' : 'Whole Country'}`,
        },
      });
    }

    for (const st of country.states) {
      const stateIsIsland = Boolean(st.isIsland || /\bisland\b|\batoll\b/i.test(st.name));
      if (st.name.toLowerCase().includes(needle)) {
        const ct = st.cities[0];
        matches.push({
          score: 85 + countryBonus + (stateIsIsland ? 8 : 0),
          item: {
            countryCode: country.code,
            countryName: country.name,
            stateName: st.name,
            cityName: 'ALL',
            villageName: 'ALL',
            islandName: stateIsIsland ? st.name : undefined,
            isIsland: stateIsIsland,
            lat: ct?.lat ?? country.lat,
            lng: ct?.lng ?? country.lng,
            displayLabel: `${st.name}, ${country.name}`,
          },
        });
      }

      for (const ct of st.cities) {
        const cityIsIsland = Boolean(ct.isIsland || /\bisland\b|\batoll\b/i.test(ct.name));
        if (ct.name.toLowerCase().includes(needle)) {
          matches.push({
            score: 100 + countryBonus + (ct.name.toLowerCase().startsWith(needle) ? 15 : 0) + (cityIsIsland ? 6 : 0),
            item: {
              countryCode: country.code,
              countryName: country.name,
              stateName: st.name,
              cityName: ct.name,
              villageName: 'ALL',
              islandName: cityIsIsland ? ct.name : undefined,
              isIsland: cityIsIsland,
              lat: ct.lat,
              lng: ct.lng,
              displayLabel: `${ct.name}${cityIsIsland ? ' (Island)' : ''}, ${st.name} (${country.code})`,
            },
          });
        }

        for (const v of ct.villages) {
          const vIsIsland = Boolean(v.isIsland || /\bisland\b|\batoll\b/i.test(v.name));
          if (v.name.toLowerCase().includes(needle)) {
            matches.push({
              score: 110 + countryBonus + (v.name.toLowerCase().startsWith(needle) ? 15 : 0) + (vIsIsland ? 8 : 0),
              item: {
                countryCode: country.code,
                countryName: country.name,
                stateName: st.name,
                cityName: ct.name,
                villageName: v.name,
                islandName: vIsIsland ? v.name : undefined,
                isIsland: vIsIsland,
                lat: v.lat,
                lng: v.lng,
                displayLabel: `${v.name}${vIsIsland ? ' (Island)' : ''} · ${ct.name}, ${st.name}`,
              },
            });
          }
        }
      }
    }
  }

  return matches
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((m) => m.item);
}


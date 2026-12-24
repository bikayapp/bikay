/**
 * @fileoverview BIKAY Global Legal-Only Marketplace Policy & Compliance Engine.
 *
 * Single source of truth enforcing that ONLY legal categories, subcategories,
 * products, jobs, and services are permitted across BIKAY worldwide.
 * All illegal goods, illegal jobs, illicit services, and anything prohibited
 * by applicable law are strictly disallowed.
 */

export const LEGAL_ONLY_POLICY_VERSION = '1.0.0';

export type ProhibitedPolicyGroupId =
  | 'weapons_explosives'
  | 'illegal_drugs'
  | 'stolen_counterfeit'
  | 'forged_documents'
  | 'illegal_jobs_exploitation'
  | 'financial_fraud'
  | 'adult_illicit_services'
  | 'cybercrime_hacking'
  | 'illegal_gambling'
  | 'hazardous_wildlife'
  | 'smuggled_unlawful';

export interface ProhibitedPolicyGroup {
  id: ProhibitedPolicyGroupId;
  label: string;
  description: string;
  patterns: RegExp[];
}

export interface LegalComplianceResult {
  allowed: boolean;
  blockedGroups: ProhibitedPolicyGroupId[];
  reasons: string[];
  policyVersion: string;
  policyMessage: string;
}

export const LEGAL_ONLY_NOTICE =
  'Legal items, jobs, and services only. All illegal, prohibited, counterfeit, stolen, or restricted listings are strictly disallowed.';

export const PROHIBITED_POLICY_GROUPS: ProhibitedPolicyGroup[] = [
  {
    id: 'weapons_explosives',
    label: 'Illegal Weapons & Explosives',
    description: 'Firearms, ammunition, silencers, explosives, bombs, and banned weapons.',
    patterns: [
      /\b(ak[\s-]?47|ar[\s-]?15|glock|beretta|kalashnikov|machine\s*guns?|assault\s*rifles?|sniper\s*rifles?|unlicensed\s+(?:guns?|firearms?|pistols?|weapons?|ammo|ammunition)|ghost\s*guns?|illegal\s+(?:guns?|firearms?|pistols?|weapons?|ammo|ammunition|explosives?))\b/i,
      /\b(hand\s*grenade|bomb\s+making|explosive\s+(?:device|material)|c4\s+explosive|dynamite|gun\s*powder|tnt\s+for\s+sale|silencer\s+for\s+(?:gun|pistol|rifle)|suppressor\s+for\s+(?:gun|pistol|rifle))\b/i,
      /\b(live\s+ammunition|bullets?\s+for\s+sale|ammo\s+box|brass\s+knuckles|switchblade)\b/i,
    ],
  },
  {
    id: 'illegal_drugs',
    label: 'Illegal Drugs & Narcotics',
    description: 'Narcotics, controlled substances, unlicensed prescription drugs, and illicit drug kits.',
    patterns: [
      /\b(cocaine|heroin|methamphetamine|crystal\s*meth|ecstasy|mdma|lsd|fentanyl|opium|charas|hashish|ganja|marijuana\s+for\s+sale|weed\s+for\s+sale|cannabis\s+for\s+sale|illegal\s+drugs?)\b/i,
      /\b(controlled\s+substance|unlicensed\s+(?:steroids?|prescription|medicine)|narcotics?\s+for\s+sale|ketamine|tramadol\s+without\s+prescription|xanax\s+without\s+prescription)\b/i,
    ],
  },
  {
    id: 'stolen_counterfeit',
    label: 'Stolen & Counterfeit Goods',
    description: 'Stolen property, knock-offs, fake branded items, and pirated software or media.',
    patterns: [
      /\b(stolen\s+(?:phone|iphone|car|bike|laptop|watch|goods|property|item|card)|chori\s+ka|hot\s+merchandise)\b/i,
      /\b(counterfeit|fake\s+(?:currency|money|notes?|banknotes?|rolex|iphone|branded|docs?)|first\s*copy\s+illegal|pirated\s+(?:software|movie|game|license)|cracked\s+license\s+key)\b/i,
    ],
  },
  {
    id: 'forged_documents',
    label: 'Forged IDs & Fake Documents',
    description: 'Fake passports, visas, national IDs, driving licenses, degrees, and certificates.',
    patterns: [
      /\b(fake\s+(?:passport|visa|id\s*card|cnic|aadhaar|nik|ic|driving\s*licen[cs]e|degree|diploma|certificate|bank\s+statement|salary\s+slip|stamp|signature)|forged\s+(?:document|id|passport|visa|certificate)|novelty\s+passport|blank\s+passport)\b/i,
    ],
  },
  {
    id: 'illegal_jobs_exploitation',
    label: 'Illegal Jobs & Exploitation',
    description: 'Human trafficking, forced/child labor, money-mule hiring, smuggling jobs, and scam recruitment.',
    patterns: [
      /\b(illegal\s+job|money\s*mule|bank\s+account\s+rent|rent\s+your\s+bank\s+account|smuggl(?:ing|e)\s+job|drug\s+courier|forced\s+labor|child\s+labor|human\s+trafficking|organ\s+sale|sell\s+(?:kidney|organ)|illegal\s+visa\s+job)\b/i,
      /\b(guaranteed\s+visa\s+without\s+embassy|dunki\s+route|illegal\s+border\s+crossing|no\s+questions\s+asked\s+cash\s+job|earn\s+by\s+forwarding\s+otp)\b/i,
    ],
  },
  {
    id: 'financial_fraud',
    label: 'Financial Fraud & Money Laundering',
    description: 'Money laundering, stolen cards, phishing, Ponzi/pyramid schemes, and payment scams.',
    patterns: [
      /\b(money\s+launder(?:ing)?|black\s+money\s+to\s+white|hawala|hundi\s+service|ponzi\s+scheme|pyramid\s+scheme|guaranteed\s+crypto|double\s+your\s+money|cvv\s+dumps?|fullz|cloned\s+card|skimmer|atm\s+skimmer)\b/i,
      /\b(western\s+union\s+only|wire\s+transfer\s+only|gift\s+card\s+payment\s+only|send\s+otp|whatsapp\s+me\s+password|buy\s+bank\s+logs)\b/i,
    ],
  },
  {
    id: 'adult_illicit_services',
    label: 'Adult & Illicit Services',
    description: 'Escort, prostitution, sexually explicit, or otherwise unlawful personal services.',
    patterns: [
      /\b(escort\s+service|call\s+girl|call\s+boy|prostitution|paid\s+sex|adult\s+service|happy\s+ending\s+massage|sex\s+chat\s+paid|porn(?:ography)?\s+for\s+sale|explicit\s+content\s+for\s+sale)\b/i,
    ],
  },
  {
    id: 'cybercrime_hacking',
    label: 'Cybercrime, Hacking & Account Theft',
    description: 'Hacking-for-hire, malware, phishing kits, SIM-swap services, and stolen accounts.',
    patterns: [
      /\b(hire\s+a\s+hacker|hack\s+(?:whatsapp|instagram|facebook|gmail|bank|account|phone)|spyware\s+install|ransomware|malware\s+for\s+sale|ddos\s+for\s+hire|phishing\s+kit|sim\s+swap\s+service|imei\s+(?:change|repair\s+illegal|patch)|bypass\s+icloud\s+lock\s+illegal|stolen\s+account)\b/i,
    ],
  },
  {
    id: 'illegal_gambling',
    label: 'Illegal Gambling & Unlicensed Betting',
    description: 'Unlicensed betting, match fixing, rigged casinos, and illegal lotteries.',
    patterns: [
      /\b(illegal\s+(?:gambling|betting|casino|lottery)|match\s+fixing|satta\s+matka|fixed\s+match\s+tips|underground\s+casino|unlicensed\s+betting)\b/i,
    ],
  },
  {
    id: 'hazardous_wildlife',
    label: 'Hazardous Materials & Protected Wildlife',
    description: 'Toxic chemicals, radioactive items, human remains, ivory, and endangered species.',
    patterns: [
      /\b(ivory\s+for\s+sale|endangered\s+(?:species|animal|wildlife)|poached\s+animal|tiger\s+skin|rhino\s+horn|pangolin\s+scales?|radioactive\s+material|uranium\s+for\s+sale|poison\s+for\s+sale|cyanide|ricin|human\s+remains)\b/i,
    ],
  },
  {
    id: 'smuggled_unlawful',
    label: 'Smuggled & Prohibited Goods/Services',
    description: 'Any item, job, or service advertised as illegal, banned, non-legal, or smuggled.',
    patterns: [
      /\b(smuggled\s+(?:goods?|phones?|cars?|gold|fuel|alcohol|liquor|cigarettes?|items?|products?)|non[\s-]?custom[\s-]?paid\s+smuggled|black\s+market|dark\s*web\s+vendor|illegal\s+(?:products?|items?|goods?|services?|jobs?|work|business(?:es)?|trade|alcohol|liquor|categories|category)|banned\s+(?:items?|products?|goods?|drugs?|weapons?|services?|jobs?)|prohibited\s+(?:items?|products?|goods?|services?|jobs?|categories|category)|not\s+allowed\s+by\s+law|unlawful\s+(?:services?|jobs?|items?|products?|goods?))\b/i,
    ],
  },
];

// Restricted-by-country extra notes (always additive to global baseline)
const COUNTRY_SPECIFIC_NOTES: Record<string, string> = {
  PK: 'All listings must comply with Pakistani law (including PTA compliance for mobile devices and valid vehicle registration).',
  ID: 'All listings must comply with Indonesian law (including BPOM/Kominfo rules where applicable and lawful vehicle/property papers).',
  MY: 'All listings must comply with Malaysian law and licensing rules for regulated goods and services.',
  SG: 'All listings must comply with Singapore law (including MAS, LTA/COE, and HDB regulations where applicable).',
  BD: 'All listings must comply with Bangladesh law and applicable licensing regulations.',
  AF: 'All listings must strictly comply with local law; restricted and regulated categories remain disabled.',
  IN: 'All listings must comply with Indian law (including RBI, IT Act, and state-level regulations).',
  NP: 'All listings must comply with Nepal law and applicable licensing regulations.',
  CN: 'All listings must comply with PRC law; restricted categories and regulated features remain disabled pending review.',
};

export function getCountryLegalNote(countryCode?: string): string {
  const code = (countryCode || '').toUpperCase().trim();
  return (
    COUNTRY_SPECIFIC_NOTES[code] ||
    'All categories, jobs, products, and services must comply with applicable local and international laws.'
  );
}

function normalizeScanText(parts: Array<string | undefined | null>): string {
  return parts
    .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    .join(' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // strip zero-width evasion chars
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkLegalCompliance(input: {
  title?: string;
  description?: string;
  categoryName?: string;
  subcategoryName?: string;
  tags?: string[];
  countryCode?: string;
}): LegalComplianceResult {
  const combined = normalizeScanText([
    input.title,
    input.description,
    input.categoryName,
    input.subcategoryName,
    ...(input.tags || []),
  ]);

  if (!combined) {
    return {
      allowed: true,
      blockedGroups: [],
      reasons: [],
      policyVersion: LEGAL_ONLY_POLICY_VERSION,
      policyMessage: LEGAL_ONLY_NOTICE,
    };
  }

  const blockedGroups: ProhibitedPolicyGroupId[] = [];
  const reasons: string[] = [];

  for (const group of PROHIBITED_POLICY_GROUPS) {
    const matched = group.patterns.some((re) => re.test(combined));
    if (matched) {
      blockedGroups.push(group.id);
      reasons.push(`Not allowed under "${group.label}" — ${group.description}`);
    }
  }

  return {
    allowed: blockedGroups.length === 0,
    blockedGroups,
    reasons,
    policyVersion: LEGAL_ONLY_POLICY_VERSION,
    policyMessage:
      blockedGroups.length === 0
        ? getCountryLegalNote(input.countryCode)
        : `Listing blocked: BIKAY allows only legal items, jobs, and services. ${reasons[0]}`,
  };
}

export function checkCategoryLegalCompliance(
  name: string,
  description?: string,
  countryCode?: string
): LegalComplianceResult {
  return checkLegalCompliance({
    title: name,
    description,
    categoryName: name,
    countryCode,
  });
}

export function getPublicLegalPolicySummary(countryCode?: string) {
  return {
    version: LEGAL_ONLY_POLICY_VERSION,
    principle: 'Legal categories, products, jobs, and services only.',
    countryNote: getCountryLegalNote(countryCode),
    prohibitedGroups: PROHIBITED_POLICY_GROUPS.map((g) => ({
      id: g.id,
      label: g.label,
      description: g.description,
    })),
  };
}

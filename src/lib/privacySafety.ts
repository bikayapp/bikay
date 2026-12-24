import type { ProfilePrivacySettings } from '../types/marketplace';

export type LocationPrivacyLevel = NonNullable<ProfilePrivacySettings['showLocationLevel']>;

export interface SafeLocationInput {
  village?: string;
  city?: string;
  state?: string;
  countryCode?: string;
  countryName?: string;
}

/**
 * Formats a public location string while strictly honoring the member's
 * location privacy precision (`full` | `city_only` | `country_only`).
 */
export function formatPrivacySafeLocation(
  location: SafeLocationInput,
  level: LocationPrivacyLevel = 'full'
): { label: string; isMasked: boolean } {
  const countryLabel = location.countryName || location.countryCode || '';
  if (level === 'country_only') {
    return {
      label: countryLabel ? `${countryLabel}` : 'Protected Area',
      isMasked: true,
    };
  }
  if (level === 'city_only') {
    const parts = [location.city, location.state, location.countryCode].filter(Boolean);
    return {
      label: parts.length > 0 ? parts.join(', ') : countryLabel || 'Protected Area',
      isMasked: Boolean(location.village),
    };
  }
  const fullParts = [
    location.village,
    location.city,
    location.state,
    location.countryCode,
  ].filter(Boolean);
  return {
    label: fullParts.length > 0 ? fullParts.join(', ') : countryLabel || 'Location not set',
    isMasked: false,
  };
}

export interface ChatSafetyFinding {
  severity: 'critical' | 'warning';
  reason: string;
}

const CRITICAL_CREDENTIAL_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(send otp|share otp|my otp|verification code|bank pin|atm pin|share code|cvv|passcode|password is|login password|upi pin)\b/i,
    reason: 'Never share OTP, PIN, CVV, password, or 6-digit handover codes in chat before in-person inspection.',
  },
];

const SCAM_RISK_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(western union|moneygram|wire transfer|gift card|steam card|apple card|advance deposit|token money|bayana|booking fee|easypaisa advance|jazzcash advance|paytm advance|screenshot payment|shipping agent|courier fee first)\b/i,
    reason: 'Advance deposit or gift-card payment request detected — keep payments inside Escrow or Cash on Delivery after inspection.',
  },
  {
    pattern: /\b(usdt|bitcoin|btc|eth|crypto wallet|binance pay|seed phrase)\b/i,
    reason: 'Off-platform crypto payment request detected — avoid irreversible transfers for marketplace items.',
  },
  {
    pattern: /\b(t\.me\/|bit\.ly|tinyurl\.com|cutt\.ly|rb\.gy|shorturl\.at|whatsapp me on|text me on whatsapp|https?:\/\/)\b/i,
    reason: 'External link or off-platform chat redirect detected — verify carefully before clicking or leaving Bikay.',
  },
  {
    pattern: /\b(qr code.*pay|scan.*receive money|enter pin.*receive)\b/i,
    reason: 'Remember: scanning a QR code or entering a PIN only SENDS money, never receives it.',
  },
];

/**
 * Inspects a message or draft for scam lures, phishing redirects,
 * and accidental credential/OTP exposure.
 */
export function detectChatSafetyRisk(text?: string | null): ChatSafetyFinding | null {
  if (!text) return null;
  for (const rule of CRITICAL_CREDENTIAL_PATTERNS) {
    if (rule.pattern.test(text)) {
      return { severity: 'critical', reason: rule.reason };
    }
  }
  for (const rule of SCAM_RISK_PATTERNS) {
    if (rule.pattern.test(text)) {
      return { severity: 'warning', reason: rule.reason };
    }
  }
  return null;
}

export function detectSuspiciousChatContent(text?: string | null): string | null {
  return detectChatSafetyRisk(text)?.reason || null;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3;
  label: 'Too short' | 'Weak' | 'Fair' | 'Strong';
  hint: string;
}

/**
 * Evaluates password strength for registration with clear, friendly guidance.
 */
export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password || password.length < 6) {
    return { score: 0, label: 'Too short', hint: 'Use at least 6 characters.' };
  }
  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[0-9]/.test(password)) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;

  if (points <= 1) {
    return { score: 1, label: 'Weak', hint: 'Add numbers or make it 8+ characters.' };
  }
  if (points <= 3) {
    return { score: 2, label: 'Fair', hint: 'Add an uppercase letter or symbol for max safety.' };
  }
  return { score: 3, label: 'Strong', hint: 'Strong password — great account protection.' };
}

export interface PrivacyShieldItem {
  id: string;
  label: string;
  passed: boolean;
  actionLabel?: string;
}

export interface PrivacyShieldSummary {
  passedCount: number;
  totalCount: number;
  percent: number;
  tier: 'Needs Attention' | 'Good' | 'Strong';
  items: PrivacyShieldItem[];
}

export function computePrivacySafetyScore(params: {
  emailVerified: boolean;
  requireMeetupPin: boolean;
  loginAlerts: boolean;
  twoStepEmailLock: boolean;
  locationLevel?: LocationPrivacyLevel;
  allowDirectMessages?: ProfilePrivacySettings['allowDirectMessages'];
}): PrivacyShieldSummary {
  const items: PrivacyShieldItem[] = [
    {
      id: 'email_verified',
      label: 'Verified Email Address',
      passed: params.emailVerified,
      actionLabel: params.emailVerified ? undefined : 'Verify',
    },
    {
      id: 'login_alerts',
      label: 'Sign-In Security Alerts',
      passed: params.loginAlerts,
      actionLabel: params.loginAlerts ? undefined : 'Turn on',
    },
    {
      id: 'two_step',
      label: 'Two-Step Account Lock',
      passed: params.twoStepEmailLock,
      actionLabel: params.twoStepEmailLock ? undefined : 'Enable',
    },
    {
      id: 'meetup_pin',
      label: '6-Digit Handover PIN',
      passed: params.requireMeetupPin,
      actionLabel: params.requireMeetupPin ? undefined : 'Enable',
    },
    {
      id: 'location_privacy',
      label: 'Location Masked / Controlled',
      passed: params.locationLevel === 'city_only' || params.locationLevel === 'country_only',
      actionLabel:
        params.locationLevel === 'city_only' || params.locationLevel === 'country_only'
          ? undefined
          : 'Mask Area',
    },
    {
      id: 'chat_access',
      label: 'Verified-Only Chat Filter',
      passed: params.allowDirectMessages === 'verified_only',
      actionLabel: params.allowDirectMessages === 'verified_only' ? undefined : 'Restrict',
    },
  ];

  const passedCount = items.filter((i) => i.passed).length;
  const totalCount = items.length;
  const percent = Math.round((passedCount / totalCount) * 100);
  const tier: PrivacyShieldSummary['tier'] =
    passedCount >= 5 ? 'Strong' : passedCount >= 3 ? 'Good' : 'Needs Attention';

  return { passedCount, totalCount, percent, tier, items };
}

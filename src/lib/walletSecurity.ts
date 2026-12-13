import { convertCurrency } from '../data/localization';
import type { CurrencyCode, UserPublic, VerificationStatus, WalletAccount } from '../types/marketplace';

/**
 * Cryptographically hashes a 4-6 digit Wallet PIN using a 16-byte random salt + SHA-256.
 * Plaintext PINs are never stored in Firestore.
 */
export async function hashWalletPin(pin: string): Promise<string> {
  const clean = pin.trim();
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = Array.from(saltBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const encoded = new TextEncoder().encode(`${saltHex}:${clean}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const hashHex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `v1$${saltHex}$${hashHex}`;
}

export async function verifyWalletPin(pin: string, storedHash?: string): Promise<boolean> {
  if (!storedHash) return true;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;
  const [, saltHex, expectedHex] = parts;
  const encoded = new TextEncoder().encode(`${saltHex}:${pin.trim()}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const actualHex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i += 1) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateGiftVoucherCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let body = '';
  for (let i = 0; i < 8; i += 1) {
    body += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return `BKY-${body.slice(0, 4)}-${body.slice(4, 8)}`;
}

export function normalizeGiftVoucherCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
}

export function giftTransferDocIdFromCode(rawCode: string): string {
  return `gift_${normalizeGiftVoucherCode(rawCode)}`;
}

export interface WalletRewardDefinition {
  id: string;
  title: string;
  description: string;
  rewardUsd: number;
  requirementLabel: string;
  isEligible: (userPublic: UserPublic | null, wallet: WalletAccount | null) => boolean;
}

export const WALLET_REWARD_CATALOG: WalletRewardDefinition[] = [
  {
    id: 'welcome_wallet_bonus',
    title: 'Welcome Marketplace Bonus',
    description: 'Verified email starter credit usable for escrow purchases, boosts, or P2P gifts.',
    rewardUsd: 10,
    requirementLabel: 'Email-verified account',
    isEligible: (pub) => Boolean(pub?.uid),
  },
  {
    id: 'security_pin_bonus',
    title: 'Security Shield Reward',
    description: 'Earned when you protect your Wallet with a 4-6 digit Security PIN.',
    rewardUsd: 5,
    requirementLabel: 'Wallet PIN enabled',
    isEligible: (_pub, wal) => Boolean(wal?.pinHash && wal.pinHash.length > 10),
  },
  {
    id: 'kyc_verified_bonus',
    title: 'KYC Verified Member Bonus',
    description: 'Reward for completing Identity KYC verification and unlocking high transaction limits.',
    rewardUsd: 25,
    requirementLabel: 'Identity KYC Verified',
    isEligible: (pub) => pub?.verificationStatus === 'verified',
  },
  {
    id: 'store_merchant_bonus',
    title: 'Merchant Storefront Kickoff',
    description: 'Credit for opening an official seller storefront on the marketplace.',
    rewardUsd: 20,
    requirementLabel: 'Active Seller Store',
    isEligible: (pub) => Boolean(pub?.hasStore),
  },
  {
    id: 'active_seller_bonus',
    title: 'First Escrow Sale Milestone',
    description: 'Loyalty reward after completing your first verified marketplace sale.',
    rewardUsd: 15,
    requirementLabel: '1+ Completed Sale',
    isEligible: (pub) => (pub?.completedSales ?? 0) >= 1,
  },
];

export interface WalletTierLimits {
  tierLabel: string;
  dailyDepositUsd: number;
  dailyTransferUsd: number;
  dailyWithdrawUsd: number;
  depositDisplay: number;
  transferDisplay: number;
  withdrawDisplay: number;
}

export function getWalletLimits(
  verificationStatus: VerificationStatus | undefined,
  targetCurrency: CurrencyCode,
  customDailyLimitUsd?: number
): WalletTierLimits {
  const isVerified = verificationStatus === 'verified';
  const baseTransfer =
    typeof customDailyLimitUsd === 'number' && customDailyLimitUsd > 0
      ? customDailyLimitUsd
      : isVerified
      ? 5000
      : 250;
  const dailyDepositUsd = isVerified ? Math.max(baseTransfer * 2, 10000) : Math.max(baseTransfer, 500);
  const dailyWithdrawUsd = isVerified ? baseTransfer : 100;

  const round = (usd: number) => Math.round(convertCurrency(usd, 'USD', targetCurrency));

  return {
    tierLabel:
      typeof customDailyLimitUsd === 'number' && customDailyLimitUsd > 0
        ? 'Admin Custom Tier'
        : isVerified
        ? 'KYC Verified Tier'
        : 'Starter Unverified Tier',
    dailyDepositUsd,
    dailyTransferUsd: baseTransfer,
    dailyWithdrawUsd,
    depositDisplay: round(dailyDepositUsd),
    transferDisplay: round(baseTransfer),
    withdrawDisplay: round(dailyWithdrawUsd),
  };
}

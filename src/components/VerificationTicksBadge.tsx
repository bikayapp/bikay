import React from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Megaphone,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
} from 'lucide-react';
import { useBikay } from '../context/BikayContext';
import type { TickDefinition, TickIconName } from '../types/marketplace';

interface VerificationTicksBadgeProps {
  grantedTicks?: string[];
  legacyVerified?: boolean;
  teamRoleTitle?: string;
  subscriptionTier?: string;
  compact?: boolean;
  showLabels?: boolean;
  maxVisible?: number;
}

export function renderTickIcon(
  iconName: TickIconName,
  className: string,
  colorHex: string
): React.ReactNode {
  const props = {
    className,
    style: { color: colorHex },
    fill: colorHex,
    fillOpacity: 0.16,
  };
  switch (iconName) {
    case 'store':
      return <Store {...props} />;
    case 'megaphone':
      return <Megaphone {...props} />;
    case 'shopping_bag':
      return <ShoppingBag {...props} />;
    case 'crown':
      return <Crown {...props} />;
    case 'shield':
      return <ShieldCheck {...props} />;
    case 'award':
      return <Award {...props} />;
    case 'star':
      return <Star {...props} fillOpacity={0.3} />;
    case 'check':
    default:
      return <CheckCircle2 {...props} />;
  }
}

/**
 * Renders verified user ticks, membership ticks, and official team role badges
 * using crisp minimal icons and short titles with zero visual clutter.
 */
export const VerificationTicksBadge: React.FC<VerificationTicksBadgeProps> = ({
  grantedTicks,
  legacyVerified,
  teamRoleTitle,
  subscriptionTier,
  compact = false,
  showLabels = false,
  maxVisible = 5,
}) => {
  const { tickDefinitions } = useBikay();

  const resolvedIds = new Set<string>(grantedTicks || []);
  if (legacyVerified && resolvedIds.size === 0) {
    resolvedIds.add('identity_tick');
  }
  if (subscriptionTier === 'gold' && !resolvedIds.has('gold_tick')) {
    resolvedIds.add('gold_tick');
  } else if (subscriptionTier === 'premium' && !resolvedIds.has('pro_tick')) {
    resolvedIds.add('pro_tick');
  }

  const matchedTicks: TickDefinition[] = tickDefinitions.filter((t) => resolvedIds.has(t.id));
  if (matchedTicks.length === 0 && !teamRoleTitle) return null;

  const visibleTicks = matchedTicks.slice(0, maxVisible);
  const teamTick = visibleTicks.find((t) => t.category === 'team');
  const displayTeamText = teamRoleTitle?.trim() || teamTick?.shortLabel || '';

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 align-middle">
      {visibleTicks.map((tick) => {
        if (showLabels) {
          return (
            <span
              key={tick.id}
              title={tick.description}
              className="inline-flex items-center gap-1 rounded-md border bg-white dark:bg-[#0B1211] px-2 py-0.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100"
              style={{ borderColor: `${tick.colorHex}40` }}
            >
              {renderTickIcon(tick.iconName, 'h-3.5 w-3.5 shrink-0', tick.colorHex)}
              <span>{tick.shortLabel}</span>
            </span>
          );
        }

        return (
          <span
            key={tick.id}
            title={`${tick.label}: ${tick.description}`}
            aria-label={tick.label}
            className={`inline-flex items-center justify-center rounded-full shrink-0 ${
              compact ? 'h-4.5 w-4.5' : 'h-5 w-5'
            }`}
            style={{
              backgroundColor: `${tick.colorHex}1A`,
              boxShadow: `inset 0 0 0 1px ${tick.colorHex}33`,
            }}
          >
            {renderTickIcon(
              tick.iconName,
              compact ? 'h-3 w-3' : 'h-3.5 w-3.5',
              tick.colorHex
            )}
          </span>
        );
      })}

      {!showLabels && displayTeamText && (
        <span
          className="inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
          style={{
            borderColor: teamTick?.colorHex || '#0D4A47',
            color: teamTick?.colorHex || '#0D4A47',
          }}
        >
          {displayTeamText}
        </span>
      )}
    </span>
  );
};

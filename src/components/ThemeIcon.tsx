import React from 'react';
import {
  Activity,
  Anchor,
  Award,
  Baby,
  BarChart3,
  Bell,
  Bike,
  Bookmark,
  Box,
  Briefcase,
  Building2,
  Camera,
  Car,
  Compass,
  Cpu,
  CreditCard,
  Crown,
  Filter,
  Flame,
  Gauge,
  Gem,
  Globe,
  Headphones,
  Heart,
  HelpCircle,
  Home,
  KeyRound,
  Landmark,
  Laptop,
  Layers,
  LayoutGrid,
  LifeBuoy,
  LocateFixed,
  Mail,
  Map,
  MapPin,
  Megaphone,
  Menu,
  MessageSquare,
  MessagesSquare,
  MoreHorizontal,
  Music,
  Navigation,
  Package,
  Palette,
  PanelLeft,
  PawPrint,
  Plus,
  Radar,
  ScanSearch,
  Search,
  Send,
  Shield,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sofa,
  Sparkles,
  Sprout,
  Store,
  Tag,
  Tractor,
  Truck,
  User,
  Utensils,
  Wallet,
  Warehouse,
  Watch,
  Wrench,
  Zap,
} from 'lucide-react';
import { useBikay } from '../context/BikayContext';
import { ICON_STROKE_MAP } from '../data/siteTemplates';
import type {
  ThemeIconChoice,
  ThemeIconPack,
  ThemeIconSlot,
  ThemeIconTileStyle,
} from '../types/marketplace';

const ICON_COMPONENTS: Record<
  ThemeIconChoice,
  React.ComponentType<{
    className?: string;
    strokeWidth?: number;
    fill?: string;
    fillOpacity?: number;
  }>
> = {
  compass: Compass,
  globe: Globe,
  sparkles: Sparkles,
  layout_grid: LayoutGrid,
  search: Search,
  scan_search: ScanSearch,
  plus: Plus,
  tag: Tag,
  megaphone: Megaphone,
  camera: Camera,
  zap: Zap,
  flame: Flame,
  gem: Gem,
  package: Package,
  shopping_bag: ShoppingBag,
  shopping_cart: ShoppingCart,
  store: Store,
  box: Box,
  layers: Layers,
  sofa: Sofa,
  watch: Watch,
  smartphone: Smartphone,
  cpu: Cpu,
  wrench: Wrench,
  briefcase: Briefcase,
  building: Building2,
  home: Home,
  landmark: Landmark,
  map_pin: MapPin,
  locate_fixed: LocateFixed,
  map: Map,
  radar: Radar,
  key: KeyRound,
  car: Car,
  gauge: Gauge,
  bike: Bike,
  truck: Truck,
  navigation: Navigation,
  message_square: MessageSquare,
  mail: Mail,
  send: Send,
  messages_square: MessagesSquare,
  activity: Activity,
  bell: Bell,
  bookmark: Bookmark,
  bar_chart: BarChart3,
  user: User,
  shield_check: ShieldCheck,
  award: Award,
  crown: Crown,
  wallet: Wallet,
  credit_card: CreditCard,
  life_buoy: LifeBuoy,
  headphones: Headphones,
  shield: Shield,
  help_circle: HelpCircle,
  sliders: SlidersHorizontal,
  filter: Filter,
  menu: Menu,
  panel_left: PanelLeft,
  more_horizontal: MoreHorizontal,
  baby: Baby,
  heart: Heart,
  laptop: Laptop,
  music: Music,
  palette: Palette,
  paw_print: PawPrint,
  sprout: Sprout,
  utensils: Utensils,
  anchor: Anchor,
  tractor: Tractor,
  warehouse: Warehouse,
};

interface ThemeIconProps {
  slot?: ThemeIconSlot;
  choice?: ThemeIconChoice;
  packOverride?: ThemeIconPack;
  tileStyleOverride?: ThemeIconTileStyle;
  withTile?: boolean;
  filled?: boolean;
  className?: string;
}

/**
 * Renders an icon mapped by the active SiteTheme configuration, scaling stroke
 * weights cleanly for editorial, standard, or bold Smart TV legibility, with
 * optional framed icon-menu container and subtle duotone fill support.
 */
export const ThemeIcon: React.FC<ThemeIconProps> = ({
  slot,
  choice,
  packOverride,
  tileStyleOverride,
  withTile = false,
  filled = false,
  className = 'h-4 w-4',
}) => {
  const { siteTheme } = useBikay();
  const resolvedChoice: ThemeIconChoice =
    choice || (slot ? siteTheme.iconMap[slot] : undefined) || 'compass';
  const pack = packOverride || siteTheme.iconPack;
  const strokeWidth = ICON_STROKE_MAP[pack] || 1.9;
  const IconComp = ICON_COMPONENTS[resolvedChoice] || Compass;
  const tileStyle = tileStyleOverride || siteTheme.iconTileStyle || 'soft_tint';
  const useDuotoneFill = filled || pack === 'duotone_tile';
  const iconNode = (
    <IconComp
      className={className}
      strokeWidth={strokeWidth}
      fill={useDuotoneFill ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.16 : pack === 'duotone_tile' ? 0.12 : undefined}
    />
  );

  if (withTile && tileStyle !== 'bare') {
    return (
      <span
        className={`bk-icon-tile inline-flex items-center justify-center shrink-0 ${
          tileStyle === 'bordered_tile'
            ? 'border border-current/20 p-1.5'
            : 'p-1.5'
        }`}
      >
        {iconNode}
      </span>
    );
  }

  return iconNode;
};

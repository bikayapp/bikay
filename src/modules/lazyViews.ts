import { lazy } from 'react';

/**
 * Centralized lazy-loaded route/modal registry.
 * Keeps App.tsx clean and allows prefetching heavy modules on hover/focus.
 */

export const loadActivityDashboard = () =>
  import('../components/ActivityDashboard').then((m) => ({ default: m.ActivityDashboard }));
export const loadAdminDashboard = () =>
  import('../components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }));
export const loadAdminTaxonomyManager = () =>
  import('../components/AdminTaxonomyManager').then((m) => ({ default: m.AdminTaxonomyManager }));
export const loadAdminTeamDashboard = () =>
  import('../components/AdminTeamDashboard').then((m) => ({ default: m.AdminTeamDashboard }));
export const loadAuthModal = () =>
  import('../components/AuthModal').then((m) => ({ default: m.AuthModal }));
export const loadCartDrawer = () =>
  import('../components/CartDrawer').then((m) => ({ default: m.CartDrawer }));
export const loadChatWorkspace = () =>
  import('../components/ChatWorkspace').then((m) => ({ default: m.ChatWorkspace }));
export const loadCreateAdModal = () =>
  import('../components/CreateAdModal').then((m) => ({ default: m.CreateAdModal }));
export const loadInterstitialAdOverlay = () =>
  import('../components/InterstitialAdOverlay').then((m) => ({
    default: m.InterstitialAdOverlay,
  }));
export const loadListingDetailPage = () =>
  import('../components/ListingDetailModal').then((m) => ({ default: m.ListingDetailPage }));
export const loadLocationExplorerModal = () =>
  import('../components/LocationExplorerModal').then((m) => ({
    default: m.LocationExplorerModal,
  }));
export const loadProfileSettingsView = () =>
  import('../components/ProfileSettingsView').then((m) => ({ default: m.ProfileSettingsView }));
export const loadPublicUserProfileModal = () =>
  import('../components/PublicUserProfileModal').then((m) => ({
    default: m.PublicUserProfileModal,
  }));
export const loadRegistrationLocationModal = () =>
  import('../components/RegistrationLocationModal').then((m) => ({
    default: m.RegistrationLocationModal,
  }));
export const loadReportTargetModal = () =>
  import('../components/ReportTargetModal').then((m) => ({ default: m.ReportTargetModal }));
export const loadSellListingModal = () =>
  import('../components/SellListingModal').then((m) => ({ default: m.SellListingModal }));
export const loadShopsDirectoryView = () =>
  import('../components/ShopsDirectoryView').then((m) => ({ default: m.ShopsDirectoryView }));
export const loadSlideMenuDrawer = () =>
  import('../components/SlideMenuDrawer').then((m) => ({ default: m.SlideMenuDrawer }));
export const loadSupportCenterModal = () =>
  import('../components/SupportCenterModal').then((m) => ({ default: m.SupportCenterModal }));
export const loadWalletModal = () =>
  import('../components/WalletModal').then((m) => ({ default: m.WalletModal }));

export const ActivityDashboard = lazy(loadActivityDashboard);
export const AdminDashboard = lazy(loadAdminDashboard);
export const AdminTaxonomyManager = lazy(loadAdminTaxonomyManager);
export const AdminTeamDashboard = lazy(loadAdminTeamDashboard);
export const AuthModal = lazy(loadAuthModal);
export const CartDrawer = lazy(loadCartDrawer);
export const ChatWorkspace = lazy(loadChatWorkspace);
export const CreateAdModal = lazy(loadCreateAdModal);
export const InterstitialAdOverlay = lazy(loadInterstitialAdOverlay);
export const ListingDetailPage = lazy(loadListingDetailPage);
export const LocationExplorerModal = lazy(loadLocationExplorerModal);
export const ProfileSettingsView = lazy(loadProfileSettingsView);
export const PublicUserProfileModal = lazy(loadPublicUserProfileModal);
export const RegistrationLocationModal = lazy(loadRegistrationLocationModal);
export const ReportTargetModal = lazy(loadReportTargetModal);
export const SellListingModal = lazy(loadSellListingModal);
export const ShopsDirectoryView = lazy(loadShopsDirectoryView);
export const SlideMenuDrawer = lazy(loadSlideMenuDrawer);
export const SupportCenterModal = lazy(loadSupportCenterModal);
export const WalletModal = lazy(loadWalletModal);

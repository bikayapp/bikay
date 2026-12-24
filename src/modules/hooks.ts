import { useBikay } from '../context/BikayContext';

/**
 * Domain-scoped hook facades over BikayContext.
 * Keeps feature modules clean and decoupled from unrelated context slices.
 */

export function useAuthModule() {
  const ctx = useBikay();
  return {
    authReady: ctx.authReady,
    user: ctx.user,
    realUser: ctx.realUser,
    userPublic: ctx.userPublic,
    userPrivate: ctx.userPrivate,
    isImpersonating: ctx.isImpersonating,
    impersonatedUid: ctx.impersonatedUid,
    needsLocationRegistration: ctx.needsLocationRegistration,
    pendingRegistrationCountry: ctx.pendingRegistrationCountry,
    authModalState: ctx.authModalState,
    openAuthModal: ctx.openAuthModal,
    closeAuthModal: ctx.closeAuthModal,
    signInWithGoogle: ctx.signInWithGoogle,
    signInWithEmail: ctx.signInWithEmail,
    registerWithEmail: ctx.registerWithEmail,
    sendPasswordReset: ctx.sendPasswordReset,
    resendVerificationEmail: ctx.resendVerificationEmail,
    refreshCurrentUser: ctx.refreshCurrentUser,
    signOutUser: ctx.signOutUser,
    completeRegistrationLocation: ctx.completeRegistrationLocation,
    cancelLocationRegistration: ctx.cancelLocationRegistration,
    exitImpersonation: ctx.exitImpersonation,
  };
}

export function useLocationModule() {
  const ctx = useBikay();
  return {
    homeCountry: ctx.homeCountry,
    homeCountryLocked: ctx.homeCountryLocked,
    browseCountryCode: ctx.browseCountryCode,
    browseCountry: ctx.browseCountry,
    setBrowseCountryCode: ctx.setBrowseCountryCode,
    resetToHomeCountry: ctx.resetToHomeCountry,
    runAutoLocationDetector: ctx.runAutoLocationDetector,
    showLocationPicker: ctx.showLocationPicker,
    setShowLocationPicker: ctx.setShowLocationPicker,
    userCoords: ctx.userCoords,
    setUserCoords: ctx.setUserCoords,
    selectedState: ctx.selectedState,
    setSelectedState: ctx.setSelectedState,
    selectedCity: ctx.selectedCity,
    setSelectedCity: ctx.setSelectedCity,
    selectedVillage: ctx.selectedVillage,
    setSelectedVillage: ctx.setSelectedVillage,
    selectedIsland: ctx.selectedIsland,
    setSelectedIsland: ctx.setSelectedIsland,
    radiusKm: ctx.radiusKm,
    setRadiusKm: ctx.setRadiusKm,
    language: ctx.language,
    setLanguage: ctx.setLanguage,
    currency: ctx.currency,
    setCurrency: ctx.setCurrency,
    isRtl: ctx.isRtl,
    t: ctx.t,
  };
}

export function useMarketplaceModule() {
  const ctx = useBikay();
  return {
    listings: ctx.listings,
    myListings: ctx.myListings,
    orders: ctx.orders,
    reviews: ctx.reviews,
    savedListingIds: ctx.savedListingIds,
    toggleSaveListing: ctx.toggleSaveListing,
    favoriteListingIds: ctx.favoriteListingIds,
    toggleFavoriteListing: ctx.toggleFavoriteListing,
    pinnedListingIds: ctx.pinnedListingIds,
    togglePinListing: ctx.togglePinListing,
    pinnedFilters: ctx.pinnedFilters,
    togglePinFilter: ctx.togglePinFilter,
    clearPinnedShortcuts: ctx.clearPinnedShortcuts,
    savedSearches: ctx.savedSearches,
    saveSearchPreset: ctx.saveSearchPreset,
    removeSavedSearchPreset: ctx.removeSavedSearchPreset,
    recentSearches: ctx.recentSearches,
    recordSearchQuery: ctx.recordSearchQuery,
    clearRecentSearches: ctx.clearRecentSearches,
    recentlyViewedIds: ctx.recentlyViewedIds,
    recordListingView: ctx.recordListingView,
    reportedListingIds: ctx.reportedListingIds,
    reportListing: ctx.reportListing,
    clearReportedListings: ctx.clearReportedListings,
    effectivePlan: ctx.effectivePlan,
    usageQuota: ctx.usageQuota,
    boostListingWithPackage: ctx.boostListingWithPackage,
    clearListingBoost: ctx.clearListingBoost,
    workspaceRole: ctx.workspaceRole,
    setWorkspaceRole: ctx.setWorkspaceRole,
  };
}

export function useShopsModule() {
  const ctx = useBikay();
  return {
    shops: ctx.shops,
    myShops: ctx.myShops,
    createOrUpdateShop: ctx.createOrUpdateShop,
    deleteShop: ctx.deleteShop,
    cartItems: ctx.cartItems,
    cartCount: ctx.cartCount,
    showCartDrawer: ctx.showCartDrawer,
    setShowCartDrawer: ctx.setShowCartDrawer,
    addToCart: ctx.addToCart,
    updateCartQty: ctx.updateCartQty,
    removeFromCart: ctx.removeFromCart,
    clearSellerCart: ctx.clearSellerCart,
    clearCart: ctx.clearCart,
    orders: ctx.orders,
    effectivePlan: ctx.effectivePlan,
    usageQuota: ctx.usageQuota,
  };
}

export function useAdsModule() {
  const ctx = useBikay();
  return {
    advertisements: ctx.advertisements,
    myAds: ctx.myAds,
    adSpaces: ctx.adSpaces,
    adMetrics: ctx.adMetrics,
    hiddenAdIds: ctx.hiddenAdIds,
    hideAdLocally: ctx.hideAdLocally,
    clearHiddenAds: ctx.clearHiddenAds,
    showAds: ctx.showAds,
    toggleShowAds: ctx.toggleShowAds,
    refreshAdMetrics: ctx.refreshAdMetrics,
    trackAdEvent: ctx.trackAdEvent,
    extendAdvertisementCampaign: ctx.extendAdvertisementCampaign,
    boostListingWithPackage: ctx.boostListingWithPackage,
    clearListingBoost: ctx.clearListingBoost,
  };
}

export function useWalletModule() {
  const ctx = useBikay();
  return {
    wallet: ctx.wallet,
    walletTransactions: ctx.walletTransactions,
    walletTransfers: ctx.walletTransfers,
    isWalletEnabled: ctx.isWalletEnabled,
    isWalletDepositEnabled: ctx.isWalletDepositEnabled,
    isWalletWithdrawEnabled: ctx.isWalletWithdrawEnabled,
    isWalletP2PEnabled: ctx.isWalletP2PEnabled,
    isWalletGiftsRewardsEnabled: ctx.isWalletGiftsRewardsEnabled,
    isWalletSecurityLocksEnabled: ctx.isWalletSecurityLocksEnabled,
    walletDisabledReason: ctx.walletDisabledReason,
    isWalletEnabledForUser: ctx.isWalletEnabledForUser,
    showWalletModal: ctx.showWalletModal,
    setShowWalletModal: ctx.setShowWalletModal,
    ensureWalletInitialized: ctx.ensureWalletInitialized,
    topUpWallet: ctx.topUpWallet,
    withdrawFromWallet: ctx.withdrawFromWallet,
    payWithWalletForOrder: ctx.payWithWalletForOrder,
    searchWalletRecipients: ctx.searchWalletRecipients,
    sendWalletTransfer: ctx.sendWalletTransfer,
    requestWalletPayment: ctx.requestWalletPayment,
    claimWalletTransferOrGift: ctx.claimWalletTransferOrGift,
    cancelOrDeclineWalletTransfer: ctx.cancelOrDeclineWalletTransfer,
    claimWalletReward: ctx.claimWalletReward,
    updateWalletSecurityAndPrivacy: ctx.updateWalletSecurityAndPrivacy,
  };
}

export function useSocialModule() {
  const ctx = useBikay();
  return {
    socialConnections: ctx.socialConnections,
    getTargetSocialStats: ctx.getTargetSocialStats,
    toggleFollowTarget: ctx.toggleFollowTarget,
    toggleSubscribeTarget: ctx.toggleSubscribeTarget,
    followedSellerIds: ctx.followedSellerIds,
    toggleFollowSeller: ctx.toggleFollowSeller,
    blockedSellerIds: ctx.blockedSellerIds,
    blockSellerLocally: ctx.blockSellerLocally,
    unblockSellerLocally: ctx.unblockSellerLocally,
    clearBlockedSellers: ctx.clearBlockedSellers,
    listingEngagements: ctx.listingEngagements,
    getListingEngagementSummary: ctx.getListingEngagementSummary,
    toggleListingEngagement: ctx.toggleListingEngagement,
    myWallShares: ctx.myWallShares,
    reshareToWall: ctx.reshareToWall,
    removeWallReshare: ctx.removeWallReshare,
    subscribeUserWallShares: ctx.subscribeUserWallShares,
    getPublicProfile: ctx.getPublicProfile,
    subscribeToUserPresence: ctx.subscribeToUserPresence,
    notifySubscribersOnPublish: ctx.notifySubscribersOnPublish,
    profileClaims: ctx.profileClaims,
    submitProfileClaim: ctx.submitProfileClaim,
  };
}

export function useMessagingModule() {
  const ctx = useBikay();
  return {
    conversations: ctx.conversations,
    notifications: ctx.notifications,
    unreadNotificationCount: ctx.unreadNotificationCount,
    startDirectMessage: ctx.startDirectMessage,
    createNotification: ctx.createNotification,
    markNotificationRead: ctx.markNotificationRead,
    markAllNotificationsRead: ctx.markAllNotificationsRead,
    requestPushPermission: ctx.requestPushPermission,
  };
}

export function useSupportModule() {
  const ctx = useBikay();
  return {
    myReports: ctx.myReports,
    mySupportTickets: ctx.mySupportTickets,
    reportModalTarget: ctx.reportModalTarget,
    openReportModal: ctx.openReportModal,
    closeReportModal: ctx.closeReportModal,
    supportCenterState: ctx.supportCenterState,
    openSupportCenter: ctx.openSupportCenter,
    closeSupportCenter: ctx.closeSupportCenter,
    submitReport: ctx.submitReport,
    submitSupportTicket: ctx.submitSupportTicket,
    addSupportReply: ctx.addSupportReply,
    updateSupportTicketStatus: ctx.updateSupportTicketStatus,
  };
}

export function useGovernanceModule() {
  const ctx = useBikay();
  return {
    featureToggleRules: ctx.featureToggleRules,
    isFeatureEnabled: ctx.isFeatureEnabled,
    isFeatureEnabledForUser: ctx.isFeatureEnabledForUser,
    tickDefinitions: ctx.tickDefinitions,
    allTickDefinitions: ctx.allTickDefinitions,
    subscriptionPlans: ctx.subscriptionPlans,
    allSubscriptionPlans: ctx.allSubscriptionPlans,
    siteTheme: ctx.siteTheme,
    saveSiteTheme: ctx.saveSiteTheme,
    resetSiteThemeToPreset: ctx.resetSiteThemeToPreset,
    publicServiceRouting: ctx.publicServiceRouting,
    darkMode: ctx.darkMode,
    toggleDarkMode: ctx.toggleDarkMode,
    dataSaverMode: ctx.dataSaverMode,
    toggleDataSaverMode: ctx.toggleDataSaverMode,
  };
}

export function useAdminModule() {
  const ctx = useBikay();
  return {
    isAdmin: ctx.isAdmin,
    isSuperAdmin: ctx.isSuperAdmin,
    isTeamMember: ctx.isTeamMember,
    currentAdminRecord: ctx.currentAdminRecord,
    hasTeamPermission: ctx.hasTeamPermission,
    adminRecords: ctx.adminRecords,
    adminAuditLogs: ctx.adminAuditLogs,
    logAdminAction: ctx.logAdminAction,
    adminAllListings: ctx.adminAllListings,
    pendingModerationListings: ctx.pendingModerationListings,
    adminAllUsers: ctx.adminAllUsers,
    adminAllOrders: ctx.adminAllOrders,
    adminAllAds: ctx.adminAllAds,
    adminAllAdSpaces: ctx.adminAllAdSpaces,
    adminAllReports: ctx.adminAllReports,
    adminAllSupportTickets: ctx.adminAllSupportTickets,
    adminAllWallets: ctx.adminAllWallets,
    adminCloudStorageProviders: ctx.adminCloudStorageProviders,
    adminServiceProviders: ctx.adminServiceProviders,
    verificationRequests: ctx.verificationRequests,
    feedSources: ctx.feedSources,
    reservedUsernames: ctx.reservedUsernames,
    loginAsAccount: ctx.loginAsAccount,
    exitImpersonation: ctx.exitImpersonation,
    adminCreateOrRegisterAccount: ctx.adminCreateOrRegisterAccount,
    adminToggleUserWallet: ctx.adminToggleUserWallet,
    adminAdjustUserWallet: ctx.adminAdjustUserWallet,
    adminSetUserWalletLimit: ctx.adminSetUserWalletLimit,
    setCountryFeatureToggle: ctx.setCountryFeatureToggle,
    applyCountryPreset: ctx.applyCountryPreset,
    applyCountryPresetToMany: ctx.applyCountryPresetToMany,
    setUserFeatureToggle: ctx.setUserFeatureToggle,
    resetUserFeatureToggles: ctx.resetUserFeatureToggles,
    applyUserPreset: ctx.applyUserPreset,
    updateReportStatus: ctx.updateReportStatus,
    resolveProfileClaim: ctx.resolveProfileClaim,
    seedCatalogToFirestore: ctx.seedCatalogToFirestore,
    seedSampleAdsToFirestore: ctx.seedSampleAdsToFirestore,
    seedDefaultAdSpacesToFirestore: ctx.seedDefaultAdSpacesToFirestore,
    seedDefaultTicksToFirestore: ctx.seedDefaultTicksToFirestore,
    seedDefaultPlansToFirestore: ctx.seedDefaultPlansToFirestore,
    fetchFeedPreview: ctx.fetchFeedPreview,
    createUnclaimedDirectoryProfile: ctx.createUnclaimedDirectoryProfile,
    saveFeedSource: ctx.saveFeedSource,
    deleteFeedSource: ctx.deleteFeedSource,
    importFeedItemsToListings: ctx.importFeedItemsToListings,
    reserveUsername: ctx.reserveUsername,
    releaseReservedUsername: ctx.releaseReservedUsername,
  };
}

export function useSearchModule() {
  const ctx = useBikay();
  return {
    listings: ctx.listings,
    savedSearches: ctx.savedSearches,
    saveSearchPreset: ctx.saveSearchPreset,
    removeSavedSearchPreset: ctx.removeSavedSearchPreset,
    recentSearches: ctx.recentSearches,
    recordSearchQuery: ctx.recordSearchQuery,
    clearRecentSearches: ctx.clearRecentSearches,
    pinnedFilters: ctx.pinnedFilters,
    togglePinFilter: ctx.togglePinFilter,
    browseCountryCode: ctx.browseCountryCode,
    selectedCity: ctx.selectedCity,
  };
}

export function useOrdersModule() {
  const ctx = useBikay();
  return {
    orders: ctx.orders,
    cartItems: ctx.cartItems,
    cartCount: ctx.cartCount,
    showCartDrawer: ctx.showCartDrawer,
    setShowCartDrawer: ctx.setShowCartDrawer,
    addToCart: ctx.addToCart,
    updateCartQty: ctx.updateCartQty,
    removeFromCart: ctx.removeFromCart,
    clearSellerCart: ctx.clearSellerCart,
    clearCart: ctx.clearCart,
    payWithWalletForOrder: ctx.payWithWalletForOrder,
  };
}

export function useNotificationsModule() {
  const ctx = useBikay();
  return {
    notifications: ctx.notifications,
    unreadNotificationCount: ctx.unreadNotificationCount,
    createNotification: ctx.createNotification,
    markNotificationRead: ctx.markNotificationRead,
    markAllNotificationsRead: ctx.markAllNotificationsRead,
    requestPushPermission: ctx.requestPushPermission,
  };
}

export function useComplianceModule() {
  const ctx = useBikay();
  return {
    user: ctx.user,
    userPublic: ctx.userPublic,
    homeCountry: ctx.homeCountry,
    myReports: ctx.myReports,
    submitReport: ctx.submitReport,
    openReportModal: ctx.openReportModal,
    closeReportModal: ctx.closeReportModal,
    verificationRequests: ctx.verificationRequests,
  };
}

export function useReviewsModule() {
  const ctx = useBikay();
  return {
    reviews: ctx.reviews,
    orders: ctx.orders,
    user: ctx.user,
    userPublic: ctx.userPublic,
  };
}

export function useAnalyticsModule() {
  const ctx = useBikay();
  return {
    listings: ctx.listings,
    myListings: ctx.myListings,
    orders: ctx.orders,
    reviews: ctx.reviews,
    user: ctx.user,
    isAdmin: ctx.isAdmin,
    adminAllListings: ctx.adminAllListings,
    adminAllOrders: ctx.adminAllOrders,
    adminAllUsers: ctx.adminAllUsers,
  };
}

export function useJobsBookingModule() {
  const ctx = useBikay();
  return {
    listings: ctx.listings,
    homeCountry: ctx.homeCountry,
    user: ctx.user,
    userPublic: ctx.userPublic,
    startDirectMessage: ctx.startDirectMessage,
    createNotification: ctx.createNotification,
  };
}

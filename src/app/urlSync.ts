import type { ShopNavigationTarget } from '../components/ShopsDirectoryView';

export interface ProfileTargetState {
  userId: string;
  displayName?: string;
  verified?: boolean;
  countryCode?: string;
  username?: string;
}

export function updateListingQueryParam(listingId: string | null) {
  try {
    const url = new URL(window.location.href);
    if (listingId) {
      url.searchParams.set('listing', listingId);
    } else {
      url.searchParams.delete('listing');
    }
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // ignore restricted history errors
  }
}

export function updateProfileQueryParams(target: ProfileTargetState | null) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('store');
    url.searchParams.delete('seller');
    if (target) {
      if (target.username) {
        url.searchParams.set('store', target.username);
      } else {
        url.searchParams.set('seller', target.userId);
      }
    }
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // ignore restricted history errors
  }
}

export function updateShopQueryParam(target: ShopNavigationTarget | null) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('shop');
    if (target?.shopUsername) {
      url.searchParams.set('shop', target.shopUsername);
    } else if (target?.shopId) {
      url.searchParams.set('shop', target.shopId);
    }
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // ignore restricted history errors
  }
}

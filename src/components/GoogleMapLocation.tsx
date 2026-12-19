import React, { useCallback, useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMapView,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { Crosshair, ExternalLink, MapPin, Navigation, ShieldCheck, Store } from 'lucide-react';
import { calculateDistanceKm, formatCurrency } from '../data/localization';
import { useBikay } from '../context/BikayContext';
import type { Listing } from '../types/marketplace';

const MAPS_API_KEY = (import.meta.env?.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function useMapsQuotaBroken(): boolean {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    const handler = () => setBroken(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);
  return broken;
}

const MapRecenterHelper: React.FC<{ lat: number; lng: number; zoom?: number }> = ({
  lat,
  lng,
  zoom,
}) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
    if (typeof zoom === 'number') {
      map.setZoom(zoom);
    }
  }, [map, lat, lng, zoom]);
  return null;
};

interface SellerLocationMapProps {
  listing: Listing;
}

/**
 * Interactive Google Map displaying the exact seller/property/vehicle location pin,
 * meetup distance from the buyer, InfoWindow details, and external directions link.
 */
export const SellerLocationMap: React.FC<SellerLocationMapProps> = ({ listing }) => {
  const { language, homeCountry, userCoords } = useBikay();
  const quotaBroken = useMapsQuotaBroken();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);
  const [showSafeZones, setShowSafeZones] = useState(true);

  const hasValidCoords =
    Number.isFinite(listing.lat) &&
    Number.isFinite(listing.lng) &&
    (listing.lat !== 0 || listing.lng !== 0);

  const center = hasValidCoords
    ? { lat: listing.lat, lng: listing.lng }
    : { lat: homeCountry.states[0]?.cities[0]?.lat ?? 31.5204, lng: homeCountry.states[0]?.cities[0]?.lng ?? 74.3587 };

  const isPrivateClassified =
    listing.listingMode !== 'store_product' && listing.vertical === 'products';

  const displayCenter = isPrivateClassified
    ? { lat: Number(center.lat.toFixed(2)), lng: Number(center.lng.toFixed(2)) }
    : center;

  const safeZones = [
    {
      id: 'sz_primary',
      name: listing.safeZoneLabel || `${listing.city} Central Police / Citizen Help Desk`,
      lat: Number((displayCenter.lat + 0.008).toFixed(5)),
      lng: Number((displayCenter.lng + 0.009).toFixed(5)),
    },
    {
      id: 'sz_mall',
      name: `${listing.city} Main Shopping Plaza Security Entrance`,
      lat: Number((displayCenter.lat - 0.007).toFixed(5)),
      lng: Number((displayCenter.lng + 0.006).toFixed(5)),
    },
  ];

  const distanceKm = calculateDistanceKm(userCoords.lat, userCoords.lng, displayCenter.lat, displayCenter.lng);
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${displayCenter.lat},${displayCenter.lng}`;
  const locationText = [listing.village, listing.city, listing.state, listing.countryCode]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="bk-surface overflow-hidden border border-slate-200 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
            <MapPin className="h-4 w-4 bk-accent-text shrink-0" />
            <span>
              {listing.vertical === 'real_estate'
                ? 'Property Location Map'
                : listing.vertical === 'auto'
                ? 'Vehicle Inspection Location'
                : listing.listingMode === 'store_product'
                ? 'Storefront & Dispatch Location'
                : 'Seller Meetup Area (Approx.)'}
            </span>
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
            {locationText} · {distanceKm < 1 ? 'Within 1 km of you' : `${distanceKm} km away`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSafeZones((v) => !v)}
            className={`bk-control inline-flex items-center gap-1 border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
              showSafeZones
                ? 'border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Safe Meetup Zones</span>
          </button>

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bk-control bk-primary-text inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>Get Directions</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {!MAPS_API_KEY || quotaBroken ? (
        <div className="flex flex-col items-center justify-center gap-2 bk-inset p-6 text-center">
          <MapPin className="h-8 w-8 bk-accent-text" />
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{locationText}</p>
          <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
            {isPrivateClassified
              ? `Approximate area: ${displayCenter.lat.toFixed(2)}, ${displayCenter.lng.toFixed(2)} · Exact pin masked for seller privacy`
              : `Coordinates: ${displayCenter.lat.toFixed(4)}, ${displayCenter.lng.toFixed(4)}`}
          </p>
          {showSafeZones && (
            <div className="bk-control mt-2 w-full max-w-md border border-emerald-200 dark:border-emerald-900/60 bk-surface p-3 text-left text-xs space-y-1">
              <p className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                Recommended Safe Meetup Zones
              </p>
              {safeZones.map((sz) => (
                <p key={sz.id} className="text-slate-600 dark:text-slate-300">
                  · {sz.name} ({sz.lat.toFixed(3)}, {sz.lng.toFixed(3)})
                </p>
              ))}
            </div>
          )}
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bk-btn-primary mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Location in Google Maps
          </a>
        </div>
      ) : (
        <div className="h-64 sm:h-80 w-full">
          <APIProvider
            apiKey={MAPS_API_KEY}
            libraries={['marker']}
            language={language}
            region={listing.countryCode || homeCountry.code}
          >
            <GoogleMapView
              mapId="DEMO_MAP_ID"
              defaultCenter={displayCenter}
              defaultZoom={isPrivateClassified ? 12 : 13}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_git_agentskills_v1']}
              style={{ width: '100%', height: '100%' }}
            >
              <MapRecenterHelper lat={displayCenter.lat} lng={displayCenter.lng} zoom={isPrivateClassified ? 12 : 13} />
              <AdvancedMarker
                ref={markerRef}
                position={displayCenter}
                title={listing.title}
                onClick={() => setInfoOpen((v) => !v)}
              >
                <Pin
                  background={listing.listingMode === 'store_product' ? '#0D4A47' : '#FF5A36'}
                  borderColor="#FFFFFF"
                  glyphColor="#FFFFFF"
                />
              </AdvancedMarker>

              {showSafeZones &&
                safeZones.map((sz) => (
                  <AdvancedMarker
                    key={sz.id}
                    position={{ lat: sz.lat, lng: sz.lng }}
                    title={`Safe Meetup Zone: ${sz.name}`}
                  >
                    <Pin background="#059669" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={0.85} />
                  </AdvancedMarker>
                ))}

              {infoOpen && marker && (
                <InfoWindow
                  anchor={marker}
                  maxWidth={250}
                  onCloseClick={() => setInfoOpen(false)}
                >
                  <div className="p-1 text-slate-900 space-y-1">
                    <p className="text-xs font-bold leading-snug">
                      {listing.storeName || listing.sellerName}
                    </p>
                    <p className="text-[11px] text-slate-600">{locationText}</p>
                    {showSafeZones && (
                      <p className="text-[11px] font-medium text-emerald-700">
                        Safe Zone: {safeZones[0].name}
                      </p>
                    )}
                    <p className="text-[11px] font-semibold text-[#0D4A47]">
                      {listing.listingMode === 'store_product'
                        ? listing.codAvailable
                          ? 'Store Product · COD Dispatch'
                          : 'Verified Storefront'
                        : listing.vertical === 'real_estate'
                        ? 'Property Pin'
                        : listing.vertical === 'auto'
                        ? 'Vehicle Handover Pin'
                        : 'Approx. Neighborhood Area'}
                    </p>
                  </div>
                </InfoWindow>
              )}
            </GoogleMapView>
          </APIProvider>
        </div>
      )}
    </div>
  );
};

interface ListingLocationPickerMapProps {
  lat: number;
  lng: number;
  countryCode: string;
  locationLabel: string;
  onChangeCoords: (coords: { lat: number; lng: number }) => void;
}

/**
 * Interactive Google Map pin picker inside SellListingModal so sellers posting
 * Products, Ads, Real Estate, or Auto can click to set exact coordinates.
 */
export const ListingLocationPickerMap: React.FC<ListingLocationPickerMapProps> = ({
  lat,
  lng,
  countryCode,
  locationLabel,
  onChangeCoords,
}) => {
  const { language, homeCountry, showToast } = useBikay();
  const quotaBroken = useMapsQuotaBroken();
  const [detecting, setDetecting] = useState(false);

  const handleUseCurrentGps = useCallback(() => {
    if (!navigator.geolocation) {
      showToast('Browser geolocation unavailable; click on map to set pin');
      return;
    }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChangeCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        showToast('Map pin updated to your current GPS position');
        setDetecting(false);
      },
      () => {
        showToast('GPS permission denied — tap anywhere on the map to adjust pin');
        setDetecting(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }, [onChangeCoords, showToast]);

  return (
    <div className="bk-control overflow-hidden border border-slate-200 dark:border-slate-800 bk-inset">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
            <MapPin className="h-3.5 w-3.5 bk-accent-text" />
            <span>Pin Exact Map Location</span>
          </p>
          <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
            {locationLabel} ({lat.toFixed(4)}, {lng.toFixed(4)}) — Tap map to refine pin
          </p>
        </div>

        <button
          type="button"
          disabled={detecting}
          onClick={handleUseCurrentGps}
          className="bk-control bk-hover-primary inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bk-surface px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <Crosshair className="h-3 w-3 bk-accent-text" />
          <span>{detecting ? 'Locating...' : 'Use GPS Pin'}</span>
        </button>
      </div>

      {!MAPS_API_KEY || quotaBroken ? (
        <div className="flex h-44 flex-col items-center justify-center gap-1 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
          <MapPin className="h-5 w-5 bk-accent-text" />
          <p className="font-semibold text-slate-800 dark:text-slate-200">{locationLabel}</p>
          <p className="font-mono-tabular">
            Coords saved automatically: {lat.toFixed(4)}, {lng.toFixed(4)}
          </p>
        </div>
      ) : (
        <div className="h-52 w-full">
          <APIProvider
            apiKey={MAPS_API_KEY}
            libraries={['marker']}
            language={language}
            region={countryCode || homeCountry.code}
          >
            <GoogleMapView
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat, lng }}
              defaultZoom={12}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_git_agentskills_v1']}
              style={{ width: '100%', height: '100%' }}
              onClick={(ev) => {
                const clicked = ev.detail.latLng;
                if (clicked) {
                  onChangeCoords({
                    lat: Number(clicked.lat.toFixed(6)),
                    lng: Number(clicked.lng.toFixed(6)),
                  });
                }
              }}
            >
              <MapRecenterHelper lat={lat} lng={lng} />
              <AdvancedMarker position={{ lat, lng }} title="Listing Pin">
                <Pin background="#FF5A36" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            </GoogleMapView>
          </APIProvider>
        </div>
      )}
    </div>
  );
};

interface MarketplaceClusterMapProps {
  listings: Listing[];
  onSelectListing: (listing: Listing) => void;
}

const ExploreMarkerItem: React.FC<{
  listing: Listing;
  isSelected: boolean;
  onSelect: () => void;
  onOpenDetail: () => void;
  onCloseInfo: () => void;
}> = ({ listing, isSelected, onSelect, onOpenDetail, onCloseInfo }) => {
  const { currency } = useBikay();
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: listing.lat, lng: listing.lng }}
        title={listing.title}
        onClick={onSelect}
      >
        <Pin
          background={listing.listingMode === 'store_product' ? '#0D4A47' : '#FF5A36'}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onCloseInfo}>
          <div className="p-1 text-slate-900 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0D4A47] inline-flex items-center gap-1">
              {listing.listingMode === 'store_product' && <Store className="h-3 w-3" />}
              {listing.category} · {listing.city}
            </p>
            <p className="text-xs font-bold leading-snug line-clamp-2">{listing.title}</p>
            <p className="font-mono text-xs font-bold text-[#FF5A36]">
              {formatCurrency(listing.price, listing.currency, currency)}
            </p>
            <button
              type="button"
              onClick={onOpenDetail}
              className="w-full rounded-lg bk-btn-primary px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              Open Full Ad Details
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

/**
 * Interactive Map View of filtered local listings on the Explore screen.
 */
export const MarketplaceClusterMap: React.FC<MarketplaceClusterMapProps> = ({
  listings,
  onSelectListing,
}) => {
  const { language, homeCountry, userCoords } = useBikay();
  const quotaBroken = useMapsQuotaBroken();
  const [activeId, setActiveId] = useState<string | null>(listings[0]?.id || null);

  const validListings = listings.filter(
    (l) => Number.isFinite(l.lat) && Number.isFinite(l.lng) && (l.lat !== 0 || l.lng !== 0)
  );
  const center =
    validListings.length > 0
      ? { lat: validListings[0].lat, lng: validListings[0].lng }
      : { lat: userCoords.lat, lng: userCoords.lng };

  if (!MAPS_API_KEY || quotaBroken) {
    return (
      <div className="bk-surface border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
        <MapPin className="mx-auto h-8 w-8 bk-accent-text" />
        <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Interactive Map Fallback — {validListings.length} Local Sellers in {homeCountry.name}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Select any listing below to inspect area details, Safe Meetup Zones, and Google Maps directions.
        </p>
        <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2 lg:grid-cols-3 text-left">
          {validListings.slice(0, 9).map((l) => {
            const isPrivate = l.listingMode !== 'store_product' && l.vertical === 'products';
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => onSelectListing(l)}
                className="bk-control bk-hover-primary border border-slate-200 dark:border-slate-700 p-3 cursor-pointer"
              >
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {l.title}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {l.village ? `${l.village}, ` : ''}
                  {l.city} ·{' '}
                  {isPrivate
                    ? `${l.lat.toFixed(2)}, ${l.lng.toFixed(2)} (Approx. area)`
                    : `${l.lat.toFixed(3)}, ${l.lng.toFixed(3)}`}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="bk-surface overflow-hidden border border-slate-200 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-4 py-3 text-xs">
        <span className="font-semibold text-slate-900 dark:text-white">
          Live Marketplace Map · {validListings.length} listings pinned in {homeCountry.name}
        </span>
        <span className="text-slate-500 dark:text-slate-400">
          Teal Pin = Store COD · Coral Pin = Classified Ad · Click pin to preview
        </span>
      </div>
      <div className="h-[460px] sm:h-[540px] w-full">
        <APIProvider
          apiKey={MAPS_API_KEY}
          libraries={['marker']}
          language={language}
          region={homeCountry.code}
        >
          <GoogleMapView
            mapId="DEMO_MAP_ID"
            defaultCenter={center}
            defaultZoom={7}
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_git_agentskills_v1']}
            style={{ width: '100%', height: '100%' }}
          >
            <MapRecenterHelper lat={center.lat} lng={center.lng} />
            {validListings.map((item) => (
              <ExploreMarkerItem
                key={item.id}
                listing={item}
                isSelected={activeId === item.id}
                onSelect={() => setActiveId(item.id)}
                onOpenDetail={() => onSelectListing(item)}
                onCloseInfo={() => setActiveId(null)}
              />
            ))}
          </GoogleMapView>
        </APIProvider>
      </div>
    </div>
  );
};

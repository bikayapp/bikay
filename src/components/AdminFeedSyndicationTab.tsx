import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Rss,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { toSafeExternalUrl } from '../lib/urlSafety';
import { useBikay } from '../context/BikayContext';
import { CURRENCIES, formatCurrency } from '../data/localization';
import { ALL_WORLD_COUNTRIES, getWorldCountry } from '../data/worldLocations';
import {
  getCategoriesForVertical,
  type CurrencyCode,
  type FeedPreviewItem,
  type FeedProviderType,
  type FeedSource,
  type ListingCategory,
  type ListingCondition,
  type ListingMode,
  type MarketplaceVertical,
  type ProfileClaimRequest,
  type UserPublic,
} from '../types/marketplace';

interface AdminFeedSyndicationTabProps {
  onViewProfile?: (target: {
    userId: string;
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
  }) => void;
  restrictCountries?: string[];
}

type FeedSubTab = 'importer' | 'saved_feeds' | 'directory_claims';

const PROVIDER_CARDS: {
  id: FeedProviderType;
  label: string;
  shortDesc: string;
  defaultUrl: string;
  defaultVertical: MarketplaceVertical;
  defaultCategory: ListingCategory;
  legalNote: string;
}[] = [
  {
    id: 'remotive_jobs',
    label: 'Remotive Jobs API',
    shortDesc: 'Official public remote & tech jobs JSON feed (no API key needed)',
    defaultUrl: 'https://remotive.com/api/remote-jobs?limit=20',
    defaultVertical: 'products',
    defaultCategory: 'Jobs & Freelance',
    legalNote: 'Public official API · Attribution link preserved automatically',
  },
  {
    id: 'arbeitnow_jobs',
    label: 'Arbeitnow Jobs API',
    shortDesc: 'Official European & global open job board JSON feed',
    defaultUrl: 'https://www.arbeitnow.com/api/job-board-api',
    defaultVertical: 'products',
    defaultCategory: 'Jobs & Freelance',
    legalNote: 'Public official API · Attribution link preserved automatically',
  },
  {
    id: 'shopify_json',
    label: 'Shopify Store Feed',
    shortDesc: 'Authorized Shopify partner store (/products.json) product sync',
    defaultUrl: 'https://',
    defaultVertical: 'products',
    defaultCategory: 'Fashion',
    legalNote: 'Requires store partner authorization · Syncs prices & variants',
  },
  {
    id: 'rss_atom_xml',
    label: 'RSS / Atom / XML Feed',
    shortDesc: 'Standard RSS 2.0, Atom, or Google Shopping XML partner feed',
    defaultUrl: 'https://',
    defaultVertical: 'products',
    defaultCategory: 'Electronics',
    legalNote: 'Open syndication protocol · Auto-updates prices & status',
  },
  {
    id: 'json_feed',
    label: 'JSON Partner Feed',
    shortDesc: 'Structured JSON feed or REST catalog endpoint from verified partner',
    defaultUrl: 'https://',
    defaultVertical: 'auto',
    defaultCategory: 'Cars & Sedans',
    legalNote: 'Partner API feed · Deterministic deduplication by external ID',
  },
  {
    id: 'csv_manual',
    label: 'CSV Bulk Upload',
    shortDesc: 'Import Auto, Real Estate, Mobile or Jobs rows via CSV file or paste',
    defaultUrl: '',
    defaultVertical: 'auto',
    defaultCategory: 'Cars & Sedans',
    legalNote: 'Zero external scraping · Works with Excel & Google Sheets exports',
  },
];

const SAMPLE_CSV = [
  'title,price,currency,category,vertical,condition,state,city,description,imageUrl,sourceUrl',
  '"2022 Toyota Corolla Altis 1.6 Automatic",5250000,PKR,"Cars & Sedans",auto,"Like New",Punjab,Lahore,"First owner bumper to bumper genuine Toyota Corolla Altis 1.6 with alloy rims and reverse camera.",https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=800,https://example-partner.com/corolla-2022',
  '"iPhone 15 Pro Max 256GB PTA Approved",385000,PKR,"Mobile Phones & Tablets",products,"Like New",Sindh,Karachi,"Natural Titanium 256GB factory unlocked PTA approved with original box and 98% battery health.",https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=800,https://example-partner.com/iphone15-pro',
  '"5 Marla Modern Brand New House DHA Phase 6",36500000,PKR,"Houses & Villas",real_estate,New,Punjab,Lahore,"3 bedrooms with attached baths, solid ash wood kitchen, spacious car porch near park and mosque.",https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800,https://example-partner.com/dha-house',
].join('\n');

function parseCsvRows(rawCsv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < rawCsv.length; i += 1) {
    const ch = rawCsv[i];
    const next = rawCsv[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export const AdminFeedSyndicationTab: React.FC<AdminFeedSyndicationTabProps> = ({
  onViewProfile,
  restrictCountries,
}) => {
  const {
    homeCountry,
    currency,
    adminAllUsers,
    adminAllListings,
    feedSources,
    profileClaims,
    fetchFeedPreview,
    createUnclaimedDirectoryProfile,
    saveFeedSource,
    deleteFeedSource,
    importFeedItemsToListings,
    resolveProfileClaim,
    showToast,
  } = useBikay();

  const normalizedScope = useMemo(
    () =>
      Array.isArray(restrictCountries)
        ? restrictCountries.map((c) => c.toUpperCase()).filter((c) => c && c !== 'ALL')
        : [],
    [restrictCountries]
  );

  const inCountryScope = (cc?: string) => {
    if (normalizedScope.length === 0) return true;
    return normalizedScope.includes((cc || '').toUpperCase());
  };

  const defaultScopedCountry = useMemo(() => {
    if (normalizedScope.length > 0 && !normalizedScope.includes(homeCountry.code.toUpperCase())) {
      return getWorldCountry(normalizedScope[0]);
    }
    return homeCountry;
  }, [normalizedScope, homeCountry]);

  const [subTab, setSubTab] = useState<FeedSubTab>('importer');

  // Importer configuration state
  const [providerType, setProviderType] = useState<FeedProviderType>('remotive_jobs');
  const [feedName, setFeedName] = useState('Remotive Verified Remote Jobs');
  const [feedUrl, setFeedUrl] = useState('https://remotive.com/api/remote-jobs?limit=20');
  const [targetVertical, setTargetVertical] = useState<MarketplaceVertical>('products');
  const [defaultCategory, setDefaultCategory] = useState<ListingCategory>('Jobs & Freelance');
  const [countryCode, setCountryCode] = useState<string>(defaultScopedCountry.code);
  const [stateName, setStateName] = useState<string>(defaultScopedCountry.states[0]?.name || 'Default');
  const [cityName, setCityName] = useState<string>(
    defaultScopedCountry.states[0]?.cities[0]?.name || 'Main'
  );
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(defaultScopedCountry.currency);
  const [autoApprove, setAutoApprove] = useState<boolean>(true);
  const [syncIntervalHours, setSyncIntervalHours] = useState<number>(24);
  const [maxItems, setMaxItems] = useState<number>(20);
  const [csvText, setCsvText] = useState<string>('');

  // Seller / Unclaimed Directory Profile target
  const [targetSellerId, setTargetSellerId] = useState<string>('');
  const [showQuickDirForm, setShowQuickDirForm] = useState<boolean>(false);
  const [quickDirName, setQuickDirName] = useState<string>('');
  const [quickDirStoreName, setQuickDirStoreName] = useState<string>('');
  const [quickDirSourceLabel, setQuickDirSourceLabel] = useState<string>('Authorized Partner Feed');
  const [quickDirSourceUrl, setQuickDirSourceUrl] = useState<string>('');
  const [quickDirContactHint, setQuickDirContactHint] = useState<string>('');
  const [creatingDir, setCreatingDir] = useState<boolean>(false);

  // Preview & execution state
  const [fetchingPreview, setFetchingPreview] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);
  const [savingFeed, setSavingFeed] = useState<boolean>(false);
  const [syncingFeedId, setSyncingFeedId] = useState<string | null>(null);
  const [confirmDeleteFeedId, setConfirmDeleteFeedId] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState<boolean>(false);
  const [previewItems, setPreviewItems] = useState<FeedPreviewItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Claims review state
  const [claimFilter, setClaimFilter] = useState<'pending' | 'all'>('pending');
  const [claimNotesById, setClaimNotesById] = useState<Record<string, string>>({});
  const [resolvingClaimId, setResolvingClaimId] = useState<string | null>(null);

  // Directory Profile Manual Creation state (in Directory tab)
  const [dirDisplayName, setDirDisplayName] = useState('');
  const [dirStoreName, setDirStoreName] = useState('');
  const [dirTagline, setDirTagline] = useState('');
  const [dirCountryCode, setDirCountryCode] = useState(defaultScopedCountry.code);
  const [dirState, setDirState] = useState(defaultScopedCountry.states[0]?.name || '');
  const [dirCity, setDirCity] = useState(defaultScopedCountry.states[0]?.cities[0]?.name || '');
  const [dirSourceLabel, setDirSourceLabel] = useState('Partner Classifieds Directory');
  const [dirSourceUrl, setDirSourceUrl] = useState('');
  const [dirContactHint, setDirContactHint] = useState('');

  const selectedCountryObj = useMemo(() => getWorldCountry(countryCode), [countryCode]);
  const selectedStateObj = useMemo(
    () =>
      selectedCountryObj.states.find((s) => s.name === stateName) || selectedCountryObj.states[0],
    [selectedCountryObj, stateName]
  );

  const dirCountryObj = useMemo(() => getWorldCountry(dirCountryCode), [dirCountryCode]);
  const dirStateObj = useMemo(
    () => dirCountryObj.states.find((s) => s.name === dirState) || dirCountryObj.states[0],
    [dirCountryObj, dirState]
  );

  const scopedFeedSources = useMemo(
    () => feedSources.filter((f) => inCountryScope(f.countryCode)),
    [feedSources, normalizedScope]
  );

  const unclaimedProfiles = useMemo(
    () => adminAllUsers.filter((u) => u.isUnclaimedProfile && inCountryScope(u.countryCode)),
    [adminAllUsers, normalizedScope]
  );

  const openUnclaimedCount = useMemo(
    () => unclaimedProfiles.filter((u) => u.claimStatus !== 'claimed').length,
    [unclaimedProfiles]
  );

  const scopedClaims = useMemo(() => {
    if (normalizedScope.length === 0) return profileClaims;
    return profileClaims.filter((c) => {
      const targetProf = adminAllUsers.find((u) => u.uid === c.targetProfileId);
      return !targetProf || inCountryScope(targetProf.countryCode);
    });
  }, [profileClaims, adminAllUsers, normalizedScope]);

  const pendingClaims = useMemo(
    () => scopedClaims.filter((c) => c.status === 'pending'),
    [scopedClaims]
  );

  const visibleClaims = useMemo(() => {
    const list = claimFilter === 'pending' ? pendingClaims : scopedClaims;
    return [...list].sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (b.status === 'pending' && a.status !== 'pending') return 1;
      return 0;
    });
  }, [claimFilter, pendingClaims, scopedClaims]);

  const syncedListingsCount = useMemo(
    () =>
      adminAllListings.filter(
        (l) => Boolean(l.sourceFeedId || l.sourceFeedName) && inCountryScope(l.countryCode)
      ).length,
    [adminAllListings, normalizedScope]
  );

  const effectiveTargetSeller = useMemo<UserPublic | null>(() => {
    if (targetSellerId) {
      return adminAllUsers.find((u) => u.uid === targetSellerId) || null;
    }
    return unclaimedProfiles[0] || adminAllUsers.find((u) => inCountryScope(u.countryCode)) || adminAllUsers[0] || null;
  }, [targetSellerId, adminAllUsers, unclaimedProfiles, normalizedScope]);

  const selectedPreviewItems = useMemo(
    () => previewItems.filter((item) => selectedIds[item.externalId]),
    [previewItems, selectedIds]
  );

  const handleSelectProvider = (card: (typeof PROVIDER_CARDS)[number]) => {
    setProviderType(card.id);
    setFeedName(card.label);
    setFeedUrl(card.defaultUrl);
    setTargetVertical(card.defaultVertical);
    setDefaultCategory(card.defaultCategory);
    setPreviewItems([]);
    setSelectedIds({});
    setPreviewError(null);
  };

  const handleCountryChange = (nextCc: string) => {
    const obj = getWorldCountry(nextCc);
    setCountryCode(obj.code);
    const st = obj.states[0];
    setStateName(st?.name || 'Default');
    setCityName(st?.cities[0]?.name || 'Main');
    setDefaultCurrency(obj.currency);
  };

  const handleVerticalChange = (nextVert: MarketplaceVertical) => {
    setTargetVertical(nextVert);
    const cats = getCategoriesForVertical(nextVert);
    if (!cats.includes(defaultCategory)) {
      setDefaultCategory(cats[0]);
    }
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bikay-sample-import.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      showToast('CSV file must be under 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setCsvText(content);
      showToast(`Loaded ${file.name}. Click "Parse CSV Rows" to preview.`);
    };
    reader.readAsText(file);
  };

  const handleParseCsvPreview = () => {
    setPreviewError(null);
    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
      setPreviewError('Paste CSV with a header row and at least 1 data row (or click Load Sample CSV).');
      return;
    }
    const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const findIdx = (...names: string[]) =>
      headers.findIndex((h) => names.some((n) => h === n || h.includes(n)));

    const iTitle = findIdx('title', 'name', 'product', 'heading');
    const iDesc = findIdx('description', 'desc', 'details', 'summary');
    const iPrice = findIdx('price', 'amount', 'cost', 'salary');
    const iCurr = findIdx('currency', 'curr');
    const iCat = findIdx('category', 'cat');
    const iVert = findIdx('vertical', 'type');
    const iCond = findIdx('condition', 'cond');
    const iState = findIdx('state', 'province', 'region');
    const iCity = findIdx('city', 'town', 'location');
    const iImg = findIdx('image', 'photo', 'pic');
    const iUrl = findIdx('sourceurl', 'url', 'link');

    const validCats = getCategoriesForVertical('products')
      .concat(getCategoriesForVertical('real_estate'))
      .concat(getCategoriesForVertical('auto'));

    const parsed: FeedPreviewItem[] = [];
    for (let r = 1; r < Math.min(rows.length, maxItems + 1); r += 1) {
      const cols = rows[r];
      const title = ((iTitle >= 0 ? cols[iTitle] : cols[0]) || '').trim().slice(0, 120);
      if (title.length < 3) continue;

      const rawPrice = Number(
        String(iPrice >= 0 ? cols[iPrice] : '100').replace(/[^0-9.]/g, '')
      );
      const price = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 1;

      const rawCurr = ((iCurr >= 0 ? cols[iCurr] : defaultCurrency) || defaultCurrency)
        .toUpperCase()
        .trim() as CurrencyCode;
      const safeCurrency = CURRENCIES.includes(rawCurr) ? rawCurr : defaultCurrency;

      const rawVert = ((iVert >= 0 ? cols[iVert] : targetVertical) || targetVertical)
        .toLowerCase()
        .trim();
      const safeVert: MarketplaceVertical =
        rawVert === 'real_estate' || rawVert === 'property'
          ? 'real_estate'
          : rawVert === 'auto' || rawVert === 'vehicles'
          ? 'auto'
          : 'products';

      const rawCat = (iCat >= 0 ? cols[iCat] : '')?.trim() || '';
      const matchedCat =
        validCats.find((c) => c.toLowerCase() === rawCat.toLowerCase()) ||
        (getCategoriesForVertical(safeVert).includes(defaultCategory)
          ? defaultCategory
          : getCategoriesForVertical(safeVert)[0]);

      const rawCond = ((iCond >= 0 ? cols[iCond] : 'Good') || 'Good').trim();
      const safeCond: ListingCondition = (
        ['New', 'Like New', 'Good', 'Fair'].includes(rawCond) ? rawCond : 'Good'
      ) as ListingCondition;

      const rawImg = (iImg >= 0 ? cols[iImg] : '')?.trim() || '';
      const safeImgs = /^https?:\/\//i.test(rawImg) ? [rawImg.slice(0, 500)] : [];
      const rawUrl = (iUrl >= 0 ? cols[iUrl] : '')?.trim() || '';

      parsed.push({
        externalId: `csv_${r}_${title.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`,
        title,
        description:
          ((iDesc >= 0 ? cols[iDesc] : '') || `${title} — imported via Bikay CSV Bulk Importer.`)
            .trim()
            .slice(0, 1500),
        price,
        currency: safeCurrency,
        category: matchedCat,
        vertical: safeVert,
        listingMode: safeVert === 'products' ? ('store_product' as ListingMode) : 'classified_ad',
        condition: safeCond,
        countryCode,
        state: ((iState >= 0 ? cols[iState] : stateName) || stateName).trim().slice(0, 80),
        city: ((iCity >= 0 ? cols[iCity] : cityName) || cityName).trim().slice(0, 80),
        imageUrls: safeImgs,
        sourceUrl: /^https?:\/\//i.test(rawUrl) ? rawUrl.slice(0, 300) : undefined,
      });
    }

    setPreviewItems(parsed);
    const nextSel: Record<string, boolean> = {};
    parsed.forEach((p) => {
      nextSel[p.externalId] = true;
    });
    setSelectedIds(nextSel);
    if (parsed.length === 0) {
      setPreviewError('No valid rows found. Ensure a "title" column is present.');
    } else {
      showToast(`Parsed ${parsed.length} items ready for review`);
    }
  };

  const handleFetchPreview = async () => {
    if (providerType === 'csv_manual') {
      handleParseCsvPreview();
      return;
    }
    setPreviewError(null);
    setFetchingPreview(true);
    try {
      const res = await fetchFeedPreview({
        providerType,
        feedUrl: feedUrl.trim(),
        countryCode,
        state: stateName,
        city: cityName,
        defaultCurrency,
        targetVertical,
        defaultCategory,
        maxItems,
      });
      setPreviewItems(res.items);
      const nextSel: Record<string, boolean> = {};
      res.items.forEach((it) => {
        nextSel[it.externalId] = true;
      });
      setSelectedIds(nextSel);
      if (res.sourceTitle && feedName === PROVIDER_CARDS.find((c) => c.id === providerType)?.label) {
        setFeedName(res.sourceTitle.slice(0, 80));
      }
      if (res.items.length === 0) {
        setPreviewError('The feed returned 0 valid items. Try another endpoint or check the feed format.');
      } else {
        showToast(`Fetched ${res.items.length} live items from feed`);
      }
    } catch (err) {
      const msg = (err as Error).message || 'Could not fetch feed.';
      setPreviewError(msg);
      showToast(msg);
    } finally {
      setFetchingPreview(false);
    }
  };

  const handleQuickCreateDirectoryProfile = async () => {
    if (!quickDirName.trim()) {
      showToast('Enter a business or directory profile name.');
      return;
    }
    setCreatingDir(true);
    const created = await createUnclaimedDirectoryProfile({
      displayName: quickDirName,
      storeName: quickDirStoreName || quickDirName,
      countryCode,
      state: stateName,
      city: cityName,
      sourceLabel: quickDirSourceLabel || feedName,
      sourceUrl: quickDirSourceUrl || feedUrl,
      contactHint: quickDirContactHint,
      hasStore: true,
    });
    setCreatingDir(false);
    if (created) {
      setTargetSellerId(created.uid);
      setShowQuickDirForm(false);
      setQuickDirName('');
      setQuickDirStoreName('');
      setQuickDirSourceUrl('');
      setQuickDirContactHint('');
    }
  };

  const handleImportSelected = async () => {
    if (selectedPreviewItems.length === 0) {
      showToast('Select at least one preview item to import.');
      return;
    }
    if (!effectiveTargetSeller) {
      showToast('Create or select a Target Seller / Unclaimed Directory Profile first.');
      setShowQuickDirForm(true);
      return;
    }
    setImporting(true);
    await importFeedItemsToListings({
      feedName,
      items: selectedPreviewItems,
      targetSellerId: effectiveTargetSeller.uid,
      targetSellerName: effectiveTargetSeller.storeName || effectiveTargetSeller.displayName,
      targetSellerUsername: effectiveTargetSeller.username,
      targetSellerVerified: effectiveTargetSeller.verificationStatus === 'verified',
      autoApprove,
    });
    setImporting(false);
  };

  const handleSaveRecurringFeed = async () => {
    if (providerType === 'csv_manual') {
      showToast('CSV Bulk Upload is one-time. Use API, Shopify, RSS, or JSON feeds for recurring sync.');
      return;
    }
    if (!effectiveTargetSeller) {
      showToast('Select or create a Target Seller / Unclaimed Directory Profile first.');
      return;
    }
    setSavingFeed(true);
    await saveFeedSource({
      name: feedName,
      providerType,
      feedUrl,
      targetVertical,
      defaultCategory,
      countryCode,
      state: stateName,
      city: cityName,
      defaultCurrency,
      targetSellerId: effectiveTargetSeller.uid,
      targetSellerName: effectiveTargetSeller.storeName || effectiveTargetSeller.displayName,
      syncIntervalHours,
      autoApprove,
      active: true,
    });
    setSavingFeed(false);
  };

  const handleSyncSingleFeed = async (feed: FeedSource) => {
    if (feed.providerType === 'csv_manual') return;
    setSyncingFeedId(feed.id);
    try {
      const res = await fetchFeedPreview({
        providerType: feed.providerType,
        feedUrl: feed.feedUrl,
        countryCode: feed.countryCode,
        state: feed.state,
        city: feed.city,
        defaultCurrency: feed.defaultCurrency,
        targetVertical: feed.targetVertical,
        defaultCategory: feed.defaultCategory,
        maxItems: 25,
      });
      const seller = adminAllUsers.find((u) => u.uid === feed.targetSellerId);
      await importFeedItemsToListings({
        feedId: feed.id,
        feedName: feed.name,
        items: res.items,
        targetSellerId: feed.targetSellerId,
        targetSellerName: seller?.storeName || seller?.displayName || feed.targetSellerName,
        targetSellerUsername: seller?.username,
        targetSellerVerified: seller?.verificationStatus === 'verified',
        autoApprove: feed.autoApprove,
      });
    } catch (err) {
      showToast(`Sync failed for "${feed.name}": ${(err as Error).message}`);
    } finally {
      setSyncingFeedId(null);
    }
  };

  const handleSyncAllActiveFeeds = async () => {
    const syncable = feedSources.filter((f) => f.active && f.providerType !== 'csv_manual');
    if (syncable.length === 0) {
      showToast('No active API/RSS/Shopify feeds saved yet.');
      return;
    }
    setSyncingAll(true);
    for (const feed of syncable) {
      await handleSyncSingleFeed(feed);
    }
    setSyncingAll(false);
    showToast(`Finished syncing ${syncable.length} active feed(s)`);
  };

  const handleManualCreateDirectoryProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirDisplayName.trim()) {
      showToast('Enter a business / profile display name.');
      return;
    }
    setCreatingDir(true);
    const created = await createUnclaimedDirectoryProfile({
      displayName: dirDisplayName,
      storeName: dirStoreName || dirDisplayName,
      storeTagline: dirTagline,
      countryCode: dirCountryCode,
      state: dirState,
      city: dirCity,
      sourceLabel: dirSourceLabel,
      sourceUrl: dirSourceUrl,
      contactHint: dirContactHint,
      hasStore: true,
    });
    setCreatingDir(false);
    if (created) {
      setTargetSellerId(created.uid);
      setDirDisplayName('');
      setDirStoreName('');
      setDirTagline('');
      setDirSourceUrl('');
      setDirContactHint('');
    }
  };

  const handleClaimAction = async (
    claim: ProfileClaimRequest,
    decision: 'approved' | 'rejected'
  ) => {
    setResolvingClaimId(claim.id);
    await resolveProfileClaim({
      claim,
      decision,
      reviewNote: claimNotesById[claim.id],
    });
    setResolvingClaimId(null);
  };

  const toggleAllPreview = (checked: boolean) => {
    const next: Record<string, boolean> = {};
    previewItems.forEach((it) => {
      next[it.externalId] = checked;
    });
    setSelectedIds(next);
  };

  return (
    <div className="space-y-4">
      {/* Top KPI & Global Sync Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Rss className="w-4 h-4 text-[#0D4A47] dark:text-[#6EE7B7]" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Legal Feed Syndication, Bulk CSV & Business Profile Claims
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Sync authorized partner feeds (Shopify JSON, RSS/XML, public Job APIs) or CSV sheets, publish under unclaimed directory profiles, and transfer listings cleanly when business owners claim ownership.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSyncAllActiveFeeds}
              disabled={syncingAll || feedSources.filter((f) => f.active).length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0D4A47] hover:bg-[#093634] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              {syncingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Sync All Active Feeds ({feedSources.filter((f) => f.active).length})
            </button>
          </div>
        </div>

        {/* 4 Flat Hairline Metric Cells */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Saved Feeds
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {feedSources.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Synced Ads in Catalog
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {syncedListingsCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Unclaimed Profiles
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {openUnclaimedCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Pending Ownership Claims
            </div>
            <div className="text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              {pendingClaims.length}
            </div>
          </div>
        </div>

        {/* Sub-navigation bar */}
        <div className="flex flex-wrap items-center gap-1.5 mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('importer')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              subTab === 'importer'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Import & Live Preview
          </button>
          <button
            type="button"
            onClick={() => setSubTab('saved_feeds')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              subTab === 'saved_feeds'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Saved Feeds ({feedSources.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('directory_claims')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              subTab === 'directory_claims'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Directory Profiles & Claims
            {pendingClaims.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-bold tabular-nums">
                {pendingClaims.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: IMPORTER & LIVE PREVIEW */}
      {subTab === 'importer' && (
        <div className="space-y-4">
          {/* Connector Grid */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              1. Choose Legal Data Source
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {PROVIDER_CARDS.map((card) => {
                const active = providerType === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleSelectProvider(card)}
                    className={`text-left rounded-lg border p-3 cursor-pointer transition-colors ${
                      active
                        ? 'border-[#0D4A47] bg-[#0D4A47]/5 dark:border-[#6EE7B7] dark:bg-[#0D4A47]/20'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {card.label}
                      </span>
                      {active && (
                        <CheckCircle2 className="w-4 h-4 text-[#0D4A47] dark:text-[#6EE7B7] shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                      {card.shortDesc}
                    </p>
                    <p className="text-[10px] font-medium text-[#0D4A47] dark:text-[#6EE7B7] mt-1.5">
                      {card.legalNote}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Configuration & Seller Assignment */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                2. Feed Location Defaults & Target Profile
              </div>
              <button
                type="button"
                onClick={() => setShowQuickDirForm((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D4A47] dark:text-[#6EE7B7] hover:underline whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showQuickDirForm ? 'Hide Quick Directory Profile' : '+ Quick Create Unclaimed Profile'}
              </button>
            </div>

            {showQuickDirForm && (
              <div className="rounded-lg border border-dashed border-[#0D4A47]/40 dark:border-[#6EE7B7]/40 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2.5">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Create Unclaimed Business / Directory Profile (claimable later by real owner)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    value={quickDirName}
                    onChange={(e) => setQuickDirName(e.target.value)}
                    placeholder="Business / Owner Name (e.g. Metro Motors)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={quickDirStoreName}
                    onChange={(e) => setQuickDirStoreName(e.target.value)}
                    placeholder="Storefront Title (optional)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={quickDirSourceLabel}
                    onChange={(e) => setQuickDirSourceLabel(e.target.value)}
                    placeholder="Source Label (e.g. Partner Catalog)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={quickDirContactHint}
                    onChange={(e) => setQuickDirContactHint(e.target.value)}
                    placeholder="Owner Domain/Phone Hint for Claiming"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleQuickCreateDirectoryProfile}
                    disabled={creatingDir}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D4A47] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {creatingDir ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    Create & Select Profile
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Feed Display Name
                </label>
                <input
                  type="text"
                  value={feedName}
                  onChange={(e) => setFeedName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              {providerType !== 'csv_manual' && (
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    HTTPS Feed Endpoint URL
                  </label>
                  <input
                    type="url"
                    value={feedUrl}
                    onChange={(e) => setFeedUrl(e.target.value)}
                    placeholder={
                      providerType === 'shopify_json'
                        ? 'https://partnerstore.com/products.json'
                        : 'https://example.com/feed.xml'
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Target Seller / Unclaimed Profile
                </label>
                <select
                  value={effectiveTargetSeller?.uid || ''}
                  onChange={(e) => setTargetSellerId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                >
                  {unclaimedProfiles.length > 0 && (
                    <optgroup label="Unclaimed Directory Profiles (Recommended)">
                      {unclaimedProfiles.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          [Directory] {u.storeName || u.displayName} ({u.countryCode})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Registered Marketplace Accounts">
                    {adminAllUsers
                      .filter((u) => !u.isUnclaimedProfile)
                      .slice(0, 60)
                      .map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.displayName} {u.username ? `@${u.username}` : ''} ({u.countryCode})
                        </option>
                      ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Default Country
                </label>
                <select
                  value={countryCode}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                >
                  {ALL_WORLD_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Default State / Region
                </label>
                <select
                  value={selectedStateObj?.name || stateName}
                  onChange={(e) => {
                    const nextSt =
                      selectedCountryObj.states.find((s) => s.name === e.target.value) ||
                      selectedCountryObj.states[0];
                    setStateName(nextSt.name);
                    setCityName(nextSt.cities[0]?.name || 'Main');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                >
                  {selectedCountryObj.states.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Default City
                </label>
                <select
                  value={cityName}
                  onChange={(e) => setCityName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                >
                  {(selectedStateObj?.cities || []).map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Vertical & Default Category
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={targetVertical}
                    onChange={(e) => handleVerticalChange(e.target.value as MarketplaceVertical)}
                    className="w-28 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="products">Products</option>
                    <option value="auto">Auto</option>
                    <option value="real_estate">Real Estate</option>
                  </select>
                  <select
                    value={defaultCategory}
                    onChange={(e) => setDefaultCategory(e.target.value as ListingCategory)}
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {getCategoriesForVertical(targetVertical).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Currency & Publish Mode
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={defaultCurrency}
                    onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
                    className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {CURRENCIES.map((curr) => (
                      <option key={curr} value={curr}>
                        {curr}
                      </option>
                    ))}
                  </select>
                  <select
                    value={autoApprove ? 'active' : 'pending'}
                    onChange={(e) => setAutoApprove(e.target.value === 'active')}
                    className="flex-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="active">Active Immediately</option>
                    <option value="pending">Pending Verification</option>
                  </select>
                </div>
              </div>
            </div>

            {providerType === 'csv_manual' && (
              <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <FileSpreadsheet className="w-4 h-4 text-[#0D4A47] dark:text-[#6EE7B7]" />
                    Upload CSV File or Paste Rows
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCsvText(SAMPLE_CSV);
                        showToast('Loaded sample Auto, Mobile & Real Estate CSV rows');
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Load Sample Rows
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSampleCsv}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Template
                    </button>
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Upload .csv
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleCsvFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="title,price,currency,category,vertical,condition,state,city,description,imageUrl,sourceUrl"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-100"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                <label className="inline-flex items-center gap-1.5">
                  <span>Max Items:</span>
                  <select
                    value={maxItems}
                    onChange={(e) => setMaxItems(Number(e.target.value))}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={35}>35</option>
                    <option value={50}>50</option>
                  </select>
                </label>
                {providerType !== 'csv_manual' && (
                  <label className="inline-flex items-center gap-1.5">
                    <span>Sync Frequency:</span>
                    <select
                      value={syncIntervalHours}
                      onChange={(e) => setSyncIntervalHours(Number(e.target.value))}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    >
                      <option value={6}>Every 6 hrs</option>
                      <option value={12}>Every 12 hrs</option>
                      <option value={24}>Daily (24 hrs)</option>
                      <option value={168}>Weekly</option>
                    </select>
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {providerType !== 'csv_manual' && (
                  <button
                    type="button"
                    onClick={handleSaveRecurringFeed}
                    disabled={savingFeed}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    {savingFeed ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    Save Feed for Sync
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleFetchPreview}
                  disabled={fetchingPreview}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D4A47] hover:bg-[#093634] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                >
                  {fetchingPreview ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  {providerType === 'csv_manual' ? 'Parse CSV Rows' : 'Fetch & Preview Live Items'}
                </button>
              </div>
            </div>

            {previewError && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {previewError}
              </div>
            )}
          </div>

          {/* Live Preview Items Table */}
          {previewItems.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    3. Review & Publish ({selectedPreviewItems.length} of {previewItems.length} selected)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Publishing under{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {effectiveTargetSeller?.storeName || effectiveTargetSeller?.displayName || 'Select a target profile'}
                    </span>
                    {effectiveTargetSeller?.isUnclaimedProfile ? ' (Unclaimed · Claimable Later)' : ''}. Duplicate items update automatically instead of creating copies.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleAllPreview(true)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAllPreview(false)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleImportSelected}
                    disabled={importing || selectedPreviewItems.length === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FF5A36] hover:bg-[#E04927] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    {importing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Import {selectedPreviewItems.length} Listing(s)
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                      <th className="p-2.5 w-8">
                        <input
                          type="checkbox"
                          checked={
                            previewItems.length > 0 &&
                            selectedPreviewItems.length === previewItems.length
                          }
                          onChange={(e) => toggleAllPreview(e.target.checked)}
                        />
                      </th>
                      <th className="p-2.5">Listing</th>
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5">Price</th>
                      <th className="p-2.5">Location</th>
                      <th className="p-2.5">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {previewItems.map((item) => (
                      <tr
                        key={item.externalId}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="p-2.5 align-top">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedIds[item.externalId])}
                            onChange={(e) =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [item.externalId]: e.target.checked,
                              }))
                            }
                          />
                        </td>
                        <td className="p-2.5">
                          <div className="flex items-start gap-2.5">
                            {item.imageUrls[0] ? (
                              <img
                                src={item.imageUrls[0]}
                                alt=""
                                className="w-10 h-10 rounded object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-[10px] text-slate-400">
                                Ad
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                {item.description}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-2.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {item.category}
                        </td>
                        <td className="p-2.5 whitespace-nowrap font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatCurrency(item.price, item.currency, currency)}
                        </td>
                        <td className="p-2.5 whitespace-nowrap text-slate-600 dark:text-slate-400">
                          {item.city}, {item.countryCode}
                        </td>
                        <td className="p-2.5 whitespace-nowrap">
                          {toSafeExternalUrl(item.sourceUrl) ? (
                            <a
                              href={toSafeExternalUrl(item.sourceUrl)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0D4A47] dark:text-[#6EE7B7] hover:underline"
                            >
                              Link
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: SAVED FEEDS */}
      {subTab === 'saved_feeds' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Saved Authorized Feeds ({scopedFeedSources.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Run 1-click refresh to keep prices, newly posted listings, and 30-day freshness timestamps up to date.
              </p>
            </div>
          </div>

          {scopedFeedSources.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
              <Globe className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No saved feeds in scope yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Configure a Remotive, Arbeitnow, Shopify JSON, or RSS/XML feed in Import &amp; Live Preview and click &quot;Save Feed for Sync&quot;.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {scopedFeedSources.map((feed) => (
                <div
                  key={feed.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {feed.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                        {feed.providerType}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {feed.countryCode} · {feed.city}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                      Target: {feed.targetSellerName} · {feed.defaultCategory} ·{' '}
                      {feed.lastSyncedAt
                        ? `Last synced ${new Date(feed.lastSyncedAt).toLocaleString()} (${feed.lastImportedCount ?? 0} items)`
                        : 'Never synced yet'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSyncSingleFeed(feed)}
                      disabled={syncingFeedId === feed.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D4A47] hover:bg-[#093634] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      {syncingFeedId === feed.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      Sync Now
                    </button>
                    {confirmDeleteFeedId === feed.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            void deleteFeedSource(feed.id);
                            setConfirmDeleteFeedId(null);
                          }}
                          className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFeedId(null)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteFeedId(feed.id)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        title="Delete feed"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: DIRECTORY PROFILES & OWNERSHIP CLAIMS */}
      {subTab === 'directory_claims' && (
        <div className="space-y-4">
          {/* Pending & Resolved Claims Queue */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Ownership Claim Requests
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  When a verified business owner claims a directory profile, approving atomically transfers all imported listings to their account.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setClaimFilter('pending')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    claimFilter === 'pending'
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Pending ({pendingClaims.length})
                </button>
                <button
                  type="button"
                  onClick={() => setClaimFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    claimFilter === 'all'
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  All ({profileClaims.length})
                </button>
              </div>
            </div>

            {visibleClaims.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No {claimFilter === 'pending' ? 'pending' : ''} ownership claim requests right now.
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {claim.targetProfileName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              claim.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : claim.status === 'rejected'
                                ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {claim.status}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {claim.countryCode}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                          Claimant: <span className="font-semibold">{claim.claimantName}</span> ({claim.claimantEmail}) · Phone:{' '}
                          <span className="font-semibold">{claim.businessPhone}</span>
                        </div>
                        {claim.websiteOrSocialProof && (
                          <div className="text-[11px] text-[#0D4A47] dark:text-[#6EE7B7] mt-0.5 inline-flex items-center gap-1">
                            <Link2 className="w-3 h-3" />
                            {claim.websiteOrSocialProof}
                          </div>
                        )}
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                          "{claim.note}"
                        </p>
                      </div>

                      {onViewProfile && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewProfile({
                              userId: claim.targetProfileId,
                              displayName: claim.targetProfileName,
                              countryCode: claim.countryCode,
                            })
                          }
                          className="self-start px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                        >
                          Inspect Profile
                        </button>
                      )}
                    </div>

                    {claim.status === 'pending' ? (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <input
                          type="text"
                          value={claimNotesById[claim.id] || ''}
                          onChange={(e) =>
                            setClaimNotesById((prev) => ({
                              ...prev,
                              [claim.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional review note to claimant..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleClaimAction(claim, 'approved')}
                            disabled={resolvingClaimId === claim.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                          >
                            {resolvingClaimId === claim.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            )}
                            Approve & Transfer Listings
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClaimAction(claim, 'rejected')}
                            disabled={resolvingClaimId === claim.id}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    ) : (
                      claim.reviewNote && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-200 dark:border-slate-800">
                          Decision note: {claim.reviewNote}{' '}
                          {typeof claim.transferredListingCount === 'number'
                            ? `· ${claim.transferredListingCount} listing(s) transferred`
                            : ''}
                        </div>
                      )
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Create Unclaimed Business Directory Profile */}
          <form
            onSubmit={handleManualCreateDirectoryProfile}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#0D4A47] dark:text-[#6EE7B7]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Create Unclaimed Business / Directory Profile
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={dirDisplayName}
                onChange={(e) => setDirDisplayName(e.target.value)}
                placeholder="Business / Seller Name *"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                type="text"
                value={dirStoreName}
                onChange={(e) => setDirStoreName(e.target.value)}
                placeholder="Storefront Title (optional)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                type="text"
                value={dirTagline}
                onChange={(e) => setDirTagline(e.target.value)}
                placeholder="Store Tagline (optional)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <select
                value={dirCountryCode}
                onChange={(e) => {
                  const obj = getWorldCountry(e.target.value);
                  setDirCountryCode(obj.code);
                  setDirState(obj.states[0]?.name || '');
                  setDirCity(obj.states[0]?.cities[0]?.name || '');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                {ALL_WORLD_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
              <select
                value={dirStateObj?.name || dirState}
                onChange={(e) => {
                  const st =
                    dirCountryObj.states.find((s) => s.name === e.target.value) ||
                    dirCountryObj.states[0];
                  setDirState(st.name);
                  setDirCity(st.cities[0]?.name || '');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                {dirCountryObj.states.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={dirCity}
                onChange={(e) => setDirCity(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                {(dirStateObj?.cities || []).map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={dirSourceLabel}
                onChange={(e) => setDirSourceLabel(e.target.value)}
                placeholder="Authorized Source Name"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                type="url"
                value={dirSourceUrl}
                onChange={(e) => setDirSourceUrl(e.target.value)}
                placeholder="Official Partner Website URL (optional)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                type="text"
                value={dirContactHint}
                onChange={(e) => setDirContactHint(e.target.value)}
                placeholder="Public Business Contact Hint"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingDir}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D4A47] hover:bg-[#093634] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {creatingDir ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Store className="w-3.5 h-3.5" />
                )}
                Create Unclaimed Directory Profile
              </button>
            </div>
          </form>

          {/* Existing Directory Profiles Directory */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Directory Profiles ({unclaimedProfiles.length})
            </h3>
            {unclaimedProfiles.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No directory profiles created yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {unclaimedProfiles.map((prof) => {
                  const adCount = adminAllListings.filter((l) => l.sellerId === prof.uid).length;
                  const claimed = prof.claimStatus === 'claimed';
                  return (
                    <div
                      key={prof.uid}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {prof.storeName || prof.displayName}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              claimed
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            }`}
                          >
                            {claimed ? 'Claimed' : 'Unclaimed'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {prof.city}, {prof.countryCode} · {adCount} listing(s) ·{' '}
                          {prof.claimSourceLabel || 'Directory'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setTargetSellerId(prof.uid);
                            setSubTab('importer');
                          }}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Use for Sync
                        </button>
                        {onViewProfile && (
                          <button
                            type="button"
                            onClick={() =>
                              onViewProfile({
                                userId: prof.uid,
                                displayName: prof.storeName || prof.displayName,
                                countryCode: prof.countryCode,
                              })
                            }
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            View
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

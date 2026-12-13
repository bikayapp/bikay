import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  FileUp,
  LayoutTemplate,
  Loader2,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Search,
  Shapes,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Tv,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import { useBikay } from '../context/BikayContext';
import {
  applySiteThemeToDocument,
  autoBalanceThemeColors,
  COLOR_PALETTE_SWATCHES,
  DEVICE_EXPERIENCE_RECIPES,
  FONT_PAIRING_META,
  FONT_SCALE_PX_MAP,
  getThemeContrastAudit,
  ICON_SLOT_CONFIG,
  normalizeSiteTheme,
  RADIUS_CSS_MAP,
  SITE_TEMPLATE_PRESETS,
  type SiteTemplatePreset,
  type TemplateStyleGroup,
} from '../data/siteTemplates';
import { compressAndUploadImage } from '../lib/imageUploader';
import { recordSupportBreadcrumb } from '../lib/supportDiagnostics';
import type {
  SiteThemeConfig,
  ThemeCardStyle,
  ThemeDeviceOptimization,
  ThemeFontPairing,
  ThemeFontScale,
  ThemeGridDensity,
  ThemeHeroLayout,
  ThemeIconPack,
  ThemeIconTileStyle,
  ThemeMotionLevel,
  ThemeNavMenuStyle,
  ThemeRadiusStyle,
  ThemeRtlDirection,
  ThemeSurfaceStyle,
} from '../types/marketplace';
import { ThemeIcon } from './ThemeIcon';
import { ToggleSwitch } from './ToggleSwitch';

type StudioSection = 'templates' | 'colors' | 'layout' | 'icons' | 'devices';
type PreviewDevice = 'desktop' | 'tablet' | 'mobile' | 'tv';
type IconGroupFilter = 'all' | 'navigation' | 'hubs' | 'actions';

/**
 * Full-Control Admin Templates & Design Studio:
 * Switch among 8 international/mobile/TV-ready templates and customize colors,
 * typography, geometry, icons menu, RTL direction, Smart TV overscan, and every slot icon.
 */
export const AdminTemplatesTab: React.FC = () => {
  const { siteTheme, saveSiteTheme, resetSiteThemeToPreset, darkMode, isRtl, showToast } = useBikay();

  const [draft, setDraft] = useState<SiteThemeConfig>(siteTheme);
  const [studioSection, setStudioSection] = useState<StudioSection>('templates');
  const [templateGroupFilter, setTemplateGroupFilter] = useState<'all' | TemplateStyleGroup>('all');
  const [templateSearch, setTemplateSearch] = useState('');
  const [iconGroupFilter, setIconGroupFilter] = useState<IconGroupFilter>('all');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('desktop');
  const [previewDark, setPreviewDark] = useState<boolean>(darkMode);
  const [livePreviewEnabled, setLivePreviewEnabled] = useState<boolean>(true);
  const [saving, setSaving] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);

  // Sync draft when Firestore updates externally
  useEffect(() => {
    setDraft(siteTheme);
  }, [siteTheme]);

  // Apply live preview to document while editing if enabled; restore published theme on unmount
  useEffect(() => {
    if (livePreviewEnabled) {
      applySiteThemeToDocument(draft, isRtl);
    } else {
      applySiteThemeToDocument(siteTheme, isRtl);
    }
    return () => {
      applySiteThemeToDocument(siteTheme, isRtl);
    };
  }, [draft, isRtl, livePreviewEnabled, siteTheme]);

  const hasUnsavedChanges = JSON.stringify(draft) !== JSON.stringify(siteTheme);

  const handleSelectPreset = (preset: SiteTemplatePreset) => {
    setDraft((prev) => ({
      ...prev,
      ...preset.config,
      id: 'active_theme',
      active: true,
    }));
    showToast(`Loaded "${preset.name}" into preview — click Publish to save globally`);
  };

  const handleApplyAndPublishPreset = async (preset: SiteTemplatePreset) => {
    const nextConfig: SiteThemeConfig = {
      ...draft,
      ...preset.config,
      id: 'active_theme',
      active: true,
    };
    setDraft(nextConfig);
    setSaving(true);
    try {
      await saveSiteTheme(nextConfig);
      showToast(`"${preset.name}" is now live across all users and devices!`);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    try {
      await saveSiteTheme(draft);
    } finally {
      setSaving(false);
    }
  };

  const handleResetCurrentPreset = async () => {
    setSaving(true);
    try {
      await resetSiteThemeToPreset(draft.templateId);
    } finally {
      setSaving(false);
    }
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const url = await compressAndUploadImage(file);
      setDraft((prev) => ({ ...prev, heroImageUrl: url, showHeroVisual: true }));
      showToast('Uploaded custom hero visual');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      recordSupportBreadcrumb('template_hero_upload', msg);
      showToast(msg);
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const handleExportTheme = () => {
    try {
      const payload = JSON.stringify(draft, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bikay_theme_${draft.templateId || 'custom'}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Exported A-to-Z theme settings JSON');
    } catch {
      showToast('Unable to export theme file');
    }
  };

  const handleImportTheme = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<SiteThemeConfig>;
      const normalized = normalizeSiteTheme(parsed);
      setDraft(normalized);
      showToast(`Imported "${normalized.templateName}" into preview — click Publish to save globally`);
    } catch {
      showToast('Invalid theme JSON file');
    } finally {
      e.target.value = '';
    }
  };

  const contrastAudit = getThemeContrastAudit(draft);
  const normalizedQuery = templateSearch.trim().toLowerCase();
  const filteredPresets = SITE_TEMPLATE_PRESETS.filter((preset) => {
    if (templateGroupFilter !== 'all' && preset.styleGroup !== templateGroupFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [preset.name, preset.tagline, preset.bestFor, ...preset.highlights]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const previewRadii = RADIUS_CSS_MAP[draft.radiusStyle] || RADIUS_CSS_MAP.rounded;
  const previewFonts = FONT_PAIRING_META[draft.fontPairing] || FONT_PAIRING_META.outfit_jakarta;
  const previewBg = previewDark ? draft.canvasBgDark : draft.canvasBgLight;
  const previewSurface = previewDark ? draft.surfaceBgDark : draft.surfaceBgLight;
  const previewText = previewDark ? '#F1F5F9' : '#0F172A';
  const previewMuted = previewDark ? '#94A3B8' : '#64748B';
  const previewBorder = previewDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)';

  return (
    <section className="space-y-6">
      {/* Studio Top Bar */}
      <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <LayoutTemplate className="h-5 w-5 bk-accent-text" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              A-to-Z Templates, Multi-Device &amp; Design Studio
            </h2>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Active: <strong className="text-slate-900 dark:text-white">{siteTheme.templateName}</strong>
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pick a complete {SITE_TEMPLATE_PRESETS.length}-preset design or fine-tune colors, fonts, icons menu, RTL direction, iPad layout, Smart TV framing &amp; mobile thumb-dock in seconds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLivePreviewEnabled((v) => !v)}
            className={`bk-control inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
              livePreviewEnabled
                ? 'bk-active-primary'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{livePreviewEnabled ? 'Live App Preview On' : 'Live Preview Off'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportTheme}
            className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
            title="Download theme configuration as JSON"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>

          <label className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]">
            <FileUp className="h-3.5 w-3.5 bk-primary-text" />
            <span>Import JSON</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportTheme(e)}
              className="hidden"
            />
          </label>

          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={() => {
                setDraft(siteTheme);
                showToast('Reverted unsaved design changes');
              }}
              className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Discard Draft</span>
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleResetCurrentPreset()}
            className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
          >
            <Sparkles className="h-3.5 w-3.5 bk-accent-text" />
            <span>Reset Preset</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublish()}
            className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>{hasUnsavedChanges ? 'Publish Changes Globally' : 'Saved & Live'}</span>
          </button>
        </div>
      </div>

      {/* A-to-Z Quick Health & Section Jump Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {(
          [
            {
              section: 'templates' as StudioSection,
              kicker: '1 · Template',
              value: draft.templateName,
              status: hasUnsavedChanges ? 'Draft modified' : 'Active live',
            },
            {
              section: 'colors' as StudioSection,
              kicker: '2 · Color & Contrast',
              value: `${contrastAudit.primaryButtonRatio}:1 · ${contrastAudit.darkTextOnDarkSurfaceRatio}:1`,
              status: contrastAudit.allPassAA ? 'AA Contrast Ready' : 'Tap to Auto-Balance',
            },
            {
              section: 'layout' as StudioSection,
              kicker: '3 · Layout & Fonts',
              value: draft.heroLayout.replace('_', ' '),
              status: previewFonts.label.split('+')[0].trim(),
            },
            {
              section: 'icons' as StudioSection,
              kicker: '4 · Icons & Brand',
              value: draft.brandName || 'Bikay',
              status: `${ICON_SLOT_CONFIG.length} editable slots`,
            },
            {
              section: 'devices' as StudioSection,
              kicker: '5 · All Devices',
              value:
                draft.deviceOptimization === 'tv_cinema_focus'
                  ? 'Smart TV 4K'
                  : draft.deviceOptimization === 'mobile_thumb'
                  ? 'Phone Thumb'
                  : 'Phone · iPad · PC',
              status: draft.tvSafeOverscan ? 'Overscan Safe On' : 'Adaptive Scaling',
            },
          ]
        ).map((card) => {
          const active = studioSection === card.section;
          return (
            <button
              key={card.section}
              type="button"
              onClick={() => setStudioSection(card.section)}
              className={`bk-surface bk-control border p-3 text-left transition-colors cursor-pointer min-h-[72px] ${
                active
                  ? 'bk-active-primary'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {card.kicker}
              </p>
              <p className="mt-0.5 truncate text-xs font-bold text-slate-900 dark:text-white capitalize">
                {card.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                {card.status}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace: Left Controls (7 cols) + Right Live Device Preview (5 cols) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* LEFT: Studio Editor Controls */}
        <div className="xl:col-span-7 space-y-5">
          {/* Studio Section Tabs */}
          <div className="bk-surface flex items-center gap-1.5 overflow-x-auto no-scrollbar border border-slate-200 dark:border-slate-800 p-1.5">
            {(
              [
                { id: 'templates', label: `Templates (${SITE_TEMPLATE_PRESETS.length})`, icon: LayoutTemplate },
                { id: 'colors', label: 'Colors & Surfaces', icon: Palette },
                { id: 'layout', label: 'Design & Typography', icon: Type },
                { id: 'icons', label: 'Icons Menu & Brand', icon: Shapes },
                { id: 'devices', label: 'Mobile, iPad & TV', icon: Tv },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = studioSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStudioSection(tab.id)}
                  className={`bk-control inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] transition-colors ${
                    active
                      ? 'bk-btn-primary'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* SECTION 1: CURATED TEMPLATES */}
          {studioSection === 'templates' && (
            <div className="space-y-4">
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-white">Step 1 — Pick a complete A-to-Z template:</strong> Click <em>Preview</em> to test across Mobile, iPad, Desktop &amp; Smart TV, or click <em>Apply Live</em> to publish immediately.
                </p>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {(
                      [
                        { id: 'all', label: `All (${SITE_TEMPLATE_PRESETS.length})` },
                        { id: 'signature', label: 'Signature' },
                        { id: 'minimal_luxury', label: 'Luxury & Minimal' },
                        { id: 'commerce_pro', label: 'Commerce Pro' },
                        { id: 'mobile_tv', label: 'Mobile & TV' },
                      ] as const
                    ).map((grp) => {
                      const active = templateGroupFilter === grp.id;
                      return (
                        <button
                          key={grp.id}
                          type="button"
                          onClick={() => setTemplateGroupFilter(grp.id)}
                          className={`bk-control px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                            active
                              ? 'bk-btn-primary'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {grp.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="bk-control bk-inset flex items-center gap-2 border border-slate-300 dark:border-slate-700 px-3 min-h-[38px] sm:w-56">
                    <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <input
                      type="search"
                      value={templateSearch}
                      onChange={(e) => setTemplateSearch(e.target.value)}
                      placeholder="Find template style..."
                      aria-label="Filter templates by keyword"
                      className="w-full bg-transparent py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {filteredPresets.length === 0 ? (
                <div className="bk-surface border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No templates match “{templateSearch}”
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateGroupFilter('all');
                      setTemplateSearch('');
                    }}
                    className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                  >
                    Show All {SITE_TEMPLATE_PRESETS.length} Templates
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {filteredPresets.map((preset) => {
                  const isSelected = draft.templateId === preset.id;
                  const isPublished = siteTheme.templateId === preset.id;
                  return (
                    <div
                      key={preset.id}
                      className={`bk-surface border overflow-hidden flex flex-col justify-between transition-all ${
                        isSelected
                          ? 'bk-border-primary ring-2 ring-slate-900/10 dark:ring-white/15'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                          <img
                            src={preset.previewHeroImage}
                            alt={preset.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3.5 flex items-end justify-between gap-2">
                            <div>
                              <p className="font-display text-sm font-bold text-white">
                                {preset.name}
                              </p>
                              <p className="text-[11px] text-white/80">
                                {preset.config.deviceOptimization === 'tv_cinema_focus'
                                  ? 'Smart TV · 4K · Desktop · Mobile'
                                  : 'Mobile · iPad · Desktop · TV'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span
                                className="h-4 w-4 rounded-full border border-white/60"
                                style={{ backgroundColor: preset.config.primaryColor }}
                                title={`Primary ${preset.config.primaryColor}`}
                              />
                              <span
                                className="h-4 w-4 rounded-full border border-white/60"
                                style={{ backgroundColor: preset.config.accentColor }}
                                title={`Accent ${preset.config.accentColor}`}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="p-4 space-y-2">
                          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                            {preset.tagline}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Best for: {preset.bestFor}
                          </p>
                          <p className="text-[11px] font-medium bk-primary-text">
                            {preset.highlights.join(' · ')}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>{FONT_PAIRING_META[preset.config.fontPairing].label}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{preset.config.surfaceStyle}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{preset.config.radiusStyle}</span>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {isPublished
                            ? 'Published Live'
                            : isSelected
                            ? 'Previewing Draft'
                            : 'Ready'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectPreset(preset)}
                            className={`bk-control inline-flex items-center gap-1 border px-3 py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
                              isSelected
                                ? 'bk-active-primary'
                                : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>{isSelected ? 'Previewing' : 'Preview'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={saving || isPublished}
                            onClick={() => void handleApplyAndPublishPreset(preset)}
                            className={`bk-control inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
                              isPublished
                                ? 'bk-btn-primary opacity-85 cursor-default'
                                : 'bk-btn-accent'
                            }`}
                          >
                            {isPublished && <Check className="h-3.5 w-3.5" />}
                            <span>{isPublished ? 'Active Live' : 'Apply Live'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: COLORS & SURFACES */}
          {studioSection === 'colors' && (
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-5">
              <div className="bk-inset border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">Colors &amp; Surfaces:</strong> Choose a curated light/dark palette or adjust primary buttons, action CTAs, and canvas surfaces across the whole website &amp; app.
              </div>

              {/* Live Light & Dark Readability Check + 1-Click Auto-Balance */}
              <div className="bk-inset border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck
                      className={`h-4 w-4 shrink-0 ${
                        contrastAudit.allPassAA ? 'text-emerald-600 dark:text-emerald-400' : 'bk-accent-text'
                      }`}
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {contrastAudit.allPassAA
                          ? 'WCAG Light & Dark Contrast Passed'
                          : 'Contrast Check: Some surfaces can be sharper'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Automatically verifies button text &amp; Light/Dark screen readability.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft((prev) => autoBalanceThemeColors(prev));
                      showToast('Auto-balanced Light & Dark contrast and matched Dark surfaces');
                    }}
                    className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Auto-Balance Contrast &amp; Dark Surfaces</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-[11px]">
                  <div className="bk-surface border border-slate-200 dark:border-slate-800 p-2.5">
                    <p className="text-slate-500 dark:text-slate-400">Primary CTA</p>
                    <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {contrastAudit.primaryButtonRatio}:1 {contrastAudit.primaryButtonRatio >= 4.5 ? '· Pass' : '· Low'}
                    </p>
                  </div>
                  <div className="bk-surface border border-slate-200 dark:border-slate-800 p-2.5">
                    <p className="text-slate-500 dark:text-slate-400">Accent CTA</p>
                    <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {contrastAudit.accentButtonRatio}:1 {contrastAudit.accentButtonRatio >= 3.1 ? '· Pass' : '· Low'}
                    </p>
                  </div>
                  <div className="bk-surface border border-slate-200 dark:border-slate-800 p-2.5">
                    <p className="text-slate-500 dark:text-slate-400">Light Readability</p>
                    <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {contrastAudit.primaryOnLightRatio}:1 {contrastAudit.primaryOnLightRatio >= 4.5 ? '· Pass' : '· Low'}
                    </p>
                  </div>
                  <div className="bk-surface border border-slate-200 dark:border-slate-800 p-2.5">
                    <p className="text-slate-500 dark:text-slate-400">Dark Readability</p>
                    <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {contrastAudit.darkTextOnDarkSurfaceRatio}:1 {contrastAudit.darkTextOnDarkSurfaceRatio >= 7.0 ? '· AAA' : '· Check'}
                    </p>
                  </div>
                </div>
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Quick International Color Palettes
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {COLOR_PALETTE_SWATCHES.map((sw) => {
                    const active =
                      draft.primaryColor.toLowerCase() === sw.primaryColor.toLowerCase() &&
                      draft.accentColor.toLowerCase() === sw.accentColor.toLowerCase();
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            primaryColor: sw.primaryColor,
                            accentColor: sw.accentColor,
                            canvasBgLight: sw.canvasBgLight,
                            surfaceBgLight: sw.surfaceBgLight,
                            canvasBgDark: sw.canvasBgDark,
                            surfaceBgDark: sw.surfaceBgDark,
                          }))
                        }
                        className={`bk-control flex items-center justify-between gap-2 border p-3 text-left cursor-pointer ${
                          active
                            ? 'bk-active-primary'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {sw.name}
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          <span
                            className="h-4 w-4 rounded-md border border-black/15"
                            style={{ backgroundColor: sw.primaryColor }}
                          />
                          <span
                            className="h-4 w-4 rounded-md border border-black/15"
                            style={{ backgroundColor: sw.accentColor }}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(
                  [
                    { key: 'primaryColor', label: 'Primary Brand Color' },
                    { key: 'accentColor', label: 'Action / CTA Accent Color' },
                    { key: 'canvasBgLight', label: 'Light Mode Canvas Background' },
                    { key: 'surfaceBgLight', label: 'Light Mode Card Surface' },
                    { key: 'canvasBgDark', label: 'Dark Mode Canvas Background' },
                    { key: 'surfaceBgDark', label: 'Dark Mode Card Surface' },
                  ] as const
                ).map((field) => (
                  <div key={field.key} className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {field.label}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={draft[field.key]}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, [field.key]: e.target.value.toUpperCase() }))
                        }
                        aria-label={field.label}
                        className="h-10 w-12 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer p-0.5 shrink-0"
                      />
                      <input
                        type="text"
                        value={draft[field.key]}
                        maxLength={7}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="bk-inset w-full border border-slate-300 dark:border-slate-700 px-3 py-2 font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 3: DESIGN, TYPOGRAPHY & LAYOUT */}
          {studioSection === 'layout' && (
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-5">
              <div className="bk-inset border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">Design &amp; Typography:</strong> Set font pairings, card corner radius, hero style, listing density, and desktop/mobile navigation bars.
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Typography Pairing
                </label>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(Object.keys(FONT_PAIRING_META) as ThemeFontPairing[]).map((key) => {
                    const meta = FONT_PAIRING_META[key];
                    const active = draft.fontPairing === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, fontPairing: key }))}
                        className={`bk-control border p-3 text-left cursor-pointer ${
                          active
                            ? 'bk-active-primary'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <p
                          className="text-sm font-bold text-slate-900 dark:text-white"
                          style={{ fontFamily: meta.display }}
                        >
                          {meta.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {meta.note}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Corner Radius Style
                  </label>
                  <select
                    value={draft.radiusStyle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        radiusStyle: e.target.value as ThemeRadiusStyle,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="sharp">Sharp Architectural (8px)</option>
                    <option value="balanced">Balanced Modern (14px)</option>
                    <option value="rounded">Rounded Signature (18px)</option>
                    <option value="soft">Soft Spatial &amp; TV (24px)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Card Surface &amp; Depth Style
                  </label>
                  <select
                    value={draft.surfaceStyle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        surfaceStyle: e.target.value as ThemeSurfaceStyle,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="hairline">Hairline Border (Clean 1px)</option>
                    <option value="elevated">Elevated Soft Shadow</option>
                    <option value="glass">Spatial Frosted Glass</option>
                    <option value="flat">Flat Minimal Contrast</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Hero Showcase Layout
                  </label>
                  <select
                    value={draft.heroLayout}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        heroLayout: e.target.value as ThemeHeroLayout,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="split_card">Split Showcase + Featured Visual</option>
                    <option value="editorial_banner">Full-Width Editorial Cinema Banner</option>
                    <option value="compact_bar">Compact Fast-Browse Header</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Listing Card Presentation
                  </label>
                  <select
                    value={draft.cardStyle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        cardStyle: e.target.value as ThemeCardStyle,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="standard">Standard Marketplace Card</option>
                    <option value="editorial">Gallery Editorial (Larger Media)</option>
                    <option value="compact_spec">Compact Spec Sheet (High Density)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Navigation &amp; Mobile Icons Menu Style
                  </label>
                  <select
                    value={draft.navMenuStyle || 'clean_text'}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        navMenuStyle: e.target.value as ThemeNavMenuStyle,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="clean_text">Clean Editorial Text Links (Desktop) + Bottom Tab Bar (Mobile)</option>
                    <option value="icons_and_labels">Icons + Labels Navigation Menu (Desktop, Tablet &amp; TV)</option>
                    <option value="mobile_thumb_dock">Floating Mobile Thumb Dock + Icons Navigation Menu</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                <ToggleSwitch
                  checked={draft.showCategoryIconBar !== false}
                  onChange={() =>
                    setDraft((prev) => ({
                      ...prev,
                      showCategoryIconBar: prev.showCategoryIconBar === false,
                    }))
                  }
                  label="Show Quick Category Icons Menu Strip"
                  description="Display visual category icons inside the marketplace quick-browse bar for rapid scanning."
                />
              </div>
            </div>
          )}

          {/* SECTION 4: ICONS & BRAND COPY */}
          {studioSection === 'icons' && (
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-5">
              <div className="bk-inset border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">Icons Menu &amp; Brand:</strong> Customize your brand wordmark, hero banner photo &amp; headline, icon thickness, and every navigation/category icon slot.
              </div>
              {/* Brand Copy & Hero Image */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Brand Name (Header Wordmark)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draft.brandName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, brandName: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Icon Stroke Weight Style
                  </label>
                  <select
                    value={draft.iconPack}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        iconPack: e.target.value as ThemeIconPack,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium min-h-[40px]"
                  >
                    <option value="lucide_clean">Crisp Standard (1.9px)</option>
                    <option value="fine_editorial">Fine Editorial (1.5px)</option>
                    <option value="duotone_tile">Duotone Tinted Tile (1.95px)</option>
                    <option value="bold_solid">Bold Smart TV / Daylight (2.35px)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Icons Menu Container Frame
                  </label>
                  <select
                    value={draft.iconTileStyle || 'soft_tint'}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        iconTileStyle: e.target.value as ThemeIconTileStyle,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium min-h-[40px]"
                  >
                    <option value="soft_tint">Soft Brand Tint Tile</option>
                    <option value="bordered_tile">Precision Bordered Tile</option>
                    <option value="bare">Bare Minimal Icon (No Tile)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Custom Hero Headline (leave blank for localized default)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.heroTitleOverride || ''}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, heroTitleOverride: e.target.value }))
                    }
                    placeholder="e.g. Buy, sell & deliver with verified trust."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Custom Hero Subtitle (leave blank for localized default)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={draft.heroSubtitleOverride || ''}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, heroSubtitleOverride: e.target.value }))
                    }
                    placeholder="Direct classifieds, Cash on Delivery stores, and protected escrow checkout in one place."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-xs"
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                  <ToggleSwitch
                    checked={draft.showHeroVisual}
                    onChange={() =>
                      setDraft((prev) => ({ ...prev, showHeroVisual: !prev.showHeroVisual }))
                    }
                    label="Show Hero Photography Showcase"
                  />
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    {uploadingHero ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                    <Upload className="h-3.5 w-3.5 bk-accent-text" />
                    )}
                    <span>{uploadingHero ? 'Uploading...' : 'Upload Custom Hero Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleHeroUpload(e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Per-Slot Icons Menu Customizer */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Customize Icons Menu &amp; Interface Slots ({ICON_SLOT_CONFIG.length})
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Assign custom icons for top navigation, mobile dock, marketplace hubs, search, filters, cart &amp; location.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: 'all', label: `All (${ICON_SLOT_CONFIG.length})` },
                        { id: 'navigation', label: 'Navigation' },
                        { id: 'hubs', label: 'Market Hubs' },
                        { id: 'actions', label: 'Tools & Actions' },
                      ] as const
                    ).map((grp) => (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => setIconGroupFilter(grp.id)}
                        className={`bk-control px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                          iconGroupFilter === grp.id
                            ? 'bk-btn-primary'
                            : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {grp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ICON_SLOT_CONFIG.filter(
                    (item) => iconGroupFilter === 'all' || item.group === iconGroupFilter
                  ).map((group) => {
                    const currentChoice = draft.iconMap[group.slot];
                    return (
                      <div
                        key={group.slot}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <ThemeIcon
                              choice={currentChoice}
                              packOverride={draft.iconPack}
                              tileStyleOverride={draft.iconTileStyle}
                              withTile
                              className="h-3.5 w-3.5 bk-primary-text"
                            />
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {group.label}
                            </p>
                          </div>
                          <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400 shrink-0">
                            {group.group}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.choices.map((ch) => {
                            const selected = currentChoice === ch.id;
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    iconMap: {
                                      ...prev.iconMap,
                                      [group.slot]: ch.id,
                                    },
                                  }))
                                }
                                title={ch.label}
                                className={`bk-control inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                                  selected
                                    ? 'bk-btn-primary border-transparent'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                <ThemeIcon
                                  choice={ch.id}
                                  packOverride={draft.iconPack}
                                  className="h-3.5 w-3.5"
                                />
                                <span>{ch.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: MULTI-DEVICE, SMART TV & FUTURE STANDARDS */}
          {studioSection === 'devices' && (
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-5">
              <div className="bk-inset border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">Multi-Device, iPad &amp; Smart TV:</strong> Pick a 1-click experience recipe or tune touch hitboxes, iPad/desktop columns, readability scale, RTL text direction, and Smart TV safe margins.
              </div>

              {/* 1-Click Device Recipes */}
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  1-Click Device Experience Recipes
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {DEVICE_EXPERIENCE_RECIPES.map((recipe) => {
                    const active =
                      draft.deviceOptimization === recipe.patch.deviceOptimization &&
                      draft.gridDensity === recipe.patch.gridDensity &&
                      draft.navMenuStyle === recipe.patch.navMenuStyle &&
                      draft.tvSafeOverscan === recipe.patch.tvSafeOverscan;
                    return (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => {
                          setDraft((prev) => ({
                            ...prev,
                            ...recipe.patch,
                          }));
                          if (recipe.id === 'mobile_thumb') setPreviewDevice('mobile');
                          else if (recipe.id === 'ipad_tablet') setPreviewDevice('tablet');
                          else if (recipe.id === 'tv_cinema_focus') setPreviewDevice('tv');
                          else setPreviewDevice('desktop');
                          showToast(`Applied "${recipe.title}" recipe to preview`);
                        }}
                        className={`bk-control border p-3 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bk-active-primary'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {recipe.title}
                          </span>
                          <span className="text-[10px] font-semibold uppercase tracking-wide bk-accent-text shrink-0">
                            {recipe.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                          {recipe.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Multi-Device Ergonomic Mode
                  </label>
                  <select
                    value={draft.deviceOptimization}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        deviceOptimization: e.target.value as ThemeDeviceOptimization,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="adaptive_all">Adaptive (Mobile, Tablet, Desktop &amp; TV)</option>
                    <option value="mobile_thumb">Mobile Touch &amp; Foldable Priority</option>
                    <option value="tv_cinema_focus">Smart TV / 4K Display &amp; D-Pad Focus</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Desktop / Wide-Screen Grid Density
                  </label>
                  <select
                    value={draft.gridDensity}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        gridDensity: e.target.value as ThemeGridDensity,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="auto">Auto Adaptive (3-col Desktop / 4-col Ultra-Wide)</option>
                    <option value="comfortable_3">Comfortable Gallery (Max 3 Columns)</option>
                    <option value="dense_4">High-Velocity Catalog (4 Columns)</option>
                    <option value="tv_5">Smart TV / 4K Widescreen (Up to 5 Columns)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Base Typography Readability Scale
                  </label>
                  <select
                    value={draft.fontScale}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        fontScale: e.target.value as ThemeFontScale,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="compact">Compact ({FONT_SCALE_PX_MAP.compact})</option>
                    <option value="standard">International Standard ({FONT_SCALE_PX_MAP.standard})</option>
                    <option value="large_accessible">
                      Large / 10-Foot TV &amp; WCAG Enhanced ({FONT_SCALE_PX_MAP.large_accessible})
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Motion &amp; Transition Standard
                  </label>
                  <select
                    value={draft.motionLevel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        motionLevel: e.target.value as ThemeMotionLevel,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="smooth">Smooth (200ms GPU Transitions)</option>
                    <option value="minimal">Minimal (Fast 100ms Snap)</option>
                    <option value="none">Reduced Motion (Instant)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    International Text Direction (LTR / RTL Standard)
                  </label>
                  <select
                    value={draft.rtlDirection || 'auto'}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        rtlDirection: e.target.value as ThemeRtlDirection,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-medium min-h-[42px]"
                  >
                    <option value="auto">Auto-Mirror by User Language (LTR default, RTL for Arabic/Urdu)</option>
                    <option value="ltr">Force Left-to-Right (LTR Global)</option>
                    <option value="rtl">Force Right-to-Left (RTL Preview &amp; Arabic/Urdu Layout)</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                <ToggleSwitch
                  checked={draft.tvSafeOverscan}
                  onChange={() =>
                    setDraft((prev) => ({ ...prev, tvSafeOverscan: !prev.tvSafeOverscan }))
                  }
                  label="Smart TV Overscan Safe Margins &amp; 1536px Cinema Container"
                />
                <ToggleSwitch
                  checked={Boolean(draft.highContrastMode)}
                  onChange={() =>
                    setDraft((prev) => ({ ...prev, highContrastMode: !prev.highContrastMode }))
                  }
                  label="High Contrast Mode (WCAG AAA &amp; Bright Outdoor Screens)"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Applies hardware-safe edge margins on 1080p/4K Smart TVs, automatic RTL/LTR mirroring for global languages, widens the primary layout frame on ultra-wide monitors, preserves 44px+ touch targets on iOS/Android phones &amp; foldables, and activates high-contrast D-pad / keyboard focus rings.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: LIVE CROSS-DEVICE PREVIEW STAGE */}
        <div className="bk-surface xl:col-span-5 border border-slate-200 dark:border-slate-800 p-4 space-y-4 xl:sticky xl:top-20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Multi-Device Live Preview
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {draft.templateName} · {previewFonts.label}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 p-0.5">
                {(
                  [
                    { id: 'desktop', icon: Monitor, label: 'Desktop' },
                    { id: 'tablet', icon: Tablet, label: 'iPad' },
                    { id: 'mobile', icon: Smartphone, label: 'Phone' },
                    { id: 'tv', icon: Tv, label: 'TV' },
                  ] as const
                ).map((d) => {
                  const Icon = d.icon;
                  const active = previewDevice === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setPreviewDevice(d.id)}
                      className={`bk-control inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bk-btn-primary'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{d.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setPreviewDark((v) => !v)}
                className="bk-control border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {previewDark ? 'Dark' : 'Light'}
              </button>
            </div>
          </div>

          {/* Interactive Miniature Viewport */}
          <div className="flex justify-center">
            <div
              dir={
                draft.rtlDirection === 'rtl'
                  ? 'rtl'
                  : draft.rtlDirection === 'ltr'
                  ? 'ltr'
                  : isRtl
                  ? 'rtl'
                  : 'ltr'
              }
              className={`w-full overflow-hidden border transition-all ${
                previewDevice === 'mobile'
                  ? 'max-w-[290px]'
                  : previewDevice === 'tablet'
                  ? 'max-w-[430px]'
                  : previewDevice === 'tv'
                  ? 'aspect-[16/10]'
                  : ''
              }`}
              style={{
                backgroundColor: previewBg,
                color: previewText,
                borderColor: previewBorder,
                borderWidth: draft.highContrastMode ? '1.5px' : '1px',
                borderRadius: previewRadii.card,
                fontFamily: previewFonts.body,
                padding: previewDevice === 'tv' && draft.tvSafeOverscan ? '14px' : '0px',
              }}
            >
              {/* Mock Top Nav */}
              <div
                className="flex items-center justify-between gap-2 border-b px-3.5 py-2.5"
                style={{
                  backgroundColor: previewSurface,
                  borderColor: previewBorder,
                }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {(previewDevice === 'mobile' || previewDevice === 'tablet') && (
                    <span
                      className="inline-flex h-6 w-6 items-center justify-center border shrink-0"
                      style={{
                        borderColor: previewBorder,
                        borderRadius: previewRadii.control,
                      }}
                    >
                      <ThemeIcon
                        choice={draft.iconMap.menu}
                        packOverride={draft.iconPack}
                        className="h-3 w-3"
                      />
                    </span>
                  )}
                  <span
                    className="inline-flex h-6 w-6 items-center justify-center text-white shrink-0"
                    style={{
                      backgroundColor: draft.primaryColor,
                      borderRadius: previewRadii.control,
                    }}
                  >
                    <ThemeIcon
                      choice={draft.iconMap.explore}
                      packOverride={draft.iconPack}
                      className="h-3.5 w-3.5"
                    />
                  </span>
                  <span
                    className="text-sm font-bold truncate"
                    style={{ fontFamily: previewFonts.display, color: previewDark ? '#6EE7B7' : draft.primaryColor }}
                  >
                    {draft.brandName || 'Bikay'}
                  </span>
                </div>

                {(previewDevice === 'desktop' || previewDevice === 'tv') && (
                  <div className="flex items-center gap-2.5 text-[10px] font-medium" style={{ color: previewMuted }}>
                    {(
                      [
                        { slot: 'explore', label: 'Explore', active: true },
                        { slot: 'messages', label: 'Messages', active: false },
                        { slot: 'activity', label: 'Activity', active: false },
                        { slot: 'profile', label: 'Profile', active: false },
                      ] as const
                    ).map((navItem) => (
                      <span
                        key={navItem.slot}
                        className="inline-flex items-center gap-1 whitespace-nowrap"
                        style={navItem.active ? { color: previewText, fontWeight: 600 } : undefined}
                      >
                        {draft.navMenuStyle !== 'clean_text' && (
                          <ThemeIcon
                            choice={draft.iconMap[navItem.slot]}
                            packOverride={draft.iconPack}
                            className="h-3 w-3"
                          />
                        )}
                        <span>{navItem.label}</span>
                      </span>
                    ))}
                  </div>
                )}

                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold text-white shrink-0"
                  style={{
                    backgroundColor: draft.accentColor,
                    borderRadius: previewRadii.control,
                  }}
                >
                  <ThemeIcon
                    choice={draft.iconMap.sell}
                    packOverride={draft.iconPack}
                    className="h-3 w-3"
                  />
                  <span>Sell Item</span>
                </span>
              </div>

              {/* Mock Hero + Hubs + Sample Card */}
              <div className="p-3.5 space-y-3">
                {draft.heroLayout === 'compact_bar' ? (
                  <div
                    className="border p-2.5 flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: previewSurface,
                      borderColor: previewBorder,
                      borderRadius: previewRadii.card,
                    }}
                  >
                    <div className="min-w-0">
                      <p
                        className="text-xs font-bold truncate"
                        style={{ fontFamily: previewFonts.display }}
                      >
                        {draft.heroTitleOverride || 'Buy, sell & deliver with verified trust.'}
                      </p>
                      <p className="text-[10px] truncate" style={{ color: previewMuted }}>
                        {draft.heroSubtitleOverride || 'Direct classifieds & COD stores.'}
                      </p>
                    </div>
                    <span
                      className="px-2 py-1 text-[10px] font-semibold text-white shrink-0"
                      style={{
                        backgroundColor: draft.primaryColor,
                        borderRadius: previewRadii.control,
                      }}
                    >
                      Browse
                    </span>
                  </div>
                ) : (
                  <div
                    className="border overflow-hidden"
                    style={{
                      backgroundColor: previewSurface,
                      borderColor: previewBorder,
                      borderRadius: previewRadii.card,
                    }}
                  >
                    {draft.showHeroVisual && draft.heroLayout === 'editorial_banner' && draft.heroImageUrl && (
                      <div className="relative h-24 w-full overflow-hidden">
                        <img
                          src={draft.heroImageUrl}
                          alt="Hero preview"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-3 flex flex-col justify-end">
                          <p
                            className="text-sm font-bold text-white leading-tight truncate"
                            style={{ fontFamily: previewFonts.display }}
                          >
                            {draft.heroTitleOverride || 'Buy, sell & deliver with verified trust.'}
                          </p>
                        </div>
                      </div>
                    )}

                    {(draft.heroLayout === 'split_card' || !draft.showHeroVisual) && (
                      <div className="grid grid-cols-12 gap-2 p-3 items-center">
                        <div className={draft.showHeroVisual && draft.heroImageUrl ? 'col-span-7 space-y-1.5' : 'col-span-12 space-y-1.5'}>
                          <p
                            className="text-xs font-bold leading-snug line-clamp-2"
                            style={{ fontFamily: previewFonts.display }}
                          >
                            {draft.heroTitleOverride || 'Buy, sell & deliver with verified trust.'}
                          </p>
                          <p className="text-[10px] line-clamp-2" style={{ color: previewMuted }}>
                            {draft.heroSubtitleOverride ||
                              'Direct classifieds, COD stores, and protected escrow checkout.'}
                          </p>
                          <div className="flex items-center gap-1.5 pt-1">
                            <span
                              className="px-2 py-1 text-[10px] font-semibold text-white"
                              style={{
                                backgroundColor: draft.primaryColor,
                                borderRadius: previewRadii.control,
                              }}
                            >
                              Browse
                            </span>
                            <span
                              className="px-2 py-1 text-[10px] font-semibold text-white"
                              style={{
                                backgroundColor: draft.accentColor,
                                borderRadius: previewRadii.control,
                              }}
                            >
                              Post Ad
                            </span>
                          </div>
                        </div>
                        {draft.showHeroVisual && draft.heroImageUrl && (
                          <img
                            src={draft.heroImageUrl}
                            alt="Split preview"
                            referrerPolicy="no-referrer"
                            className="col-span-5 h-20 w-full object-cover"
                            style={{ borderRadius: previewRadii.control }}
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* 3 Hubs */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { slot: 'products', label: 'Products', active: true },
                      { slot: 'real_estate', label: 'Real Estate', active: false },
                      { slot: 'auto', label: 'Auto', active: false },
                    ] as const
                  ).map((hub) => (
                    <div
                      key={hub.slot}
                      className="flex items-center justify-center gap-1.5 border px-2 py-1.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: hub.active ? draft.primaryColor : previewSurface,
                        color: hub.active ? '#FFFFFF' : previewText,
                        borderColor: hub.active ? draft.primaryColor : previewBorder,
                        borderRadius: previewRadii.control,
                      }}
                    >
                      <ThemeIcon
                        choice={draft.iconMap[hub.slot]}
                        packOverride={draft.iconPack}
                        tileStyleOverride={hub.active ? 'bare' : draft.iconTileStyle}
                        withTile={!hub.active && draft.iconTileStyle !== 'bare'}
                        className="h-3 w-3"
                      />
                      <span className="truncate">{hub.label}</span>
                    </div>
                  ))}
                </div>

                {/* Optional Quick Icons Menu Bar */}
                {draft.showCategoryIconBar !== false && (
                  <div
                    className="flex items-center justify-between gap-1.5 border px-2 py-1.5 text-[9px] font-medium overflow-hidden"
                    style={{
                      backgroundColor: previewSurface,
                      borderColor: previewBorder,
                      borderRadius: previewRadii.control,
                    }}
                  >
                    {(
                      [
                        { slot: 'search', label: 'Search' },
                        { slot: 'filters', label: 'Filters' },
                        { slot: 'location', label: 'Area' },
                        { slot: 'cart', label: 'Cart' },
                      ] as const
                    ).map((tool) => (
                      <span key={tool.slot} className="inline-flex items-center gap-1 truncate">
                        <ThemeIcon
                          choice={draft.iconMap[tool.slot]}
                          packOverride={draft.iconPack}
                          tileStyleOverride={draft.iconTileStyle}
                          withTile={draft.iconTileStyle !== 'bare'}
                          className="h-2.5 w-2.5"
                        />
                        <span>{tool.label}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Mock Product Cards */}
                <div
                  className={`grid gap-2 ${
                    previewDevice === 'mobile'
                      ? 'grid-cols-1'
                      : previewDevice === 'tv'
                      ? 'grid-cols-3'
                      : 'grid-cols-2'
                  }`}
                >
                  {[
                    { title: 'Walnut Lounge Chair', price: '$420', meta: 'Furniture · COD' },
                    { title: 'Urban Electric Coupe', price: '$28,900', meta: 'Auto · Electric' },
                    ...(previewDevice === 'tv'
                      ? [{ title: 'Sunlit Penthouse Loft', price: '$540,000', meta: '3 Beds · Verified' }]
                      : []),
                  ].map((card) => (
                    <div
                      key={card.title}
                      className="border p-2.5 space-y-1"
                      style={{
                        backgroundColor: previewSurface,
                        borderColor: previewBorder,
                        borderRadius: previewRadii.card,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold truncate">{card.title}</span>
                        <span
                          className="font-mono-tabular text-[11px] font-bold shrink-0"
                          style={{ color: previewDark ? '#6EE7B7' : draft.primaryColor }}
                        >
                          {card.price}
                        </span>
                      </div>
                      <p className="text-[10px]" style={{ color: previewMuted }}>
                        {card.meta}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Mobile / iPad Portrait Bottom Navigation Preview */}
                {(previewDevice === 'mobile' || previewDevice === 'tablet') && (
                  <div
                    className={`grid grid-cols-4 gap-1 border px-2 py-1.5 ${
                      draft.navMenuStyle === 'mobile_thumb_dock' ? 'shadow-md' : ''
                    }`}
                    style={{
                      backgroundColor: previewSurface,
                      borderColor: previewBorder,
                      borderRadius:
                        draft.navMenuStyle === 'mobile_thumb_dock'
                          ? previewRadii.card
                          : previewRadii.control,
                    }}
                  >
                    {(
                      [
                        { slot: 'explore', label: 'Explore', active: true },
                        { slot: 'messages', label: 'Chat', active: false },
                        { slot: 'activity', label: 'Activity', active: false },
                        { slot: 'profile', label: 'Profile', active: false },
                      ] as const
                    ).map((mobTab) => (
                      <div
                        key={mobTab.slot}
                        className="flex flex-col items-center justify-center gap-0.5 py-0.5 text-[9px] font-semibold"
                        style={{ color: mobTab.active ? draft.accentColor : previewMuted }}
                      >
                        <ThemeIcon
                          choice={draft.iconMap[mobTab.slot]}
                          packOverride={draft.iconPack}
                          className="h-3 w-3"
                        />
                        <span>{mobTab.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              Mode:{' '}
              <strong>
                {draft.deviceOptimization === 'tv_cinema_focus'
                  ? 'TV / 4K High-Visibility'
                  : draft.deviceOptimization === 'mobile_thumb'
                  ? 'Mobile Thumb-Zone'
                  : 'Universal Adaptive'}
              </strong>
              {' · '}
              Nav: <strong>{(draft.navMenuStyle || 'clean_text').replace(/_/g, ' ')}</strong>
            </span>
            <span>
              Tiles: {(draft.iconTileStyle || 'soft_tint').replace(/_/g, ' ')} · Radius: {previewRadii.card}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

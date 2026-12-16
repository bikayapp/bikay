import { useEffect } from 'react';

interface SpatialNavOptions {
  enabled?: boolean;
  canGoBack?: boolean;
  onBack?: () => void;
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled]):not([aria-hidden="true"])',
  'a[href]:not([aria-hidden="true"])',
  '[role="button"]:not([aria-disabled="true"])',
  '[role="tab"]:not([aria-disabled="true"])',
  'input:not([type="hidden"]):not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex="0"]:not([disabled])',
].join(', ');

function isElementVisible(el: HTMLElement): boolean {
  if (el.offsetParent === null && window.getComputedStyle(el).position !== 'fixed') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function isTextInputElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (el as HTMLInputElement).type;
    return type !== 'checkbox' && type !== 'radio' && type !== 'button' && type !== 'submit';
  }
  return (el as HTMLElement).isContentEditable;
}

/**
 * Universal keyboard, Smart TV D-Pad (Arrow keys + Backspace), and quick-search (`/`) navigation.
 * Safely yields to active text inputs, selects, and textareas.
 */
export function useSpatialNavigation({
  enabled = true,
  canGoBack = false,
  onBack,
}: SpatialNavOptions) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const typing = isTextInputElement(active);

      // Quick jump to marketplace search via `/`
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const searchEl = document.querySelector<HTMLInputElement>('[data-bikay-search="true"]');
        if (searchEl && isElementVisible(searchEl)) {
          e.preventDefault();
          searchEl.focus();
          searchEl.select();
          return;
        }
      }

      // Smart TV / Android TV remote Backspace -> Navigate back when not typing
      if (e.key === 'Backspace' && !typing && canGoBack && onBack) {
        e.preventDefault();
        onBack();
        return;
      }

      // Allow ArrowDown out of search input directly into results/tabs
      const isSearchInput =
        active?.tagName === 'INPUT' && active.getAttribute('data-bikay-search') === 'true';
      if (typing && !(isSearchInput && e.key === 'ArrowDown')) {
        return;
      }

      if (
        e.key !== 'ArrowUp' &&
        e.key !== 'ArrowDown' &&
        e.key !== 'ArrowLeft' &&
        e.key !== 'ArrowRight'
      ) {
        return;
      }

      // Scope inside open modal dialog if one is currently active
      const openDialog = document.querySelector<HTMLElement>('[role="dialog"]:last-of-type');
      const scopeRoot: ParentNode = openDialog || document;

      const candidates = Array.from(
        scopeRoot.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter(isElementVisible);

      if (candidates.length === 0) return;

      if (!active || !candidates.includes(active)) {
        e.preventDefault();
        candidates[0].focus();
        return;
      }

      const currentRect = active.getBoundingClientRect();
      const cx = currentRect.left + currentRect.width / 2;
      const cy = currentRect.top + currentRect.height / 2;

      let bestCandidate: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      for (const el of candidates) {
        if (el === active) continue;
        const rect = el.getBoundingClientRect();
        const tx = rect.left + rect.width / 2;
        const ty = rect.top + rect.height / 2;
        const dx = tx - cx;
        const dy = ty - cy;

        let isDirectionalMatch = false;
        let primaryDist = 0;
        let orthogonalDist = 0;

        if (e.key === 'ArrowRight') {
          isDirectionalMatch = dx > 8;
          primaryDist = dx;
          orthogonalDist = Math.abs(dy);
        } else if (e.key === 'ArrowLeft') {
          isDirectionalMatch = dx < -8;
          primaryDist = -dx;
          orthogonalDist = Math.abs(dy);
        } else if (e.key === 'ArrowDown') {
          isDirectionalMatch = dy > 8;
          primaryDist = dy;
          orthogonalDist = Math.abs(dx);
        } else if (e.key === 'ArrowUp') {
          isDirectionalMatch = dy < -8;
          primaryDist = -dy;
          orthogonalDist = Math.abs(dx);
        }

        if (!isDirectionalMatch) continue;

        // Heavily favor aligned items along the movement axis
        const score = primaryDist + orthogonalDist * 2.4;
        if (score < bestScore) {
          bestScore = score;
          bestCandidate = el;
        }
      }

      if (bestCandidate) {
        e.preventDefault();
        bestCandidate.focus({ preventScroll: false });
        bestCandidate.scrollIntoView({
          block: 'nearest',
          inline: 'nearest',
          behavior: 'smooth',
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, canGoBack, onBack]);
}

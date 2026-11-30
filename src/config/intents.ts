/**
 * intents.ts — registry of intent workflow pages (Phase 2).
 *
 * The intents orchestrator REGISTERS every page it creates here; the sidebar
 * section (IntentsNav) renders automatically from this list — no Layout edit
 * needed. Keep `path` identical to the route added in App.tsx's
 * `<custom:routes>` block.
 *
 * ONLY write inside the marker blocks — everything outside is scaffold and is
 * overwritten on the next /build/update.
 *
 *   <custom:intent-imports>
 *   import { IconCalendarPlus } from '@tabler/icons-react';
 *   </custom:intent-imports>
 *   …
 *   <custom:intents>
 *   { path: '/intents/neue-buchung', label: { de: 'Neue Buchung', en: 'New booking' }, icon: IconCalendarPlus, description: { de: 'Buchung in 3 Schritten anlegen', en: 'Create a booking in 3 steps' } },
 *   </custom:intents>
 */
import type { ComponentType } from 'react';

// <custom:intent-imports>
import { IconCalendarPlus, IconCircleCheck, IconCalendarOff, IconBrush, IconChecklist } from '@tabler/icons-react';
// </custom:intent-imports>

export interface IntentLink {
  /** Route path as wired in App.tsx (HashRouter), e.g. '/intents/neue-buchung'. */
  path: string;
  /**
   * Short sidebar label (1–3 words). Preferred: both UI languages
   * ({ de, en } — the runtime switcher picks the active one; cs stays
   * readable for legacy entries). A plain string stays valid and renders as-is.
   */
  label: string | { de?: string; en?: string; cs?: string };
  /** Tabler icon COMPONENT reference (not rendered JSX), e.g. IconCalendarPlus. */
  icon?: ComponentType<{ size?: number | string; className?: string; stroke?: number | string }>;
  /**
   * One-line purpose. Same shape as `label`: prefer both UI languages so a
   * language switch reaches it; a plain string stays valid.
   */
  description?: string | { de?: string; en?: string; cs?: string };
}

export const INTENTS: IntentLink[] = [
  // <custom:intents>
  { path: '/intents/buchung-anlegen', label: { de: 'Buchung anlegen', en: 'Create booking' }, icon: IconCalendarPlus, description: 'Buchung anlegen: Gast wählen oder neu anlegen, Wohnung und Zeitraum wählen, Überschneidungen werden verhindert.' },
  { path: '/intents/anfrage-bestaetigen', label: { de: 'Anfrage bestätigen', en: 'Confirm request' }, icon: IconCircleCheck, description: 'Eine offene Buchungsanfrage wird geprüft und bestätigt; optional wird die Anzahlung vermerkt.' },
  { path: '/intents/buchung-stornieren', label: { de: 'Buchung stornieren', en: 'Cancel booking' }, icon: IconCalendarOff, description: 'Eine Buchung wird storniert; der Zeitraum wird wieder frei.' },
  { path: '/intents/reinigung-einplanen', label: { de: 'Reinigung einplanen', en: 'Schedule cleaning' }, icon: IconBrush, description: 'Zu einer bestätigten Buchung wird die Reinigung am Abreisetag mit einer Reinigungskraft eingeplant.' },
  { path: '/intents/reinigung-abhaken', label: { de: 'Reinigung abhaken', en: 'Complete cleaning' }, icon: IconChecklist, description: 'Die Reinigungskraft hakt eine Reinigung ab und vermerkt Bemerkungen wie Schäden.' },
  // </custom:intents>
];

/**
 * True only in the Phase-1 deploy bundle (the service flips it): the sidebar
 * then shows ghost rows ("werden erstellt…") until Phase 2 registers the real
 * pages and sets this back to false. Lives OUTSIDE the custom markers on
 * purpose — a scaffold update resets it to false (self-healing if Phase 2
 * never ran).
 */
export const INTENTS_PENDING = false;

/**
 * When the Phase-1 bundle was deployed (ISO, set by the service together with
 * INTENTS_PENDING). The sidebar stops showing the ghost row PENDING_MAX_MINUTES
 * later on its own: a Phase 2 that ended red (or never ran) used to leave a
 * pulsing "werden erstellt …" in every deployed Phase-1 bundle forever — no
 * code path redeploys Phase 1 without the flag (live 03.09.2026).
 */
export const INTENTS_PENDING_SINCE: string | null = '2026-11-30T15:54:29+00:00';
export const PENDING_MAX_MINUTES = 30;

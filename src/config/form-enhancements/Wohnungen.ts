// Auto-generated. Per-entity form-enhancements config for "Wohnungen".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: ["name", {"row": ["schlafplaetze", "status"], "cols": "1fr 1fr"}, {"row": ["grundpreis_pro_nacht", "endreinigung_preis"], "cols": "1fr 1fr"}, {"row": ["stockwerk", "quadratmeter"], "cols": "1fr 1fr"}, "ausstattung", "beschreibung"],
  defaults: {
    'status': { kind: 'lookup', key: 'verfuegbar', label: 'verfügbar' },
  },
  computed: {},
  numberFields: {
    'stockwerk': { allowNegative: true },
  },
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};

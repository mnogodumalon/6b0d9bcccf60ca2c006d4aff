import { useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { PublicShell } from '@/components/PublicShell';
import {
  loadPublicPagesConfig,
  type PublicPagesConfig,
  type PublicPageConfig,
} from '@/lib/publicClient';
import {
  useStepForm,
  useJourneySubmit,
  useRecordSearch,
  useOccupancy,
  useLiveList,
  occupancyFor,
  ENTITIES,
  fieldText,
  fieldNumber,
  fieldLookups,
  type JourneyPort,
} from '@/lib/journey';
import { createPublicPort } from '@/lib/journey/publicPort';
import { IntentWizardShell } from '@/components/blocks/IntentWizardShell';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { AvailabilityRangePicker } from '@/components/blocks/AvailabilityRangePicker';
import { Bound } from '@/components/blocks/Bound';
import { LoadProblem } from '@/components/blocks/LoadProblem';
import { tx } from '@/i18n';

const SLUG = 'buchungsanfrage';

function eur(n: number | null): string {
  if (n == null) return '—';
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n);
}

function rangeText(start: string, end?: string | null): string {
  const s = format(parseISO(start), 'dd.MM.yyyy');
  return end ? `${s} – ${format(parseISO(end), 'dd.MM.yyyy')}` : s;
}

export default function Buchungsanfrage() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPublicPagesConfig(SLUG)
      .then(c => {
        setCfg(c);
        setPage(c?.pages[SLUG] ?? null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || !cfg || !page) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }
  return <Anfrage cfg={cfg} page={page} />;
}

function Anfrage({ cfg, page }: { cfg: PublicPagesConfig; page: PublicPageConfig }) {
  const port: JourneyPort = useMemo(() => createPublicPort(cfg, page), [cfg, page]);
  const [step, setStep] = useState(1);

  const gast = useStepForm('gaeste', {
    fields: ['vorname', 'nachname', 'email', 'telefon', 'strasse', 'hausnummer', 'plz', 'ort', 'land'],
    steps: { vorname: 3, nachname: 3, email: 3, telefon: 3, strasse: 3, hausnummer: 3, plz: 3, ort: 3, land: 3 },
    autoComplete: true,
  });
  const buchung = useStepForm('buchungen', {
    fields: ['wohnung', 'anreise', 'abreise', 'anzahl_personen', 'notizen'],
    steps: { wohnung: 1, anreise: 2, abreise: 2, anzahl_personen: 2, notizen: 2 },
    autoComplete: true,
  });

  const wohnungId = (buchung.get('wohnung') as string | null) || null;

  const search = useRecordSearch(port, 'wohnungen', {
    searchFields: ['name', 'beschreibung'],
    toItem: r => {
      const foto = r.fields.foto;
      const preis = fieldNumber(r, 'grundpreis_pro_nacht');
      const plaetze = fieldNumber(r, 'schlafplaetze');
      const qm = fieldNumber(r, 'quadratmeter');
      const ausstattung = fieldLookups(r, 'ausstattung').map(l => l.label).join(', ');
      return {
        id: r.id,
        title: fieldText(r, 'name'),
        subtitle: [ausstattung, fieldText(r, 'beschreibung')].filter(Boolean).join(' · ') || undefined,
        stats: [
          { label: tx('pro Nacht'), value: eur(preis) },
          { label: tx('Schlafplätze'), value: plaetze ?? '—' },
          { label: tx('Endreinigung'), value: eur(fieldNumber(r, 'endreinigung_preis')) },
          ...(qm != null ? [{ label: tx('m²'), value: qm }] : []),
        ],
        icon: typeof foto === 'string' && foto.startsWith('http')
          ? <img src={foto} alt="" className="h-12 w-12 rounded-md object-cover" />
          : undefined,
      };
    },
  });

  const bookings = useLiveList(port, 'buchungen', { intervalMs: 0 });
  const occupancy = useOccupancy(port, 'buchungen', { resource: wohnungId });
  const blockedFor = (id: string) => occupancyFor('buchungen', bookings.records, { resource: id });

  const wohnung = wohnungId ? search.recordOf(wohnungId) : undefined;
  const maxPersonen = wohnung ? fieldNumber(wohnung, 'schlafplaetze') : null;

  const submit = useJourneySubmit(
    port,
    [
      { key: 'gast', entity: 'gaeste', form: gast },
      { key: 'buchung', entity: 'buchungen', form: buchung, primary: true, needs: ['gast'], values: ctx => ({ gast: ctx.port.ref(ENTITIES.gaeste.appId, ctx.done.gast.id) }) },
    ],
    { draftKey: SLUG },
  );

  const steps = [
    { label: tx('Wohnung') },
    { label: tx('Zeitraum') },
    { label: tx('Kontakt') },
    { label: tx('Prüfen') },
  ];

  const restart = () => {
    submit.reset();
    gast.reset();
    buchung.reset();
    setStep(1);
  };

  if (submit.result) {
    return (
      <PublicShell title={page.title} description={page.description} wide>
        <div data-journey-success="">
          <SuccessStep
            result={submit.result}
            forms={[buchung, gast]}
            title={tx('Anfrage gesendet')}
            whatHappensNext={tx('Wir prüfen deine Anfrage und melden uns per E-Mail bei dir.')}
            actions={{ copy: true, print: false }}
          />
          <button
            type="button"
            data-journey-again=""
            onClick={restart}
            className="mt-4 min-h-11 rounded-md border border-border px-4 text-sm"
          >
            {tx('Weitere Anfrage stellen')}
          </button>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell title={page.title} description={page.description} wide>
      {!search.select.loading && search.select.error && <LoadProblem onRetry={search.reload} />}
      <IntentWizardShell
        steps={steps}
        currentStep={step}
        onStepChange={setStep}
        back={false}
        forms={[buchung, gast]}
        draftKey={SLUG}
      >
        {step === 1 && (
          <>
            <EntitySelectStep
              {...search.select}
              avatar="none"
              selectedId={wohnungId}
              onSelect={id => buchung.set('wohnung', id, search.labelOf(id))}
              emptyText={tx('Gerade ist keine Wohnung verfügbar.')}
            />
            {bookings.loaded && search.select.items.length > 0 && (
              <section className="mt-4 space-y-2">
                <h3 className="text-sm font-semibold">{tx('Bereits belegt')}</h3>
                {search.select.items.map(w => {
                  const ranges = blockedFor(w.id);
                  return (
                    <div key={w.id} className="rounded-md border border-border p-3 text-sm">
                      <div className="font-medium">{w.title}</div>
                      {ranges.length === 0 ? (
                        <div className="text-muted-foreground">{tx('Aktuell keine Buchungen — alles frei.')}</div>
                      ) : (
                        <ul className="mt-1 space-y-0.5 text-muted-foreground">
                          {ranges.map((r, i) => (
                            <li key={`${r.start}-${i}`}>{rangeText(r.start, r.end)}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
            <StepNav hideBack onNext={() => buchung.validate(['wohnung'])} nextStepLabel={tx('Zeitraum')} />
          </>
        )}
        {step === 2 && (
          <>
            {wohnung && (
              <p className="mb-3 text-sm text-muted-foreground">
                {tx`${fieldText(wohnung, 'name')} · ${eur(fieldNumber(wohnung, 'grundpreis_pro_nacht'))} pro Nacht`}
              </p>
            )}
            <AvailabilityRangePicker {...buchung.range('anreise', 'abreise', { blocked: occupancy.blocked })} />
            <div className="mt-4">
              <Bound form={buchung} name="anzahl_personen" />
              {maxPersonen != null && (
                <p className="mt-1 text-xs text-muted-foreground">{tx`Maximal ${maxPersonen} Personen`}</p>
              )}
            </div>
            <div className="mt-4">
              <Bound form={buchung} name="notizen" />
            </div>
            <StepNav
              onBack={() => setStep(1)}
              nextStepLabel={tx('Kontakt')}
              onNext={() => {
                if (!buchung.validate(['anreise', 'abreise', 'anzahl_personen'])) return false;
                const n = Number(buchung.get('anzahl_personen'));
                if (maxPersonen != null && n > maxPersonen) {
                  return tx`Diese Wohnung hat nur ${maxPersonen} Schlafplätze.`;
                }
                return true;
              }}
            />
          </>
        )}
        {step === 3 && (
          <>
            <div className="space-y-4">
              <Bound form={gast} name="vorname" />
              <Bound form={gast} name="nachname" />
              <Bound form={gast} name="email" />
              <Bound form={gast} name="telefon" />
              <Bound form={gast} name="strasse" />
              <Bound form={gast} name="hausnummer" />
              <Bound form={gast} name="plz" />
              <Bound form={gast} name="ort" />
              <Bound form={gast} name="land" />
            </div>
            <StepNav
              onBack={() => setStep(2)}
              nextStepLabel={tx('Prüfen')}
              onNext={() => gast.validate(['vorname', 'nachname', 'email'])}
            />
          </>
        )}
        {step === 4 && (
          <SummaryStep
            forms={[buchung, gast]}
            submit={submit}
            whatHappensNext={tx('Deine Anfrage ist unverbindlich. Wir melden uns per E-Mail bei dir.')}
          />
        )}
      </IntentWizardShell>
    </PublicShell>
  );
}

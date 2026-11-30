/**
 * Anfrage bestätigen — 4-Schritt-Wizard.
 * Steps: 1) Offene Anfrage wählen → 2) Zeitraum und Wohnung prüfen → 3) Anzahlung vermerken → 4) Bestätigen.
 * Reads: buchungen (Anfragen, mit Wohnung und Gast als Namen). Writes: buchungen (status=bestaetigt, anzahlung_erhalten).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IconCalendar, IconHome, IconUser, IconUsers, IconCoin } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldNumber, fieldLookup, formatRange } from '@/lib/journey';
import { useAnfrageBestaetigenFlow } from '@/lib/journey/flows/AnfrageBestaetigen';
import { formatCurrency } from '@/lib/formatters';
import { tx } from '@/i18n';

export default function AnfrageBestaetigenPage() {
  const [step, setStep] = useState(1);
  const flow = useAnfrageBestaetigenFlow({
    steps: { buchungen: 1, anzahlung_erhalten: 3 },
    items: {
      buchungen: (b, ctx) => ({
        id: b.id,
        title: `${fieldText(b, 'buchungsnummer') || tx('Anfrage')} · ${ctx.ref('gast') ?? tx('Ohne Gast')}`,
        subtitle: `${ctx.ref('wohnung') ?? ''} · ${formatRange(fieldDate(b, 'anreise'), fieldDate(b, 'abreise'))}`,
      }),
    },
    where: {
      buchungen: b => fieldLookup(b, 'status')?.key === 'anfrage',
    },
  });

  const pick = flow.pick('buchungen');
  const search = flow.picks.buchungen;
  const record = pick.selectedId ? search.recordOf(pick.selectedId) : undefined;

  const price = record ? fieldNumber(record, 'gesamtpreis') : null;
  const persons = record ? fieldNumber(record, 'anzahl_personen') : null;

  return (
    <IntentWizardShell
      title={tx('Anfrage bestätigen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine offene Buchungsanfrage prüfen und bestätigen.'),
        needs: [tx('Die Anfrage des Gasts'), tx('Info, ob die Anzahlung da ist')],
      }}
    >
      <WizardStep label={tx('Anfrage')} description={tx('Welche offene Anfrage möchtest du bestätigen?')}>
        <EntitySelectStep
          {...search.select}
          {...pick}
          searchPlaceholder={tx('Buchungsnummer suchen …')}
          emptyText={tx('Zurzeit gibt es keine offene Anfrage.')}
        />
      </WizardStep>

      <WizardStep label={tx('Prüfen')} heading={tx('Zeitraum und Wohnung prüfen')} description={tx('Stimmen Zeitraum, Wohnung und Gast? Die Belegung wird beim Bestätigen noch einmal geprüft.')}>
        {record ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3 overflow-hidden">
              <div className="flex items-start gap-3 min-w-0">
                <IconHome size={18} className="shrink-0 mt-0.5 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{tx('Wohnung')}</p>
                  <p className="font-medium truncate">{search.refLabel(record, 'wohnung') ?? '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 min-w-0">
                <IconUser size={18} className="shrink-0 mt-0.5 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{tx('Gast')}</p>
                  <p className="font-medium truncate">{search.refLabel(record, 'gast') ?? '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 min-w-0">
                <IconCalendar size={18} className="shrink-0 mt-0.5 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{tx('Zeitraum')}</p>
                  <p className="font-medium">{formatRange(fieldDate(record, 'anreise'), fieldDate(record, 'abreise'))}</p>
                </div>
              </div>
              {persons !== null && (
                <div className="flex items-start gap-3 min-w-0">
                  <IconUsers size={18} className="shrink-0 mt-0.5 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{tx('Personen')}</p>
                    <p className="font-medium">{persons}</p>
                  </div>
                </div>
              )}
              {price !== null && (
                <div className="flex items-start gap-3 min-w-0">
                  <IconCoin size={18} className="shrink-0 mt-0.5 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{tx('Gesamtpreis')}</p>
                    <p className="font-medium">{formatCurrency(price)}</p>
                  </div>
                </div>
              )}
            </div>
            <StepNav onBack={() => setStep(1)} nextStepLabel={tx('Anzahlung')} />
          </div>
        ) : (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}
          </StepNav>
        )}
      </WizardStep>

      <WizardStep label={tx('Anzahlung')} description={tx('Hak ab, wenn die Anzahlung schon eingegangen ist.')}>
        <div className="space-y-4">
          <Bound form={flow.forms.buchungen} name="anzahlung_erhalten" />
          <StepNav
            onBack={() => setStep(2)}
            onNext={() => flow.validateStep(3)}
            nextStepLabel={tx('Bestätigen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Bestätigen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Neuer Status'), value: tx('Bestätigt') }]}
            whatHappensNext={tx('Die Anfrage wird zur bestätigten Buchung. Vorher wird geprüft, ob die Wohnung im Zeitraum noch frei ist.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          next={[
            { label: tx('Reinigung einplanen'), href: '#/intents/reinigung-einplanen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
          whatHappensNext={tx('Plane als Nächstes die Reinigung für diese Buchung.')}
        />
      )}
    </IntentWizardShell>
  );
}

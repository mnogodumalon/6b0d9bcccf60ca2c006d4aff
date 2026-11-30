/**
 * Buchung anlegen — 4-Schritt-Wizard für telefonische / schriftliche Buchungen.
 * Steps: 1) Gast wählen oder neu anlegen → 2) Wohnung wählen → 3) Zeitraum, Personen, Details → 4) Prüfen & speichern.
 * Reads: gaeste, wohnungen, buchungen (Belegung). Writes: gaeste (nur bei neuem Gast), buchungen.
 * Composes: IntentWizardShell, EntitySelectStep, Bound, AvailabilityRangePicker, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { AvailabilityRangePicker } from '@/components/blocks/AvailabilityRangePicker';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, useOccupancy, formatFieldValue } from '@/lib/journey';
import { useBuchungAnlegenFlow } from '@/lib/journey/flows/BuchungAnlegen';
import { tx } from '@/i18n';

export default function BuchungAnlegenPage() {
  const [step, setStep] = useState(1);
  const flow = useBuchungAnlegenFlow({
    steps: {
      gast: 1, vorname: 1, nachname: 1, email: 1, telefon: 1, strasse: 1, hausnummer: 1, plz: 1, ort: 1, land: 1,
      wohnung: 2,
      anreise: 3, abreise: 3, anzahl_personen: 3, anzahlung_erhalten: 3, notizen: 3,
    },
    items: {
      gast: r => ({
        id: r.id,
        title: `${fieldText(r, 'vorname')} ${fieldText(r, 'nachname')}`.trim(),
        subtitle: fieldText(r, 'email'),
      }),
      wohnung: r => ({
        id: r.id,
        title: fieldText(r, 'name'),
        subtitle: tx`${fieldNumber(r, 'schlafplaetze') ?? '?'} Schlafplätze · ${fieldNumber(r, 'grundpreis_pro_nacht') ?? '?'} € pro Nacht`,
      }),
    },
  });

  const buchung = flow.forms.buchungen;
  const wohnungId = (buchung.get('wohnung') as string | null) || null;
  const belegung = useOccupancy(flow.port, 'buchungen', { resource: wohnungId });
  const wohnung = wohnungId ? flow.picks.wohnung.recordOf(wohnungId) : undefined;
  const schlafplaetze = wohnung ? fieldNumber(wohnung, 'schlafplaetze') : null;
  const personen = Number(buchung.get('anzahl_personen') ?? 0);
  const zuViele = schlafplaetze !== null && personen > schlafplaetze;

  const primary = flow.submit.result?.primary;
  const facts =
    primary && flow.submit.result?.entity === 'buchungen'
      ? [
          { label: tx('Buchungsnummer'), value: formatFieldValue('buchungen', 'buchungsnummer', primary.fields.buchungsnummer) },
          { label: tx('Gesamtpreis'), value: formatFieldValue('buchungen', 'gesamtpreis', primary.fields.gesamtpreis) },
        ]
      : undefined;

  return (
    <IntentWizardShell
      title={tx('Buchung anlegen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Buchung aufnehmen, ohne dass sich Zeiträume überschneiden.'),
        needs: [tx('Name und E-Mail des Gasts'), tx('Wunschwohnung'), tx('Anreise und Abreise')],
      }}
    >
      <WizardStep label={tx('Gast')} heading={tx('Gast auswählen')} description={tx('Such einen bekannten Gast oder trag einen neuen ein.')}>
        <div className="space-y-6">
          <EntitySelectStep
            {...flow.picks.gast.select}
            {...flow.pick('gast')}
            avatar="initials"
            searchPlaceholder={tx('Name oder E-Mail …')}
          />
          <div className="space-y-4 rounded-2xl border border-border bg-card p-4 overflow-hidden">
            <p className="text-sm font-medium text-foreground">{tx('Oder neuen Gast eintragen')}</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Bound form={flow.forms.gaeste} name="vorname" />
              <Bound form={flow.forms.gaeste} name="nachname" />
              <Bound form={flow.forms.gaeste} name="email" />
              <Bound form={flow.forms.gaeste} name="telefon" />
              <Bound form={flow.forms.gaeste} name="strasse" />
              <Bound form={flow.forms.gaeste} name="hausnummer" />
              <Bound form={flow.forms.gaeste} name="plz" />
              <Bound form={flow.forms.gaeste} name="ort" />
              <Bound form={flow.forms.gaeste} name="land" />
            </div>
          </div>
          <StepNav
            hideBack
            onNext={() => (buchung.get('gast') ? true : flow.validateStep(1))}
            nextStepLabel={tx('Wohnung')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Wohnung')} heading={tx('Wohnung wählen')} description={tx('Für welche Wohnung ist die Buchung?')}>
        <div className="space-y-4">
          <EntitySelectStep
            {...flow.picks.wohnung.select}
            {...flow.pick('wohnung')}
            avatar="none"
            searchPlaceholder={tx('Name der Wohnung …')}
          />
          <StepNav onBack={() => setStep(1)} />
        </div>
      </WizardStep>

      <WizardStep
        label={tx('Zeitraum')}
        heading={tx('Zeitraum und Personen')}
        description={tx('An- und Abreise wählen — belegte Nächte sind ausgegraut.')}
        needs={['wohnung']}
      >
        <div className="space-y-5">
          <AvailabilityRangePicker {...buchung.range('anreise', 'abreise', { blocked: belegung.blocked })} />
          <Bound form={buchung} name="anzahl_personen" />
          {zuViele && (
            <p className="text-xs text-destructive">
              {tx`Die Wohnung hat nur ${schlafplaetze ?? 0} Schlafplätze.`}
            </p>
          )}
          <Bound form={buchung} name="anzahlung_erhalten" />
          <Bound form={buchung} name="notizen" rows={3} />
          <StepNav
            onBack={() => setStep(2)}
            onNext={() => flow.validateStep(3)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            variants={flow.actions}
            whatHappensNext={tx('Buchungsnummer und Gesamtpreis vergibt das System automatisch.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          facts={facts}
          submit={flow.submit}
          next={[
            { label: tx('Reinigung einplanen'), href: '#/intents/reinigung-einplanen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}

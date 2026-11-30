/**
 * Reinigung einplanen — 3-Schritt-Wizard.
 * Steps: 1) Bestätigte Buchung wählen → 2) Reinigungskraft wählen → 3) Datum prüfen (Abreisetag) → 4) Prüfen & speichern.
 * Reads: buchungen, mitarbeiter. Writes: reinigungen (status fest „offen“).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldLookup } from '@/lib/journey';
import { useReinigungEinplanenFlow } from '@/lib/journey/flows/ReinigungEinplanen';
import { tx } from '@/i18n';

export default function ReinigungEinplanenPage() {
  const [step, setStep] = useState(1);
  const flow = useReinigungEinplanenFlow({
    steps: { buchung: 1, reinigungskraft: 2, wohnung: 3, datum: 3 },
    items: {
      buchung: (b, ctx) => ({
        id: b.id,
        title: fieldText(b, 'buchungsnummer') || tx('Buchung ohne Nummer'),
        subtitle: [ctx.ref('wohnung'), fieldDate(b, 'abreise') ? tx`Abreise ${fieldDate(b, 'abreise') ?? ''}` : '']
          .filter(Boolean)
          .join(' · '),
      }),
      reinigungskraft: m => ({
        id: m.id,
        title: `${fieldText(m, 'vorname')} ${fieldText(m, 'nachname')}`.trim(),
      }),
    },
    where: {
      buchung: b => fieldLookup(b, 'status')?.key === 'bestaetigt',
    },
  });

  return (
    <IntentWizardShell
      title={tx('Reinigung einplanen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Zu einer bestätigten Buchung die Endreinigung mit einer Reinigungskraft einplanen.'),
        needs: [tx('Eine bestätigte Buchung'), tx('Eine Reinigungskraft')],
      }}
    >
      <WizardStep label={tx('Buchung')} description={tx('Für welche bestätigte Buchung soll gereinigt werden?')}>
        <EntitySelectStep
          {...flow.picks.buchung.select}
          {...flow.pick('buchung')}
          searchPlaceholder={tx('Buchungsnummer suchen …')}
          emptyText={tx('Es gibt keine bestätigte Buchung. Bestätige zuerst eine Anfrage.')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Reinigungskraft')}
        description={tx('Wer übernimmt die Reinigung?')}
        needs={['buchung']}
      >
        <EntitySelectStep
          {...flow.picks.reinigungskraft.select}
          {...flow.pick('reinigungskraft')}
          searchPlaceholder={tx('Name suchen …')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Datum')}
        description={tx('Der Abreisetag ist vorbelegt — passe ihn an, falls nötig.')}
        needs={['buchung', 'reinigungskraft']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.reinigungen} name="datum" />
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
            items={[{ key: 'status', label: tx('Status'), value: tx('Offen') }]}
            whatHappensNext={tx('Die Reinigung erscheint als offen und kann danach abgehakt werden.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Reinigung abhaken'), href: '#/intents/reinigung-abhaken' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}

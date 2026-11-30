/**
 * Reinigung abhaken — 3-Schritt-Wizard.
 * Steps: 1) Offene Reinigung wählen → 2) Bemerkungen eintragen → 3) Als erledigt abhaken (Prüfen).
 * Reads: reinigungen (wohnung, buchung, datum, status). Writes: reinigungen (status=erledigt, bemerkungen).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldDate, fieldLookup } from '@/lib/journey';
import { useReinigungAbhakenFlow } from '@/lib/journey/flows/ReinigungAbhaken';
import { tx } from '@/i18n';

export default function ReinigungAbhakenPage() {
  const [step, setStep] = useState(1);
  const flow = useReinigungAbhakenFlow({
    steps: { reinigungen: 1, bemerkungen: 2 },
    items: {
      reinigungen: (r, ctx) => ({
        id: r.id,
        title: ctx.ref('wohnung') ?? tx('Ohne Wohnung'),
        subtitle: [fieldDate(r, 'datum'), ctx.ref('buchung')].filter(Boolean).join(' · '),
      }),
    },
    where: {
      reinigungen: r => fieldLookup(r, 'status')?.key === 'offen',
    },
  });

  return (
    <IntentWizardShell
      title={tx('Reinigung abhaken')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Reinigung als erledigt markieren und Auffälligkeiten festhalten.'),
        needs: [tx('Die offene Reinigung'), tx('Bemerkungen, z. B. Schäden')],
      }}
    >
      <WizardStep label={tx('Reinigung')} description={tx('Welche Reinigung hast du erledigt?')}>
        <EntitySelectStep
          {...flow.picks.reinigungen.select}
          {...flow.pick('reinigungen')}
          searchPlaceholder={tx('Wohnung suchen …')}
          emptyText={tx('Keine offene Reinigung vorhanden.')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Bemerkungen')}
        description={tx('Notiere Schäden oder andere Besonderheiten — oder lass das Feld leer.')}
        needs={['reinigungen']}
      >
        <div className="space-y-4">
          <Bound
            form={flow.forms.reinigungen}
            name="bemerkungen"
            rows={4}
            hint={tx('z. B. Glas zerbrochen, Fleck auf dem Sofa')}
          />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Abhaken')} description={tx('Prüfe die Angaben und hake die Reinigung ab.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Status'), value: tx('Erledigt') }]}
            confirmLabel={tx('Als erledigt abhaken')}
            whatHappensNext={tx('Die Reinigung gilt danach als erledigt.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          title={tx('Reinigung abgehakt')}
          actions={{ copy: false, print: false }}
          next={[
            { label: tx('Weitere Reinigung abhaken'), onClick: () => { flow.reset(); setStep(1); } },
            { label: tx('Reinigung einplanen'), href: '#/intents/reinigung-einplanen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}

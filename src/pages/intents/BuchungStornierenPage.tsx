/**
 * Buchung stornieren — 3-Schritt-Wizard.
 * Steps: 1) Buchung wählen → 2) Grund in den Notizen festhalten → 3) Stornierung bestätigen.
 * Reads: buchungen (Auswahl, noch nicht stornierte/ausgecheckte). Writes: buchungen (status=storniert, notizen; updateBuchungenEntry via Hook).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IconInfoCircle } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldLookup } from '@/lib/journey';
import { useBuchungStornierenFlow } from '@/lib/journey/flows/BuchungStornieren';
import { tx } from '@/i18n';

function shortDate(iso: string | null): string {
  return iso ? format(parseISO(iso), 'dd.MM.yyyy') : '—';
}

export default function BuchungStornierenPage() {
  const [step, setStep] = useState(1);
  const flow = useBuchungStornierenFlow({
    steps: { buchungen: 1, notizen: 2 },
    items: {
      buchungen: (b, ctx) => {
        const von = shortDate(fieldDate(b, 'anreise'));
        const bis = shortDate(fieldDate(b, 'abreise'));
        const wohnung = ctx.ref('wohnung') ?? '—';
        const gast = ctx.ref('gast') ?? '—';
        const status = fieldLookup(b, 'status')?.label ?? '—';
        return {
          id: b.id,
          title: fieldText(b, 'buchungsnummer') || tx('Buchung ohne Nummer'),
          subtitle: tx`${gast} · ${wohnung} · ${von} – ${bis} · ${status}`,
        };
      },
    },
    where: {
      buchungen: b => {
        const key = fieldLookup(b, 'status')?.key;
        return key !== 'storniert' && key !== 'ausgecheckt';
      },
    },
  });

  const picked = flow.targets.buchungen?.record;

  return (
    <IntentWizardShell
      title={tx('Buchung stornieren')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Buchung stornieren und den Zeitraum wieder freigeben.'),
        needs: [tx('Buchungsnummer oder Gastname'), tx('Grund der Stornierung')],
      }}
    >
      <WizardStep label={tx('Buchung wählen')} description={tx('Welche Buchung soll storniert werden?')}>
        <EntitySelectStep
          {...flow.picks.buchungen.select}
          {...flow.pick('buchungen')}
          searchPlaceholder={tx('Buchungsnummer suchen …')}
          emptyText={tx('Es gibt keine Buchung, die sich noch stornieren lässt.')}
        />
      </WizardStep>

      <WizardStep
        label={tx('Grund festhalten')}
        description={tx('Halte kurz fest, warum die Buchung storniert wird.')}
      >
        <div className="space-y-4">
          {picked && (
            <div className="flex items-start gap-3 rounded-xl border border-border bg-muted p-3 text-sm overflow-hidden">
              <IconInfoCircle size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
              <p className="min-w-0 text-foreground">
                {tx`${fieldText(picked, 'buchungsnummer')} wird storniert, der Zeitraum ${shortDate(fieldDate(picked, 'anreise'))} – ${shortDate(fieldDate(picked, 'abreise'))} wird wieder frei.`}
              </p>
            </div>
          )}
          <Bound
            form={flow.forms.buchungen}
            name="notizen"
            rows={4}
            hint={tx('z. B. Gast hat abgesagt, Doppelbuchung, Wohnung gesperrt')}
          />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Bestätigen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Stornierung bestätigen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Neuer Status'), value: tx('Storniert') }]}
            confirmLabel={tx('Buchung stornieren')}
            whatHappensNext={tx('Die Buchung wird auf „Storniert“ gesetzt und der Zeitraum steht wieder für neue Buchungen zur Verfügung.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          actions={{ copy: false, print: false }}
          title={tx('Buchung storniert')}
          whatHappensNext={tx('Der Zeitraum ist wieder frei. Falls schon eine Reinigung geplant war, kannst du sie dort anpassen.')}
          next={[
            { label: tx('Weitere Buchung stornieren'), onClick: () => { flow.reset(); setStep(1); } },
            { label: tx('Neue Buchung anlegen'), href: '#/intents/buchung-anlegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}

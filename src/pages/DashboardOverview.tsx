import { useMemo, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { IconAlertTriangle, IconCalendarPlus, IconHome, IconSparkles, IconCash, IconPlaneArrival } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { EnrichedBuchungen, EnrichedReinigungen } from '@/types/enriched';
import { LOOKUP_OPTIONS } from '@/types/app';
import { lookupKey, formatDate } from '@/lib/formatters';
import { appLabel, tx, dateFnsLocale } from '@/i18n';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { KanbanWidget, type KanbanCard, type KanbanColumn, type KanbanTone } from '@/components/widgets/KanbanWidget';

type Filter = 'anreise' | 'anzahlung' | null;

function toneFor(status: string | undefined): KanbanTone {
  if (status === 'anfrage') return 'warning';
  if (status === 'bestaetigt') return 'primary';
  if (status === 'eingecheckt') return 'success';
  return 'default';
}

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { wohnungen } = data;
  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type === 'buchungen' && lookupKey(top.record.fields.status) === 'anfrage') {
        const go = flowActionFor('buchungen', 'status', top.record.record_id, 'bestaetigt');
        return go ? { label: tx('Anfrage bestätigen'), onClick: go } : undefined;
      }
      if (top.type === 'reinigungen' && lookupKey(top.record.fields.status) === 'offen') {
        const go = flowActionFor('reinigungen', 'status', top.record.record_id, 'erledigt');
        return go ? { label: tx('Reinigung abhaken'), onClick: go } : undefined;
      }
      return undefined;
    },
  });
  const buchungen: EnrichedBuchungen[] = crud.enriched.buchungen;
  const reinigungen: EnrichedReinigungen[] = crud.enriched.reinigungen;

  const clock = useClock();
  const [filter, setFilter] = useState<Filter>(null);

  const todayKey = format(clock, 'yyyy-MM-dd');
  const soonKey = format(addDays(clock, 7), 'yyyy-MM-dd');

  const statusOf = (b: EnrichedBuchungen) => lookupKey(b.fields.status);
  const active = buchungen.filter(b => statusOf(b) !== 'storniert' && statusOf(b) !== 'ausgecheckt');

  const anfragen = useMemo(
    () => buchungen
      .filter(b => lookupKey(b.fields.status) === 'anfrage')
      .sort((a, b) => (a.fields.anreise ?? '').localeCompare(b.fields.anreise ?? '')),
    [buchungen],
  );

  const arrivalsSoon = active.filter(b => statusOf(b) === 'bestaetigt' && (b.fields.anreise ?? '') >= todayKey && (b.fields.anreise ?? '') <= soonKey);
  const departuresSoon = active.filter(b => statusOf(b) === 'eingecheckt' && (b.fields.abreise ?? '') <= soonKey);
  const noDeposit = active.filter(b => !b.fields.anzahlung_erhalten && statusOf(b) !== 'eingecheckt');

  type Move = { id: string; kind: 'an' | 'ab'; date: string; b: EnrichedBuchungen };
  const moves: Move[] = [
    ...arrivalsSoon.map(b => ({ id: `an:${b.record_id}`, kind: 'an' as const, date: b.fields.anreise ?? '', b })),
    ...departuresSoon.map(b => ({ id: `ab:${b.record_id}`, kind: 'ab' as const, date: b.fields.abreise ?? '', b })),
  ].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));

  const openCleanings = useMemo(
    () => reinigungen
      .filter(r => lookupKey(r.fields.status) === 'offen')
      .sort((a, b) => (a.fields.datum ?? '').localeCompare(b.fields.datum ?? '')),
    [reinigungen],
  );
  const doneCleanings = reinigungen.length - openCleanings.length;

  const columns = useMemo<KanbanColumn[]>(
    () => (LOOKUP_OPTIONS['buchungen']?.['status'] ?? []).map(o => ({ key: o.key, label: o.label })),
    [],
  );

  const shown = buchungen.filter(b => {
    if (filter === 'anreise') return arrivalsSoon.includes(b);
    if (filter === 'anzahlung') return noDeposit.includes(b);
    return true;
  });

  const cards: KanbanCard[] = shown.map(b => {
    const status = statusOf(b) ?? columns[0]?.key ?? '';
    const range = b.fields.anreise && b.fields.abreise
      ? `${formatDate(b.fields.anreise)} – ${formatDate(b.fields.abreise)}`
      : '';
    return {
      id: `buchung:${b.record_id}`,
      column: status,
      title: `${b.gastName} · ${b.wohnungName}`,
      subtitle: range + (b.fields.anzahlung_erhalten ? '' : ` · ${tx('keine Anzahlung')}`),
      tone: toneFor(status),
    };
  });

  const openBuchung = (id: string) => {
    const rec = buchungen.find(b => b.record_id === id);
    if (rec) crud.buchungen.openDetail(rec);
  };

  const moveCard = (cardId: string, col: string) => {
    const id = cardId.split(':')[1];
    if (!id) return;
    const go = col === 'bestaetigt' || col === 'storniert' ? flowActionFor('buchungen', 'status', id, col) : null;
    if (go) { go(); undoToast(tx('Wird im Ablauf umgesetzt')); return; }
    return tx('Dieser Status wird im Detail der Buchung geändert.');
  };

  // Context line
  const guestsToday = arrivalsSoon.filter(b => b.fields.anreise === todayKey).map(b => b.gastName);
  let context: string;
  if (anfragen.length > 0) {
    context = tx`${namen(anfragen.map(b => b.gastName))} wartet auf eine Antwort.`;
  } else if (guestsToday.length > 0) {
    context = tx`Heute reist ${namen(guestsToday)} an.`;
  } else if (moves.length > 0) {
    context = tx`Als Nächstes: ${namen([moves[0].b.gastName])} — ${moves[0].b.wohnungName}.`;
  } else if (openCleanings.length > 0) {
    context = tx`Nächste Reinigung: ${openCleanings[0].wohnungName} am ${formatDate(openCleanings[0].fields.datum)}.`;
  } else {
    context = tx`Alles ruhig am Seeblick.`;
  }

  const first = anfragen[0];
  const confirmFirst = first ? flowActionFor('buchungen', 'status', first.record_id, 'bestaetigt') : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{context}</p>
        </div>
        <a
          href="#/intents/buchung-anlegen"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <IconCalendarPlus size={16} className="shrink-0" />
          {tx('Buchung anlegen')}
        </a>
      </div>

      <DashboardGrid
        variant="wide"
        hero={first ? (
          <HeroBanner
            icon={<IconAlertTriangle size={18} />}
            action={{
              label: tx('Anfrage bestätigen'),
              onClick: () => (confirmFirst ? confirmFirst() : crud.buchungen.openDetail(first)),
            }}
          >
            <b>{countOf('buchungen', anfragen.length, appLabel('buchungen'))}</b>{' '}
            {tx('als Anfrage offen — zuerst')}{' '}
            <b>{first.gastName}</b> ({first.wohnungName}, {formatDate(first.fields.anreise)}).
          </HeroBanner>
        ) : undefined}
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Anreisen in 7 Tagen')}
              value={arrivalsSoon.length}
              icon={<IconPlaneArrival size={16} className="text-muted-foreground" />}
              onClick={() => setFilter(f => (f === 'anreise' ? null : 'anreise'))}
              active={filter === 'anreise'}
            />
            <StatStripItem
              title={tx('Ohne Anzahlung')}
              value={noDeposit.length}
              icon={<IconCash size={16} className="text-muted-foreground" />}
              tone={noDeposit.length > 0 ? 'warning' : 'default'}
              onClick={() => setFilter(f => (f === 'anzahlung' ? null : 'anzahlung'))}
              active={filter === 'anzahlung'}
            />
            <StatStripItem
              title={tx('Reinigungen erledigt')}
              value={`${doneCleanings} / ${reinigungen.length}`}
              icon={<IconSparkles size={16} className="text-muted-foreground" />}
            />
            <StatStripItem
              title={appLabel('wohnungen')}
              value={wohnungen.filter(w => lookupKey(w.fields.status) !== 'gesperrt').length}
              icon={<IconHome size={16} className="text-muted-foreground" />}
            />
          </StatStrip>
        }
        primary={
          <KanbanWidget
            cards={cards}
            columns={columns}
            defaultCollapsed={['ausgecheckt', 'storniert']}
            onCardClick={card => openBuchung(card.id.split(':')[1] ?? '')}
            onCardMove={moveCard}
            onAddCard={crud.buchungen.canWrite ? (col => crud.buchungen.openCreate({ status: col })) : undefined}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Anreisen & Abreisen')}
              items={moves.map(m => ({
                id: m.id,
                title: `${m.b.gastName} · ${m.b.wohnungName}`,
                secondLine: (
                  <>
                    <span className={m.kind === 'an' ? 'font-medium text-primary' : 'font-medium text-amber-600'}>
                      {m.kind === 'an' ? tx('Anreise') : tx('Abreise')}
                    </span>
                    <span className="text-muted-foreground"> · {format(parseISO(m.date), 'EEE d. MMM', { locale: dateFnsLocale() })}</span>
                  </>
                ),
              }))}
              onItemClick={id => openBuchung(id.split(':')[1] ?? '')}
              empty={{
                text: tx('Keine An- oder Abreisen in den nächsten 7 Tagen.'),
                action: crud.buchungen.canWrite ? { label: tx('Buchung erfassen'), onClick: () => crud.buchungen.openCreate({}) } : undefined,
              }}
            />
            <WorkList
              title={tx('Offene Reinigungen')}
              items={openCleanings.map(r => {
                const go = flowActionFor('reinigungen', 'status', r.record_id, 'erledigt');
                const late = (r.fields.datum ?? '') < todayKey;
                return {
                  id: r.record_id,
                  title: r.wohnungName,
                  secondLine: (
                    <>
                      <span className={late ? 'font-medium text-destructive' : 'font-medium'}>
                        {formatDate(r.fields.datum)}
                      </span>
                      <span className="text-muted-foreground"> · {r.reinigungskraftName}</span>
                    </>
                  ),
                  action: go ? { label: tx('✓ Erledigt'), onClick: go } : undefined,
                };
              })}
              onItemClick={id => {
                const rec = reinigungen.find(r => r.record_id === id);
                if (rec) crud.reinigungen.openDetail(rec);
              }}
              empty={{
                text: tx('Alle Reinigungen erledigt.'),
                action: crud.reinigungen.canWrite ? { label: tx('Reinigung planen'), onClick: () => crud.reinigungen.openCreate({}) } : undefined,
              }}
            />
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}

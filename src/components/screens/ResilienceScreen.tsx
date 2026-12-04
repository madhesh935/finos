import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Wifi,
  WifiOff,
  ZapOff,
} from 'lucide-react';
import { useFinNexusStore } from '../../store/useFinNexusStore';
import { formatPaise } from '../../lib/money';
import type { FinNexusEvent } from '../../types/finnexus';
import { PanelFrame } from '../ui/PanelFrame';

function summarizePayload(evt: FinNexusEvent): string {
  const p = evt.payload as unknown as Record<string, unknown>;
  switch (evt.type) {
    case 'txn.requested':
      return `${String(p.merchant ?? '')} — ${String(p.description ?? '')}`;
    case 'txn.created':
      return `${String(p.merchant ?? '')} · Category: ${String(p.category ?? '')}`;
    case 'txn.failed':
      return `${String(p.merchant ?? '')} · Reason: ${String(p.reason ?? 'Failed')}`;
    case 'txn.categorized':
      return `${String(p.category ?? '')} (${Math.round(Number(p.confidence ?? 0) * 100)}% via ${String(p.rule ?? '')})`;
    case 'anomaly.flagged':
      return `${String(p.kind ?? '')} · Score ${Math.round(Number(p.score ?? 0) * 100)}%`;
    case 'approval.requested':
      return `Held (${String(p.approval_id ?? '')}) · ${String(p.reason ?? '')}`;
    case 'approval.decided':
      return `Decision: ${String(p.decision ?? '')} (${String(p.approval_id ?? '')})`;
    case 'replay.completed':
      return `${String(p.events_replayed ?? 0)} events replayed · Balances match: ${p.balances_match ? 'YES' : 'NO'}`;
    case 'invoice.updated':
      return `Invoice ${String(p.id ?? '')} -> ${String(p.status ?? '')}`;
    case 'goal.updated':
      return `Goal "${String(p.name ?? '')}" updated`;
    case 'budget.updated':
      return `Budget "${String(p.category ?? '')}" updated`;
    case 'account.freeze_changed':
      return `Frozen: ${p.frozen ? 'Yes' : 'No'}`;
    default:
      return JSON.stringify(p).slice(0, 88);
  }
}

export function ResilienceScreen() {
  const wsStatus = useFinNexusStore((s) => s.wsStatus);
  const eventStream = useFinNexusStore((s) => s.eventStream);
  const lastReplay = useFinNexusStore((s) => s.lastReplay);
  const loading = useFinNexusStore((s) => s.loading);
  const error = useFinNexusStore((s) => s.error);
  const refreshAllData = useFinNexusStore((s) => s.refreshAllData);

  const triggerPaymentFailure = useFinNexusStore((s) => s.triggerPaymentFailure);
  const runReplay = useFinNexusStore((s) => s.runReplay);
  const simulateDisconnectAndHeal = useFinNexusStore((s) => s.simulateDisconnectAndHeal);

  const [typeFilter, setTypeFilter] = useState<'all' | 'txn' | 'resilience' | 'family'>('all');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const handleInjectFailure = async () => {
    setBusyAction('failure');
    try {
      await triggerPaymentFailure();
    } finally {
      setBusyAction(null);
    }
  };

  const handleReplay = async () => {
    setBusyAction('replay');
    try {
      await runReplay();
    } finally {
      setBusyAction(null);
    }
  };

  const timelineEvents = useMemo(() => {
    const rev = [...eventStream.events].reverse();
    if (typeFilter === 'all') return rev;
    if (typeFilter === 'txn') {
      return rev.filter((e) => e.type.startsWith('txn.'));
    }
    if (typeFilter === 'resilience') {
      return rev.filter(
        (e) =>
          e.type === 'txn.failed' ||
          e.type === 'replay.completed' ||
          e.type === 'anomaly.flagged',
      );
    }
    return rev.filter(
      (e) =>
        e.type.startsWith('approval.') ||
        e.type.startsWith('allowance.') ||
        e.type.startsWith('limit.') ||
        e.type === 'account.freeze_changed',
    );
  }, [eventStream.events, typeFilter]);

  const stages = [
    {
      id: 'disconnected',
      label: 'Disconnected',
      detail: 'Backend restart or socket drop; client freezes at lastSeq',
      icon: WifiOff,
      active: wsStatus === 'disconnected',
      tone: 'text-rose-400 border-rose-500/45 bg-rose-500/10',
    },
    {
      id: 'catching_up',
      label: 'Catching Up (after_seq)',
      detail: `Reconnecting with after_seq=${eventStream.lastSeq} and dropping duplicate event_ids`,
      icon: RefreshCw,
      active: wsStatus === 'catching_up',
      tone: 'text-amber-300 border-amber-400/45 bg-amber-500/10',
    },
    {
      id: 'healed',
      label: wsStatus === 'healed' ? 'Healed · Balances Match' : 'Live & Synced',
      detail:
        wsStatus === 'healed'
          ? 'Replay verified zero ledger drift across all accounts'
          : 'Streaming append-only events in strict seq order',
      icon: wsStatus === 'healed' ? CheckCircle2 : Wifi,
      active: wsStatus === 'healed' || wsStatus === 'connected',
      tone: 'text-emerald-300 border-emerald-400/45 bg-emerald-500/10',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Resilience State Machine Strip */}
      <section aria-label="Recovery state machine" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {stages.map((stage) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.id}
              data-testid={`resilience-stage-${stage.id}`}
              className={`rounded-xl p-5 border transition-colors ${
                stage.active
                  ? stage.tone
                  : 'fn-panel opacity-65'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    stage.id === 'catching_up' && stage.active ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold tracking-tight">{stage.label}</h2>
              </div>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">{stage.detail}</p>
            </div>
          );
        })}
      </section>

      {/* Action Theater Controls + Replay Verification Result */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <PanelFrame
          title="Fault Injection & Recovery Controls"
          subtitle="Demonstrate write-ahead durability, socket reconnect with after_seq, and full balance verification"
          className="xl:col-span-5"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-3">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleInjectFailure()}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 hover:bg-rose-500/25 transition-colors text-left cursor-pointer disabled:opacity-50"
              >
                <div>
                  <div className="text-sm font-semibold">Inject Payment Failure</div>
                  <div className="text-xs text-rose-300/80 mt-0.5">
                    POST /demo/payment-failure · emits txn.requested then txn.failed
                  </div>
                </div>
                <ZapOff className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={simulateDisconnectAndHeal}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 hover:bg-amber-500/25 transition-colors text-left cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold">Simulate Backend Restart &amp; Catch-Up</div>
                  <div className="text-xs text-amber-300/80 mt-0.5">
                    Drops WS, buffers 2 events, reconnects with after_seq &amp; deduplicates
                  </div>
                </div>
                <RefreshCw className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleReplay()}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-sky-500/15 border border-sky-400/40 text-sky-200 hover:bg-sky-500/25 transition-colors text-left cursor-pointer disabled:opacity-50"
              >
                <div>
                  <div className="text-sm font-semibold">Run Full Ledger Replay</div>
                  <div className="text-xs text-sky-300/80 mt-0.5">
                    POST /demo/replay · rebuilds every balance from event log &amp; compares
                  </div>
                </div>
                <RotateCcw className="w-4 h-4 shrink-0 text-sky-400" aria-hidden="true" />
              </button>
            </div>

            <dl className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-800/80 text-xs">
              <div>
                <dt className="text-slate-400">Last Seq</dt>
                <dd className="font-mono tabular-nums text-lg font-semibold text-slate-100 mt-0.5">
                  {eventStream.lastSeq}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Events Buffered</dt>
                <dd className="font-mono tabular-nums text-lg font-semibold text-slate-100 mt-0.5">
                  {eventStream.events.length}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Dupes Dropped</dt>
                <dd
                  className="font-mono tabular-nums text-lg font-semibold text-emerald-400 mt-0.5"
                  data-testid="dropped-duplicates-count"
                >
                  {eventStream.droppedDuplicates}
                </dd>
              </div>
            </dl>
          </div>
        </PanelFrame>

        {/* Balances-Match Replay Result */}
        <PanelFrame
          title="Balances-Match Replay Verification"
          subtitle="Compares stored account balances against a cold replay of every append-only event"
          className="xl:col-span-7"
          glow={lastReplay ? (lastReplay.balances_match ? 'accent' : 'anomaly') : 'none'}
          empty={!lastReplay}
          emptyTitle="No replay audit executed yet"
          emptyMessage="Click 'Run Full Ledger Replay' or 'Simulate Backend Restart & Catch-Up' to verify every account balance against the append-only event log."
          emptyAction={
            <button
              type="button"
              onClick={() => void handleReplay()}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer"
            >
              Run Ledger Replay Now
            </button>
          }
          action={
            lastReplay && (
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  lastReplay.balances_match ? 'text-emerald-400' : 'text-rose-400'
                }`}
                data-testid="replay-match-verdict"
              >
                {lastReplay.balances_match ? (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                )}
                {lastReplay.balances_match ? 'Balances Match (100%)' : 'Drift Detected'}
              </div>
            )
          }
        >
          {lastReplay && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 font-mono tabular-nums pb-3 border-b border-slate-800/80">
                <span>Events Replayed: {lastReplay.events_replayed}</span>
                <span aria-hidden="true">·</span>
                <span>Duration: {lastReplay.duration_ms} ms</span>
                <span aria-hidden="true">·</span>
                <span>Audit Seq: {lastReplay.event_seq}</span>
              </div>

              <div className="overflow-x-auto -mx-5 px-5">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs text-slate-400">
                      <th className="pb-2 pr-4 font-medium">Account</th>
                      <th className="pb-2 pr-4 text-right font-medium">Stored Balance</th>
                      <th className="pb-2 pr-4 text-right font-medium">Replayed Balance</th>
                      <th className="pb-2 text-right font-medium">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {lastReplay.comparisons.map((row) => (
                      <tr key={row.account_id}>
                        <td className="py-2.5 pr-4">
                          <div className="font-medium text-slate-100">{row.name}</div>
                          <div className="text-xs font-mono text-slate-400">{row.account_id}</div>
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-200">
                          {formatPaise(row.stored_balance_paise)}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-200">
                          {formatPaise(row.replayed_balance_paise)}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap text-xs">
                          {row.matches ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Match
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                              Mismatch
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </PanelFrame>
      </div>

      {/* Append-Only Event Replay Timeline */}
      <PanelFrame
        title="Append-Only Event Replay Timeline"
        subtitle="Strict ascending seq log from GET /events?after_seq= and live WebSocket frames"
        loading={loading && eventStream.events.length === 0}
        empty={timelineEvents.length === 0}
        error={error}
        onRetry={() => void refreshAllData()}
        action={
          <div className="flex items-center gap-1 bg-[#0B1120] p-1 rounded-lg border border-slate-800">
            {(
              [
                ['all', 'All Events'],
                ['txn', 'Transactions'],
                ['resilience', 'Faults & Replays'],
                ['family', 'Family Rules'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`px-2.5 py-1 text-xs rounded-md cursor-pointer ${
                  typeFilter === key
                    ? 'bg-sky-500/20 text-sky-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      >
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full text-left border-collapse" data-testid="event-timeline-table">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="pb-2.5 pr-4 font-medium">Seq</th>
                <th className="pb-2.5 pr-4 font-medium">Event Type</th>
                <th className="pb-2.5 pr-4 font-medium">Account</th>
                <th className="pb-2.5 pr-4 font-medium">Payload Detail</th>
                <th className="pb-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {timelineEvents.slice(0, 35).map((evt) => {
                const typeTone =
                  evt.type === 'txn.failed' || evt.type === 'anomaly.flagged'
                    ? 'text-rose-400'
                    : evt.type === 'replay.completed' || evt.type === 'txn.created'
                      ? 'text-emerald-400'
                      : evt.type === 'approval.requested'
                        ? 'text-amber-400'
                        : 'text-sky-300';

                return (
                  <tr key={evt.event_id} className="hover:bg-slate-800/35">
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-300 font-semibold whitespace-nowrap">
                      #{evt.seq}
                    </td>
                    <td className={`py-2.5 pr-4 font-mono font-semibold whitespace-nowrap ${typeTone}`}>
                      <span className="inline-flex items-center gap-1.5">
                        <Activity className="w-3 h-3 opacity-75" aria-hidden="true" />
                        {evt.type}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-300 whitespace-nowrap">
                      {evt.account_id}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-300 max-w-md truncate">
                      {summarizePayload(evt)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {evt.amount_paise !== null ? formatPaise(evt.amount_paise) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </PanelFrame>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Info,
  Search,
  ShieldAlert,
  Snowflake,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useFinNexusStore } from '../../store/useFinNexusStore';
import { formatPaise, formatPaiseCompact, formatSignedPaise } from '../../lib/money';
import { PanelFrame } from '../ui/PanelFrame';
import { EChartsView } from '../ui/EChartsView';

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  personal: 'Personal',
  family_parent: 'Family',
  business: 'Business',
  family_teen: 'Teen',
};

const DAYS_LABEL = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKS_LABEL = ['W1', 'W2', 'W3', 'W4', 'W5'];

export function CommandCenterScreen() {
  const accounts = useFinNexusStore((s) => s.accounts);
  const totalBalancePaise = useFinNexusStore((s) => s.totalBalancePaise);
  const transactions = useFinNexusStore((s) => s.transactions);
  const anomalies = useFinNexusStore((s) => s.anomalies);
  const insights = useFinNexusStore((s) => s.insights);
  const expenseSummary = useFinNexusStore((s) => s.expenseSummary);
  const loading = useFinNexusStore((s) => s.loading);
  const error = useFinNexusStore((s) => s.error);
  const refreshAllData = useFinNexusStore((s) => s.refreshAllData);
  const lastEventFlashId = useFinNexusStore((s) => s.lastEventFlashId);

  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Group accounts for unified top KPI strip (never recomputes source-of-truth balances)
  const primaryAccounts = useMemo(
    () => accounts.filter((a) => a.account_type !== 'family_teen'),
    [accounts],
  );
  const teenAccounts = useMemo(
    () => accounts.filter((a) => a.account_type === 'family_teen'),
    [accounts],
  );
  const teenBalanceSum = useMemo(
    () => teenAccounts.reduce((sum, a) => sum + a.balance_paise, 0),
    [teenAccounts],
  );

  // Build Money-Flow Sankey Option (Apache ECharts)
  const sankeyOption = useMemo(() => {
    const posted = transactions.filter((t) => t.status === 'posted');
    const inflowByAccount = new Map<string, number>();
    const spendByAccCat = new Map<string, number>();
    const categories = new Set<string>();

    for (const t of posted) {
      if (t.direction === 'credit') {
        inflowByAccount.set(t.account_id, (inflowByAccount.get(t.account_id) ?? 0) + t.amount_paise);
      } else {
        categories.add(t.category);
        const key = `${t.account_id}::${t.category}`;
        spendByAccCat.set(key, (spendByAccCat.get(key) ?? 0) + t.amount_paise);
      }
    }

    const accountName = (id: string) =>
      accounts.find((a) => a.account_id === id)?.name ?? id;

    const nodes: Array<{ name: string; itemStyle?: { color: string } }> = [
      { name: 'External Inflows', itemStyle: { color: '#34D399' } },
    ];
    const nodeNames = new Set<string>(['External Inflows']);

    // Aggregate all teen accounts into one crisp "Teen Wallets (3)" node in column 1
    let teenTotalSpend = 0;
    const teenCatSpend = new Map<string, number>();
    const nonTeenAccIds = new Set(
      accounts.filter((a) => a.account_type !== 'family_teen').map((a) => a.account_id),
    );

    for (const acc of accounts) {
      if (acc.account_type === 'family_teen') continue;
      if (!nodeNames.has(acc.name)) {
        nodeNames.add(acc.name);
        nodes.push({
          name: acc.name,
          itemStyle: {
            color:
              acc.account_type === 'business'
                ? '#38BDF8'
                : acc.account_type === 'personal'
                  ? '#818CF8'
                  : '#2DD4BF',
          },
        });
      }
    }

    const links: Array<{ source: string; target: string; value: number }> = [];
    for (const [accId, val] of inflowByAccount.entries()) {
      if (val > 0 && nonTeenAccIds.has(accId)) {
        links.push({
          source: 'External Inflows',
          target: accountName(accId),
          value: Math.round(val / 100),
        });
      }
    }

    for (const [key, val] of spendByAccCat.entries()) {
      if (val <= 0) continue;
      const [accId, cat] = key.split('::');
      if (nonTeenAccIds.has(accId)) {
        links.push({
          source: accountName(accId),
          target: cat,
          value: Math.round(val / 100),
        });
      } else {
        teenTotalSpend += val;
        teenCatSpend.set(cat, (teenCatSpend.get(cat) ?? 0) + val);
      }
    }

    if (teenTotalSpend > 0) {
      nodes.push({
        name: 'Teen Wallets (3)',
        itemStyle: { color: '#A78BFA' },
      });
      nodeNames.add('Teen Wallets (3)');
      links.push({
        source: 'External Inflows',
        target: 'Teen Wallets (3)',
        value: Math.max(1500, Math.round(teenTotalSpend / 100)),
      });
      for (const [cat, val] of teenCatSpend.entries()) {
        links.push({
          source: 'Teen Wallets (3)',
          target: cat,
          value: Math.round(val / 100),
        });
      }
    }

    for (const cat of categories) {
      if (!nodeNames.has(cat)) {
        nodeNames.add(cat);
        nodes.push({ name: cat, itemStyle: { color: '#FB7185' } });
      }
    }

    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: '#0F172A',
        borderColor: '#334155',
        textStyle: { color: '#F1F5F9', fontSize: 13 },
        formatter: (params: { name: string; value?: number }) => {
          if (typeof params.value === 'number') {
            return `<div style="font-weight:600">${params.name}</div><div style="font-family:IBM Plex Mono,monospace;color:#38BDF8">${formatPaise(params.value * 100, false)}</div>`;
          }
          return params.name;
        },
      },
      series: [
        {
          type: 'sankey',
          emphasis: { focus: 'adjacency' },
          nodeAlign: 'justify',
          left: 16,
          right: 145,
          top: 16,
          bottom: 16,
          nodeWidth: 14,
          nodeGap: 14,
          label: {
            show: true,
            position: 'right',
            color: '#E2E8F0',
            fontSize: 12,
            fontWeight: 500,
          },
          lineStyle: {
            color: 'gradient',
            curveness: 0.45,
            opacity: 0.36,
          },
          data: nodes,
          links,
        },
      ],
    };
  }, [accounts, transactions]);

  // Spending Heatmap Option (Apache ECharts)
  const heatmapOption = useMemo(() => {
    const points = expenseSummary?.daily_heatmap ?? [];
    const data = points.map((p) => [p.day_of_week, p.week_index, Math.round(p.amount_paise / 100)]);
    const maxVal = Math.max(1000, ...data.map((d) => d[2]));

    return {
      tooltip: {
        position: 'top',
        backgroundColor: '#0F172A',
        borderColor: '#334155',
        textStyle: { color: '#F1F5F9', fontSize: 12 },
        formatter: (params: { value: [number, number, number] }) => {
          const [dow, wk, rupees] = params.value;
          return `${WEEKS_LABEL[wk]} · ${DAYS_LABEL[dow]}<br/><span style="font-family:IBM Plex Mono,monospace;color:#38BDF8;font-weight:600">${formatPaise(rupees * 100, false)}</span>`;
        },
      },
      grid: { top: 14, bottom: 32, left: 42, right: 16 },
      xAxis: {
        type: 'category',
        data: DAYS_LABEL,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#94A3B8', fontSize: 12 },
      },
      yAxis: {
        type: 'category',
        data: WEEKS_LABEL,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#94A3B8', fontSize: 12 },
      },
      visualMap: {
        min: 0,
        max: maxVal,
        show: false,
        inRange: {
          color: ['#111C33', '#16355C', '#0369A1', '#0EA5E9', '#38BDF8'],
        },
      },
      series: [
        {
          name: 'Daily Spend',
          type: 'heatmap',
          data,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#0E1525',
            borderWidth: 3,
          },
          label: {
            show: true,
            color: '#F8FAFC',
            fontSize: 11,
            fontFamily: 'IBM Plex Mono, monospace',
            formatter: (params: { value: [number, number, number] }) =>
              formatPaiseCompact(params.value[2] * 100).replace('₹', ''),
          },
        },
      ],
    };
  }, [expenseSummary]);

  const filteredTxns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (accountFilter !== 'all' && t.account_id !== accountFilter) return false;
      if (q) {
        const hay = `${t.merchant} ${t.category} ${t.description} ${t.account_id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, accountFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Unified Balance Strip across Personal, Family, Business, and Teen accounts */}
      <section aria-label="Account balances" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* Consolidated Hero Anchor */}
        <div className="fn-panel fn-glow-accent rounded-xl p-5 xl:col-span-2 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
            <span className="font-medium text-sky-400">Unified Net Liquidity</span>
            <span className="font-mono tabular-nums">{accounts.length} active accounts</span>
          </div>
          <div>
            <div
              className="text-3xl lg:text-4xl font-mono tabular-nums font-semibold text-slate-50 tracking-tight"
              data-testid="total-balance-display"
            >
              {formatPaise(totalBalancePaise)}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1 text-emerald-400 font-mono tabular-nums">
                <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Inflow {formatPaiseCompact(expenseSummary?.total_credit_paise ?? 0)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-rose-400 font-mono tabular-nums">
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                Outflow {formatPaiseCompact(expenseSummary?.total_debit_paise ?? 0)}
              </span>
            </div>
          </div>
        </div>

        {/* Individual Authoritative Account Cards */}
        {primaryAccounts.map((acc) => (
          <div
            key={acc.account_id}
            className="fn-panel rounded-xl p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
              <span className="whitespace-nowrap shrink-0 font-medium text-slate-300">
                {ACCOUNT_TYPE_LABELS[acc.account_type] ?? acc.account_type}
              </span>
              <span className="font-mono text-[11px] text-slate-500 truncate">
                {acc.account_id}
              </span>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-200 truncate">{acc.name}</p>
              <p className="text-2xl font-mono tabular-nums font-semibold text-slate-50 mt-1">
                {formatPaise(acc.balance_paise)}
              </p>
            </div>
            <div className="text-xs text-slate-400 flex items-center gap-2">
              {acc.frozen ? (
                <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                  <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
                  Frozen
                </span>
              ) : (
                <span className="text-emerald-400">Active</span>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-500">INR</span>
            </div>
          </div>
        ))}
      </section>

      {/* Secondary strip for Teen Wallets summary */}
      {teenAccounts.length > 0 && (
        <div className="fn-panel rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-3">
            <span className="font-medium text-slate-200">Family Teen Wallets Combined</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono tabular-nums font-semibold text-slate-50">
              {formatPaise(teenBalanceSum)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-300 font-mono tabular-nums">
            {teenAccounts.map((t) => (
              <span key={t.account_id} className="inline-flex items-center gap-2">
                <span className="text-slate-400 font-sans">{t.name.replace(' Teen Wallet', '')}:</span>
                <span className="text-slate-100 font-medium">{formatPaise(t.balance_paise)}</span>
                {t.frozen && <span className="text-amber-400 font-sans">(Frozen)</span>}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Middle Analytics Row: Money-Flow Sankey + Spending Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <PanelFrame
          title="Money-Flow Sankey"
          subtitle="Live routing from external inflows through personal, family, and studio accounts into categorized spend"
          className="xl:col-span-7"
          loading={loading && transactions.length === 0}
          empty={transactions.length === 0}
          error={error}
          onRetry={() => void refreshAllData()}
        >
          <EChartsView
            option={sankeyOption}
            height={320}
            ariaLabel="Money-flow Sankey diagram showing inflows, accounts, and spending categories"
            testId="command-sankey-chart"
          />
        </PanelFrame>

        <PanelFrame
          title="Spending Heatmap"
          subtitle="Five-week daily debit intensity across visible accounts (amounts in INR)"
          className="xl:col-span-5"
          loading={loading && !expenseSummary}
          empty={!expenseSummary || expenseSummary.daily_heatmap.length === 0}
          error={error}
          onRetry={() => void refreshAllData()}
        >
          <EChartsView
            option={heatmapOption}
            height={320}
            ariaLabel="Spending intensity heatmap by day of week and week"
            testId="command-heatmap-chart"
          />
        </PanelFrame>
      </div>

      {/* Bottom Row: Anomaly Pulses + Insight Cards + Live Transaction Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left column: Anomalies + Insights */}
        <div className="xl:col-span-5 space-y-5">
          <PanelFrame
            title="Anomaly Pulses"
            subtitle="Real-time duplicate and risk flags from core ledger scoring"
            glow={anomalies.length > 0 ? 'anomaly' : 'none'}
            loading={loading && accounts.length === 0}
            empty={anomalies.length === 0}
            emptyTitle="No anomalies flagged"
            emptyMessage="All ledger transactions currently fall within normal velocity and duplicate checks."
            error={error}
            onRetry={() => void refreshAllData()}
            action={
              <span className="text-xs font-mono tabular-nums text-rose-400 font-semibold">
                {anomalies.length} flagged
              </span>
            }
          >
            <div className="divide-y divide-slate-800/80" data-testid="anomaly-list">
              {anomalies.map((anom) => (
                <motion.div
                  key={anom.anomaly_id}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="py-3.5 first:pt-0 last:pb-0 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                      <span className="text-sm font-semibold text-slate-100 truncate">
                        {anom.merchant}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-semibold text-rose-400 shrink-0">
                      {formatPaise(anom.amount_paise)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{anom.reason}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                    <span className="text-rose-300 font-medium">
                      Risk {Math.round(anom.score * 100)}%
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{anom.kind.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>Seq {anom.seq}</span>
                    {anom.matched_event_id && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Match {anom.matched_event_id}</span>
                      </>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </PanelFrame>

          <PanelFrame
            title="Personalized Insights"
            subtitle="Actionable cash-flow, budget, and family observations"
            loading={loading && accounts.length === 0}
            empty={insights.length === 0}
            emptyTitle="No insights generated yet"
            error={error}
            onRetry={() => void refreshAllData()}
          >
            <div className="divide-y divide-slate-800/80">
              {insights.map((ins) => {
                const SeverityIcon =
                  ins.severity === 'critical'
                    ? AlertOctagon
                    : ins.severity === 'warning'
                      ? ShieldAlert
                      : Info;
                const severityColor =
                  ins.severity === 'critical'
                    ? 'text-rose-400'
                    : ins.severity === 'warning'
                      ? 'text-amber-400'
                      : 'text-sky-400';
                const severityLabel =
                  ins.severity === 'critical'
                    ? 'Critical'
                    : ins.severity === 'warning'
                      ? 'Warning'
                      : 'Advisory';

                return (
                  <article key={ins.insight_id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs">
                      <SeverityIcon className={`w-3.5 h-3.5 shrink-0 ${severityColor}`} aria-hidden="true" />
                      <span className={`font-semibold ${severityColor}`}>{severityLabel}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="font-mono text-slate-400">{ins.account_id}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                      {ins.title}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{ins.message}</p>
                  </article>
                );
              })}
            </div>
          </PanelFrame>
        </div>

        {/* Right column: Live Categorized Transaction Feed */}
        <PanelFrame
          title="Live Transaction Feed"
          subtitle="Categorized in real time as sandbox and user events stream from the ledger"
          className="xl:col-span-7"
          loading={loading && transactions.length === 0}
          empty={filteredTxns.length === 0}
          emptyTitle="No matching transactions"
          emptyMessage="Adjust your account filter or search query, or trigger a sandbox event from Demo Controls."
          error={error}
          onRetry={() => void refreshAllData()}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="feed-search" className="sr-only">
                Search transactions
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="feed-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter merchant or category"
                  className="bg-[#0B1120] border border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 w-44 sm:w-52"
                />
              </div>
              <label htmlFor="feed-account-filter" className="sr-only">
                Filter by account
              </label>
              <select
                id="feed-account-filter"
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className="bg-[#0B1120] border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 cursor-pointer"
              >
                <option value="all">All Accounts</option>
                {accounts.map((a) => (
                  <option key={a.account_id} value={a.account_id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full text-left border-collapse" data-testid="live-transaction-table">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="pb-2.5 pr-4 font-medium">Merchant &amp; Account</th>
                  <th className="pb-2.5 pr-4 font-medium">Category</th>
                  <th className="pb-2.5 pr-4 font-medium">Status</th>
                  <th className="pb-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {filteredTxns.slice(0, 18).map((txn) => {
                  const isFlashing = txn.event_id === lastEventFlashId;
                  const isCredit = txn.direction === 'credit';
                  const amountColor =
                    txn.status === 'failed'
                      ? 'text-slate-500 line-through'
                      : isCredit
                        ? 'text-emerald-400'
                        : 'text-rose-400';

                  return (
                    <tr
                      key={`${txn.request_event_id}_${txn.seq}`}
                      className={`transition-colors hover:bg-slate-800/35 ${
                        isFlashing ? 'bg-sky-500/10' : ''
                      }`}
                    >
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-100 leading-snug">
                          {txn.merchant}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-slate-300">{txn.account_id}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[260px]">{txn.description}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 align-top">
                        <div className="text-xs font-medium text-slate-200">{txn.category}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {Math.round(txn.category_confidence * 100)}% conf · Seq {txn.seq}
                        </div>
                      </td>
                      <td className="py-3 pr-4 align-top whitespace-nowrap">
                        {txn.status === 'posted' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                            {isCredit ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            Posted ({isCredit ? 'In' : 'Out'})
                          </span>
                        )}
                        {txn.status === 'held' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            Held · Approval
                          </span>
                        )}
                        {txn.status === 'failed' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-400">
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            Rejected / Failed
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-3 text-right align-top font-mono tabular-nums font-semibold whitespace-nowrap ${amountColor}`}
                      >
                        {formatSignedPaise(txn.amount_paise, txn.direction)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </PanelFrame>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Package,
  RotateCcw,
} from 'lucide-react';
import { useFinNexusStore } from '../../store/useFinNexusStore';
import { formatPaise, formatPaiseCompact } from '../../lib/money';
import { generateIdempotencyKey } from '../../lib/eventReducer';
import { PanelFrame } from '../ui/PanelFrame';
import { EChartsView } from '../ui/EChartsView';

export function BusinessScreen() {
  const accounts = useFinNexusStore((s) => s.accounts);
  const cashflow = useFinNexusStore((s) => s.businessCashflow);
  const sales = useFinNexusStore((s) => s.businessSales);
  const inventory = useFinNexusStore((s) => s.businessInventory);
  const invoices = useFinNexusStore((s) => s.businessInvoices);
  const forecast = useFinNexusStore((s) => s.forecast);
  const scenario = useFinNexusStore((s) => s.forecastScenario);
  const loading = useFinNexusStore((s) => s.loading);
  const error = useFinNexusStore((s) => s.error);
  const refreshAllData = useFinNexusStore((s) => s.refreshAllData);
  const payInvoice = useFinNexusStore((s) => s.payInvoice);
  const runForecastScenario = useFinNexusStore((s) => s.runForecastScenario);

  const [invoiceFilter, setInvoiceFilter] = useState<'all' | 'overdue' | 'pending' | 'paid'>('all');
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);

  const businessAccount = accounts.find((a) => a.account_id === 'acc_business_01');

  const updateSlider = (
    field: 'income_change_pct' | 'expense_change_pct' | 'invoice_delay_days' | 'days',
    value: number,
  ) => {
    void runForecastScenario({
      ...scenario,
      [field]: value,
    });
  };

  const resetScenario = () => {
    void runForecastScenario({
      account_id: 'acc_business_01',
      days: 30,
      income_change_pct: 0,
      expense_change_pct: 0,
      invoice_delay_days: 0,
    });
  };

  const handlePayInvoice = async (invoiceId: string) => {
    setPayingInvoiceId(invoiceId);
    try {
      await payInvoice(invoiceId, generateIdempotencyKey(`pay_inv_${invoiceId}`));
    } finally {
      setPayingInvoiceId(null);
    }
  };

  // Forecast p10 / p50 / p90 confidence band ECharts option (accurate across positive & negative values)
  const forecastOption = useMemo(() => {
    const series = forecast?.series ?? [];
    const dates = series.map((s) => s.date.slice(5));
    const p10 = series.map((s) => Math.round(s.p10_paise / 100));
    const p50 = series.map((s) => Math.round(s.p50_paise / 100));
    const p90 = series.map((s) => Math.round(s.p90_paise / 100));

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0F172A',
        borderColor: '#334155',
        textStyle: { color: '#F1F5F9', fontSize: 12 },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const idx = params[0]?.dataIndex ?? 0;
          const pt = series[idx];
          if (!pt) return '';
          return [
            `<div style="font-weight:600;margin-bottom:4px">${pt.date}</div>`,
            `<div style="font-family:IBM Plex Mono,monospace;color:#34D399">p90 Optimistic: ${formatPaise(pt.p90_paise, false)}</div>`,
            `<div style="font-family:IBM Plex Mono,monospace;color:#38BDF8;font-weight:600">p50 Median: ${formatPaise(pt.p50_paise, false)}</div>`,
            `<div style="font-family:IBM Plex Mono,monospace;color:${pt.p10_paise < 0 ? '#F43F5E' : '#FBBF24'}">p10 Downside: ${formatPaise(pt.p10_paise, false)}</div>`,
          ].join('');
        },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: '#CBD5E1', fontSize: 12 },
        data: ['p90 Optimistic', 'p50 Median', 'p10 Downside'],
      },
      grid: { top: 38, left: 74, right: 20, bottom: 28 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94A3B8', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(148,163,184,0.12)' } },
        axisLabel: {
          color: '#94A3B8',
          fontSize: 11,
          fontFamily: 'IBM Plex Mono, monospace',
          formatter: (val: number) => formatPaiseCompact(val * 100),
        },
      },
      series: [
        {
          name: 'p10-p90 Band',
          type: 'custom',
          silent: true,
          z: 1,
          renderItem: (
            params: { dataIndex: number },
            api: { coord: (pt: [number, number]) => [number, number] },
          ) => {
            if (params.dataIndex !== 0 || series.length < 2) return null;
            const upperPoints = p90.map((v, i) => api.coord([i, v]));
            const lowerPoints = p10.map((v, i) => api.coord([i, v])).reverse();
            return {
              type: 'polygon',
              shape: {
                points: [...upperPoints, ...lowerPoints],
              },
              style: {
                fill: 'rgba(56, 189, 248, 0.14)',
              },
            };
          },
          data: p50.length > 0 ? [0] : [],
        },
        {
          name: 'p90 Optimistic',
          type: 'line',
          z: 3,
          data: p90,
          smooth: true,
          showSymbol: false,
          itemStyle: { color: '#34D399' },
          lineStyle: { color: '#34D399', width: 1.8, type: 'dashed' },
        },
        {
          name: 'p50 Median',
          type: 'line',
          z: 4,
          data: p50,
          smooth: true,
          showSymbol: false,
          itemStyle: { color: '#38BDF8' },
          lineStyle: { color: '#38BDF8', width: 3 },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#F43F5E', type: 'dashed', width: 1.5 },
            label: {
              formatter: '₹0 Cash Floor',
              color: '#FB7185',
              fontSize: 11,
              position: 'insideEndTop',
            },
            data: [{ yAxis: 0 }],
          },
        },
        {
          name: 'p10 Downside',
          type: 'line',
          z: 3,
          data: p10,
          smooth: true,
          showSymbol: false,
          itemStyle: { color: '#FBBF24' },
          lineStyle: { color: '#FBBF24', width: 2.2 },
        },
      ],
    };
  }, [forecast]);

  // Business Cash-Flow Bar Chart
  const cashflowOption = useMemo(() => {
    const pts = cashflow?.series ?? [];
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0F172A',
        borderColor: '#334155',
        textStyle: { color: '#F1F5F9', fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: '#94A3B8', fontSize: 12 },
      },
      grid: { top: 34, left: 68, right: 16, bottom: 26 },
      xAxis: {
        type: 'category',
        data: pts.map((p) => p.date.slice(5)),
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94A3B8', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(148,163,184,0.12)' } },
        axisLabel: {
          color: '#94A3B8',
          fontSize: 11,
          fontFamily: 'IBM Plex Mono, monospace',
          formatter: (val: number) => formatPaiseCompact(val * 100),
        },
      },
      series: [
        {
          name: 'Money In',
          type: 'bar',
          data: pts.map((p) => Math.round(p.inflow_paise / 100)),
          itemStyle: { color: '#34D399', borderRadius: [4, 4, 0, 0] },
          barMaxWidth: 14,
        },
        {
          name: 'Money Out',
          type: 'bar',
          data: pts.map((p) => Math.round(p.outflow_paise / 100)),
          itemStyle: { color: '#FB7185', borderRadius: [4, 4, 0, 0] },
          barMaxWidth: 14,
        },
      ],
    };
  }, [cashflow]);

  const filteredInvoices = useMemo(() => {
    const list = invoices?.invoices ?? [];
    if (invoiceFilter === 'all') return list;
    return list.filter((i) => i.status === invoiceFilter);
  }, [invoices, invoiceFilter]);

  return (
    <div className="space-y-6">
      {/* Business KPI Strip */}
      <section aria-label="Business summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="fn-panel fn-glow-accent rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-sky-400 font-medium">Studio Operating Account</p>
          <p className="text-3xl font-mono tabular-nums font-semibold text-slate-50">
            {formatPaise(businessAccount?.balance_paise ?? 0)}
          </p>
          <p className="text-xs text-slate-400 font-mono">acc_business_01 · Verma Craft Studio</p>
        </div>

        <div className="fn-panel rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-emerald-400 font-medium inline-flex items-center gap-1">
            <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
            14-Day Money In
          </p>
          <p className="text-3xl font-mono tabular-nums font-semibold text-emerald-300">
            {formatPaise(cashflow?.total_inflow_paise ?? 0, false)}
          </p>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            Settled sales: {formatPaise(sales?.settled_paise ?? 0, false)}
          </p>
        </div>

        <div className="fn-panel rounded-xl p-5 space-y-1.5">
          <p className="text-xs text-rose-400 font-medium inline-flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            14-Day Money Out
          </p>
          <p className="text-3xl font-mono tabular-nums font-semibold text-rose-300">
            {formatPaise(cashflow?.total_outflow_paise ?? 0, false)}
          </p>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            Net Cash Flow: {formatPaise(cashflow?.net_cashflow_paise ?? 0, false)}
          </p>
        </div>

        <div
          className={`fn-panel rounded-xl p-5 space-y-1.5 ${
            forecast?.shortage_date ? 'fn-glow-anomaly' : ''
          }`}
          data-testid="shortage-date-card"
        >
          <p
            className={`text-xs font-medium inline-flex items-center gap-1 ${
              forecast?.shortage_date ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {forecast?.shortage_date ? (
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {forecast?.shortage_date ? 'Projected p10 Shortage Date' : 'Projected Runway Status'}
          </p>
          <p
            className={`text-3xl font-mono tabular-nums font-semibold ${
              forecast?.shortage_date ? 'text-rose-300' : 'text-emerald-300'
            }`}
          >
            {forecast?.shortage_date ?? 'No Shortage'}
          </p>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            Min p10: {formatPaise(forecast?.minimum_p10_paise ?? 0, false)}
          </p>
        </div>
      </section>

      {/* Forecast Confidence Bands + Interactive Scenario Sliders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <PanelFrame
          title="Cash-Flow Forecast & Confidence Bands (p10 / p50 / p90)"
          subtitle="Stress-test operating liquidity with income, expense, and invoice delay scenarios"
          className="xl:col-span-8"
          glow={forecast?.shortage_date ? 'anomaly' : 'none'}
          loading={loading && !forecast}
          empty={!forecast || forecast.series.length === 0}
          error={error}
          onRetry={() => void refreshAllData()}
          action={
            <div className="flex items-center gap-1 bg-[#0B1120] p-1 rounded-lg border border-slate-800">
              {[15, 30, 60].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => updateSlider('days', d)}
                  className={`px-2.5 py-1 text-xs rounded-md font-mono cursor-pointer ${
                    scenario.days === d
                      ? 'bg-sky-500/20 text-sky-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          }
        >
          <EChartsView
            option={forecastOption}
            height={320}
            ariaLabel="Cash-flow forecast chart with p10, p50, and p90 confidence bands"
            testId="business-forecast-chart"
          />
        </PanelFrame>

        <PanelFrame
          title="Scenario Simulator"
          subtitle="POST /forecast/scenario — live stress adjustments"
          className="xl:col-span-4"
          action={
            <button
              type="button"
              onClick={resetScenario}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-300 bg-slate-800 border border-slate-700 hover:border-sky-400/50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          }
        >
          <div className="space-y-6">
            {/* Income % slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="slider-income-pct" className="text-slate-200 font-medium">
                  Income Change
                </label>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    scenario.income_change_pct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {scenario.income_change_pct > 0 ? '+' : ''}
                  {scenario.income_change_pct}%
                </span>
              </div>
              <input
                id="slider-income-pct"
                type="range"
                min={-40}
                max={40}
                step={5}
                value={scenario.income_change_pct}
                onChange={(e) => updateSlider('income_change_pct', Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
              <div className="flex justify-between text-xs font-mono text-slate-500">
                <span>-40%</span>
                <span>0%</span>
                <span>+40%</span>
              </div>
            </div>

            {/* Expense % slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="slider-expense-pct" className="text-slate-200 font-medium">
                  Expense Change
                </label>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    scenario.expense_change_pct <= 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {scenario.expense_change_pct > 0 ? '+' : ''}
                  {scenario.expense_change_pct}%
                </span>
              </div>
              <input
                id="slider-expense-pct"
                type="range"
                min={-30}
                max={40}
                step={5}
                value={scenario.expense_change_pct}
                onChange={(e) => updateSlider('expense_change_pct', Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
              <div className="flex justify-between text-xs font-mono text-slate-500">
                <span>-30%</span>
                <span>0%</span>
                <span>+40%</span>
              </div>
            </div>

            {/* Invoice delay days slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="slider-invoice-delay" className="text-slate-200 font-medium">
                  Invoice Delay
                </label>
                <span className="font-mono tabular-nums font-semibold text-amber-300">
                  +{scenario.invoice_delay_days} days
                </span>
              </div>
              <input
                id="slider-invoice-delay"
                type="range"
                min={0}
                max={30}
                step={1}
                value={scenario.invoice_delay_days}
                onChange={(e) => updateSlider('invoice_delay_days', Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
              <div className="flex justify-between text-xs font-mono text-slate-500">
                <span>On time</span>
                <span>+15d</span>
                <span>+30d</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/80 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Overdue Receivables</span>
                <span className="font-mono tabular-nums font-semibold text-rose-400">
                  {formatPaise(invoices?.overdue_total_paise ?? 0, false)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Pending Receivables</span>
                <span className="font-mono tabular-nums text-amber-300">
                  {formatPaise(invoices?.pending_total_paise ?? 0, false)}
                </span>
              </div>
              <p className="text-slate-400 leading-relaxed pt-1">
                Tip: Slide Expense Change to +20% and Invoice Delay to +12 days to trigger a p10
                shortage warning, then pay an overdue invoice below to watch liquidity recover.
              </p>
            </div>
          </div>
        </PanelFrame>
      </div>

      {/* Invoices + Cash-Flow Daily Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <PanelFrame
          title="Invoices & Receivables Aging"
          subtitle="Mark Paid posts an authoritative credit via POST /business/invoices/{id}/pay"
          className="xl:col-span-7"
          loading={loading && !invoices}
          empty={filteredInvoices.length === 0}
          emptyTitle="No invoices in this filter"
          error={error}
          onRetry={() => void refreshAllData()}
          action={
            <div className="flex items-center gap-1 bg-[#0B1120] p-1 rounded-lg border border-slate-800">
              {(['all', 'overdue', 'pending', 'paid'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setInvoiceFilter(tab)}
                  className={`px-2.5 py-1 text-xs rounded-md capitalize cursor-pointer ${
                    invoiceFilter === tab
                      ? 'bg-sky-500/20 text-sky-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          }
        >
          <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full text-left border-collapse" data-testid="invoices-table">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="pb-2.5 pr-4 font-medium">Invoice &amp; Customer</th>
                  <th className="pb-2.5 pr-4 font-medium">Due / Aging</th>
                  <th className="pb-2.5 pr-4 text-right font-medium">Amount</th>
                  <th className="pb-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.invoice_id} className="hover:bg-slate-800/35">
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-100">{inv.customer_name}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        <span className="font-mono text-slate-300">{inv.invoice_id}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{inv.description}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap text-xs">
                      <div className="font-mono text-slate-300">{inv.due_date}</div>
                      <div className="mt-0.5">
                        {inv.status === 'overdue' && (
                          <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                            Overdue {inv.days_overdue}d
                          </span>
                        )}
                        {inv.status === 'pending' && (
                          <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            Pending
                          </span>
                        )}
                        {inv.status === 'paid' && (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Paid
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                      {formatPaise(inv.amount_paise)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      {inv.status !== 'paid' ? (
                        <button
                          type="button"
                          disabled={payingInvoiceId === inv.invoice_id}
                          onClick={() => void handlePayInvoice(inv.invoice_id)}
                          aria-label={`Mark invoice ${inv.invoice_id} paid`}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/40 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer"
                        >
                          {payingInvoiceId === inv.invoice_id ? 'Posting...' : 'Mark Paid'}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 font-mono">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PanelFrame>

        <PanelFrame
          title="14-Day Cash Flow (In vs Out)"
          subtitle="Daily studio inflows and operating outflows"
          className="xl:col-span-5"
          loading={loading && !cashflow}
          empty={!cashflow || cashflow.series.length === 0}
          error={error}
          onRetry={() => void refreshAllData()}
        >
          <EChartsView
            option={cashflowOption}
            height={280}
            ariaLabel="14-day business cashflow bar chart comparing inflows and outflows"
          />
        </PanelFrame>
      </div>

      {/* Inventory & Stock Expenses */}
      <PanelFrame
        title="Studio Inventory & Stock Expenses"
        subtitle="Raw materials, glazes, kiln elements, and reorder thresholds"
        loading={loading && !inventory}
        empty={!inventory || inventory.items.length === 0}
        error={error}
        onRetry={() => void refreshAllData()}
        action={
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <span className="text-slate-300">
              Stock Value: {formatPaise(inventory?.total_stock_value_paise ?? 0, false)}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-amber-400 font-semibold">
              {inventory?.low_stock_count ?? 0} low stock
            </span>
          </div>
        }
      >
        <div className="overflow-x-auto -mx-5 px-5">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="pb-2.5 pr-4 font-medium">SKU &amp; Material</th>
                <th className="pb-2.5 pr-4 font-medium">Category</th>
                <th className="pb-2.5 pr-4 text-right font-medium">Qty / Reorder</th>
                <th className="pb-2.5 pr-4 text-right font-medium">Unit Cost</th>
                <th className="pb-2.5 pr-4 text-right font-medium">Stock Value</th>
                <th className="pb-2.5 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {(inventory?.items ?? []).map((item) => (
                <tr key={item.sku} className="hover:bg-slate-800/35">
                  <td className="py-3 pr-4">
                    <div className="font-medium text-slate-100">{item.name}</div>
                    <div className="text-xs font-mono text-slate-400">{item.sku}</div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-300">{item.category}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-200">
                    {item.qty_on_hand} / <span className="text-slate-500">{item.reorder_level}</span>
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-300">
                    {formatPaise(item.unit_cost_paise)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums font-semibold text-slate-100">
                    {formatPaise(item.stock_value_paise, false)}
                  </td>
                  <td className="py-3 text-right whitespace-nowrap text-xs">
                    {item.status === 'critical' && (
                      <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                        <Package className="w-3.5 h-3.5" aria-hidden="true" />
                        Critical Low
                      </span>
                    )}
                    {item.status === 'low_stock' && (
                      <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                        <Package className="w-3.5 h-3.5" aria-hidden="true" />
                        Reorder Soon
                      </span>
                    )}
                    {item.status === 'healthy' && (
                      <span className="text-emerald-400 font-medium">Healthy</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PanelFrame>
    </div>
  );
}

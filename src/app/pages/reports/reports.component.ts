import { Component, computed, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NgApexchartsModule,
  ApexAxisChartSeries,
  ApexChart,
  ApexDataLabels,
  ApexGrid,
  ApexLegend,
  ApexPlotOptions,
  ApexTooltip,
  ApexXAxis,
  ApexYAxis,
} from 'ng-apexcharts';
import { AnalyticsService, OrderStatus } from '../../data/analytics.service';

const STATUS_COLORS: Record<OrderStatus, string> = {
  Paid: 'bg-emerald-500',
  Pending: 'bg-amber-500',
  Refunded: 'bg-rose-500',
};

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CurrencyPipe, NgApexchartsModule],
  template: `
    <div class="mx-auto max-w-7xl space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-semibold text-slate-900">Financial report</h1>
          <p class="text-sm text-slate-500">Overall revenue, refunds and payment status across all orders.</p>
        </div>
        <span class="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
          All time
        </span>
      </div>

      @if (financials(); as f) {
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div class="rounded-2xl bg-brand p-5 shadow-sm">
            <p class="text-xs font-medium uppercase tracking-wide text-white/70">Net revenue</p>
            <p class="mt-2 text-2xl font-semibold text-white">
              {{ f.totals.netRevenue | currency: 'USD' : 'symbol' : '1.0-0' }}
            </p>
            <p class="mt-1 text-xs text-white/70">
              {{ f.totals.grossRevenue | currency: 'USD' : 'symbol' : '1.0-0' }} paid −
              {{ f.totals.refundedRevenue | currency: 'USD' : 'symbol' : '1.0-0' }} refunded
            </p>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Gross revenue</p>
            <p class="mt-2 text-2xl font-semibold text-slate-900">
              {{ f.totals.grossRevenue | currency: 'USD' : 'symbol' : '1.0-0' }}
            </p>
            <p class="mt-1 text-xs text-slate-500">{{ f.totals.paidOrders }} paid orders of {{ f.totals.orders }}</p>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Outstanding</p>
            <p class="mt-2 text-2xl font-semibold text-slate-900">
              {{ f.totals.pendingRevenue | currency: 'USD' : 'symbol' : '1.0-0' }}
            </p>
            <p class="mt-1 text-xs text-slate-500">{{ countFor('Pending') }} orders awaiting payment</p>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Average order value</p>
            <p class="mt-2 text-2xl font-semibold text-slate-900">
              {{ f.totals.avgOrderValue | currency: 'USD' : 'symbol' : '1.0-0' }}
            </p>
            <p class="mt-1 text-xs text-slate-500">{{ f.totals.customers }} customers</p>
          </div>
        </div>

        <div class="grid gap-6 lg:grid-cols-3">
          <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div class="mb-4">
              <h2 class="text-sm font-semibold text-slate-900">Revenue and refunds</h2>
              <p class="text-xs text-slate-500">Collected revenue against refunded amounts by month</p>
            </div>
            <apx-chart
              [series]="revenueSeries()"
              [chart]="chart"
              [xaxis]="xaxis()"
              [yaxis]="yaxis"
              [colors]="colors"
              [plotOptions]="plotOptions"
              [dataLabels]="dataLabels"
              [grid]="grid"
              [legend]="legend"
              [tooltip]="tooltip"
            />
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div class="mb-4">
              <h2 class="text-sm font-semibold text-slate-900">Payment status</h2>
              <p class="text-xs text-slate-500">Share of order value by status</p>
            </div>
            <div class="space-y-5">
              @for (row of statusRows(); track row.status) {
                <div>
                  <div class="flex items-baseline justify-between text-sm">
                    <span class="font-medium text-slate-900">{{ row.status }}</span>
                    <span class="text-slate-600">{{ row.amount | currency: 'USD' : 'symbol' : '1.0-0' }}</span>
                  </div>
                  <div class="mt-2 h-1.5 rounded-full bg-slate-50">
                    <div class="h-1.5 rounded-full" [class]="row.color" [style.width.%]="row.share"></div>
                  </div>
                  <p class="mt-1 text-xs text-slate-500">{{ row.count }} orders · {{ row.share }}% of value</p>
                </div>
              }
            </div>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div class="mb-4">
            <h2 class="text-sm font-semibold text-slate-900">Revenue by category</h2>
            <p class="text-xs text-slate-500">Net of refunds, share of total revenue</p>
          </div>
          <div class="space-y-4">
            @for (row of categoryRows(); track row.category) {
              <div class="grid grid-cols-12 items-center gap-4 text-sm">
                <span class="col-span-4 font-medium text-slate-900 sm:col-span-3">{{ row.category }}</span>
                <div class="col-span-8 sm:col-span-6">
                  <div class="h-2 rounded-full bg-slate-50">
                    <div class="h-2 rounded-full bg-brand" [style.width.%]="row.share"></div>
                  </div>
                </div>
                <span class="col-span-6 text-xs text-slate-500 sm:col-span-1">{{ row.orders }} orders</span>
                <span class="col-span-6 text-right font-medium text-slate-900 sm:col-span-2">
                  {{ row.revenue | currency: 'USD' : 'symbol' : '1.0-0' }}
                  <span class="ml-1 text-xs font-normal text-slate-400">{{ row.share }}%</span>
                </span>
              </div>
            } @empty {
              <p class="text-sm text-slate-400">No revenue recorded yet.</p>
            }
          </div>
        </div>
      } @else {
        <div class="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400 shadow-sm">
          Loading financial report…
        </div>
      }
    </div>
  `,
})
export class ReportsComponent {
  private readonly api = inject(AnalyticsService);

  readonly financials = toSignal(this.api.getFinancials(), { initialValue: null });

  readonly chart: ApexChart = { type: 'bar', height: 300, toolbar: { show: false }, fontFamily: 'inherit' };
  readonly plotOptions: ApexPlotOptions = { bar: { columnWidth: '50%', borderRadius: 4 } };
  readonly dataLabels: ApexDataLabels = { enabled: false };
  readonly grid: ApexGrid = { borderColor: '#e2e8f0', strokeDashArray: 4 };
  readonly legend: ApexLegend = { position: 'top', horizontalAlign: 'right' };
  readonly tooltip: ApexTooltip = {
    shared: true,
    intersect: false,
    y: { formatter: (v: number) => '$' + v.toLocaleString() },
  };
  readonly yaxis: ApexYAxis = {
    labels: { formatter: (v: number) => (v >= 1000 ? '$' + Math.round(v / 1000) + 'k' : '$' + v) },
  };
  readonly colors = ['#4f46e5', '#f43f5e'];

  readonly xaxis = computed<ApexXAxis>(() => ({
    categories: (this.financials()?.monthly ?? []).map((m) => {
      const [year, month] = m.month.split('-').map(Number);
      return new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'short', year: 'numeric' });
    }),
    axisBorder: { show: false },
    axisTicks: { show: false },
  }));

  readonly revenueSeries = computed<ApexAxisChartSeries>(() => {
    const months = this.financials()?.monthly ?? [];
    return [
      { name: 'Revenue', type: 'bar', data: months.map((m) => m.revenue) },
      { name: 'Refunds', type: 'bar', data: months.map((m) => m.refunds) },
    ];
  });

  readonly statusRows = computed(() => {
    const rows = this.financials()?.byStatus ?? [];
    const total = rows.reduce((sum, r) => sum + r.amount, 0) || 1;
    return rows.map((r) => ({
      ...r,
      share: Math.round((r.amount / total) * 100),
      color: STATUS_COLORS[r.status] ?? 'bg-slate-400',
    }));
  });

  readonly categoryRows = computed(() => {
    const rows = this.financials()?.byCategory ?? [];
    const total = rows.reduce((sum, r) => sum + r.revenue, 0) || 1;
    return rows.map((r) => ({ ...r, share: Math.round((r.revenue / total) * 100) }));
  });

  countFor(status: OrderStatus): number {
    return this.financials()?.byStatus.find((s) => s.status === status)?.count ?? 0;
  }
}

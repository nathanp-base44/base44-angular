import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { AnalyticsService, Order } from '../../data/analytics.service';

interface CustomerSummary {
  name: string;
  orders: number;
  totalSpent: number;
  lastOrder: string;
}

function summarize(orders: Order[]): CustomerSummary[] {
  const byName = new Map<string, CustomerSummary>();
  for (const o of orders) {
    const c = byName.get(o.customer) ?? { name: o.customer, orders: 0, totalSpent: 0, lastOrder: o.date };
    c.orders++;
    if (o.status !== 'Refunded') c.totalSpent += o.amount;
    if (o.date > c.lastOrder) c.lastOrder = o.date;
    byName.set(o.customer, c);
  }
  return [...byName.values()].sort((a, b) => b.totalSpent - a.totalSpent);
}

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <div class="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 class="text-xl font-semibold text-slate-900">Customers</h1>
        <p class="mt-1 text-sm text-slate-600">Customers from your order history.</p>
      </div>
      <div class="rounded-2xl border border-slate-200 bg-white shadow-sm">
        @if (loading()) {
          <p class="p-5 text-sm text-slate-600" role="status">Loading customers…</p>
        } @else if (error()) {
          <p class="p-5 text-sm text-rose-700" role="alert">Unable to load customers. Please reload to try again.</p>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" class="px-5 py-3 font-medium">Customer</th>
                  <th scope="col" class="px-5 py-3 text-right font-medium">Orders</th>
                  <th scope="col" class="px-5 py-3 text-right font-medium">Total spent</th>
                  <th scope="col" class="px-5 py-3 text-right font-medium">Last order</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (customer of customers(); track customer.name) {
                  <tr class="hover:bg-slate-50">
                    <td class="px-5 py-3 font-medium text-slate-900">{{ customer.name }}</td>
                    <td class="px-5 py-3 text-right text-slate-700">{{ customer.orders }}</td>
                    <td class="px-5 py-3 text-right text-slate-700">{{ customer.totalSpent | currency: 'USD' : 'symbol' : '1.0-0' }}</td>
                    <td class="px-5 py-3 text-right text-slate-700">{{ customer.lastOrder }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="px-5 py-10 text-center text-slate-600">No customers in your order history yet.</td></tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>
  `,
})
export class CustomersComponent {
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly customers = computed(() => summarize(this.orders()));

  private readonly orders = signal<Order[]>([]);

  constructor() {
    inject(AnalyticsService).getOrders().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }
}

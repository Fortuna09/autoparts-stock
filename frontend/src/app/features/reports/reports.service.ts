import { httpResource } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { API_URL, type Period } from '../../core/api/api.models';
import type { CommissionReport, SalesReport, StockReport } from './report.models';

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly baseUrl = `${API_URL}/reports`;

  salesReportResource(period: () => Period) {
    return httpResource<SalesReport>(() => ({ url: `${this.baseUrl}/sales`, params: { ...period() } }));
  }

  commissionReportResource(period: () => Period) {
    return httpResource<CommissionReport>(() => ({ url: `${this.baseUrl}/commissions`, params: { ...period() } }));
  }

  stockReportResource() {
    return httpResource<StockReport>(() => `${this.baseUrl}/stock`);
  }
}

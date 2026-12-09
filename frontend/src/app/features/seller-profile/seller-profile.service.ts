import { httpResource } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { API_URL } from '@core/api/api.models';
import type { SellerPerformance } from './seller-profile.models';

/** Dados do painel do vendedor logado. Contato e foto ficam no EmployeesService (/employees/me). */
@Injectable({ providedIn: 'root' })
export class SellerProfileService {
  performanceResource() {
    return httpResource<SellerPerformance>(() => `${API_URL}/reports/me/performance`);
  }
}

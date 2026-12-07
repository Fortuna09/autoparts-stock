import type { Period } from '../../core/api/api.models';

export interface SalesTotals {
  salesCount: number;
  cancelledCount: number;
  revenueCents: number;
  commissionCents: number;
  itemsSold: number;
  averageTicketCents: number;
}

export interface DailySales {
  date: string;
  salesCount: number;
  revenueCents: number;
}

export interface TopProduct {
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  revenueCents: number;
}

export interface SalesReport {
  period: Period;
  totals: SalesTotals;
  daily: DailySales[];
  topProducts: TopProduct[];
}

export interface EmployeeCommission {
  employeeId: string;
  employeeName: string;
  currentCommissionRate: number;
  active: boolean;
  salesCount: number;
  revenueCents: number;
  commissionCents: number;
  averageTicketCents: number;
  /** Participação no faturamento do período, de 0 a 1. */
  shareOfRevenue: number;
}

export interface CommissionReport {
  period: Period;
  employees: EmployeeCommission[];
  totals: { salesCount: number; revenueCents: number; commissionCents: number };
}

export interface LowStockProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  stockQuantity: number;
  minStock: number;
}

export interface StockReport {
  totals: {
    totalProducts: number;
    totalUnits: number;
    inventoryCostCents: number;
    inventoryValueCents: number;
    lowStockCount: number;
    potentialProfitCents: number;
  };
  lowStock: LowStockProduct[];
}

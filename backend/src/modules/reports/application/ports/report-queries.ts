/** Período fechado [from, to] em datas locais YYYY-MM-DD. */
export interface Period {
  from: string;
  to: string;
}

export interface SalesTotals {
  salesCount: number;
  cancelledCount: number;
  revenueCents: number;
  commissionCents: number;
  itemsSold: number;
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

export interface EmployeeCommission {
  employeeId: string;
  employeeName: string;
  currentCommissionRate: number;
  active: boolean;
  salesCount: number;
  revenueCents: number;
  commissionCents: number;
}

export interface LowStockProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  stockQuantity: number;
  minStock: number;
}

export interface StockTotals {
  totalProducts: number;
  totalUnits: number;
  inventoryCostCents: number;
  inventoryValueCents: number;
  lowStockCount: number;
}

/** Um mês do desempenho de um vendedor (vendas concluídas no balcão). */
export interface SellerMonth {
  /** YYYY-MM */
  month: string;
  /** null = o admin não definiu meta para o mês. */
  targetCents: number | null;
  salesCount: number;
  revenueCents: number;
  commissionCents: number;
}

/**
 * Lado de LEITURA (CQRS "lite"): consultas agregadas que não passam por entidades de domínio.
 * Relatórios não têm regra de negócio para proteger — só precisam ser rápidos e corretos.
 */
export interface ReportQueries {
  salesTotals(period: Period): Promise<SalesTotals>;
  dailySales(period: Period): Promise<DailySales[]>;
  topProducts(period: Period, limit: number): Promise<TopProduct[]>;
  commissionByEmployee(period: Period): Promise<EmployeeCommission[]>;
  stockTotals(): Promise<StockTotals>;
  lowStockProducts(limit: number): Promise<LowStockProduct[]>;
  /**
   * Últimos `months` meses (até `currentMonth`, YYYY-MM-01) do vendedor ligado ao login,
   * com a meta de cada mês. null quando o login não está ligado a um funcionário.
   */
  sellerMonthly(userId: string, currentMonth: string, months: number): Promise<SellerMonth[] | null>;
}

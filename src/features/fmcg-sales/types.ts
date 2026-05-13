export type FmcgSource = {
  mode: string;
  company: string;
  company_label: string;
  schema: string;
  connection_key: string;
  generated_at: string;
  date_from: string;
  date_to: string;
  phase: string;
};

export type FmcgKpis = Record<string, number | string>;

export type ChannelContribution = {
  channel: 'GT' | 'MT' | 'ECOMMERCE' | string;
  revenue: number;
  quantity: number;
  orders: number;
  share?: number;
};

export type RegionSales = {
  region: string;
  revenue: number;
  quantity: number;
  customers: number;
};

export type SkuSales = {
  sku: string;
  sku_name: string;
  category?: string;
  revenue: number;
  quantity: number;
};

export type TrendPoint = {
  period: string;
  year: number;
  month: number;
  revenue: number;
  quantity: number;
  orders: number;
};

export type GrowthPoint = {
  period: string;
  revenue: number;
  growth: number;
};

export type DistributorRow = {
  customer_code: string;
  customer_name: string;
  region: string;
  revenue: number;
  orders: number;
};

export type SalespersonRow = {
  salesperson: string;
  revenue: number;
  customers: number;
  orders: number;
};

export type PlatformRow = {
  platform: string;
  gmv: number;
  orders: number;
  sku_count: number;
};

export type WarehouseStock = {
  warehouse_code: string;
  warehouse_name: string;
  on_hand: number;
  committed: number;
  inventory_value: number;
  sku_count: number;
};

export type InventoryMovement = {
  sku: string;
  sku_name: string;
  out_qty: number;
  in_qty: number;
};

export type ExecutiveDashboard = {
  kpis: {
    total_revenue: number;
    mtd_sales: number;
    ytd_sales: number;
    yoy_growth: number;
    total_orders: number;
    active_customers: number;
    active_distributors: number;
    total_inventory_value: number;
  };
  channel_contribution: ChannelContribution[];
  top_regions: RegionSales[];
  top_skus: SkuSales[];
  revenue_trend: TrendPoint[];
  monthly_growth: GrowthPoint[];
  inventory_trend: Array<{ period: string; inventory_value: number }>;
};

export type GtDashboard = {
  kpis: {
    total_gt_revenue: number;
    productive_calls: number;
    strike_rate: number;
    avg_lines_per_bill: number;
    active_distributors: number;
  };
  distributor_ranking: DistributorRow[];
  salesman_performance: SalespersonRow[];
  region_performance: RegionSales[];
  sku_performance: SkuSales[];
};

export type MtDashboard = {
  kpis: {
    mt_revenue: number;
    fill_rate: number;
    return_percent: number;
    chain_count: number;
  };
  chain_performance: Array<{
    chain: string;
    revenue: number;
    orders: number;
    customers: number;
  }>;
  sku_performance: SkuSales[];
  region_performance: RegionSales[];
  sell_in_vs_sell_out: Array<{ label: string; value: number }>;
};

export type EcommerceDashboard = {
  kpis: {
    gmv: number;
    orders: number;
    net_revenue: number;
    return_percent: number;
    cancellation_percent: number;
    roas: number;
    conversion_rate: number;
  };
  platform_comparison: PlatformRow[];
  sku_performance: SkuSales[];
  trend: TrendPoint[];
};

export type InventoryDashboard = {
  kpis: {
    inventory_value: number;
    available_stock: number;
    committed_stock: number;
    ordered_stock: number;
    sku_count: number;
    warehouse_count: number;
    doh: number;
    stock_aging: number;
  };
  warehouse_stock: WarehouseStock[];
  fast_moving_skus: InventoryMovement[];
  slow_moving_skus: InventoryMovement[];
  dead_stock: InventoryMovement[];
};

export type ForecastDashboard = {
  method: string;
  confidence: string;
  next_month_sales: number;
  next_month_quantity: number;
  sku_demand: SkuSales[];
  region_demand: RegionSales[];
  trend_basis: TrendPoint[];
};

export type ArchitecturePayload = {
  data_flow: string[];
  schemas: string[];
  phase_1_scope: string[];
  future_scope: string[];
  api_modules: string[];
  caching: Record<string, unknown>;
  etl: Record<string, unknown>;
};

export type FmcgDashboard = {
  source: FmcgSource;
  executive: ExecutiveDashboard;
  gt: GtDashboard;
  mt: MtDashboard;
  ecommerce: EcommerceDashboard;
  inventory: InventoryDashboard;
  analytics: {
    region_wise_sales: RegionSales[];
    sku_wise_sales: SkuSales[];
    sales_trends: TrendPoint[];
    channel_mix_notes: string[];
  };
  forecast: ForecastDashboard;
  architecture: ArchitecturePayload;
  cache?: {
    hit: boolean;
    ttl_seconds: number;
  };
};


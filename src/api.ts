const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:8001";

type ApiCompany = {
  key: string;
  label: string;
  database: string;
  env_key: string;
};

type InventoryDashboard = {
  totals: {
    item_count: number;
    warehouse_count: number;
    stock_rows: number;
    on_hand: number;
    committed: number;
    ordered: number;
    inventory_value: number;
    low_stock_rows: number;
    out_of_stock_rows: number;
    negative_stock_rows: number;
    batch_count: number;
  };
  companies: Array<Record<string, unknown>>;
  warehouse_values: ApiWarehouse[];
};

type ApiSyncRun = {
  id: number;
  company: string | null;
  company_label: string | null;
  module: string;
  status: string;
  sections: string[];
  records_read: number;
  records_upserted: number;
  errors: string[];
  started_at: string | null;
  finished_at: string | null;
};

type ApiCacheSummary = {
  totals: {
    companies: number;
    items: number;
    warehouses: number;
    stock_rows_cached: number;
    stock_rows_expected: number;
    stock_cache_percent: number;
    batch_rows_cached: number;
    movement_rows_cached: number;
    valuation_rows_cached: number;
    aging_rows_cached: number;
    inventory_value: number;
  };
  companies: Array<{
    company: string;
    label: string;
    database: string;
    items: number;
    warehouses: number;
    stock_rows_cached: number;
    stock_rows_expected: number;
    stock_cache_percent: number;
    batch_rows_cached: number;
    movement_rows_cached: number;
    valuation_rows_cached: number;
    aging_rows_cached: number;
    inventory_value: number;
    on_hand: number;
    latest_item_sync: string | null;
    latest_warehouse_sync: string | null;
    latest_run: ApiSyncRun | null;
  }>;
  latest_run: ApiSyncRun | null;
};

type ApiItem = {
  item_code: string;
  item_name: string;
  item_group_code?: number;
  item_group_name?: string;
  default_warehouse?: string;
  on_hand: number;
  committed: number;
  ordered: number;
  available: number;
  projected_available: number;
  inventory_value: number;
  stock_status: string;
  avg_price?: number;
  min_stock?: number;
};

type ApiStockRow = {
  warehouse_code: string;
  warehouse_name?: string;
  item_code: string;
  item_name?: string;
  item_group_name?: string;
  on_hand: number;
  committed: number;
  ordered: number;
  available: number;
  projected_available: number;
  min_stock: number;
  max_stock: number;
  avg_price: number;
  inventory_value: number;
  stock_status: string;
  last_synced_at?: string | null;
};

type ApiBatchRow = {
  item_code: string;
  item_name?: string;
  system_number: number;
  batch_number: string;
  warehouse_code?: string;
  warehouse_name?: string;
  manufacturing_date?: string | null;
  expiry_date?: string | null;
  admission_date?: string | null;
  status?: string;
  batch_quantity: number;
  batch_balance: number;
  warehouse_quantity: number;
  committed_quantity: number;
  last_synced_at?: string | null;
};

type ApiWarehouse = {
  company?: string;
  company_label?: string;
  warehouse_code: string;
  warehouse_name: string;
  city?: string;
  state?: string;
  stock_rows?: number;
  sku_count?: number;
  on_hand?: number;
  committed?: number;
  ordered?: number;
  inventory_value?: number;
  low_stock_rows?: number;
  out_of_stock_rows?: number;
};

type ApiMovement = {
  movement_type: string;
  doc_entry: number;
  doc_num: number;
  doc_date: string;
  doc_status?: string;
  journal_trans_id?: number;
  comments?: string;
  line_num: number;
  item_code: string;
  item_name?: string;
  warehouse_code?: string;
  from_warehouse_code?: string;
  to_warehouse_code?: string;
  quantity_in: number;
  quantity_out: number;
  unit_price?: number;
  line_total?: number;
};

type ApiAgingRow = {
  item_code?: string;
  item_name?: string;
  warehouse_code?: string;
  warehouse_name?: string;
  on_hand?: number;
  aging_bucket: string;
  inventory_value: number;
  last_movement_date?: string | null;
  days_since_movement?: number | null;
  last_synced_at?: string | null;
};

type ApiValuationRow = {
  trans_seq: number;
  trans_type?: number | null;
  created_by?: number | null;
  base_ref?: string;
  doc_line_num?: number | null;
  doc_date?: string | null;
  create_date?: string | null;
  item_code: string;
  warehouse_code?: string;
  in_qty: number;
  out_qty: number;
  price: number;
  currency?: string;
  rate: number;
  open_stock: number;
  inventory_account?: string;
  cost_account?: string;
  cost_method?: string;
  message_id?: number | null;
  trans_num?: number | null;
  layer_id?: number | null;
  root_id?: number | null;
  last_synced_at?: string | null;
};

type Paginated<T> = {
  source?: string;
  page: number;
  page_size: number;
  total: number;
  page_count: number;
  totals?: Record<string, number>;
  results: T[];
};

type ItemFilters = {
  search?: string;
  warehouse?: string;
  stockStatus?: string;
  pageSize?: number;
};

type CacheTableFilters = {
  search?: string;
  warehouse?: string;
  stockStatus?: string;
  pageSize?: number;
};

async function getJson<T>(path: string, params?: Record<string, string | number | undefined>) {
  const url = new URL(`${API_BASE_URL}${path}`);

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url);
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.detail || payload.error || `Request failed with ${response.status}`);
  }

  return payload as T;
}

export const inventoryApi = {
  companies: () => getJson<{ results: ApiCompany[] }>("/api/sap/companies/"),
  cacheSummary: (company?: string) =>
    getJson<ApiCacheSummary>("/api/inventory/cache/summary/", { company }),
  syncRuns: () => getJson<{ results: ApiSyncRun[] }>("/api/sync/sap/inventory/runs/", { limit: 5 }),
  dashboard: (company: string) =>
    getJson<InventoryDashboard>("/api/inventory/dashboard/", { company, source: "cache" }),
  items: (company: string, filters: ItemFilters = {}) =>
    getJson<Paginated<ApiItem>>("/api/inventory/items/", {
      company,
      source: "cache",
      search: filters.search,
      warehouse: filters.warehouse,
      stock_status: filters.stockStatus,
      page_size: filters.pageSize ?? 12,
    }),
  itemDetail: (company: string, itemCode: string) =>
    getJson<{ item: ApiItem; source_reference: Record<string, string> }>(
      `/api/inventory/items/${encodeURIComponent(company)}/${encodeURIComponent(itemCode)}/`,
      { source: "cache" },
    ),
  itemWarehouses: (company: string, itemCode: string) =>
    getJson<{ results: ApiWarehouse[] }>(
      `/api/inventory/items/${encodeURIComponent(company)}/${encodeURIComponent(itemCode)}/warehouses/`,
      { source: "cache" },
    ),
  itemBatches: (company: string, itemCode: string) =>
    getJson<{ results: ApiBatchRow[] }>(
      `/api/inventory/items/${encodeURIComponent(company)}/${encodeURIComponent(itemCode)}/batches/`,
      { source: "cache" },
    ),
  itemMovements: (company: string, itemCode: string) =>
    getJson<Paginated<ApiMovement>>(
      `/api/inventory/items/${encodeURIComponent(company)}/${encodeURIComponent(itemCode)}/movements/`,
      {
        source: "cache",
        page_size: 8,
      },
    ),
  stock: (company: string, filters: CacheTableFilters = {}) =>
    getJson<Paginated<ApiStockRow>>("/api/inventory/stock/", {
      company,
      source: "cache",
      search: filters.search,
      warehouse: filters.warehouse,
      stock_status: filters.stockStatus,
      page_size: filters.pageSize ?? 14,
    }),
  batches: (company: string, filters: CacheTableFilters = {}) =>
    getJson<Paginated<ApiBatchRow>>("/api/inventory/batches/", {
      company,
      source: "cache",
      search: filters.search,
      warehouse: filters.warehouse,
      page_size: filters.pageSize ?? 14,
    }),
  movements: (company: string, itemCode?: string, warehouse?: string) =>
    getJson<Paginated<ApiMovement>>("/api/inventory/movements/", {
      company,
      source: "cache",
      item_code: itemCode,
      warehouse,
      page_size: 12,
    }),
  warehouses: (company: string) =>
    getJson<{ results: ApiWarehouse[] }>("/api/inventory/warehouses/", { company, source: "cache" }),
  valuation: (company: string, warehouse?: string) =>
    getJson<Paginated<ApiValuationRow>>("/api/inventory/valuation/", {
      company,
      source: "cache",
      warehouse,
      page_size: 14,
    }),
  aging: (company: string, warehouse?: string) =>
    getJson<Paginated<ApiAgingRow>>("/api/inventory/aging/", {
      company,
      source: "cache",
      warehouse,
      page_size: 120,
    }),
};

export type {
  ApiAgingRow,
  ApiBatchRow,
  ApiCacheSummary,
  ApiCompany,
  ApiItem,
  ApiMovement,
  ApiSyncRun,
  ApiStockRow,
  ApiValuationRow,
  ApiWarehouse,
  InventoryDashboard,
};

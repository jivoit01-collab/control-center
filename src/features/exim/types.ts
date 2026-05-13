export type EximDashboard = {
  connection_key: string;
  days: number;
  director: {
    stock: {
      stock_rows: number;
      total_qty_kg: number;
      total_qty_ltr: number;
      total_value: number;
      avg_rate_kg: number;
    };
    status_totals: Array<{
      status: string;
      rows: number;
      qty_kg: number;
      qty_ltr: number;
      value: number;
    }>;
    latest_sync: Array<Record<string, unknown>>;
  };
  daily_price: {
    summary: {
      rows: number;
      commodities: number;
      latest_date: string | null;
      avg_gst_kg: number;
    };
    latest: DailyPriceRow[];
    movement: Array<{
      commodity_name: string;
      latest_gst_kg: number;
      previous_gst_kg: number | null;
      latest_gst_ltr: number;
      latest_date: string | null;
      change_kg: number;
    }>;
  };
  jivo_rates: {
    summary: {
      rows: number;
      commodities: number;
      pack_types: number;
      latest_date: string | null;
      avg_rate: number;
    };
    latest: JivoRateRow[];
    top_rates: JivoRateRow[];
  };
  tank_monitoring: {
    summary: {
      tank_count: number;
      item_count: number;
      total_capacity: number;
      current_capacity: number;
      empty_capacity: number;
      utilisation_rate: number;
    };
    item_wise: Array<{
      item_code: string | null;
      item_name: string;
      color: string;
      tank_count: number;
      current_capacity: number;
      total_capacity: number;
    }>;
    tanks: Array<{
      tank_code: string;
      tank_type: string | null;
      item_code: string | null;
      item_name: string;
      tank_capacity: number;
      current_capacity: number;
      filled_percent: number;
    }>;
  };
  vehicle_report: {
    summary: Array<{
      status: string;
      vehicle_count: number;
      rows: number;
      quantity_kg: number;
      quantity_ltr: number;
    }>;
    rows: Array<{
      status: string;
      vehicle_number: string;
      transporter: string;
      item_code: string | null;
      item_name: string;
      vendor_code: string | null;
      vendor_name: string;
      quantity_kg: number;
      quantity_ltr: number;
      rate: number;
      eta: string | null;
      job_work: string | null;
    }>;
  };
  shortages: {
    summary: {
      rows: number;
      shortage_qty: number;
      allowed_shortage_qty: number;
      deducted_shortage_qty: number;
      deduction_amount: number;
    };
    top_rows: Array<{
      item_code: string | null;
      item_name: string | null;
      supplier: string | null;
      vehicle_number: string | null;
      transporter: string | null;
      load_qty: number;
      unload_qty: number;
      shortage_qty: number;
      deducted_shortage_qty: number;
      deduction_amount: number;
      created_at: string;
    }>;
  };
  contracts: {
    summary: {
      rows: number;
      contract_qty: number;
      contract_total: number;
      freight_amount: number;
      brokerage_amount: number;
      deduction_amount: number;
    };
    status_rows: Array<{
      status: string;
      rows: number;
      contract_qty: number;
      contract_total: number;
      load_qty: number;
      unload_qty: number;
      deduction_amount: number;
    }>;
  };
  licenses: {
    advance: LicenseSummary;
    dfia: LicenseSummary & {
      to_be_imported: number;
      nearest_import_validity: string | null;
    };
  };
};

export type DailyPriceRow = {
  commodity_name: string;
  factory_price: number;
  packing_cost_kg: number;
  with_gst_kg: number;
  with_gst_ltr: number;
  date: string;
};

export type JivoRateRow = {
  pack_type: string | null;
  commodity: string | null;
  rate: number;
  date: string;
};

export type InTankItem = {
  item_code: string;
  item_name: string;
};

export type ItemWiseAverage = {
  item_code: string;
  tank_total_capacity: number;
  tank_total_capacity_kg: number;
  quantity_matched: number;
  quantity_matched_kg: number;
  quantity_unmatched: number;
  'average_rate(IN_TANK)': number;
  'adjusted_average(STO)': number;
  'average_rate_kg(IN_TANK)': number;
  'adjusted_average_kg(STO)': number;
  breakdown: Array<{
    stock_id: number;
    created_at: string;
    party: string;
    vehicle: string;
    transporter: string;
    rate_in_litres: number;
    rate_in_kg: number;
    batch_quantity: number;
    batch_quantity_kg: number;
    quantity_consumed: number;
    quantity_consumed_kg: number;
    batch_total: number;
    batch_total_kg: number;
  }>;
  warning: string | null;
};

export type LicenseSummary = {
  rows: number;
  open_rows: number;
  total_import: number;
  total_export: number;
  to_be_exported: number;
  balance: number;
  nearest_export_validity: string | null;
};

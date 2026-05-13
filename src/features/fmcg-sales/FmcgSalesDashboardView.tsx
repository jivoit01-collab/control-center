import { useEffect, useState, type ElementType, type ReactNode } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CalendarDays,
  DatabaseZap,
  Download,
  Filter,
  Globe2,
  LineChart as LineChartIcon,
  PackageCheck,
  RefreshCw,
  ShoppingCart,
  Store,
  TrendingUp,
  Users,
  Warehouse,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Button } from '../../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { fmcgSalesApi, type FmcgCompany, type FmcgDashboardFilters } from './api';
import type {
  ChannelContribution,
  FmcgDashboard,
  ForecastDashboard,
  GtDashboard,
  InventoryDashboard,
  MtDashboard,
  EcommerceDashboard,
  RegionSales,
  SkuSales,
  TrendPoint,
} from './types';

type FmcgTab = 'executive' | 'gt' | 'mt' | 'ecommerce' | 'inventory' | 'analytics' | 'forecast';

const tabs: Array<{ key: FmcgTab; label: string; icon: ElementType }> = [
  { key: 'executive', label: 'Executive', icon: BarChart3 },
  { key: 'gt', label: 'GT', icon: Store },
  { key: 'mt', label: 'MT', icon: PackageCheck },
  { key: 'ecommerce', label: 'Ecommerce', icon: Globe2 },
  { key: 'inventory', label: 'Inventory', icon: Warehouse },
  { key: 'analytics', label: 'Analytics', icon: LineChartIcon },
  { key: 'forecast', label: 'Forecast', icon: TrendingUp },
];

const channelColors: Record<string, string> = {
  GT: '#047857',
  MT: '#d6a93a',
  ECOMMERCE: '#0f172a',
};

const tooltipStyle = {
  border: '1px solid #e2e8f0',
  borderRadius: 8,
  boxShadow: '0 12px 32px rgba(15, 23, 42, 0.12)',
};

export function FmcgSalesDashboardView() {
  const [activeTab, setActiveTab] = useState<FmcgTab>('executive');
  const [filters, setFilters] = useState<FmcgDashboardFilters>(() => defaultFilters());
  const [appliedFilters, setAppliedFilters] = useState<FmcgDashboardFilters>(() => defaultFilters());
  const [dashboard, setDashboard] = useState<FmcgDashboard | null>(null);
  const [companies, setCompanies] = useState<FmcgCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [companiesLoading, setCompaniesLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setCompaniesLoading(true);

    fmcgSalesApi
      .companies()
      .then((payload) => {
        if (!active) return;
        setCompanies(payload.results);
        if (!filters.company && payload.results.length > 0) {
          const firstCompany = payload.results[0].key;
          setFilters((current) => ({ ...current, company: firstCompany }));
          setAppliedFilters((current) => ({ ...current, company: firstCompany }));
        }
      })
      .catch(() => {
        if (active) setCompanies([]);
      })
      .finally(() => {
        if (active) setCompaniesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fmcgSalesApi
      .dashboard(appliedFilters)
      .then((payload) => {
        if (active) setDashboard(payload);
      })
      .catch((apiError) => {
        if (active) {
          setError(apiError instanceof Error ? apiError.message : 'Unable to load FMCG sales dashboard');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [appliedFilters]);

  const channelOptions = dashboard?.executive.channel_contribution.map((row) => row.channel) ?? [
    'GT',
    'MT',
    'ECOMMERCE',
  ];
  const regionOptions = dashboard?.executive.top_regions.map((row) => row.region) ?? [];
  const skuOptions = dashboard?.executive.top_skus.map((row) => row.sku) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border bg-emerald-50 text-emerald-700">
            <ShoppingCart className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-emerald-700">FMCG Sales</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">Executive sales management dashboard</h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Live SAP B1 HANA analytics for GT, MT, ecommerce, inventory movement, SKU performance, and forecasting.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => exportDashboardCsv(dashboard)} disabled={!dashboard}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      <Card className="border-emerald-100 bg-emerald-50/30">
        <CardContent className="grid gap-3 p-4 md:grid-cols-[minmax(220px,1.2fr)_170px_170px_150px_1fr_1fr_auto_auto]">
          <Select
            value={filters.company ?? ''}
            onChange={(event) => {
              const company = event.target.value || undefined;
              setFilters((current) => ({
                ...current,
                company,
                channel: undefined,
                region: undefined,
                sku: undefined,
              }));
            }}
            aria-label="Database"
            disabled={companiesLoading}
          >
            <option value="">{companiesLoading ? 'Loading databases...' : 'Select database'}</option>
            {companies.map((company) => (
              <option key={company.key} value={company.key}>
                {company.label || company.database}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            value={filters.date_from}
            onChange={(event) => setFilters((current) => ({ ...current, date_from: event.target.value }))}
            aria-label="Date from"
          />
          <Input
            type="date"
            value={filters.date_to}
            onChange={(event) => setFilters((current) => ({ ...current, date_to: event.target.value }))}
            aria-label="Date to"
          />
          <Select
            value={filters.channel ?? ''}
            onChange={(event) => setFilters((current) => ({ ...current, channel: event.target.value || undefined }))}
            aria-label="Channel"
          >
            <option value="">All channels</option>
            {channelOptions.map((channel) => (
              <option key={channel} value={channel}>{channel}</option>
            ))}
          </Select>
          <Select
            value={filters.region ?? ''}
            onChange={(event) => setFilters((current) => ({ ...current, region: event.target.value || undefined }))}
            aria-label="Region"
          >
            <option value="">All regions</option>
            {regionOptions.map((region) => (
              <option key={region} value={region}>{region}</option>
            ))}
          </Select>
          <Select
            value={filters.sku ?? ''}
            onChange={(event) => setFilters((current) => ({ ...current, sku: event.target.value || undefined }))}
            aria-label="SKU"
          >
            <option value="">All SKUs</option>
            {skuOptions.map((sku) => (
              <option key={sku} value={sku}>{sku}</option>
            ))}
          </Select>
          <Button onClick={() => setAppliedFilters(filters)} disabled={loading}>
            <Filter className="h-4 w-4" />
            Apply
          </Button>
          <Button variant="outline" onClick={() => setAppliedFilters((current) => ({ ...current }))} disabled={loading}>
            <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          </Button>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </CardContent>
        </Card>
      )}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <FmcgMetric title="Total revenue" value={money(dashboard?.executive.kpis.total_revenue)} meta="Selected period" icon={TrendingUp} />
        <FmcgMetric title="MTD sales" value={money(dashboard?.executive.kpis.mtd_sales)} meta="Current month to date" icon={CalendarDays} />
        <FmcgMetric title="Active customers" value={count(dashboard?.executive.kpis.active_customers)} meta={`${count(dashboard?.executive.kpis.active_distributors)} distributors`} icon={Users} />
        <FmcgMetric title="Database" value={dashboard?.source.company_label ?? '...'} meta={dashboard?.source.schema ?? 'Selected SAP company'} icon={DatabaseZap} />
      </section>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as FmcgTab)}>
        <TabsList className="flex h-auto flex-wrap justify-start bg-emerald-50 text-emerald-900">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <TabsTrigger key={tab.key} value={tab.key} className="gap-2 data-[state=active]:bg-white">
                <Icon className="h-4 w-4" />
                {tab.label}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="executive">
          <ExecutiveTab dashboard={dashboard} loading={loading} />
        </TabsContent>
        <TabsContent value="gt">
          <GtTab dashboard={dashboard?.gt ?? null} loading={loading} />
        </TabsContent>
        <TabsContent value="mt">
          <MtTab dashboard={dashboard?.mt ?? null} loading={loading} />
        </TabsContent>
        <TabsContent value="ecommerce">
          <EcommerceTab dashboard={dashboard?.ecommerce ?? null} loading={loading} />
        </TabsContent>
        <TabsContent value="inventory">
          <InventoryTab dashboard={dashboard?.inventory ?? null} loading={loading} />
        </TabsContent>
        <TabsContent value="analytics">
          <AnalyticsTab dashboard={dashboard} loading={loading} />
        </TabsContent>
        <TabsContent value="forecast">
          <ForecastTab dashboard={dashboard?.forecast ?? null} loading={loading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ExecutiveTab({ dashboard, loading }: { dashboard: FmcgDashboard | null; loading: boolean }) {
  return (
    <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
      <ChartCard title="Revenue trend" subtitle="Monthly revenue from SAP invoices">
        <RevenueArea data={dashboard?.executive.revenue_trend ?? []} />
      </ChartCard>
      <ChartCard title="Channel contribution" subtitle="GT, MT, and ecommerce mix">
        <ChannelPie data={dashboard?.executive.channel_contribution ?? []} />
      </ChartCard>
      <TablePanel title="Top regions" subtitle="Region-wise sales performance">
        <RegionTable rows={dashboard?.executive.top_regions ?? []} loading={loading} />
      </TablePanel>
      <TablePanel title="Top SKUs" subtitle="SKU contribution by revenue">
        <SkuTable rows={dashboard?.executive.top_skus ?? []} loading={loading} />
      </TablePanel>
    </div>
  );
}

function GtTab({ dashboard, loading }: { dashboard: GtDashboard | null; loading: boolean }) {
  return (
    <div className="space-y-4">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <FmcgMetric title="GT revenue" value={money(dashboard?.kpis.total_gt_revenue)} meta="General trade" icon={Store} />
        <FmcgMetric title="Productive calls" value={count(dashboard?.kpis.productive_calls)} meta="Invoice count" icon={Users} />
        <FmcgMetric title="Strike rate" value={pct(dashboard?.kpis.strike_rate)} meta="Customer productivity" icon={TrendingUp} />
        <FmcgMetric title="Avg lines/bill" value={count(dashboard?.kpis.avg_lines_per_bill)} meta="Average bill depth" icon={BarChart3} />
        <FmcgMetric title="Distributors" value={count(dashboard?.kpis.active_distributors)} meta="Active GT buyers" icon={ShoppingCart} />
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <TablePanel title="Distributor ranking" subtitle="Primary sales by distributor">
          <SimpleTable
            loading={loading}
            rows={dashboard?.distributor_ranking ?? []}
            columns={[
              ['Distributor', (row) => row.customer_name],
              ['Region', (row) => row.region],
              ['Revenue', (row) => money(row.revenue)],
              ['Orders', (row) => count(row.orders)],
            ]}
          />
        </TablePanel>
        <TablePanel title="Salesman performance" subtitle="Salesperson revenue and reach">
          <SimpleTable
            loading={loading}
            rows={dashboard?.salesman_performance ?? []}
            columns={[
              ['Salesperson', (row) => row.salesperson],
              ['Revenue', (row) => money(row.revenue)],
              ['Customers', (row) => count(row.customers)],
              ['Orders', (row) => count(row.orders)],
            ]}
          />
        </TablePanel>
      </div>
    </div>
  );
}

function MtTab({ dashboard, loading }: { dashboard: MtDashboard | null; loading: boolean }) {
  return (
    <div className="space-y-4">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <FmcgMetric title="MT revenue" value={money(dashboard?.kpis.mt_revenue)} meta="Modern trade" icon={PackageCheck} />
        <FmcgMetric title="Fill rate" value={pct(dashboard?.kpis.fill_rate)} meta="Order fulfillment" icon={TrendingUp} />
        <FmcgMetric title="Return %" value={pct(dashboard?.kpis.return_percent)} meta="Returns" icon={RefreshCw} />
        <FmcgMetric title="Chains" value={count(dashboard?.kpis.chain_count)} meta="Active chain groups" icon={Store} />
      </section>
      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <ChartCard title="Sell-in vs sell-out" subtitle="Modern trade movement">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={dashboard?.sell_in_vs_sell_out ?? []}>
              <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(value) => money(Number(value))} />
              <Bar dataKey="value" fill="#d6a93a" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <TablePanel title="Chain performance" subtitle="Modern trade chain-wise contribution">
          <SimpleTable
            loading={loading}
            rows={dashboard?.chain_performance ?? []}
            columns={[
              ['Chain', (row) => row.chain],
              ['Revenue', (row) => money(row.revenue)],
              ['Customers', (row) => count(row.customers)],
              ['Orders', (row) => count(row.orders)],
            ]}
          />
        </TablePanel>
      </div>
    </div>
  );
}

function EcommerceTab({ dashboard, loading }: { dashboard: EcommerceDashboard | null; loading: boolean }) {
  return (
    <div className="space-y-4">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <FmcgMetric title="GMV" value={money(dashboard?.kpis.gmv)} meta="Gross marketplace value" icon={Globe2} />
        <FmcgMetric title="Orders" value={count(dashboard?.kpis.orders)} meta="Platform invoices" icon={ShoppingCart} />
        <FmcgMetric title="Net revenue" value={money(dashboard?.kpis.net_revenue)} meta="Marketplace revenue" icon={TrendingUp} />
        <FmcgMetric title="Return %" value={pct(dashboard?.kpis.return_percent)} meta="Returns" icon={RefreshCw} />
        <FmcgMetric title="ROAS" value={count(dashboard?.kpis.roas)} meta="Ad efficiency" icon={BarChart3} />
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Platform comparison" subtitle="Amazon, Flipkart, quick commerce, and others">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={dashboard?.platform_comparison ?? []}>
              <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="platform" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(value) => money(Number(value))} />
              <Bar dataKey="gmv" fill="#0f172a" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <TablePanel title="Ecommerce SKUs" subtitle="SKU revenue on online channels">
          <SkuTable rows={dashboard?.sku_performance ?? []} loading={loading} />
        </TablePanel>
      </div>
    </div>
  );
}

function InventoryTab({ dashboard, loading }: { dashboard: InventoryDashboard | null; loading: boolean }) {
  return (
    <div className="space-y-4">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <FmcgMetric title="Inventory value" value={money(dashboard?.kpis.inventory_value)} meta="Current SAP stock" icon={Warehouse} />
        <FmcgMetric title="Available stock" value={count(dashboard?.kpis.available_stock)} meta="On hand less committed" icon={Boxes} />
        <FmcgMetric title="Committed stock" value={count(dashboard?.kpis.committed_stock)} meta="Open commitments" icon={PackageCheck} />
        <FmcgMetric title="Warehouses" value={count(dashboard?.kpis.warehouse_count)} meta={`${count(dashboard?.kpis.sku_count)} SKUs`} icon={Store} />
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <TablePanel title="Warehouse-wise stock" subtitle="Inventory value by warehouse">
          <SimpleTable
            loading={loading}
            rows={dashboard?.warehouse_stock ?? []}
            columns={[
              ['Warehouse', (row) => row.warehouse_name || row.warehouse_code],
              ['SKUs', (row) => count(row.sku_count)],
              ['Available', (row) => count(row.on_hand - row.committed)],
              ['Value', (row) => money(row.inventory_value)],
            ]}
          />
        </TablePanel>
        <TablePanel title="Fast-moving SKUs" subtitle="Outgoing movement from OINM">
          <SimpleTable
            loading={loading}
            rows={dashboard?.fast_moving_skus ?? []}
            columns={[
              ['SKU', (row) => row.sku_name || row.sku],
              ['Out Qty', (row) => count(row.out_qty)],
              ['In Qty', (row) => count(row.in_qty)],
            ]}
          />
        </TablePanel>
      </div>
    </div>
  );
}

function AnalyticsTab({ dashboard, loading }: { dashboard: FmcgDashboard | null; loading: boolean }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <ChartCard title="Sales trend" subtitle="Revenue and order trend">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={dashboard?.analytics.sales_trends ?? []}>
            <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="period" axisLine={false} tickLine={false} />
            <YAxis axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} formatter={(value) => money(Number(value))} />
            <Line type="monotone" dataKey="revenue" stroke="#047857" strokeWidth={3} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title="Channel mix" subtitle="Revenue contribution by sales channel">
        <ChannelPie data={dashboard?.executive.channel_contribution ?? []} />
      </ChartCard>
      <TablePanel title="Region drill-down" subtitle="Management view for regional sales">
        <RegionTable rows={dashboard?.analytics.region_wise_sales ?? []} loading={loading} />
      </TablePanel>
      <TablePanel title="SKU drill-down" subtitle="Category and SKU contribution">
        <SkuTable rows={dashboard?.analytics.sku_wise_sales ?? []} loading={loading} />
      </TablePanel>
    </div>
  );
}

function ForecastTab({ dashboard, loading }: { dashboard: ForecastDashboard | null; loading: boolean }) {
  return (
    <div className="space-y-4">
      <section className="grid gap-4 md:grid-cols-3">
        <FmcgMetric title="Next month sales" value={money(dashboard?.next_month_sales)} meta={forecastMethod(dashboard?.method)} icon={TrendingUp} />
        <FmcgMetric title="Next month qty" value={count(dashboard?.next_month_quantity)} meta="Demand forecast" icon={Boxes} />
        <FmcgMetric title="Confidence" value={forecastQuality(dashboard?.confidence)} meta="Forecast quality" icon={LineChartIcon} />
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <TablePanel title="SKU demand forecast" subtitle="Next-period demand basis">
          <SkuTable rows={dashboard?.sku_demand ?? []} loading={loading} />
        </TablePanel>
        <TablePanel title="Region demand forecast" subtitle="Regional moving-average basis">
          <RegionTable rows={dashboard?.region_demand ?? []} loading={loading} />
        </TablePanel>
      </div>
    </div>
  );
}

function RevenueArea({ data }: { data: TrendPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <AreaChart data={data}>
        <defs>
          <linearGradient id="salesRevenue" x1="0" x2="0" y1="0" y2="1">
            <stop offset="5%" stopColor="#047857" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#047857" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="period" axisLine={false} tickLine={false} />
        <YAxis axisLine={false} tickLine={false} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => money(Number(value))} />
        <Area type="monotone" dataKey="revenue" stroke="#047857" strokeWidth={3} fill="url(#salesRevenue)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function ChannelPie({ data }: { data: ChannelContribution[] }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <PieChart>
        <Pie data={data} dataKey="revenue" nameKey="channel" innerRadius={70} outerRadius={112} paddingAngle={4}>
          {data.map((row) => (
            <Cell key={row.channel} fill={channelColors[row.channel] ?? '#64748b'} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => money(Number(value))} />
      </PieChart>
    </ResponsiveContainer>
  );
}

function RegionTable({ rows, loading }: { rows: RegionSales[]; loading: boolean }) {
  return (
    <SimpleTable
      loading={loading}
      rows={rows}
      columns={[
        ['Region', (row) => row.region],
        ['Revenue', (row) => money(row.revenue)],
        ['Qty', (row) => count(row.quantity)],
        ['Customers', (row) => count(row.customers)],
      ]}
    />
  );
}

function SkuTable({ rows, loading }: { rows: SkuSales[]; loading: boolean }) {
  return (
    <SimpleTable
      loading={loading}
      rows={rows}
      columns={[
        ['SKU', (row) => row.sku_name || row.sku],
        ['Category', (row) => row.category ?? '-'],
        ['Revenue', (row) => money(row.revenue)],
        ['Qty', (row) => count(row.quantity)],
      ]}
    />
  );
}

function SimpleTable<T>({
  rows,
  columns,
  loading,
}: {
  rows: T[];
  columns: Array<[string, (row: T) => ReactNode]>;
  loading: boolean;
}) {
  return (
    <div className="table-shell overflow-x-auto">
      <table className="control-report-table min-w-[680px]">
        <thead>
          <tr>
            {columns.map(([label]) => (
              <th key={label}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length}>{loading ? 'Loading rows...' : 'No rows returned for the selected filters.'}</td>
            </tr>
          )}
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {columns.map(([label, render]) => (
                <td key={label}>{render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FmcgMetric({
  title,
  value,
  meta,
  icon: Icon,
}: {
  title: string;
  value: ReactNode;
  meta: string;
  icon: ElementType;
}) {
  return (
    <Card className="border-emerald-100 bg-white">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <div className="mt-2 truncate text-2xl font-semibold">{value}</div>
            <p className="mt-1 truncate text-xs text-muted-foreground">{meta}</p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-emerald-700 text-white">
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function TablePanel({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function defaultFilters(): FmcgDashboardFilters {
  const today = new Date();
  const from = new Date(today);
  from.setMonth(today.getMonth() - 6);
  return {
    date_from: from.toISOString().slice(0, 10),
    date_to: today.toISOString().slice(0, 10),
  };
}

function money(value?: number | null) {
  if (value == null) return '...';
  return `Rs ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value)}`;
}

function count(value?: number | string | null) {
  if (value == null) return '...';
  if (typeof value === 'string') return value;
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: value % 1 ? 2 : 0 }).format(value);
}

function pct(value?: number | null) {
  if (value == null) return '...';
  return `${count(value)}%`;
}

function forecastMethod(value?: string | null) {
  if (!value) return 'Moving average';
  return value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function forecastQuality(value?: string | null) {
  if (!value) return 'Standard';
  return value === 'basic' ? 'Standard' : value.charAt(0).toUpperCase() + value.slice(1);
}

function exportDashboardCsv(dashboard: FmcgDashboard | null) {
  if (!dashboard) return;
  const rows = [
    ['Metric', 'Value'],
    ['Total Revenue', String(dashboard.executive.kpis.total_revenue)],
    ['MTD Sales', String(dashboard.executive.kpis.mtd_sales)],
    ['YTD Sales', String(dashboard.executive.kpis.ytd_sales)],
    ['Total Orders', String(dashboard.executive.kpis.total_orders)],
    ['Active Customers', String(dashboard.executive.kpis.active_customers)],
    ['Inventory Value', String(dashboard.executive.kpis.total_inventory_value)],
  ];
  const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'fmcg-sales-dashboard.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

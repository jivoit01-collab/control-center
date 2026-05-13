import { useEffect, useMemo, useState, type ElementType } from 'react';
import {
  AlertTriangle,
  BadgeIndianRupee,
  BarChart3,
  CalendarDays,
  Crown,
  DatabaseZap,
  Droplets,
  Gauge,
  Hash,
  PackageCheck,
  RefreshCw,
  Scale,
  TrendingUp,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { Select } from '../../components/ui/native-select';
import { eximApi } from './api';
import type { EximDashboard, InTankItem, ItemWiseAverage } from './types';

type EximTab = 'director' | 'daily' | 'jivo' | 'tank' | 'vehicle' | 'shortage' | 'inTank';

const tabs: Array<{ key: EximTab; label: string; icon: ElementType }> = [
  { key: 'director', label: 'Director Dashboard', icon: Crown },
  { key: 'daily', label: 'Daily Price', icon: BadgeIndianRupee },
  { key: 'jivo', label: 'Jivo Rates', icon: TrendingUp },
  { key: 'tank', label: 'Tank Monitoring', icon: Gauge },
  { key: 'inTank', label: 'In Tank Average', icon: Droplets },
  { key: 'vehicle', label: 'Vehicle Report', icon: Truck },
  { key: 'shortage', label: 'Shortage', icon: AlertTriangle },
];

export function EximReportsView() {
  const [dashboard, setDashboard] = useState<EximDashboard | null>(null);
  const [activeTab, setActiveTab] = useState<EximTab>('director');
  const [days, setDays] = useState(15);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    eximApi
      .dashboard(days)
      .then((payload) => {
        if (active) setDashboard(payload);
      })
      .catch((apiError) => {
        if (active) setError(apiError instanceof Error ? apiError.message : 'Unable to load EXIM reports');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [days]);

  const statusChartRows = useMemo(
    () =>
      directorStageRows(
        dashboard?.director.status_totals ?? [],
        dashboard?.tank_monitoring.summary.current_capacity ?? 0,
      ).map((row) => ({
        status: formatStatus(row.status),
        mts: Math.round(row.qty_kg / 1000),
      })) ?? [],
    [dashboard],
  );

  const refresh = () => {
    setDays((current) => current);
    setLoading(true);
    setError(null);
    eximApi
      .dashboard(days)
      .then(setDashboard)
      .catch((apiError) => setError(apiError instanceof Error ? apiError.message : 'Unable to load EXIM reports'))
      .finally(() => setLoading(false));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border bg-muted/50">
            <DatabaseZap className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">EXIM</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">Reports and director dashboard</h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Live read-only view from the EXIM database connection for daily price, Jivo rates, tanks,
              vehicle movement, shortages, contracts, and license obligations.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={String(days)} onChange={(event) => setDays(Number(event.target.value))}>
            <option value="7">Last 7 days</option>
            <option value="15">Last 15 days</option>
            <option value="30">Last 30 days</option>
            <option value="60">Last 60 days</option>
          </Select>
          <Button variant="outline" onClick={refresh} disabled={loading}>
            <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </CardContent>
        </Card>
      )}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="EXIM stock value"
          value={dashboard ? formatMoney(dashboard.director.stock.total_value) : '...'}
          meta={`${dashboard ? formatNumber(dashboard.director.stock.total_qty_kg / 1000, 0) : '...'} MTS`}
          icon={Crown}
        />
        <MetricCard
          title="Tank utilisation"
          value={dashboard ? `${formatNumber(dashboard.tank_monitoring.summary.utilisation_rate, 2)}%` : '...'}
          meta={`${dashboard ? formatNumber(dashboard.tank_monitoring.summary.current_capacity, 0) : '...'} LTR filled`}
          icon={Gauge}
        />
        <MetricCard
          title="Vehicle movement"
          value={dashboard ? formatNumber(dashboard.vehicle_report.rows.length) : '...'}
          meta={`${dashboard ? formatNumber(vehicleMts(dashboard), 2) : '...'} MTS in key statuses`}
          icon={Truck}
        />
        <MetricCard
          title="Shortage deduction"
          value={dashboard ? formatMoney(dashboard.shortages.summary.deduction_amount) : '...'}
          meta={`${dashboard ? formatNumber(dashboard.shortages.summary.rows) : '...'} recent rows`}
          icon={Scale}
        />
      </section>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as EximTab)}>
        <TabsList className="flex h-auto flex-wrap justify-start">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <TabsTrigger key={tab.key} value={tab.key} className="gap-2">
                <Icon className="h-4 w-4" />
                {tab.label}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="director">
          <DirectorTab dashboard={dashboard} chartRows={statusChartRows} loading={loading} />
        </TabsContent>
        <TabsContent value="daily">
          <DailyPriceTab dashboard={dashboard} loading={loading} />
        </TabsContent>
        <TabsContent value="jivo">
          <JivoTab dashboard={dashboard} loading={loading} />
        </TabsContent>
        <TabsContent value="tank">
          <TankTab dashboard={dashboard} loading={loading} />
        </TabsContent>
        <TabsContent value="vehicle">
          <VehicleTab dashboard={dashboard} loading={loading} />
        </TabsContent>
        <TabsContent value="shortage">
          <ShortageTab dashboard={dashboard} loading={loading} />
        </TabsContent>
        <TabsContent value="inTank">
          <InTankBreakdownTab dashboard={dashboard} loading={loading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DirectorTab({
  dashboard,
  chartRows,
  loading,
}: {
  dashboard: EximDashboard | null;
  chartRows: Array<{ status: string; mts: number }>;
  loading: boolean;
}) {
  const tableRows = directorStageRows(
    dashboard?.director.status_totals ?? [],
    dashboard?.tank_monitoring.summary.current_capacity ?? 0,
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Stock by stage</CardTitle>
          <CardDescription>Quantity in MTS by status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartRows} margin={{ top: 12, right: 16, bottom: 28, left: 4 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="status"
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={64}
                  tick={{ fontSize: 11 }}
                />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="mts" name="MTS" fill="#0f172a" radius={[6, 6, 0, 0]} minPointSize={4} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      <TableCard title="Status totals" subtitle="Director dashboard stock stages">
        <table className="data-table min-w-[560px]">
          <thead>
            <tr>
              <th>Status</th>
              <th>MTS</th>
            </tr>
          </thead>
          <tbody>
            {emptyRows(loading, tableRows.length, 2, 'status totals')}
            {tableRows.map((row) => (
              <tr key={row.status}>
                <td><StatusBadge label={formatStatus(row.status)} /></td>
                <td>{formatNumber(row.qty_kg / 1000, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

function DailyPriceTab({ dashboard, loading }: { dashboard: EximDashboard | null; loading: boolean }) {
  const rows = latestByCommodity(dashboard?.daily_price.latest ?? []);

  return (
    <div className="space-y-4">
      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard title="Commodities" value={dashboard ? formatNumber(dashboard.daily_price.summary.commodities) : '...'} meta="latest daily price rows" icon={BadgeIndianRupee} />
        <MetricCard title="Latest Date" value={dashboard?.daily_price.summary.latest_date ?? '...'} meta="last saved price date" icon={CalendarDays} />
        <MetricCard title="Average GST/kg" value={dashboard ? formatMoney(dashboard.daily_price.summary.avg_gst_kg) : '...'} meta="selected range average" icon={TrendingUp} />
      </section>
      <TableCard title="Daily price table" subtitle="Commodity-wise price with packing and GST">
        <table className="control-report-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Commodity</th>
              <th>Factory (Rs/Kg)</th>
              <th>With Packing</th>
              <th>With GST /Kg</th>
              <th>With GST /Ltr</th>
            </tr>
          </thead>
          <tbody>
            {emptyRows(loading, rows.length, 5, 'daily price rows')}
            {rows.map((row, index) => (
              <tr key={`${row.commodity_name}-${row.date}`}>
                <td>{index + 1}</td>
                <td>{row.commodity_name}</td>
                <td className="font-semibold text-foreground">
                  {formatMoney(row.factory_price)}
                </td>
                <td>{formatMoney(row.packing_cost_kg)}</td>
                <td>{formatMoney(row.with_gst_kg)}</td>
                <td>{formatMoney(row.with_gst_ltr)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

function JivoTab({ dashboard, loading }: { dashboard: EximDashboard | null; loading: boolean }) {
  const matrix = useMemo(() => buildJivoMatrix(dashboard?.jivo_rates.latest ?? []), [dashboard]);

  return (
    <div className="space-y-4">
      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard title="Commodities" value={dashboard ? formatNumber(dashboard.jivo_rates.summary.commodities) : '...'} meta="Jivo rate commodities" icon={TrendingUp} />
        <MetricCard title="Pack Types" value={dashboard ? formatNumber(dashboard.jivo_rates.summary.pack_types) : '...'} meta="available pack sizes" icon={PackageCheck} />
        <MetricCard title="Latest Date" value={dashboard?.jivo_rates.summary.latest_date ?? '...'} meta="last saved rate date" icon={CalendarDays} />
      </section>
      <TableCard title="Jivo rates matrix" subtitle="Pack type by commodity">
        <table className="control-report-table control-report-matrix">
          <thead>
            <tr>
              <th>Pack Type</th>
              {matrix.commodities.map((commodity) => (
                <th key={commodity}>{commodity}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {emptyRows(loading, matrix.packTypes.length, Math.max(matrix.commodities.length + 1, 1), 'Jivo rates')}
            {matrix.packTypes.map((packType) => (
              <tr key={packType}>
                <td>{packType}</td>
                {matrix.commodities.map((commodity) => {
                  const rate = matrix.values[packType]?.[commodity];
                  return (
                    <td key={`${packType}-${commodity}`} className={rate == null ? 'text-muted-foreground' : 'font-medium text-foreground'}>
                      {rate == null ? '-' : formatMoney(rate)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

function TankTab({ dashboard, loading }: { dashboard: EximDashboard | null; loading: boolean }) {
  const tanks = dashboard?.tank_monitoring.tanks ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[0.75fr_1.25fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tank monitoring</CardTitle>
            <CardDescription>Capacity and utilisation</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <InfoRow label="Total capacity" value={dashboard ? `${formatNumber(dashboard.tank_monitoring.summary.total_capacity, 0)} LTR` : '...'} />
            <InfoRow label="Current stock" value={dashboard ? `${formatNumber(dashboard.tank_monitoring.summary.current_capacity, 0)} LTR` : '...'} />
            <InfoRow label="Empty capacity" value={dashboard ? `${formatNumber(dashboard.tank_monitoring.summary.empty_capacity, 0)} LTR` : '...'} />
            <InfoRow label="Tank count" value={dashboard ? formatNumber(dashboard.tank_monitoring.summary.tank_count) : '...'} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tank fill view</CardTitle>
            <CardDescription>Each vessel fills according to current capacity percentage</CardDescription>
          </CardHeader>
          <CardContent>
            {loading && tanks.length === 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-48 animate-pulse rounded-lg border bg-muted/40" />
                ))}
              </div>
            ) : tanks.length === 0 ? (
              <div className="flex min-h-48 items-center justify-center rounded-lg border text-sm text-muted-foreground">
                No tank rows returned.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {tanks.slice(0, 12).map((tank) => (
                  <TankVisualCard key={tank.tank_code} tank={tank} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <TableCard title="Item-wise tank stock" subtitle="Current capacity by commodity">
        <table className="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Tanks</th>
              <th>Current LTR</th>
              <th>Capacity</th>
            </tr>
          </thead>
          <tbody>
            {emptyRows(loading, dashboard?.tank_monitoring.item_wise.length ?? 0, 4, 'tank item rows')}
            {dashboard?.tank_monitoring.item_wise.map((row) => (
              <tr key={`${row.item_code}-${row.item_name}`}>
                <td>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: row.color || '#64748b' }} />
                    {row.item_name}
                  </span>
                </td>
                <td>{formatNumber(row.tank_count)}</td>
                <td>{formatNumber(row.current_capacity, 2)}</td>
                <td>{formatNumber(row.total_capacity, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

function TankVisualCard({
  tank,
}: {
  tank: EximDashboard['tank_monitoring']['tanks'][number];
}) {
  const fill = clamp(numberValue(tank.filled_percent), 0, 100);
  const isLow = fill < 25;
  const isHigh = fill > 90;
  const fillClass = isHigh
    ? 'from-amber-400 to-orange-500'
    : isLow
      ? 'from-sky-300 to-blue-500'
      : 'from-cyan-300 to-teal-500';

  return (
    <div className="rounded-lg border bg-card p-3 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold">{tank.tank_code}</div>
          <div className="truncate text-xs text-muted-foreground">{tank.item_name || 'Unassigned'}</div>
        </div>
        <Badge variant={isHigh ? 'warning' : isLow ? 'secondary' : 'success'}>
          {formatNumber(fill, 1)}%
        </Badge>
      </div>

      <div className="relative mx-auto h-28 w-24 overflow-hidden rounded-b-2xl rounded-t-md border-2 border-slate-300 bg-gradient-to-b from-slate-50 to-slate-100 shadow-inner">
        <div
          className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t ${fillClass} transition-all duration-700`}
          style={{ height: `${fill}%` }}
        >
          <div className="absolute left-0 right-0 top-0 h-2 rounded-[50%] bg-white/35" />
        </div>
        <div className="absolute inset-x-3 top-2 h-1 rounded-full bg-white/70" />
        <div className="absolute inset-0 flex items-center justify-center">
          <Droplets className="h-5 w-5 text-slate-700/70" />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-md bg-muted/50 p-2">
          <div className="text-muted-foreground">Current</div>
          <div className="font-semibold tabular-nums">{formatNumber(tank.current_capacity, 0)} LTR</div>
        </div>
        <div className="rounded-md bg-muted/50 p-2">
          <div className="text-muted-foreground">Capacity</div>
          <div className="font-semibold tabular-nums">{formatNumber(tank.tank_capacity, 0)} LTR</div>
        </div>
      </div>
    </div>
  );
}

function VehicleTab({ dashboard, loading }: { dashboard: EximDashboard | null; loading: boolean }) {
  const [activeStatus, setActiveStatus] = useState('ON_THE_WAY');
  const statusOptions = [
    { key: 'ON_THE_WAY', label: 'On The Way' },
    { key: 'OUT_SIDE_FACTORY', label: 'Outside Factory' },
    { key: 'UNDER_LOADING', label: 'Under Loading' },
    { key: 'IN_CONTRACT', label: 'In Contract' },
  ];
  const rows = useMemo(() => {
    return (dashboard?.vehicle_report.rows ?? [])
      .filter((row) => row.status === activeStatus)
      .sort((a, b) => {
        const aDays = daysRemaining(a.eta);
        const bDays = daysRemaining(b.eta);
        if (aDays === null && bDays === null) return a.vehicle_number.localeCompare(b.vehicle_number);
        if (aDays === null) return 1;
        if (bDays === null) return -1;
        return aDays - bDays;
      });
  }, [dashboard, activeStatus]);
  const totalMts = rows.reduce((sum, row) => sum + row.quantity_kg / 1000, 0);
  const activeLabel = statusOptions.find((option) => option.key === activeStatus)?.label ?? formatStatus(activeStatus);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {statusOptions.map((option) => {
          const count = dashboard?.vehicle_report.rows.filter((row) => row.status === option.key).length ?? 0;
          const active = activeStatus === option.key;
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => setActiveStatus(option.key)}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                active
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <Truck className="h-4 w-4" />
              {option.label}
              <span className={`rounded-full px-2 py-0.5 text-xs ${active ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{count}</span>
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">{activeLabel}</CardTitle>
            <CardDescription>
              {loading ? 'Loading...' : `${rows.length} vehicles · ${formatNumber(totalMts, 3)} MTS`}
            </CardDescription>
          </div>
          <RefreshCw className="mt-1 h-4 w-4 text-slate-700" />
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="control-report-table">
              <thead>
                <tr>
                  <th>S.No</th>
                  <th>Vehicle No.</th>
                  <th>Transporter</th>
                  <th>Vendor</th>
                  <th>Item</th>
                  <th>Rate</th>
                  <th>Qty (MTS)</th>
                  <th>Days</th>
                  <th>ETA</th>
                </tr>
              </thead>
              <tbody>
                {emptyRows(loading, rows.length, 9, 'vehicle rows')}
                {rows.map((row, index) => {
                  const days = daysRemaining(row.eta);
                  return (
                    <tr key={`${row.status}-${row.vehicle_number}-${row.item_code}-${index}`}>
                      <td>{index + 1}</td>
                      <td><span className="inline-flex rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-foreground">{row.vehicle_number}</span></td>
                      <td>{row.transporter || '-'}</td>
                      <td>{row.vendor_name}</td>
                      <td>{row.item_name}</td>
                      <td>{formatNumber(row.rate, 2)}</td>
                      <td>{formatNumber(row.quantity_kg / 1000, 3)}</td>
                      <td className={days === null ? '' : days < 0 ? 'text-red-700' : days <= 3 ? 'text-orange-600' : 'text-emerald-700'}>
                        {formatDays(days)}
                      </td>
                      <td>{formatEta(row.eta)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={6}>GRAND TOTAL</td>
                  <td>{formatNumber(totalMts, 3)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ShortageTab({ dashboard, loading }: { dashboard: EximDashboard | null; loading: boolean }) {
  return (
    <div className="space-y-4">
      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard title="Deduction" value={dashboard ? formatMoney(dashboard.shortages.summary.deduction_amount) : '...'} meta="Recent range" icon={AlertTriangle} />
        <MetricCard title="Deducted shortage" value={dashboard ? formatNumber(dashboard.shortages.summary.deducted_shortage_qty, 3) : '...'} meta="MTS equivalent source rows" icon={Scale} />
        <MetricCard title="Shortage rows" value={dashboard ? formatNumber(dashboard.shortages.summary.rows) : '...'} meta="Shortage entries" icon={BarChart3} />
      </section>
      <TableCard title="Top shortage rows" subtitle="Highest deduction amount">
        <table className="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Supplier</th>
              <th>Vehicle</th>
              <th>Shortage</th>
              <th>Deduction</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {emptyRows(loading, dashboard?.shortages.top_rows.length ?? 0, 6, 'shortage rows')}
            {dashboard?.shortages.top_rows.map((row, index) => (
              <tr key={`${row.item_code}-${row.vehicle_number}-${index}`}>
                <td>{row.item_name ?? row.item_code ?? '-'}</td>
                <td>{row.supplier ?? '-'}</td>
                <td>{row.vehicle_number ?? '-'}</td>
                <td>{formatNumber(row.shortage_qty, 3)}</td>
                <td>{formatMoney(row.deduction_amount)}</td>
                <td>{formatDate(row.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

function InTankBreakdownTab({ dashboard, loading }: { dashboard: EximDashboard | null; loading: boolean }) {
  const [items, setItems] = useState<InTankItem[]>([]);
  const [selectedItem, setSelectedItem] = useState('');
  const [average, setAverage] = useState<ItemWiseAverage | null>(null);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const breakdown = average?.breakdown ?? [];

  useEffect(() => {
    let active = true;
    setItemsLoading(true);
    setError(null);
    eximApi
      .inTankItems()
      .then((payload) => {
        if (!active) return;
        const nextItems = payload.results ?? [];
        setItems(nextItems);
        setSelectedItem((current) => current || nextItems[0]?.item_code || '');
      })
      .catch((apiError) => {
        if (active) setError(apiError instanceof Error ? apiError.message : 'Unable to load in-tank items');
      })
      .finally(() => {
        if (active) setItemsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedItem) {
      setAverage(null);
      return;
    }

    let active = true;
    setBreakdownLoading(true);
    setError(null);
    eximApi
      .itemWiseAverage(selectedItem)
      .then((payload) => {
        if (active) setAverage(payload);
      })
      .catch((apiError) => {
        if (!active) return;
        setAverage(null);
        setError(apiError instanceof Error ? apiError.message : 'Unable to load item-wise average');
      })
      .finally(() => {
        if (active) setBreakdownLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedItem]);

  const selectedItemName = items.find((item) => item.item_code === selectedItem)?.item_name ?? selectedItem;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-end md:justify-between">
          <div className="w-full max-w-md space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Item currently in tank
            </label>
            <Select
              value={selectedItem}
              onChange={(event) => setSelectedItem(event.target.value)}
              disabled={itemsLoading || items.length === 0}
            >
              {itemsLoading && <option value="">Loading items...</option>}
              {!itemsLoading && items.length === 0 && <option value="">No in-tank items found</option>}
              {items.map((item) => (
                <option key={item.item_code} value={item.item_code}>
                  {item.item_code} - {item.item_name}
                </option>
              ))}
            </Select>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              if (!selectedItem) return;
              setBreakdownLoading(true);
              eximApi
                .itemWiseAverage(selectedItem)
                .then(setAverage)
                .catch((apiError) => setError(apiError instanceof Error ? apiError.message : 'Unable to load item-wise average'))
                .finally(() => setBreakdownLoading(false));
            }}
            disabled={!selectedItem || itemsLoading || breakdownLoading}
          >
            <RefreshCw className={breakdownLoading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
            Refresh Breakdown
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

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard title="Breakdown Count" value={breakdownLoading ? '...' : formatNumber(breakdown.length)} meta={selectedItemName || 'No item selected'} icon={Hash} />
        <MetricCard title="Quantity / LTR" value={breakdownLoading ? '...' : `${formatNumber(average?.quantity_matched ?? 0, 0)} LTR`} meta="matched tank quantity" icon={Droplets} />
        <MetricCard title="Quantity / KG" value={breakdownLoading ? '...' : `${formatNumber(average?.quantity_matched_kg ?? 0, 0)} KG`} meta="converted matched quantity" icon={Scale} />
        <MetricCard title="Avg Rate / KG" value={breakdownLoading ? '...' : formatMoney(average?.['adjusted_average_kg(STO)'] ?? 0)} meta="adjusted average" icon={TrendingUp} />
        <MetricCard title="Avg Rate / LTR" value={breakdownLoading ? '...' : formatMoney(average?.['adjusted_average(STO)'] ?? 0)} meta="adjusted average" icon={BadgeIndianRupee} />
      </section>

      {average?.warning && (
        <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
          <AlertTriangle className="h-4 w-4" />
          {average.warning}
        </div>
      )}

      <TableCard
        title="Stock breakdown"
        subtitle={`${selectedItemName || 'Select an item'} · ${breakdown.length} line${breakdown.length === 1 ? '' : 's'}`}
      >
        <table className="data-table">
          <thead>
            <tr>
              <th>S.No</th>
              <th>Stock ID</th>
              <th>Date</th>
              <th>Party</th>
              <th>Vehicle</th>
              <th>Transporter</th>
              <th>Rate / LTR</th>
              <th>Rate / KG</th>
              <th>Qty LTR</th>
              <th>Qty KG</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {emptyRows(breakdownLoading || loading, breakdown.length, 11, 'stock breakdown lines')}
            {breakdown.map((row, index) => (
              <tr key={`${row.stock_id}-${index}`}>
                <td>{index + 1}</td>
                <td>{row.stock_id}</td>
                <td>{formatDate(row.created_at)}</td>
                <td>{row.party || '-'}</td>
                <td>{row.vehicle || '-'}</td>
                <td>{row.transporter || '-'}</td>
                <td>{formatMoney(row.rate_in_litres)}</td>
                <td>{formatMoney(row.rate_in_kg)}</td>
                <td>{formatNumber(row.quantity_consumed, 2)}</td>
                <td>{formatNumber(row.quantity_consumed_kg, 2)}</td>
                <td>{formatMoney(row.batch_total_kg || row.batch_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

function MetricCard({
  title,
  value,
  meta,
  icon: Icon,
}: {
  title: string;
  value: string | number;
  meta: string;
  icon: ElementType;
}) {
  return (
    <Card className="bg-primary/[0.03]">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <div className="mt-2 truncate text-2xl font-semibold">{value}</div>
            <p className="mt-1 truncate text-xs text-muted-foreground">{meta}</p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TableCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="table-shell overflow-x-auto">{children}</div>
      </CardContent>
    </Card>
  );
}

function InfoRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <strong className="text-right">{value}</strong>
    </div>
  );
}

function StatusBadge({ label }: { label: string }) {
  return <Badge variant="outline">{label}</Badge>;
}

function emptyRows(loading: boolean, length: number, colSpan: number, label: string) {
  if (length > 0) return null;
  return (
    <tr>
      <td colSpan={colSpan}>{loading ? `Loading ${label}...` : `No ${label} returned.`}</td>
    </tr>
  );
}

function vehicleMts(dashboard: EximDashboard) {
  return dashboard.vehicle_report.rows.reduce((sum, row) => sum + row.quantity_kg / 1000, 0);
}

function directorStageRows(rows: EximDashboard['director']['status_totals'], inTankLiters: number) {
  const order = [
    'IN_TANK',
    'OUT_SIDE_FACTORY',
    'IN_CONTRACT',
    'ON_THE_SEA',
    'AT_REFINERY',
    'MUNDRA_PORT',
    'ON_THE_WAY',
    'UNDER_LOADING',
  ];
  const rowMap = new Map(rows.map((row) => [row.status, row]));

  if (inTankLiters > 0) {
    const existing = rowMap.get('IN_TANK');
    rowMap.set('IN_TANK', {
      status: 'IN_TANK',
      rows: existing?.rows ?? 1,
      qty_kg: inTankLiters / 1.0989,
      qty_ltr: inTankLiters,
      value: existing?.value ?? 0,
    });
  }

  const ordered = order
    .map((status) => rowMap.get(status))
    .filter((row): row is EximDashboard['director']['status_totals'][number] => Boolean(row));
  const remaining = rows
    .filter((row) => !order.includes(row.status))
    .sort((a, b) => b.qty_kg - a.qty_kg);
  return [...ordered, ...remaining].slice(0, 10);
}

function latestByCommodity(rows: EximDashboard['daily_price']['latest']) {
  const map = new Map<string, EximDashboard['daily_price']['latest'][number]>();
  rows.forEach((row) => {
    const previous = map.get(row.commodity_name);
    if (!previous || row.date > previous.date) {
      map.set(row.commodity_name, row);
    }
  });
  return Array.from(map.values()).sort((a, b) => a.commodity_name.localeCompare(b.commodity_name));
}

function buildJivoMatrix(rows: EximDashboard['jivo_rates']['latest']) {
  const latestByCell = new Map<string, EximDashboard['jivo_rates']['latest'][number]>();
  rows.forEach((row) => {
    const packType = row.pack_type || 'Unassigned';
    const commodity = row.commodity || 'Unassigned';
    const key = `${packType}::${commodity}`;
    const previous = latestByCell.get(key);
    if (!previous || row.date > previous.date) {
      latestByCell.set(key, row);
    }
  });

  const commodities = uniqueSorted(
    Array.from(latestByCell.values()).map((row) => row.commodity || 'Unassigned'),
    ['Soya', 'Mustard', 'Sunflower', 'Cotton Refined', 'Ricebran Refined'],
  );
  const packTypes = uniqueSorted(
    Array.from(latestByCell.values()).map((row) => row.pack_type || 'Unassigned'),
    ['Pouch 700 Gm', 'Pouch 750 Gm', 'Pouch 1 Ltr', 'Bottle 1 Ltr', '13 Kg Tin', '15 Ltr Tin', '15 Kg Tin'],
  );

  const values: Record<string, Record<string, number>> = {};
  latestByCell.forEach((row) => {
    const packType = row.pack_type || 'Unassigned';
    const commodity = row.commodity || 'Unassigned';
    values[packType] = values[packType] ?? {};
    values[packType][commodity] = row.rate;
  });

  return { commodities, packTypes, values };
}

function uniqueSorted(values: string[], preferredOrder: string[]) {
  const unique = Array.from(new Set(values.filter(Boolean)));
  return unique.sort((a, b) => {
    const aIndex = preferredOrder.findIndex((item) => item.toLowerCase() === a.toLowerCase());
    const bIndex = preferredOrder.findIndex((item) => item.toLowerCase() === b.toLowerCase());
    if (aIndex !== -1 || bIndex !== -1) {
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    }
    return a.localeCompare(b);
  });
}

function numberValue(value: unknown) {
  const numeric = Number(value ?? 0);
  return Number.isFinite(numeric) ? numeric : 0;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatNumber(value: unknown, maximumFractionDigits = 0) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits }).format(numberValue(value));
}

function formatMoney(value: unknown) {
  const numeric = numberValue(value);
  const abs = Math.abs(numeric);
  if (abs >= 10_000_000) return `Rs ${formatNumber(numeric / 10_000_000, 2)}Cr`;
  if (abs >= 100_000) return `Rs ${formatNumber(numeric / 100_000, 2)}L`;
  return `Rs ${formatNumber(numeric, 2)}`;
}

function formatStatus(status: string) {
  return status
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function daysRemaining(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);
  return Math.round((date.getTime() - today.getTime()) / 86400000);
}

function formatDays(days: number | null) {
  if (days === null) return '-';
  if (days < 0) return `${Math.abs(days)}d overdue`;
  return `${days}d`;
}

function formatEta(value: string | null | undefined) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatDate(value: string | null | undefined) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

const tooltipStyle = {
  border: '1px solid #e2e8f0',
  borderRadius: 8,
  boxShadow: '0 18px 45px rgba(15, 23, 42, 0.12)',
};

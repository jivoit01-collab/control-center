import { useEffect, useMemo, useState, type ElementType, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  Banknote,
  BarChart3,
  Boxes,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  DatabaseZap,
  Factory,
  FileBarChart,
  Globe2,
  Gauge,
  GitBranch,
  Landmark,
  Layers3,
  LogOut,
  Menu,
  PackageCheck,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  UserCircle,
  WalletCards,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import {
  inventoryApi,
  type ApiAgingRow,
  type ApiBatchRow,
  type ApiCacheSummary,
  type ApiCompany,
  type ApiItem,
  type ApiMovement,
  type ApiStockRow,
  type ApiSyncRun,
  type ApiValuationRow,
  type ApiWarehouse,
  type InventoryDashboard,
} from './api';
import { Badge, type BadgeProps } from './components/ui/badge';
import { Button } from './components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from './components/ui/card';
import { Input } from './components/ui/input';
import { Select } from './components/ui/native-select';
import { authApi } from './features/auth/api';
import { LoginView } from './features/auth/LoginView';
import type { AuthSession, AuthUser } from './features/auth/types';
import { DatabaseConnectionsView } from './features/database-connections/DatabaseConnectionsView';
import { EmployeeHierarchyView } from './features/employee-hierarchy/EmployeeHierarchyView';
import { EximReportsView } from './features/exim/EximReportsView';
import { FmcgSalesDashboardView } from './features/fmcg-sales/FmcgSalesDashboardView';
import { RealiseDashboardView } from './features/realise-dashboard/RealiseDashboardView';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { cn } from './lib/utils';

type ModuleKey =
  | 'executive'
  | 'inventory'
  | 'exim'
  | 'sales'
  | 'purchase'
  | 'attendance'
  | 'gate'
  | 'production'
  | 'expenses'
  | 'hierarchy'
  | 'realise'
  | 'databases'
  | 'banking'
  | 'finance'
  | 'sync'
  | 'profile'
  | 'audit';
type InventoryTab = 'items' | 'stock' | 'batches' | 'movements' | 'valuation' | 'aging';

type DetailPayload = {
  title: string;
  eyebrow: string;
  amount: string;
  status: string;
  summary: string;
  rows: Array<{ label: string; value: string; meta: string }>;
  links: string[];
};

const navItems: Array<{
  key: ModuleKey;
  label: string;
  description: string;
  icon: ElementType;
}> = [
  {
    key: 'executive',
    label: 'Executive',
    description: 'Business overview',
    icon: Gauge,
  },
  {
    key: 'inventory',
    label: 'Inventory',
    description: 'SAP stock cache',
    icon: Boxes,
  },
  {
    key: 'exim',
    label: 'Exim',
    description: 'Director reports',
    icon: Globe2,
  },
  {
    key: 'sales',
    label: 'FMCG Sales',
    description: 'Sales analytics',
    icon: ShoppingCart,
  },
  {
    key: 'purchase',
    label: 'Purchases',
    description: 'Empty section',
    icon: PackageCheck,
  },
  {
    key: 'attendance',
    label: 'Attendance',
    description: 'Empty section',
    icon: CalendarDays,
  },
  {
    key: 'gate',
    label: 'Gate In / Gate Out',
    description: 'Empty section',
    icon: Activity,
  },
  {
    key: 'production',
    label: 'Production',
    description: 'Empty section',
    icon: Factory,
  },
  {
    key: 'expenses',
    label: 'Expenses',
    description: 'Empty section',
    icon: WalletCards,
  },
  {
    key: 'hierarchy',
    label: 'Organization Chart',
    description: 'Designation-first reporting',
    icon: GitBranch,
  },
  {
    key: 'realise',
    label: 'Realise',
    description: 'Sales dashboard',
    icon: BarChart3,
  },
  {
    key: 'databases',
    label: 'Databases',
    description: 'Connections',
    icon: DatabaseZap,
  },
  {
    key: 'banking',
    label: 'Banking',
    description: 'Prototype only',
    icon: Landmark,
  },
  {
    key: 'finance',
    label: 'Finance',
    description: 'Prototype only',
    icon: FileBarChart,
  },
  {
    key: 'sync',
    label: 'SAP Sync',
    description: 'Cache health',
    icon: DatabaseZap,
  },
  {
    key: 'audit',
    label: 'Audit',
    description: 'Access trail',
    icon: ShieldCheck,
  },
];

const inventoryTabs: Array<{ key: InventoryTab; label: string; icon: ElementType }> = [
  { key: 'items', label: 'Items', icon: Boxes },
  { key: 'stock', label: 'Stock', icon: Factory },
  { key: 'batches', label: 'Batches', icon: Layers3 },
  { key: 'movements', label: 'Movements', icon: Activity },
  { key: 'valuation', label: 'Valuation', icon: FileBarChart },
  { key: 'aging', label: 'Aging', icon: CalendarDays },
];

const executiveTrend = [
  { month: 'Apr', inventory: 3.1, cash: 2.4 },
  { month: 'May', inventory: 3.3, cash: 2.6 },
  { month: 'Jun', inventory: 3.2, cash: 2.8 },
  { month: 'Jul', inventory: 3.5, cash: 3.0 },
  { month: 'Aug', inventory: 3.4, cash: 3.1 },
  { month: 'Sep', inventory: 3.7, cash: 3.4 },
];

function App() {
  const [activeModule, setActiveModule] = useState<ModuleKey>('inventory');
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const activeMeta = useMemo(
    () => navItems.find((item) => item.key === activeModule) ?? navItems[0],
    [activeModule],
  );

  useEffect(() => {
    let active = true;

    authApi
      .session()
      .then((session) => {
        if (active) setAuthSession(session);
      })
      .catch(() => {
        if (active) setAuthSession({ authenticated: false, user: null });
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await authApi.logout().catch(() => null);
    setAuthSession({ authenticated: false, user: null });
    setActiveModule('inventory');
  };

  const authUser = authSession?.user ?? null;

  if (authLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="flex items-center gap-3 rounded-md border bg-card px-4 py-3 text-sm text-muted-foreground">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading Control Center...
        </div>
      </main>
    );
  }

  if (!authSession?.authenticated || !authUser) {
    return <LoginView onAuthenticated={setAuthSession} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        activeModule={activeModule}
        user={authUser}
        mobileOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        onSelect={(key) => {
          setActiveModule(key);
          setMobileNavOpen(false);
        }}
      />

      <header className="fixed left-0 right-0 top-0 z-30 flex h-16 items-center justify-between border-b bg-background px-4 md:left-72">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            className="md:hidden"
            size="icon"
            variant="ghost"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation"
          >
            <Menu />
          </Button>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase text-muted-foreground">{activeMeta.label}</p>
            <h1 className="truncate text-base font-semibold">{activeMeta.description}</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="hidden rounded-md sm:inline-flex">
            {authUser.role === 'admin' ? 'Admin' : 'Signed in'}
          </Badge>
          <button
            type="button"
            onClick={() => setActiveModule('profile')}
            className="hidden max-w-48 items-center gap-2 truncate rounded-md border px-3 py-2 text-sm transition-colors hover:bg-accent sm:flex"
          >
            <UserCircle className="h-4 w-4 text-muted-foreground" />
            <span className="truncate">{authUser.display_name}</span>
          </button>
          <Button variant="ghost" size="icon" aria-label="Sign out" onClick={handleLogout}>
            <LogOut />
          </Button>
        </div>
      </header>

      <main className="pt-16 md:ml-72">
        <div className="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6">
          {activeModule === 'inventory' && <InventoryView openDetail={setDetail} />}
          {activeModule === 'exim' && <EximReportsView />}
          {activeModule === 'sales' && <FmcgSalesDashboardView />}
          {activeModule === 'purchase' && <EmptySectionView icon={PackageCheck} title="Purchases" />}
          {activeModule === 'attendance' && <EmptySectionView icon={CalendarDays} title="Attendance" />}
          {activeModule === 'gate' && <EmptySectionView icon={Activity} title="Gate In / Gate Out" />}
          {activeModule === 'production' && <EmptySectionView icon={Factory} title="Production" />}
          {activeModule === 'expenses' && <EmptySectionView icon={WalletCards} title="Expenses" />}
          {activeModule === 'executive' && <ExecutiveView openDetail={setDetail} />}
          {activeModule === 'hierarchy' && <EmployeeHierarchyView />}
          {activeModule === 'realise' && <RealiseDashboardView />}
          {activeModule === 'databases' && <DatabaseConnectionsView />}
          {activeModule === 'profile' && <ProfileView user={authUser} onSignOut={handleLogout} />}
          {activeModule === 'banking' && (
            <PrototypeView
              icon={Banknote}
              title="Banking"
              description="A minimal placeholder for statement review and reconciliation. No bank integration is connected yet."
              rows={['Bank statement import', 'Transaction matching', 'Cash position', 'Reconciliation audit']}
            />
          )}
          {activeModule === 'finance' && (
            <PrototypeView
              icon={FileBarChart}
              title="Finance"
              description="A focused shell for P&L, balance sheet, and GL drill-downs. SAP finance reads can be added after inventory is stable."
              rows={['P&L summary', 'Balance sheet', 'Trial balance', 'Journal entry trail']}
            />
          )}
          {activeModule === 'sync' && <SyncView />}
          {activeModule === 'audit' && (
            <PrototypeView
              icon={ShieldCheck}
              title="Audit"
              description="Source visibility, export history, and user actions will live here as the prototype hardens."
              rows={['Data access log', 'Exports', 'Sync actions', 'Source references']}
            />
          )}
        </div>
      </main>

      {detail && <DetailDrawer detail={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

function Sidebar({
  activeModule,
  user,
  mobileOpen,
  onClose,
  onSelect,
}: {
  activeModule: ModuleKey;
  user: AuthUser;
  mobileOpen: boolean;
  onClose: () => void;
  onSelect: (key: ModuleKey) => void;
}) {
  return (
    <>
      <aside
        className={cn(
          'fixed left-0 top-0 z-40 flex h-screen w-72 flex-col border-r bg-background transition-transform duration-200',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        )}
      >
        <div className="flex h-16 items-center gap-3 border-b px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold">Control Tower</div>
            <div className="text-xs text-muted-foreground">SAP cache prototype</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.key === activeModule;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelect(item.key)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{item.label}</span>
                  <span className={cn('block truncate text-xs', isActive ? 'text-primary-foreground/75' : '')}>
                    {item.description}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="border-t p-3">
          <button
            type="button"
            onClick={() => onSelect('profile')}
            className={cn(
              'w-full rounded-md border p-3 text-left transition-colors',
              activeModule === 'profile'
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted/40 hover:bg-accent',
            )}
          >
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-md border',
                  activeModule === 'profile' ? 'border-primary-foreground/20 bg-primary-foreground/10' : 'bg-background',
                )}
              >
                <UserCircle className="h-4 w-4" />
              </div>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{user.display_name || user.username}</span>
                <span
                  className={cn(
                    'block truncate text-xs',
                    activeModule === 'profile' ? 'text-primary-foreground/75' : 'text-muted-foreground',
                  )}
                >
                  Profile and access
                </span>
              </span>
            </div>
          </button>
        </div>
      </aside>
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-black/20 md:hidden"
          onClick={onClose}
          type="button"
        />
      )}
    </>
  );
}

function InventoryView({ openDetail }: { openDetail: (detail: DetailPayload) => void }) {
  const [companies, setCompanies] = useState<ApiCompany[]>([]);
  const [selectedCompany, setSelectedCompany] = useState('jivo_oil_hanadb');
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshIndex, setRefreshIndex] = useState(0);
  const [dashboard, setDashboard] = useState<InventoryDashboard | null>(null);
  const [cacheSummary, setCacheSummary] = useState<ApiCacheSummary | null>(null);
  const [syncRuns, setSyncRuns] = useState<ApiSyncRun[]>([]);
  const [items, setItems] = useState<ApiItem[]>([]);
  const [warehouses, setWarehouses] = useState<ApiWarehouse[]>([]);
  const [stockRows, setStockRows] = useState<ApiStockRow[]>([]);
  const [batchRows, setBatchRows] = useState<ApiBatchRow[]>([]);
  const [movements, setMovements] = useState<ApiMovement[]>([]);
  const [valuationRows, setValuationRows] = useState<ApiValuationRow[]>([]);
  const [agingRows, setAgingRows] = useState<ApiAgingRow[]>([]);
  const [tableTotals, setTableTotals] = useState<Record<InventoryTab, number>>({
    items: 0,
    stock: 0,
    batches: 0,
    movements: 0,
    valuation: 0,
    aging: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      inventoryApi.companies(),
      inventoryApi.cacheSummary().catch(() => null),
    ])
      .then(([payload, summary]) => {
        if (!active) return;
        setCompanies(payload.results);
        const cachedCompanyKeys = new Set(
          summary?.companies.map((company) => company.company) ?? [],
        );
        const selectedExists = payload.results.some((company) => company.key === selectedCompany);
        const selectedHasCache = cachedCompanyKeys.size === 0 || cachedCompanyKeys.has(selectedCompany);

        if (payload.results.length && (!selectedExists || !selectedHasCache)) {
          const cachedCompany = payload.results.find((company) => cachedCompanyKeys.has(company.key));
          setSelectedCompany((cachedCompany ?? payload.results[0]).key);
        }
      })
      .catch((apiError) => {
        if (active) setError(errorMessage(apiError));
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const warehouse = selectedWarehouse || undefined;
    const status = stockStatus || undefined;

    Promise.all([
      inventoryApi.dashboard(selectedCompany),
      inventoryApi.cacheSummary(selectedCompany),
      inventoryApi.syncRuns(),
      inventoryApi.items(selectedCompany, {
        search: searchTerm,
        warehouse,
        stockStatus: status,
        pageSize: 14,
      }),
      inventoryApi.warehouses(selectedCompany),
      inventoryApi.stock(selectedCompany, {
        search: searchTerm,
        warehouse,
        stockStatus: status,
        pageSize: 14,
      }),
      inventoryApi.batches(selectedCompany, {
        search: searchTerm,
        warehouse,
        pageSize: 14,
      }),
      inventoryApi.movements(selectedCompany, undefined, warehouse),
      inventoryApi.valuation(selectedCompany, warehouse),
      inventoryApi.aging(selectedCompany, warehouse),
    ])
      .then(
        ([
          dashboardPayload,
          cachePayload,
          runsPayload,
          itemPayload,
          warehousePayload,
          stockPayload,
          batchPayload,
          movementPayload,
          valuationPayload,
          agingPayload,
        ]) => {
          if (!active) return;

          setDashboard(dashboardPayload);
          setCacheSummary(cachePayload);
          setSyncRuns(runsPayload.results);
          setItems(itemPayload.results);
          setWarehouses(warehousePayload.results);
          setStockRows(stockPayload.results);
          setBatchRows(batchPayload.results);
          setMovements(movementPayload.results);
          setValuationRows(valuationPayload.results);
          setAgingRows(agingPayload.results);
          setTableTotals({
            items: itemPayload.total,
            stock: stockPayload.total,
            batches: batchPayload.total,
            movements: movementPayload.total,
            valuation: valuationPayload.total,
            aging: agingPayload.total,
          });
        },
      )
      .catch((apiError) => {
        if (active) setError(errorMessage(apiError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedCompany, selectedWarehouse, stockStatus, searchTerm, refreshIndex]);

  const selectedCompanyLabel =
    companies.find((company) => company.key === selectedCompany)?.label ?? selectedCompany;
  const selectedCache = cacheSummary?.companies.find((company) => company.company === selectedCompany);
  const latestRun = selectedCache?.latest_run ?? syncRuns[0] ?? null;
  const topWarehouses = (dashboard?.warehouse_values?.length ? dashboard.warehouse_values : warehouses).slice(0, 6);
  const agingChartData = useMemo(() => agingChartFromRows(agingRows), [agingRows]);

  const openItemDetail = async (item: ApiItem) => {
    openDetail(
      makeDetail(
        item.item_name,
        'Cached SAP item',
        item.item_code,
        formatStockStatus(item.stock_status),
        'Loading cached item warehouse, batch, and movement records.',
        [
          ['On hand', formatNumber(item.on_hand, 2), 'SAP cache'],
          ['Available', formatNumber(item.available, 2), `${formatNumber(item.committed, 2)} committed`],
          ['Inventory value', formatMoney(item.inventory_value), selectedCompanyLabel],
        ],
        ['Item master', 'Warehouse stock', 'Batches', 'Movement trail'],
      ),
    );

    try {
      const [detailPayload, warehousePayload, batchPayload, movementPayload] = await Promise.all([
        inventoryApi.itemDetail(selectedCompany, item.item_code),
        inventoryApi.itemWarehouses(selectedCompany, item.item_code),
        inventoryApi.itemBatches(selectedCompany, item.item_code),
        inventoryApi.itemMovements(selectedCompany, item.item_code),
      ]);
      const detailItem = detailPayload.item;
      const topWarehouse = warehousePayload.results[0];

      openDetail(
        makeDetail(
          detailItem.item_name,
          'Cached SAP item detail',
          detailItem.item_code,
          formatStockStatus(detailItem.stock_status),
          'This detail is backed by the local SAP inventory cache and retains the original source table reference.',
          [
            [
              'Warehouse rows',
              formatNumber(warehousePayload.results.length),
              topWarehouse
                ? `${topWarehouse.warehouse_code} has ${formatNumber(topWarehouse.on_hand, 2)} on hand`
                : 'No warehouse rows',
            ],
            ['Available', formatNumber(detailItem.available, 2), `${formatNumber(detailItem.on_hand, 2)} on hand`],
            ['Inventory value', formatMoney(detailItem.inventory_value), 'OITW stock value'],
            ['Batch rows', formatNumber(batchPayload.results.length), 'OBTN / OBTQ'],
            ['Movements', formatNumber(movementPayload.total), 'Cached document trail'],
          ],
          ['Item master cache', 'Warehouse stock cache', 'Batch cache', 'Movement cache'],
        ),
      );
    } catch (apiError) {
      openDetail(
        makeDetail(
          item.item_name,
          'Cached SAP item',
          item.item_code,
          'Detail fetch failed',
          errorMessage(apiError),
          [['Inventory value', formatMoney(item.inventory_value), selectedCompanyLabel]],
          ['Retry item detail'],
        ),
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Boxes}
        eyebrow="Inventory"
        title="SAP inventory cache"
        description={`Cache-first inventory cockpit for ${selectedCompanyLabel}.`}
        action={
          <Button variant="outline" onClick={() => setRefreshIndex((value) => value + 1)}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        }
      />

      {error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </CardContent>
        </Card>
      )}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Inventory value"
          value={dashboard ? formatMoney(dashboard.totals.inventory_value) : '...'}
          meta={`${formatNumber(dashboard?.totals.item_count)} SKUs`}
          icon={WalletCards}
        />
        <SummaryCard
          title="Stock cache"
          value={selectedCache ? `${formatNumber(selectedCache.stock_cache_percent, 1)}%` : '...'}
          meta={
            selectedCache
              ? `${formatNumber(selectedCache.stock_rows_cached)} / ${formatNumber(selectedCache.stock_rows_expected)} rows`
              : 'Waiting for cache status'
          }
          icon={DatabaseZap}
        />
        <SummaryCard
          title="Cached trails"
          value={selectedCache ? formatNumber(selectedCache.movement_rows_cached) : '...'}
          meta={
            selectedCache
              ? `${formatNumber(selectedCache.valuation_rows_cached)} valuation, ${formatNumber(selectedCache.aging_rows_cached)} aging`
              : 'Movement cache pending'
          }
          icon={Activity}
        />
        <SummaryCard
          title="Latest sync"
          value={latestRun ? formatStockStatus(latestRun.status) : 'Not run'}
          meta={latestRun ? formatDateTime(latestRun.finished_at ?? latestRun.started_at) : 'Seed the SAP cache'}
          icon={CheckCircle2}
        />
      </section>

      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-[220px_220px_1fr_190px_auto]">
          <Select
            value={selectedCompany}
            onChange={(event) => {
              setSelectedCompany(event.target.value);
              setSelectedWarehouse('');
            }}
          >
            {companies.length === 0 && <option value={selectedCompany}>{selectedCompanyLabel}</option>}
            {companies.map((company) => (
              <option key={company.key} value={company.key}>
                {company.label}
              </option>
            ))}
          </Select>
          <Select value={selectedWarehouse} onChange={(event) => setSelectedWarehouse(event.target.value)}>
            <option value="">All warehouses</option>
            {warehouses.map((warehouse) => (
              <option key={warehouse.warehouse_code} value={warehouse.warehouse_code}>
                {warehouse.warehouse_name || warehouse.warehouse_code}
              </option>
            ))}
          </Select>
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search item, batch, or group"
            />
          </div>
          <Select value={stockStatus} onChange={(event) => setStockStatus(event.target.value)}>
            <option value="">All statuses</option>
            <option value="healthy">Healthy</option>
            <option value="low_stock">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
            <option value="negative">Negative</option>
          </Select>
          <Badge variant={error ? 'destructive' : loading ? 'secondary' : 'success'} className="justify-center rounded-md py-2">
            {error ? 'Backend issue' : loading ? 'Loading' : 'Cache ready'}
          </Badge>
        </CardContent>
      </Card>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_420px]">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Aging value</CardTitle>
            <CardDescription>Value by cached stock age bucket</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={agingChartData}>
                <defs>
                  <linearGradient id="agingFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#0f172a" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0f172a" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="bucket" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area dataKey="value" name="Value L" stroke="#0f172a" fill="url(#agingFill)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Top warehouses</CardTitle>
            <CardDescription>Cached value by location</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {topWarehouses.map((warehouse) => (
              <button
                key={`${warehouse.company ?? selectedCompany}-${warehouse.warehouse_code}`}
                className="flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50"
                type="button"
                onClick={() => setSelectedWarehouse(warehouse.warehouse_code)}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{warehouse.warehouse_name || warehouse.warehouse_code}</span>
                  <span className="block text-xs text-muted-foreground">{warehouse.warehouse_code}</span>
                </span>
                <span className="font-semibold">{formatMoney(warehouse.inventory_value)}</span>
              </button>
            ))}
            {!loading && topWarehouses.length === 0 && (
              <p className="text-sm text-muted-foreground">No cached warehouse rows returned.</p>
            )}
          </CardContent>
        </Card>
      </section>

      <Tabs defaultValue="items" className="space-y-4">
        <div className="overflow-x-auto">
          <TabsList className="h-auto min-w-max flex-wrap justify-start gap-1">
            {inventoryTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger key={tab.key} value={tab.key} className="gap-2">
                  <Icon className="h-4 w-4" />
                  {tab.label}
                  <span className="rounded bg-muted px-1.5 py-0.5 text-xs">{formatNumber(tableTotals[tab.key])}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <TabsContent value="items">
          <TableCard title="Item master" subtitle="Cached SAP B1 item records">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Group</th>
                  <th>Warehouse</th>
                  <th>On hand</th>
                  <th>Available</th>
                  <th>Value</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {emptyRow(loading, items.length, 7, 'cached item master')}
                {items.map((item) => (
                  <tr key={item.item_code} onClick={() => void openItemDetail(item)}>
                    <td>
                      <strong className="block">{item.item_name}</strong>
                      <span className="text-xs text-muted-foreground">{item.item_code}</span>
                    </td>
                    <td>{item.item_group_name ?? item.item_group_code ?? '-'}</td>
                    <td>{item.default_warehouse ?? '-'}</td>
                    <td>{formatNumber(item.on_hand, 2)}</td>
                    <td>{formatNumber(item.available, 2)}</td>
                    <td>{formatMoney(item.inventory_value)}</td>
                    <td>
                      <StatusBadge label={formatStockStatus(item.stock_status)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </TabsContent>

        <TabsContent value="stock">
          <TableCard title="Warehouse stock" subtitle="Cached OITW stock by item and location">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Warehouse</th>
                  <th>On hand</th>
                  <th>Committed</th>
                  <th>Ordered</th>
                  <th>Available</th>
                  <th>Value</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {emptyRow(loading, stockRows.length, 8, 'cached stock')}
                {stockRows.map((row) => (
                  <tr key={`${row.item_code}-${row.warehouse_code}`} onClick={() => openStockDetail(row, openDetail)}>
                    <td>
                      <strong className="block">{row.item_name || row.item_code}</strong>
                      <span className="text-xs text-muted-foreground">{row.item_code}</span>
                    </td>
                    <td>
                      <strong className="block">{row.warehouse_code}</strong>
                      <span className="text-xs text-muted-foreground">{row.warehouse_name || '-'}</span>
                    </td>
                    <td>{formatNumber(row.on_hand, 2)}</td>
                    <td>{formatNumber(row.committed, 2)}</td>
                    <td>{formatNumber(row.ordered, 2)}</td>
                    <td>{formatNumber(row.available, 2)}</td>
                    <td>{formatMoney(row.inventory_value)}</td>
                    <td>
                      <StatusBadge label={formatStockStatus(row.stock_status)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </TabsContent>

        <TabsContent value="batches">
          <TableCard title="Batch inventory" subtitle="Cached batch balances and expiry dates">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Item</th>
                  <th>Warehouse</th>
                  <th>Batch qty</th>
                  <th>Balance</th>
                  <th>Committed</th>
                  <th>Expiry</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {emptyRow(loading, batchRows.length, 8, 'cached batches')}
                {batchRows.map((row) => (
                  <tr key={`${row.item_code}-${row.system_number}-${row.warehouse_code}`} onClick={() => openBatchDetail(row, openDetail)}>
                    <td>
                      <strong className="block">{row.batch_number}</strong>
                      <span className="text-xs text-muted-foreground">System {row.system_number}</span>
                    </td>
                    <td>
                      <strong className="block">{row.item_name || row.item_code}</strong>
                      <span className="text-xs text-muted-foreground">{row.item_code}</span>
                    </td>
                    <td>{row.warehouse_name || row.warehouse_code || '-'}</td>
                    <td>{formatNumber(row.batch_quantity, 2)}</td>
                    <td>{formatNumber(row.batch_balance, 2)}</td>
                    <td>{formatNumber(row.committed_quantity, 2)}</td>
                    <td>{formatDate(row.expiry_date)}</td>
                    <td>
                      <StatusBadge label={row.status || 'Cached'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </TabsContent>

        <TabsContent value="movements">
          <TableCard title="Stock movements" subtitle="Cached receipts, issues, and transfers">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Document</th>
                  <th>Type</th>
                  <th>Item</th>
                  <th>Warehouse</th>
                  <th>Quantity</th>
                  <th>Value</th>
                  <th>Journal</th>
                </tr>
              </thead>
              <tbody>
                {emptyRow(loading, movements.length, 8, 'cached movements')}
                {movements.map((movement) => (
                  <tr key={`${movement.movement_type}-${movement.doc_entry}-${movement.line_num}`} onClick={() => openMovementDetail(movement, openDetail)}>
                    <td>{formatDate(movement.doc_date)}</td>
                    <td>
                      <strong className="block">{movement.doc_num}</strong>
                      <span className="text-xs text-muted-foreground">Entry {movement.doc_entry}</span>
                    </td>
                    <td>{formatMovementType(movement.movement_type)}</td>
                    <td>
                      <strong className="block">{movement.item_code}</strong>
                      <span className="text-xs text-muted-foreground">{movement.item_name || '-'}</span>
                    </td>
                    <td>{movement.warehouse_code || `${movement.from_warehouse_code ?? '-'} -> ${movement.to_warehouse_code ?? '-'}`}</td>
                    <td>{movementQuantity(movement)}</td>
                    <td>{formatMoney(movement.line_total)}</td>
                    <td>{movement.journal_trans_id ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </TabsContent>

        <TabsContent value="valuation">
          <TableCard title="Inventory valuation" subtitle="Cached valuation ledger rows">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Transaction</th>
                  <th>Item</th>
                  <th>Warehouse</th>
                  <th>In</th>
                  <th>Out</th>
                  <th>Open stock</th>
                  <th>Price</th>
                  <th>Accounts</th>
                </tr>
              </thead>
              <tbody>
                {emptyRow(loading, valuationRows.length, 9, 'cached valuation')}
                {valuationRows.map((row) => (
                  <tr key={row.trans_seq} onClick={() => openValuationDetail(row, openDetail)}>
                    <td>{formatDate(row.doc_date)}</td>
                    <td>
                      <strong className="block">{row.trans_seq}</strong>
                      <span className="text-xs text-muted-foreground">{row.base_ref || `Type ${row.trans_type ?? '-'}`}</span>
                    </td>
                    <td>{row.item_code}</td>
                    <td>{row.warehouse_code || '-'}</td>
                    <td>{formatNumber(row.in_qty, 2)}</td>
                    <td>{formatNumber(row.out_qty, 2)}</td>
                    <td>{formatNumber(row.open_stock, 2)}</td>
                    <td>{formatMoney(row.price)}</td>
                    <td>
                      <strong className="block">{row.inventory_account || '-'}</strong>
                      <span className="text-xs text-muted-foreground">{row.cost_account || 'No cost account'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </TabsContent>

        <TabsContent value="aging">
          <TableCard title="Inventory aging" subtitle="Cached stock age snapshot">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Warehouse</th>
                  <th>On hand</th>
                  <th>Value</th>
                  <th>Last movement</th>
                  <th>Days</th>
                  <th>Bucket</th>
                </tr>
              </thead>
              <tbody>
                {emptyRow(loading, agingRows.length, 7, 'cached aging')}
                {agingRows.map((row) => (
                  <tr key={`${row.item_code}-${row.warehouse_code}`} onClick={() => openAgingDetail(row, openDetail)}>
                    <td>
                      <strong className="block">{row.item_name || row.item_code || '-'}</strong>
                      <span className="text-xs text-muted-foreground">{row.item_code || '-'}</span>
                    </td>
                    <td>{row.warehouse_name || row.warehouse_code || '-'}</td>
                    <td>{formatNumber(row.on_hand, 2)}</td>
                    <td>{formatMoney(row.inventory_value)}</td>
                    <td>{formatDate(row.last_movement_date)}</td>
                    <td>{row.days_since_movement ?? '-'}</td>
                    <td>
                      <StatusBadge label={row.aging_bucket} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ExecutiveView({ openDetail }: { openDetail: (detail: DetailPayload) => void }) {
  return (
    <div className="space-y-6">
      <PageHeader
        icon={Gauge}
        eyebrow="Executive"
        title="Operations command center"
        description="Minimal prototype shell for cross-module visibility."
      />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Inventory" value="SAP cache" meta="Connected locally" icon={Boxes} />
        <SummaryCard title="Finance" value="Prototype" meta="No SAP finance pull yet" icon={FileBarChart} />
        <SummaryCard title="Banking" value="Prototype" meta="No bank integration yet" icon={Landmark} />
        <SummaryCard title="Audit" value="Ready" meta="Trail pattern defined" icon={ShieldCheck} />
      </section>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Business signal</CardTitle>
          <CardDescription>Example executive trend while SAP inventory is being completed first.</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={executiveTrend}>
              <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="month" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="inventory" name="Inventory Cr" fill="#0f172a" radius={[6, 6, 0, 0]} />
              <Bar dataKey="cash" name="Cash Cr" fill="#94a3b8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Button
        variant="outline"
        onClick={() =>
          openDetail(
            makeDetail(
              'Prototype scope',
              'Executive',
              'Inventory first',
              'SAP cache active',
              'Inventory is the first functional module. Finance, banking, and audit remain clean placeholders.',
              [
                ['Functional module', 'Inventory', 'SAP cache backend'],
                ['Pending modules', 'Finance / Banking', 'No external integrations yet'],
              ],
              ['Inventory cache', 'Sync health', 'Future finance drill-down'],
            ),
          )
        }
      >
        Open scope detail
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

function SyncView() {
  const [summary, setSummary] = useState<ApiCacheSummary | null>(null);
  const [runs, setRuns] = useState<ApiSyncRun[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([inventoryApi.cacheSummary(), inventoryApi.syncRuns()])
      .then(([summaryPayload, runsPayload]) => {
        if (!active) return;
        setSummary(summaryPayload);
        setRuns(runsPayload.results);
      })
      .catch((apiError) => {
        if (active) setError(errorMessage(apiError));
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={DatabaseZap}
        eyebrow="SAP Sync"
        title="Inventory cache health"
        description="Read-only visibility into cached SAP inventory data."
      />
      {error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </CardContent>
        </Card>
      )}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Companies" value={summary ? summary.totals.companies : '...'} meta="Configured SAP DBs" icon={Building2} />
        <SummaryCard title="Items" value={summary ? formatNumber(summary.totals.items) : '...'} meta="Cached item master" icon={Boxes} />
        <SummaryCard title="Stock rows" value={summary ? formatNumber(summary.totals.stock_rows_cached) : '...'} meta="Warehouse stock" icon={Factory} />
        <SummaryCard title="Batch rows" value={summary ? formatNumber(summary.totals.batch_rows_cached) : '...'} meta="Batch cache" icon={Layers3} />
      </section>
      <TableCard title="Recent sync runs" subtitle="Latest inventory sync history">
        <table className="data-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Status</th>
              <th>Sections</th>
              <th>Read</th>
              <th>Upserted</th>
              <th>Finished</th>
            </tr>
          </thead>
          <tbody>
            {runs.length === 0 && (
              <tr>
                <td colSpan={6}>No sync runs returned.</td>
              </tr>
            )}
            {runs.map((run) => (
              <tr key={run.id}>
                <td>{run.company_label ?? run.company ?? 'All'}</td>
                <td>
                  <StatusBadge label={formatStockStatus(run.status)} />
                </td>
                <td>{run.sections.join(', ')}</td>
                <td>{formatNumber(run.records_read)}</td>
                <td>{formatNumber(run.records_upserted)}</td>
                <td>{formatDateTime(run.finished_at ?? run.started_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

function ProfileView({ user, onSignOut }: { user: AuthUser; onSignOut: () => void }) {
  const accessFilter =
    user.type_filter && user.type_filter !== 'ALL' ? user.type_filter : 'All Realise data';
  const roleLabel = user.role === 'admin' ? 'Admin' : user.role || 'User';
  const permissionRows = [
    ['Staff access', user.is_staff ? 'Enabled' : 'Not enabled'],
    ['Superuser', user.is_superuser ? 'Enabled' : 'Not enabled'],
    ['Target editing', user.can_edit ? 'Allowed' : 'Read only'],
    ['Realise filter', accessFilter],
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={UserCircle}
        eyebrow="Profile"
        title={user.display_name || user.username}
        description="Account access, permissions, and Control Tower session details."
        action={
          <Button variant="outline" onClick={onSignOut}>
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        }
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard title="Account" value={user.display_name || user.username} meta={`@${user.username}`} icon={UserCircle} />
        <SummaryCard title="Role" value={roleLabel} meta={user.is_staff ? 'Staff account' : 'Standard account'} icon={ShieldCheck} />
        <SummaryCard title="Realise access" value={accessFilter} meta="Report visibility" icon={BarChart3} />
        <SummaryCard title="Target editing" value={user.can_edit ? 'Allowed' : 'Read only'} meta="Realise targets" icon={CheckCircle2} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account details</CardTitle>
            <CardDescription>Basic identity from the current Control Tower login.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <ProfileField label="Display name" value={user.display_name || '-'} />
            <ProfileField label="Username" value={user.username} />
            <ProfileField label="Email" value={user.email || 'No email configured'} />
            <ProfileField label="User ID" value={String(user.id)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Permissions</CardTitle>
            <CardDescription>Current session capability summary.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {permissionRows.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
                <span className="text-muted-foreground">{label}</span>
                <Badge variant={value === 'Enabled' || value === 'Allowed' ? 'success' : 'outline'}>
                  {value}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-muted/20 p-3">
      <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="mt-2 break-words text-sm font-medium">{value}</p>
    </div>
  );
}

function PrototypeView({
  icon: Icon,
  title,
  description,
  rows,
}: {
  icon: ElementType;
  title: string;
  description: string;
  rows: string[];
}) {
  return (
    <div className="space-y-6">
      <PageHeader icon={Icon} eyebrow="Prototype" title={title} description={description} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Planned workspace</CardTitle>
          <CardDescription>This section is intentionally visual-only for now.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {rows.map((row) => (
            <div key={row} className="flex items-center justify-between rounded-md border p-3 text-sm">
              <span>{row}</span>
              <Badge variant="outline">Planned</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function EmptySectionView({ icon, title }: { icon: ElementType; title: string }) {
  return (
    <div className="space-y-6">
      <PageHeader
        icon={icon}
        eyebrow="Workspace"
        title={title}
        description="This section is empty for now."
      />
      <Card>
        <CardContent className="flex min-h-72 items-center justify-center p-6 text-sm text-muted-foreground">
          No content added yet.
        </CardContent>
      </Card>
    </div>
  );
}

function PageHeader({
  icon: Icon,
  eyebrow,
  title,
  description,
  action,
}: {
  icon: ElementType;
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md border bg-muted/50">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase text-muted-foreground">{eyebrow}</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

function SummaryCard({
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
  children: ReactNode;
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

function DetailDrawer({ detail, onClose }: { detail: DetailPayload; onClose: () => void }) {
  return (
    <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l bg-background shadow-xl">
      <div className="flex items-start justify-between border-b p-5">
        <div>
          <p className="text-xs font-semibold uppercase text-muted-foreground">{detail.eyebrow}</p>
          <h2 className="mt-1 text-xl font-semibold">{detail.title}</h2>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close detail">
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="space-y-5 overflow-auto p-5">
        <div className="rounded-lg border bg-primary p-4 text-primary-foreground">
          <p className="text-sm opacity-75">{detail.status}</p>
          <div className="mt-1 text-2xl font-semibold">{detail.amount}</div>
        </div>
        <p className="text-sm leading-6 text-muted-foreground">{detail.summary}</p>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Breakdown</h3>
          {detail.rows.map((row) => (
            <div key={`${row.label}-${row.value}`} className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
              <span className="min-w-0">
                <span className="block font-medium">{row.label}</span>
                <span className="block truncate text-xs text-muted-foreground">{row.meta}</span>
              </span>
              <strong>{row.value}</strong>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Trail</h3>
          <div className="flex flex-wrap gap-2">
            {detail.links.map((link) => (
              <Badge key={link} variant="outline">
                {link}
              </Badge>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}

function StatusBadge({ label }: { label: string }) {
  const normalized = label.toLowerCase();
  const variant: BadgeProps['variant'] =
    normalized.includes('low') ||
    normalized.includes('out') ||
    normalized.includes('negative') ||
    normalized.includes('failed') ||
    normalized.includes('pending')
      ? 'warning'
      : normalized.includes('success') || normalized.includes('healthy') || normalized.includes('cached')
        ? 'success'
        : 'secondary';

  return <Badge variant={variant}>{label}</Badge>;
}

function emptyRow(loading: boolean, length: number, colSpan: number, label: string) {
  if (length > 0) return null;

  return (
    <tr>
      <td colSpan={colSpan}>{loading ? `Loading ${label}...` : `No ${label} rows matched the filters.`}</td>
    </tr>
  );
}

function openStockDetail(row: ApiStockRow, openDetail: (detail: DetailPayload) => void) {
  openDetail(
    makeDetail(
      row.item_name || row.item_code,
      'Cached warehouse stock',
      row.warehouse_code,
      formatStockStatus(row.stock_status),
      'Stock detail is read from the local SAP warehouse-stock cache.',
      [
        ['On hand', formatNumber(row.on_hand, 2), row.warehouse_name || row.warehouse_code],
        ['Available', formatNumber(row.available, 2), `${formatNumber(row.committed, 2)} committed`],
        ['Inventory value', formatMoney(row.inventory_value), `${formatNumber(row.avg_price, 2)} average price`],
        ['Min / max', `${formatNumber(row.min_stock, 2)} / ${formatNumber(row.max_stock, 2)}`, 'SAP reorder levels'],
      ],
      ['Item master', 'Warehouse stock', 'Batch stock', 'Movement trail'],
    ),
  );
}

function openBatchDetail(row: ApiBatchRow, openDetail: (detail: DetailPayload) => void) {
  openDetail(
    makeDetail(
      row.batch_number,
      'Cached batch stock',
      row.item_code,
      row.status || 'Batch record',
      'Batch detail comes from cached SAP batch inventory rows.',
      [
        ['Item', row.item_name || row.item_code, row.warehouse_name || row.warehouse_code || '-'],
        ['Batch balance', formatNumber(row.batch_balance, 2), `${formatNumber(row.committed_quantity, 2)} committed`],
        ['Warehouse quantity', formatNumber(row.warehouse_quantity, 2), 'OBTQ balance'],
        ['Expiry', formatDate(row.expiry_date), `Admitted ${formatDate(row.admission_date)}`],
      ],
      ['Batch cache', 'Warehouse stock', 'Item master', 'Expiry review'],
    ),
  );
}

function openMovementDetail(movement: ApiMovement, openDetail: (detail: DetailPayload) => void) {
  openDetail(
    makeDetail(
      `${formatMovementType(movement.movement_type)} ${movement.doc_num}`,
      'Cached stock movement',
      formatMoney(movement.line_total),
      movement.doc_status ?? 'SAP document',
      'Movement detail connects item, warehouse, source SAP document, and linked journal entry where present.',
      [
        ['Item', movement.item_code, movement.item_name ?? 'SAP item'],
        [
          'Warehouse',
          movement.warehouse_code ?? '-',
          `${movement.from_warehouse_code ?? '-'} -> ${movement.to_warehouse_code ?? '-'}`,
        ],
        ['Quantity', movementQuantity(movement), formatMovementType(movement.movement_type)],
        ['Linked journal', movement.journal_trans_id ? String(movement.journal_trans_id) : 'Not present', 'SAP TransId'],
      ],
      ['Document header', 'Document lines', 'Warehouse stock', 'Journal entry'],
    ),
  );
}

function openValuationDetail(row: ApiValuationRow, openDetail: (detail: DetailPayload) => void) {
  openDetail(
    makeDetail(
      `Valuation ${row.trans_seq}`,
      'Cached inventory valuation',
      formatMoney(row.price),
      row.cost_method || 'SAP valuation layer',
      'Valuation rows are cached from the SAP inventory valuation ledger for finance drill-down.',
      [
        ['Item', row.item_code, row.warehouse_code || '-'],
        ['Movement quantity', `${formatNumber(row.in_qty, 2)} in / ${formatNumber(row.out_qty, 2)} out`, `Open ${formatNumber(row.open_stock, 2)}`],
        ['Base reference', row.base_ref || '-', `Trans type ${row.trans_type ?? '-'}`],
        ['Accounts', row.inventory_account || '-', row.cost_account || 'No cost account'],
      ],
      ['Valuation cache', 'Inventory account', 'Cost account', 'Source transaction'],
    ),
  );
}

function openAgingDetail(row: ApiAgingRow, openDetail: (detail: DetailPayload) => void) {
  openDetail(
    makeDetail(
      row.item_name || row.item_code || 'Aging row',
      'Cached inventory aging',
      formatMoney(row.inventory_value),
      row.aging_bucket,
      'Aging snapshot is calculated from cached stock and last movement data.',
      [
        ['Warehouse', row.warehouse_name || row.warehouse_code || '-', 'SAP cache'],
        ['On hand', formatNumber(row.on_hand, 2), `${row.days_since_movement ?? '-'} days since movement`],
        ['Last movement', formatDate(row.last_movement_date), 'Movement trail'],
        ['Inventory value', formatMoney(row.inventory_value), 'Current stock value'],
      ],
      ['Aging snapshot', 'Warehouse stock', 'Movement history', 'Valuation layer'],
    ),
  );
}

function makeDetail(
  title: string,
  eyebrow: string,
  amount: string,
  status: string,
  summary: string,
  rows: string[][],
  links: string[],
): DetailPayload {
  return {
    title,
    eyebrow,
    amount,
    status,
    summary,
    rows: rows.map(([label, value, meta]) => ({ label, value, meta })),
    links,
  };
}

function numberValue(value: unknown) {
  const numeric = Number(value ?? 0);
  return Number.isFinite(numeric) ? numeric : 0;
}

function formatNumber(value: unknown, maximumFractionDigits = 0) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits }).format(numberValue(value));
}

function formatMoney(value: unknown) {
  const numeric = numberValue(value);
  const abs = Math.abs(numeric);

  if (abs >= 10_000_000) {
    return `Rs ${formatNumber(numeric / 10_000_000, 2)}Cr`;
  }

  if (abs >= 100_000) {
    return `Rs ${formatNumber(numeric / 100_000, 2)}L`;
  }

  return `Rs ${formatNumber(numeric, 0)}`;
}

function formatStockStatus(status: string) {
  return status
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatMovementType(type: string) {
  return type
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return 'Not synced';
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function movementQuantity(movement: ApiMovement) {
  const quantityIn = numberValue(movement.quantity_in);
  const quantityOut = numberValue(movement.quantity_out);

  if (quantityIn > 0 && quantityOut > 0) {
    return `${formatNumber(quantityIn, 2)} in / ${formatNumber(quantityOut, 2)} out`;
  }

  if (quantityIn > 0) {
    return `+${formatNumber(quantityIn, 2)}`;
  }

  if (quantityOut > 0) {
    return `-${formatNumber(quantityOut, 2)}`;
  }

  return '0';
}

function agingChartFromRows(rows: ApiAgingRow[]) {
  const buckets = ['0-30', '31-60', '61-90', '91-180', '181-365', '365+', 'unknown'];
  const totals = new Map(buckets.map((bucket) => [bucket, 0]));

  rows.forEach((row) => {
    const bucket = row.aging_bucket || 'unknown';
    totals.set(bucket, (totals.get(bucket) ?? 0) + numberValue(row.inventory_value));
  });

  return buckets.map((bucket) => ({
    bucket,
    value: Math.round((totals.get(bucket) ?? 0) / 100_000),
  }));
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong';
}


const tooltipStyle = {
  border: '1px solid #e2e8f0',
  borderRadius: 8,
  boxShadow: '0 18px 45px rgba(15, 23, 42, 0.12)',
};

export default App;

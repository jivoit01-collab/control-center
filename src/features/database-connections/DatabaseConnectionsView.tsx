import { useEffect, useState, type ElementType, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, DatabaseZap, Layers3, RefreshCw, Trash2 } from 'lucide-react';

import { Badge, type BadgeProps } from '../../components/ui/badge';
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
import { cn } from '../../lib/utils';
import { databaseApi } from './api';
import type {
  ApiDatabaseConnection,
  ApiDatabaseConnectionInput,
  ApiDatabaseConnectionType,
} from './types';

const emptyConnectionForm: ApiDatabaseConnectionInput = {
  key: '',
  name: '',
  database_type: 'postgresql',
  environment: 'dev',
  host: '',
  port: 5432,
  database_name: '',
  schema_name: '',
  username: '',
  password_secret_key: '',
  pool_min_size: 1,
  pool_max_size: 5,
  connect_timeout_seconds: 15,
  options: {},
  is_active: true,
};

export function DatabaseConnectionsView() {
  const [types, setTypes] = useState<ApiDatabaseConnectionType[]>([]);
  const [connections, setConnections] = useState<ApiDatabaseConnection[]>([]);
  const [selectedType, setSelectedType] = useState('');
  const [form, setForm] = useState<ApiDatabaseConnectionInput>({ ...emptyConnectionForm });
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshIndex, setRefreshIndex] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);

    Promise.all([databaseApi.types(), databaseApi.connections(selectedType || undefined)])
      .then(([typePayload, connectionPayload]) => {
        if (!active) return;
        setTypes(typePayload.results);
        setConnections(connectionPayload.results);
      })
      .catch((apiError) => {
        if (active) setError(errorMessage(apiError));
      });

    return () => {
      active = false;
    };
  }, [selectedType, refreshIndex]);

  const connectedCount = connections.filter((connection) => connection.last_health_status === 'healthy').length;
  const failedCount = connections.filter((connection) => connection.last_health_status === 'failed').length;
  const activeCount = connections.filter((connection) => connection.is_active).length;
  const typeCount = new Set(connections.map((connection) => connection.database_type)).size;
  const needsDatabaseName = form.database_type !== 'sap_hana';

  const updateForm = (field: keyof ApiDatabaseConnectionInput, value: string | number | boolean) => {
    setForm((current) => ({
      ...current,
      [field]: field === 'key' && typeof value === 'string' ? toInstanceKey(value) : value,
    }));
  };

  const changeFormType = (databaseType: string) => {
    const defaultPort =
      databaseType === 'sap_hana' ? 30015 : databaseType === 'sql_server' ? 1433 : 5432;
    setForm((current) => ({
      ...current,
      database_type: databaseType,
      port: defaultPort,
      database_name: databaseType === 'sap_hana' ? '' : current.database_name,
    }));
  };

  const resetForm = () => {
    setForm({ ...emptyConnectionForm });
    setEditingKey(null);
  };

  const saveConnection = async () => {
    setSaving(true);
    setError(null);
    try {
      const saved = editingKey
        ? await databaseApi.updateConnection(editingKey, form)
        : await databaseApi.createConnection(form);
      setConnections((current) => {
        const withoutSaved = current.filter((item) => item.key !== editingKey && item.key !== saved.key);
        return [saved, ...withoutSaved];
      });
      setSelectedType('');
      resetForm();
    } catch (apiError) {
      setError(errorMessage(apiError));
    } finally {
      setSaving(false);
    }
  };

  const editConnection = (connection: ApiDatabaseConnection) => {
    setEditingKey(connection.key);
    setForm({
      key: connection.key,
      name: connection.name,
      database_type: connection.database_type,
      environment: connection.environment,
      host: connection.host,
      port: connection.port,
      database_name: connection.database_name,
      schema_name: connection.schema_name,
      username: connection.username,
      password_secret_key: connection.password_secret_key,
      pool_min_size: connection.pool_min_size,
      pool_max_size: connection.pool_max_size,
      connect_timeout_seconds: connection.connect_timeout_seconds,
      options: connection.options,
      is_active: connection.is_active,
    });
  };

  const testConnection = async (connection: ApiDatabaseConnection) => {
    setTestingKey(connection.key);
    setError(null);
    try {
      const payload = await databaseApi.testConnection(connection.key);
      setConnections((current) =>
        current.map((item) => (item.key === payload.connection.key ? payload.connection : item)),
      );
      if (!payload.result.ok) {
        setError(payload.result.error || payload.connection.last_health_error || 'Connection test failed');
      }
    } catch (apiError) {
      setError(errorMessage(apiError));
      setRefreshIndex((value) => value + 1);
    } finally {
      setTestingKey(null);
    }
  };

  const deleteConnection = async (connection: ApiDatabaseConnection) => {
    const confirmed = window.confirm(
      `Delete ${connection.name}? This removes only the saved connection settings, not the database itself.`,
    );
    if (!confirmed) return;

    setDeletingKey(connection.key);
    setError(null);
    try {
      await databaseApi.deleteConnection(connection.key);
      setConnections((current) => current.filter((item) => item.key !== connection.key));
      if (editingKey === connection.key) {
        resetForm();
      }
    } catch (apiError) {
      setError(errorMessage(apiError));
      setRefreshIndex((value) => value + 1);
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={DatabaseZap}
        eyebrow="Databases"
        title="Database connection center"
        description="Registered PostgreSQL, SAP HANA, and SQL Server instances with live health checks."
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
        <SummaryCard title="Registered" value={connections.length} meta={`${activeCount} active instances`} icon={DatabaseZap} />
        <SummaryCard title="Connected" value={connectedCount} meta="Last health check healthy" icon={CheckCircle2} />
        <SummaryCard title="Failed" value={failedCount} meta="Needs credentials or network review" icon={AlertTriangle} />
        <SummaryCard title="Types" value={typeCount} meta="Database engines in this view" icon={Layers3} />
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{editingKey ? 'Edit instance' : 'Register instance'}</CardTitle>
          <CardDescription>Store connection metadata and reference the password through an env secret key.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Input value={form.key} onChange={(event) => updateForm('key', event.target.value)} placeholder="instance-key" />
          <Input value={form.name} onChange={(event) => updateForm('name', event.target.value)} placeholder="Display name" />
          <Select value={form.database_type} onChange={(event) => changeFormType(event.target.value)}>
            {types.map((type) => (
              <option key={type.key} value={type.key}>{type.label}</option>
            ))}
          </Select>
          <Input value={form.environment} onChange={(event) => updateForm('environment', event.target.value)} placeholder="Environment" />
          <Input value={form.host} onChange={(event) => updateForm('host', event.target.value)} placeholder="Host" />
          <Input value={form.port} type="number" onChange={(event) => updateForm('port', Number(event.target.value))} placeholder="Port" />
          {needsDatabaseName ? (
            <Input value={form.database_name} onChange={(event) => updateForm('database_name', event.target.value)} placeholder="Database name" />
          ) : (
            <Input value={form.schema_name} onChange={(event) => updateForm('schema_name', event.target.value)} placeholder="Schema optional" />
          )}
          <Input value={form.username} onChange={(event) => updateForm('username', event.target.value)} placeholder="Username" />
          <Input value={form.password_secret_key} onChange={(event) => updateForm('password_secret_key', event.target.value)} placeholder="Env secret key, not password" />
          <Button
            disabled={saving || !form.key || !form.name || !form.host || (needsDatabaseName && !form.database_name) || !form.username || !form.password_secret_key}
            onClick={saveConnection}
          >
            {saving ? 'Saving' : editingKey ? 'Update' : 'Register'}
          </Button>
          {editingKey && (
            <Button variant="outline" onClick={resetForm}>Cancel</Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-[260px_1fr]">
          <Select value={selectedType} onChange={(event) => setSelectedType(event.target.value)}>
            <option value="">All database types</option>
            {types.map((type) => (
              <option key={type.key} value={type.key}>{type.label}</option>
            ))}
          </Select>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {types.map((type) => (
              <Badge key={type.key} variant={selectedType === type.key ? 'default' : 'outline'} className="rounded-md">
                {type.label}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <TableCard title="Database instances" subtitle="Connection details are shown without exposing secret values">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Target</th>
              <th>User</th>
              <th>Status</th>
              <th>Last checked</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {connections.length === 0 && (
              <tr><td colSpan={7}>No database connections are registered yet.</td></tr>
            )}
            {connections.map((connection) => (
              <tr key={connection.key}>
                <td>
                  <button type="button" className="text-left font-medium text-foreground hover:underline" onClick={() => setSelectedType(connection.database_type)}>
                    {connection.name}
                  </button>
                  <span className="block text-xs text-muted-foreground">{connection.key}</span>
                </td>
                <td><Badge variant="outline" className="rounded-md">{connection.database_type_label}</Badge></td>
                <td>
                  <span className="block">{connection.host}:{connection.port}</span>
                  <span className="block text-xs text-muted-foreground">{databaseTargetMeta(connection)}</span>
                </td>
                <td>
                  <span className="block">{connection.username}</span>
                  <span className="block text-xs text-muted-foreground">{connection.password_secret_key}</span>
                </td>
                <td>
                  <StatusBadge label={formatStatusLabel(connection.last_health_status || 'unknown')} />
                  {!connection.is_active && <span className="ml-2"><Badge variant="secondary">Inactive</Badge></span>}
                  {connection.last_health_error && (
                    <span className="mt-1 block max-w-xs truncate text-xs text-muted-foreground">{connection.last_health_error}</span>
                  )}
                </td>
                <td>{formatDateTime(connection.last_checked_at)}</td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="ghost" onClick={() => editConnection(connection)}>Edit</Button>
                    <Button size="sm" variant="outline" disabled={!connection.is_active || testingKey === connection.key} onClick={() => testConnection(connection)}>
                      <RefreshCw className={cn('h-4 w-4', testingKey === connection.key && 'animate-spin')} />
                      {testingKey === connection.key ? 'Testing' : 'Test'}
                    </Button>
                    {connection.last_health_status !== 'healthy' && (
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={deletingKey === connection.key}
                        onClick={() => deleteConnection(connection)}
                      >
                        <Trash2 className="h-4 w-4" />
                        {deletingKey === connection.key ? 'Deleting' : 'Delete'}
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

function PageHeader({ icon: Icon, eyebrow, title, description, action }: { icon: ElementType; eyebrow: string; title: string; description: string; action?: ReactNode }) {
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

function SummaryCard({ title, value, meta, icon: Icon }: { title: string; value: string | number; meta: string; icon: ElementType }) {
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

function TableCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent><div className="table-shell overflow-x-auto">{children}</div></CardContent>
    </Card>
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

function toInstanceKey(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function databaseTargetMeta(connection: ApiDatabaseConnection) {
  if (connection.database_type === 'sap_hana') {
    return connection.schema_name ? `Schema ${connection.schema_name}` : 'No database name required';
  }

  return connection.database_name || '-';
}

function formatStatusLabel(status: string) {
  return status.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return 'Not checked';

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong';
}

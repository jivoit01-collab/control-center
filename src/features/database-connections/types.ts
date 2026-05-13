export type ApiDatabaseConnection = {
  id: number;
  key: string;
  name: string;
  database_type: string;
  database_type_label: string;
  environment: string;
  host: string;
  port: number;
  database_name: string;
  schema_name: string;
  username: string;
  password_secret_key: string;
  pool_min_size: number;
  pool_max_size: number;
  connect_timeout_seconds: number;
  options: Record<string, unknown>;
  is_active: boolean;
  last_health_status: string;
  last_health_error: string;
  last_checked_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiDatabaseConnectionType = {
  key: string;
  label: string;
};

export type ApiDatabaseConnectionInput = {
  key: string;
  name: string;
  database_type: string;
  environment: string;
  host: string;
  port: number;
  database_name: string;
  schema_name?: string;
  username: string;
  password_secret_key: string;
  pool_min_size?: number;
  pool_max_size?: number;
  connect_timeout_seconds?: number;
  options?: Record<string, unknown>;
  is_active?: boolean;
};

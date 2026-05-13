export type AuthUser = {
  id: number;
  username: string;
  email: string;
  display_name: string;
  is_staff: boolean;
  is_superuser: boolean;
  role: string;
  can_edit: boolean;
  type_filter: string;
};

export type AuthSession = {
  authenticated: boolean;
  user: AuthUser | null;
};

import { API_BASE_URL } from '../../lib/api-client';

export function RealiseDashboardView() {
  const dashboardUrl = `${API_BASE_URL}/realise-dashboard/`;

  return (
    <div className="-m-4 overflow-hidden bg-background sm:-m-6">
      <iframe
        title="Realise Dashboard"
        src={dashboardUrl}
        className="h-[calc(100vh-4rem)] w-full border-0 bg-background"
      />
    </div>
  );
}

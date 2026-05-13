import { getJson } from '../../lib/api-client';
import type { EximDashboard, InTankItem, ItemWiseAverage } from './types';

export const eximApi = {
  dashboard: (days = 15) => getJson<EximDashboard>('/api/exim/dashboard/', { days }),
  inTankItems: () => getJson<{ results: InTankItem[] }>('/api/exim/in-tank-items/'),
  itemWiseAverage: (itemCode: string) =>
    getJson<ItemWiseAverage>('/api/exim/item-wise-average/', { item_code: itemCode }),
};

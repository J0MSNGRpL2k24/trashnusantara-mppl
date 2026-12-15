import { apiFetch } from './api';

export interface QueuedAction {
  client_sync_uuid: string;
  entity_type: 'BATCH_CREATE';
  created_at: string;
  payload: {
    source_id: string;
    category_id: string;
    source_weight_kg: number;
  };
}

const QUEUE_KEY = 'tn_offline_queue';

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOfflineQueue(): QueuedAction[] {
  const raw = localStorage.getItem(QUEUE_KEY);
  return raw ? JSON.parse(raw) : [];
}

export function enqueueOfflineBatch(payload: QueuedAction['payload']): QueuedAction {
  const item: QueuedAction = {
    client_sync_uuid: generateUUID(),
    entity_type: 'BATCH_CREATE',
    created_at: new Date().toISOString(),
    payload,
  };
  const next = [item, ...getOfflineQueue()];
  localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return item;
}

export async function flushOfflineQueue(): Promise<{ synced: number; deduplicated: number }> {
  const queue = getOfflineQueue();
  if (queue.length === 0) return { synced: 0, deduplicated: 0 };

  const res = await apiFetch<{
    results: Array<{ client_sync_uuid: string; status: string }>;
  }>('/api/v1/sync/push', {
    method: 'POST',
    body: JSON.stringify({
      items: queue.map((q) => ({
        entity_type: q.entity_type,
        client_sync_uuid: q.client_sync_uuid,
        payload: q.payload,
      })),
    }),
  });

  const doneIds = new Set(
    res.results
      .filter((r) => r.status === 'SYNCED' || r.status === 'DEDUPLICATED')
      .map((r) => r.client_sync_uuid)
  );
  const remaining = queue.filter((q) => !doneIds.has(q.client_sync_uuid));
  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));

  return {
    synced: res.results.filter((r) => r.status === 'SYNCED').length,
    deduplicated: res.results.filter((r) => r.status === 'DEDUPLICATED').length,
  };
}

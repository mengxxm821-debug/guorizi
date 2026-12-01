import { ComparisonItem, PriceAlert, ProxyHealthStatus } from '../types/pricing';

const LOCAL_CUSTOM_KEY = 'guorizi_custom_items_v1';
const LOCAL_ALERTS_KEY = 'guorizi_price_alerts_v1';

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

/**
 * 获取后端联盟 API 代理服务健康状态与各平台密钥配置情况
 */
export async function fetchProxyHealth(): Promise<ProxyHealthStatus | null> {
  try {
    const resp = await fetch('/api/health');
    if (!resp.ok) return null;
    return (await resp.json()) as ProxyHealthStatus;
  } catch {
    return null;
  }
}

/**
 * 通过后端代理测试指定平台适配器连通性与签名
 */
export async function testPlatformViaProxy(payload: {
  platformId: string;
  mode: 'mock' | 'api';
  apiEndpoint: string;
}): Promise<{ ok: boolean; latencyMs: number; message: string; configured?: boolean } | null> {
  try {
    const resp = await fetch('/api/adapters/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as {
      ok: boolean;
      latencyMs: number;
      message: string;
      configured?: boolean;
    };
  } catch {
    return null;
  }
}

/**
 * 读取自定义比价条目（优先后端持久化存储，离线自动回退 localStorage）
 */
export async function fetchCustomItems(): Promise<ComparisonItem[]> {
  try {
    const resp = await fetch('/api/custom-items');
    if (resp.ok) {
      const data = (await resp.json()) as { items?: ComparisonItem[] };
      const items = data.items ?? [];
      writeLocal(LOCAL_CUSTOM_KEY, items);
      return items;
    }
  } catch {
    // fallback below
  }
  return readLocal<ComparisonItem[]>(LOCAL_CUSTOM_KEY, []);
}

export async function saveCustomItem(item: ComparisonItem): Promise<ComparisonItem> {
  const existing = readLocal<ComparisonItem[]>(LOCAL_CUSTOM_KEY, []);
  writeLocal(LOCAL_CUSTOM_KEY, [item, ...existing.filter((x) => x.id !== item.id)]);
  try {
    await fetch('/api/custom-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
  } catch {
    // 已写入本地缓存
  }
  return item;
}

export async function deleteCustomItem(id: string): Promise<void> {
  const existing = readLocal<ComparisonItem[]>(LOCAL_CUSTOM_KEY, []);
  writeLocal(
    LOCAL_CUSTOM_KEY,
    existing.filter((x) => x.id !== id)
  );
  try {
    await fetch(`/api/custom-items/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // 忽略离线异常
  }
}

/**
 * 读取降价提醒列表
 */
export async function fetchPriceAlerts(): Promise<PriceAlert[]> {
  try {
    const resp = await fetch('/api/alerts');
    if (resp.ok) {
      const data = (await resp.json()) as { alerts?: PriceAlert[] };
      const alerts = data.alerts ?? [];
      writeLocal(LOCAL_ALERTS_KEY, alerts);
      return alerts;
    }
  } catch {
    // fallback below
  }
  return readLocal<PriceAlert[]>(LOCAL_ALERTS_KEY, []);
}

export async function upsertPriceAlert(payload: {
  itemId: string;
  itemTitle: string;
  category: ComparisonItem['category'];
  targetPrice: number;
  currentLowestPrice: number;
}): Promise<PriceAlert> {
  try {
    const resp = await fetch('/api/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { alert: PriceAlert };
      const prev = readLocal<PriceAlert[]>(LOCAL_ALERTS_KEY, []);
      writeLocal(LOCAL_ALERTS_KEY, [
        data.alert,
        ...prev.filter((a) => a.itemId !== data.alert.itemId),
      ]);
      return data.alert;
    }
  } catch {
    // fallback below
  }

  const now = new Date().toISOString();
  const prev = readLocal<PriceAlert[]>(LOCAL_ALERTS_KEY, []);
  const old = prev.find((a) => a.itemId === payload.itemId);
  const localAlert: PriceAlert = {
    id: old?.id ?? `alert-${Date.now()}`,
    itemId: payload.itemId,
    itemTitle: payload.itemTitle,
    category: payload.category,
    targetPrice: payload.targetPrice,
    currentLowestPrice: payload.currentLowestPrice,
    triggered: payload.currentLowestPrice <= payload.targetPrice,
    createdAt: old?.createdAt ?? now,
    lastCheckedAt: now,
  };
  writeLocal(LOCAL_ALERTS_KEY, [
    localAlert,
    ...prev.filter((a) => a.itemId !== payload.itemId),
  ]);
  return localAlert;
}

export async function removePriceAlert(id: string): Promise<void> {
  const prev = readLocal<PriceAlert[]>(LOCAL_ALERTS_KEY, []);
  writeLocal(
    LOCAL_ALERTS_KEY,
    prev.filter((a) => a.id !== id)
  );
  try {
    await fetch(`/api/alerts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // 忽略离线异常
  }
}

export async function checkAllPriceAlerts(
  latestPrices: Record<string, number>
): Promise<{ alerts: PriceAlert[]; triggeredCount: number }> {
  try {
    const resp = await fetch('/api/alerts/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latestPrices }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        alerts: PriceAlert[];
        triggeredCount: number;
      };
      writeLocal(LOCAL_ALERTS_KEY, data.alerts);
      return data;
    }
  } catch {
    // fallback below
  }

  const now = new Date().toISOString();
  const prev = readLocal<PriceAlert[]>(LOCAL_ALERTS_KEY, []);
  const updated = prev.map((a) => {
    const observed =
      typeof latestPrices[a.itemId] === 'number' ? latestPrices[a.itemId] : a.currentLowestPrice;
    return {
      ...a,
      currentLowestPrice: observed,
      triggered: observed <= a.targetPrice,
      lastCheckedAt: now,
    };
  });
  writeLocal(LOCAL_ALERTS_KEY, updated);
  return {
    alerts: updated,
    triggeredCount: updated.filter((a) => a.triggered).length,
  };
}

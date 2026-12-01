import React, { useState } from 'react';
import { CheckCircle2, PlugZap, RefreshCw, Server, ShieldCheck } from 'lucide-react';
import { CategoryId, PlatformAdapterConfig, ProxyHealthStatus } from '../types/pricing';

interface PlatformAdaptersViewProps {
  configs: PlatformAdapterConfig[];
  proxyHealth: ProxyHealthStatus | null;
  onRefreshProxyHealth: () => Promise<void>;
  onUpdateConfig: (platformId: string, patch: Partial<PlatformAdapterConfig>) => void;
  onTestAdapter: (
    platformId: string
  ) => Promise<{ ok: boolean; latencyMs: number; message: string }>;
}

const CATEGORY_LABEL: Record<CategoryId, string> = {
  digital: '数码电子',
  appliance: '家电家居',
  clothing: '服饰鞋包',
  daily: '日用小物',
  food_beauty: '食品美妆',
  flight: '机票',
  hotel: '酒店',
  delivery: '外卖团购',
};

/**
 * 平台适配器管理中心：展示后端联盟代理服务状态，支持启用/停用平台、切换模式并测试连通性
 */
export const PlatformAdaptersView: React.FC<PlatformAdaptersViewProps> = ({
  configs,
  proxyHealth,
  onRefreshProxyHealth,
  onUpdateConfig,
  onTestAdapter,
}) => {
  const [testingId, setTestingId] = useState<string | null>(null);
  const [refreshingHealth, setRefreshingHealth] = useState(false);
  const [testMessages, setTestMessages] = useState<Record<string, { ok: boolean; text: string }>>(
    {}
  );

  const enabledCount = configs.filter((c) => c.enabled).length;

  const handleTest = async (platformId: string) => {
    setTestingId(platformId);
    const res = await onTestAdapter(platformId);
    setTestMessages((prev) => ({
      ...prev,
      [platformId]: { ok: res.ok, text: res.message },
    }));
    setTestingId(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="summary-banner">
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
            <PlugZap size={18} color="#FF7A1A" />
            过日子 · 联盟 API 代理中心
          </div>
          <div style={{ fontSize: 12, opacity: 0.82, marginTop: 4 }}>
            支持淘宝客 / 京东联盟 / 多多进宝 / 美团 / 携程服务端签名代理
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#52FF9B' }}>
            {enabledCount}/{configs.length}
          </div>
          <div style={{ fontSize: 11, opacity: 0.78 }}>已启用通道</div>
        </div>
      </div>

      {/* 后端真实代理服务状态卡片 */}
      <div className="adapter-card" style={{ borderColor: proxyHealth?.ok ? '#BBF7D0' : '#FED7AA' }}>
        <div className="adapter-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Server size={18} color={proxyHealth?.ok ? '#0F9D58' : '#EA580C'} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>
                后端联盟 API 代理服务：{proxyHealth?.ok ? '在线运行中' : '未检测到本地代理'}
              </div>
              <div style={{ fontSize: 11, color: '#5C6578', marginTop: 2 }}>
                {proxyHealth?.ok
                  ? `已加载真实密钥 ${proxyHealth.configuredCount}/${proxyHealth.totalPlatforms} 个 · 持久化存储已就绪`
                  : '运行 npm run server 启动代理，或继续使用前端离线仿真模式'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="mode-btn"
            onClick={async () => {
              setRefreshingHealth(true);
              await onRefreshProxyHealth();
              setRefreshingHealth(false);
            }}
          >
            {refreshingHealth ? '检测中...' : '刷新状态'}
          </button>
        </div>
      </div>

      {configs.map((cfg) => {
        const msg = testMessages[cfg.platformId];
        return (
          <div key={cfg.platformId} className="adapter-card">
            <div className="adapter-top">
              <div className="adapter-meta">
                <span className="adapter-dot" style={{ backgroundColor: cfg.brandColor }} />
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800 }}>{cfg.platformName}</div>
                  <div style={{ fontSize: 11, color: '#8B95A7' }}>
                    支持：{cfg.categories.map((c) => CATEGORY_LABEL[c]).join(' / ')} · 延迟{' '}
                    {cfg.avgLatencyMs}ms
                  </div>
                </div>
              </div>

              <button
                type="button"
                className={`switch-btn ${cfg.enabled ? 'on' : ''}`}
                aria-label={`切换${cfg.platformName}`}
                onClick={() => onUpdateConfig(cfg.platformId, { enabled: !cfg.enabled })}
              >
                <span className="switch-knob" />
              </button>
            </div>

            <div className="adapter-controls">
              <button
                type="button"
                className={`mode-btn ${cfg.mode === 'mock' ? 'active' : ''}`}
                onClick={() => onUpdateConfig(cfg.platformId, { mode: 'mock' })}
              >
                内置高仿真引擎
              </button>
              <button
                type="button"
                className={`mode-btn ${cfg.mode === 'api' ? 'active' : ''}`}
                onClick={() => onUpdateConfig(cfg.platformId, { mode: 'api' })}
              >
                官方开放平台 API
              </button>
              <button
                type="button"
                className="mode-btn"
                style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={() => handleTest(cfg.platformId)}
                disabled={testingId === cfg.platformId}
              >
                <RefreshCw size={12} />
                {testingId === cfg.platformId ? '检测中...' : '测试连接'}
              </button>
            </div>

            {cfg.mode === 'api' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <input
                  className="endpoint-input"
                  value={cfg.apiEndpoint}
                  onChange={(e) =>
                    onUpdateConfig(cfg.platformId, { apiEndpoint: e.target.value })
                  }
                  placeholder="输入开放平台 HTTPS 网关地址"
                />
                <div
                  style={{
                    fontSize: 11,
                    color: '#5C6578',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <ShieldCheck size={13} color="#2563EB" />
                  凭证槽位：{cfg.apiKeyHint}（生产环境建议通过后端代理签发）
                </div>
              </div>
            )}

            {msg && (
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: msg.ok ? '#0F9D58' : '#DC2626',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <CheckCircle2 size={13} />
                {msg.text}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

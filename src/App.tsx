import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Bookmark,
  Crown,
  PlugZap,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { AdapterRegistry } from './adapters/registry';
import { AddCustomItemSheet } from './components/AddCustomItemSheet';
import { ComparisonCard } from './components/ComparisonCard';
import { ComparisonDetailSheet } from './components/ComparisonDetailSheet';
import { PlatformAdaptersView } from './components/PlatformAdaptersView';
import { PriceAlertSheet } from './components/PriceAlertSheet';
import { evaluateItemOffers, roundMoney } from './engine/pricingEngine';
import {
  checkAllPriceAlerts,
  fetchCustomItems,
  fetchPriceAlerts,
  fetchProxyHealth,
  removePriceAlert,
  saveCustomItem,
  testPlatformViaProxy,
  upsertPriceAlert,
} from './services/proxyApi';
import {
  CategoryId,
  ComparisonItem,
  PlatformAdapterConfig,
  PriceAlert,
  PricingOptions,
  ProxyHealthStatus,
} from './types/pricing';

type NavTab = 'compare' | 'favorites' | 'adapters';

const CATEGORY_TABS: Array<{ id: CategoryId | 'all'; label: string; icon: string }> = [
  { id: 'all', label: '全网精选', icon: '⚡' },
  { id: 'digital', label: '数码电子', icon: '📱' },
  { id: 'appliance', label: '家电家居', icon: '📺' },
  { id: 'clothing', label: '服饰鞋包', icon: '🧥' },
  { id: 'daily', label: '日用小物', icon: '🧻' },
  { id: 'food_beauty', label: '食品美妆', icon: '✨' },
  { id: 'flight', label: '机票', icon: '✈️' },
  { id: 'hotel', label: '酒店', icon: '🏨' },
  { id: 'delivery', label: '外卖团购', icon: '🍔' },
];

const HOT_KEYWORDS = ['TCL电视', '车厘子', 'PS5', 'AirPods', '小棕瓶', '三亚酒店', '上海 广州', '冲锋衣', '霸王茶姬'];

export const App: React.FC = () => {
  const registryRef = useRef<AdapterRegistry>(new AdapterRegistry());

  const [activeNav, setActiveNav] = useState<NavTab>('compare');
  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [platformConfigs, setPlatformConfigs] = useState<PlatformAdapterConfig[]>(() =>
    registryRef.current.getConfigs()
  );
  const [proxyHealth, setProxyHealth] = useState<ProxyHealthStatus | null>(null);
  const [customItems, setCustomItems] = useState<ComparisonItem[]>([]);
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([
    'goods-iphone-16-pro',
    'delivery-mcd-combo',
  ]);
  const [pricingOptions, setPricingOptions] = useState<PricingOptions>({
    includeMemberBenefits: true,
    includeCashback: true,
  });
  const [selectedItem, setSelectedItem] = useState<ComparisonItem | null>(null);
  const [showAddCustom, setShowAddCustom] = useState<boolean>(false);
  const [alertTarget, setAlertTarget] = useState<{
    item: ComparisonItem;
    currentLowestPrice: number;
  } | null>(null);
  const [checkingAlerts, setCheckingAlerts] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // 初始化时同步后端联盟代理健康状态、自定义比价条目与降价提醒
  useEffect(() => {
    void (async () => {
      const [health, savedCustom, savedAlerts] = await Promise.all([
        fetchProxyHealth(),
        fetchCustomItems(),
        fetchPriceAlerts(),
      ]);
      setProxyHealth(health);
      setCustomItems(savedCustom);
      setPriceAlerts(savedAlerts);
    })();
  }, []);

  const enabledPlatformIds = useMemo(
    () => new Set(platformConfigs.filter((c) => c.enabled).map((c) => c.platformId)),
    [platformConfigs]
  );

  const allEvaluatedMap = useMemo(() => {
    const allItems = registryRef.current.searchCatalog('', 'all', customItems);
    const map = new Map<string, { item: ComparisonItem; lowestPrice: number }>();
    for (const item of allItems) {
      const evals = evaluateItemOffers(
        item.offers,
        pricingOptions,
        item.isCustom ? undefined : enabledPlatformIds
      );
      if (evals.length > 0) {
        map.set(item.id, { item, lowestPrice: evals[0].breakdown.finalPrice });
      }
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customItems, pricingOptions, platformConfigs, enabledPlatformIds]);

  const catalogItems = useMemo(
    () => registryRef.current.searchCatalog(searchQuery, activeCategory, customItems),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searchQuery, activeCategory, platformConfigs, customItems]
  );

  const evaluatedCatalog = useMemo(() => {
    return catalogItems
      .map((item) => ({
        item,
        evaluatedOffers: evaluateItemOffers(
          item.offers,
          pricingOptions,
          item.isCustom ? undefined : enabledPlatformIds
        ),
      }))
      .filter((entry) => entry.evaluatedOffers.length > 0);
  }, [catalogItems, pricingOptions, enabledPlatformIds]);

  const favoriteEntries = useMemo(() => {
    const allItems = registryRef.current.searchCatalog('', 'all', customItems);
    return allItems
      .filter((item) => favoriteIds.includes(item.id))
      .map((item) => ({
        item,
        evaluatedOffers: evaluateItemOffers(
          item.offers,
          pricingOptions,
          item.isCustom ? undefined : enabledPlatformIds
        ),
      }))
      .filter((entry) => entry.evaluatedOffers.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoriteIds, pricingOptions, enabledPlatformIds, customItems]);

  const totalFavoriteSavings = useMemo(() => {
    const sum = favoriteEntries.reduce(
      (acc, entry) => acc + (entry.evaluatedOffers[0]?.breakdown.totalSaved ?? 0),
      0
    );
    return roundMoney(sum);
  }, [favoriteEntries]);

  const alertByItemId = useMemo(() => {
    const map = new Map<string, PriceAlert>();
    for (const a of priceAlerts) {
      map.set(a.itemId, a);
    }
    return map;
  }, [priceAlerts]);

  const triggeredAlerts = useMemo(() => {
    return priceAlerts.filter((a) => {
      const live = allEvaluatedMap.get(a.itemId)?.lowestPrice ?? a.currentLowestPrice;
      return live <= a.targetPrice;
    });
  }, [priceAlerts, allEvaluatedMap]);

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(id);
      showToast(exists ? '已移出省钱清单' : '已加入省钱清单');
      return exists ? prev.filter((item) => item !== id) : [...prev, id];
    });
  };

  const handleSaveCustomItem = async (newItem: ComparisonItem) => {
    await saveCustomItem(newItem);
    setCustomItems((prev) => [newItem, ...prev.filter((x) => x.id !== newItem.id)]);
    setActiveCategory('all');
    setActiveNav('compare');
    showToast(`已添加「${newItem.title}」并完成智能比价`);
  };

  const handleSaveAlert = async (targetPrice: number) => {
    if (!alertTarget) return;
    const saved = await upsertPriceAlert({
      itemId: alertTarget.item.id,
      itemTitle: alertTarget.item.title,
      category: alertTarget.item.category,
      targetPrice,
      currentLowestPrice: alertTarget.currentLowestPrice,
    });
    setPriceAlerts((prev) => [saved, ...prev.filter((a) => a.itemId !== saved.itemId)]);
    showToast(
      saved.triggered
        ? `目标价 ¥${targetPrice} 已达成！现在即可入手`
        : `已开启降价提醒：低于 ¥${targetPrice} 时通知你`
    );
  };

  const handleDeleteAlert = async (alertId: string) => {
    await removePriceAlert(alertId);
    setPriceAlerts((prev) => prev.filter((a) => a.id !== alertId));
    showToast('已取消该降价提醒');
  };

  const handleCheckAlertsNow = async () => {
    setCheckingAlerts(true);
    const latestPrices: Record<string, number> = {};
    for (const [id, entry] of allEvaluatedMap.entries()) {
      latestPrices[id] = entry.lowestPrice;
    }
    const res = await checkAllPriceAlerts(latestPrices);
    setPriceAlerts(res.alerts);
    setCheckingAlerts(false);
    showToast(
      res.triggeredCount > 0
        ? `巡检完成：${res.triggeredCount} 项已跌破目标价！`
        : '巡检完成：暂未跌破设定目标价'
    );
  };

  const handleUpdateAdapter = (platformId: string, patch: Partial<PlatformAdapterConfig>) => {
    const next = registryRef.current.updateConfig(platformId, patch);
    setPlatformConfigs(next);
  };

  const handleTestAdapter = async (platformId: string) => {
    const target = platformConfigs.find((c) => c.platformId === platformId);
    if (target) {
      const proxyRes = await testPlatformViaProxy({
        platformId,
        mode: target.mode,
        apiEndpoint: target.apiEndpoint,
      });
      if (proxyRes) {
        handleUpdateAdapter(platformId, {
          avgLatencyMs: proxyRes.latencyMs,
          lastCheckedAt: '刚刚',
        });
        return proxyRes;
      }
    }
    const fallback = await registryRef.current.testAdapter(platformId);
    setPlatformConfigs(registryRef.current.getConfigs());
    return fallback;
  };

  const handleRefreshProxyHealth = async () => {
    const health = await fetchProxyHealth();
    setProxyHealth(health);
    showToast(health?.ok ? '后端联盟代理连接正常' : '未连接到本地代理服务');
  };

  const handleJumpPlatform = (platformName: string, url: string) => {
    showToast(`正在前往 ${platformName}（新标签打开）`);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="app-viewport">
      <div className="app-shell">
        {toastMsg && <div className="toast-bar">{toastMsg}</div>}

        {/* 顶部品牌与聚合搜索区 */}
        <header className="hero-header">
          <div className="hero-inner">
            <div className="brand-row">
              <div className="brand-title-wrap">
                <div className="brand-logo">过</div>
                <div>
                  <div className="brand-name">过日子</div>
                  <div className="brand-sub">精明比价 · 算清每一张券的真实到手价</div>
                </div>
              </div>

              {/* 桌面端顶部导航 */}
              <div className="desktop-nav">
                <button
                  type="button"
                  className={`desktop-nav-btn ${activeNav === 'compare' ? 'active' : ''}`}
                  onClick={() => setActiveNav('compare')}
                >
                  <Search size={14} /> 全网比价
                </button>
                <button
                  type="button"
                  className={`desktop-nav-btn ${activeNav === 'favorites' ? 'active' : ''}`}
                  onClick={() => setActiveNav('favorites')}
                >
                  <Bookmark size={14} /> 省钱清单 ({favoriteIds.length})
                </button>
                <button
                  type="button"
                  className={`desktop-nav-btn ${activeNav === 'adapters' ? 'active' : ''}`}
                  onClick={() => setActiveNav('adapters')}
                >
                  <PlugZap size={14} /> 平台代理 ({enabledPlatformIds.size})
                </button>
              </div>

              <button
                type="button"
                className="header-add-btn"
                onClick={() => setShowAddCustom(true)}
              >
                <Plus size={14} />
                <span>记一笔</span>
              </button>
            </div>

            {activeNav === 'compare' && (
              <>
                <div className="search-box">
                  <Search size={18} color="#8B95A7" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜任意商品、TCL电视、车厘子、机票航线、酒店或外卖…"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      aria-label="清空搜索"
                      onClick={() => setSearchQuery('')}
                    >
                      <X size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="search-submit-pill"
                    onClick={() => {
                      if (!searchQuery.trim()) {
                        setSearchQuery('TCL电视');
                      }
                    }}
                  >
                    全网比价
                  </button>
                </div>

                <div className="hot-tags">
                  <span style={{ fontSize: 11, opacity: 0.8, flexShrink: 0 }}>大家在搜：</span>
                  {HOT_KEYWORDS.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      className="hot-tag-chip"
                      onClick={() => {
                        setSearchQuery(kw);
                        setActiveCategory('all');
                      }}
                    >
                      {kw}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </header>

        {/* 主内容区 */}
        <main className="main-content">
          {activeNav === 'compare' && (
            <>
              {/* 降价命中通知横幅 */}
              {triggeredAlerts.length > 0 && (
                <button
                  type="button"
                  className="alert-notice-banner"
                  onClick={() => setActiveNav('favorites')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <BellRing size={15} />
                    <span>
                      好价提醒：{triggeredAlerts.length} 项已达目标价（{triggeredAlerts[0].itemTitle.slice(0, 14)}…）
                    </span>
                  </span>
                  <span style={{ fontWeight: 800 }}>去查看 →</span>
                </button>
              )}

              {/* 四大品类切换 */}
              <div className="category-strip">
                {CATEGORY_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`category-btn ${activeCategory === tab.id ? 'active' : ''}`}
                    onClick={() => setActiveCategory(tab.id)}
                  >
                    <span className="category-icon">{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* 智能算价引擎偏好开关 */}
              <div className="pricing-controls-bar">
                <div className="pricing-controls-title">
                  <SlidersHorizontal size={14} color="#FF4D2D" />
                  <span>到手价算价偏好</span>
                </div>
                <div className="toggle-pills">
                  <button
                    type="button"
                    className={`toggle-pill ${pricingOptions.includeMemberBenefits ? 'active' : ''}`}
                    onClick={() =>
                      setPricingOptions((prev) => ({
                        ...prev,
                        includeMemberBenefits: !prev.includeMemberBenefits,
                      }))
                    }
                  >
                    <Crown size={12} />
                    会员权益
                  </button>
                  <button
                    type="button"
                    className={`toggle-pill ${pricingOptions.includeCashback ? 'active' : ''}`}
                    onClick={() =>
                      setPricingOptions((prev) => ({
                        ...prev,
                        includeCashback: !prev.includeCashback,
                      }))
                    }
                  >
                    <Wallet size={12} />
                    含返现折现
                  </button>
                </div>
              </div>

              {/* 比价结果列表 */}
              {evaluatedCatalog.length === 0 ? (
                <div className="empty-state">
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>未找到匹配的比价结果</div>
                  <div style={{ fontSize: 12 }}>
                    可以清空搜索词，或点击右上角「记一笔」手动添加比价
                  </div>
                </div>
              ) : (
                <div className="card-list">
                  {evaluatedCatalog.map(({ item, evaluatedOffers }) => (
                    <ComparisonCard
                      key={item.id}
                      item={item}
                      evaluatedOffers={evaluatedOffers}
                      isFavorite={favoriteIds.includes(item.id)}
                      priceAlert={alertByItemId.get(item.id)}
                      onToggleFavorite={toggleFavorite}
                      onOpenAlert={(targetItem, lowestPrice) =>
                        setAlertTarget({ item: targetItem, currentLowestPrice: lowestPrice })
                      }
                      onSelect={setSelectedItem}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {activeNav === 'favorites' && (
            <>
              <div className="summary-banner">
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={17} color="#FFD166" />
                    过日子 · 省钱与降价监控
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>
                    清单 {favoriteEntries.length} 项 · 降价提醒 {priceAlerts.length} 项
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 22, fontWeight: 800, color: '#FFD166' }}>
                    ¥{totalFavoriteSavings}
                  </div>
                  <div style={{ fontSize: 11, opacity: 0.78 }}>预计累计省下</div>
                </div>
              </div>

              {/* 降价提醒监控专区 */}
              <div className="section-card" style={{ marginBottom: 12 }}>
                <div className="section-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <BellRing size={15} color="#FF4D2D" />
                    降价提醒监控（{priceAlerts.length}）
                  </span>
                  <button
                    type="button"
                    className="mode-btn active"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    disabled={checkingAlerts}
                    onClick={handleCheckAlertsNow}
                  >
                    <RefreshCw size={12} />
                    {checkingAlerts ? '巡检中...' : '立即巡检价格'}
                  </button>
                </div>

                {priceAlerts.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#8B95A7', padding: '8px 0' }}>
                    点击任意比价卡片右上角铃铛图标，即可设置目标价降价提醒。
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {priceAlerts.map((alert) => {
                      const liveLowest =
                        allEvaluatedMap.get(alert.itemId)?.lowestPrice ?? alert.currentLowestPrice;
                      const hit = liveLowest <= alert.targetPrice;
                      return (
                        <div key={alert.id} className={`alert-item-row ${hit ? 'hit' : ''}`}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {alert.itemTitle}
                            </div>
                            <div style={{ fontSize: 11, color: '#5C6578', marginTop: 3 }}>
                              目标价 <strong>¥{alert.targetPrice}</strong> · 当前最低{' '}
                              <strong style={{ color: hit ? '#0F9D58' : '#FF4D2D' }}>
                                ¥{liveLowest}
                              </strong>
                              {hit ? '（已达标，可入手！）' : `（还差 ¥${roundMoney(liveLowest - alert.targetPrice)}）`}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="icon-danger-btn"
                            aria-label="删除提醒"
                            onClick={() => handleDeleteAlert(alert.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {favoriteEntries.length === 0 ? (
                <div className="empty-state">
                  <div style={{ fontSize: 32, marginBottom: 8 }}>💛</div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>省钱清单还是空的</div>
                  <div style={{ fontSize: 12 }}>
                    在首页点击任意卡片右上角心形图标即可加入追踪
                  </div>
                </div>
              ) : (
                <div className="card-list">
                  {favoriteEntries.map(({ item, evaluatedOffers }) => (
                    <ComparisonCard
                      key={item.id}
                      item={item}
                      evaluatedOffers={evaluatedOffers}
                      isFavorite={true}
                      priceAlert={alertByItemId.get(item.id)}
                      onToggleFavorite={toggleFavorite}
                      onOpenAlert={(targetItem, lowestPrice) =>
                        setAlertTarget({ item: targetItem, currentLowestPrice: lowestPrice })
                      }
                      onSelect={setSelectedItem}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {activeNav === 'adapters' && (
            <PlatformAdaptersView
              configs={platformConfigs}
              proxyHealth={proxyHealth}
              onRefreshProxyHealth={handleRefreshProxyHealth}
              onUpdateConfig={handleUpdateAdapter}
              onTestAdapter={handleTestAdapter}
            />
          )}
        </main>

        {/* 底部原生 APP 导航栏 */}
        <nav className="bottom-nav">
          <button
            type="button"
            className={`nav-item ${activeNav === 'compare' ? 'active' : ''}`}
            onClick={() => setActiveNav('compare')}
          >
            <Search size={20} />
            <span>全网比价</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeNav === 'favorites' ? 'active' : ''}`}
            onClick={() => setActiveNav('favorites')}
          >
            <Bookmark size={20} />
            <span>省钱清单</span>
            {favoriteIds.length + triggeredAlerts.length > 0 && (
              <span className="nav-badge">{favoriteIds.length + triggeredAlerts.length}</span>
            )}
          </button>
          <button
            type="button"
            className={`nav-item ${activeNav === 'adapters' ? 'active' : ''}`}
            onClick={() => setActiveNav('adapters')}
          >
            <PlugZap size={20} />
            <span>平台代理</span>
          </button>
        </nav>

        {/* 交互式智能算价明细抽屉 */}
        {selectedItem && (
          <ComparisonDetailSheet
            item={selectedItem}
            baseOptions={pricingOptions}
            enabledPlatformIds={
              selectedItem.isCustom
                ? new Set(selectedItem.offers.map((o) => o.platformId))
                : enabledPlatformIds
            }
            isFavorite={favoriteIds.includes(selectedItem.id)}
            onToggleFavorite={toggleFavorite}
            onClose={() => setSelectedItem(null)}
            onJumpPlatform={handleJumpPlatform}
          />
        )}

        {/* 自定义添加比价抽屉 */}
        {showAddCustom && (
          <AddCustomItemSheet
            onClose={() => setShowAddCustom(false)}
            onSave={handleSaveCustomItem}
          />
        )}

        {/* 降价提醒设置抽屉 */}
        {alertTarget && (
          <PriceAlertSheet
            item={alertTarget.item}
            currentLowestPrice={alertTarget.currentLowestPrice}
            existingAlert={alertByItemId.get(alertTarget.item.id)}
            onClose={() => setAlertTarget(null)}
            onSaveAlert={handleSaveAlert}
            onDeleteAlert={handleDeleteAlert}
          />
        )}
      </div>
    </div>
  );
};

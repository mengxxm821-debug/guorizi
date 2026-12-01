import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { CategoryId, ComparisonItem, PlatformOffer } from '../types/pricing';

interface AddCustomItemSheetProps {
  onClose: () => void;
  onSave: (item: ComparisonItem) => Promise<void>;
}

interface DraftOffer {
  id: string;
  platformName: string;
  listedPrice: string;
  extraFee: string;
  discountAmount: string;
  discountLabel: string;
}

const CATEGORY_PRESETS: Record<
  CategoryId,
  { label: string; emoji: string; gradient: string; defaultPlatforms: string[] }
> = {
  digital: {
    label: '数码电子',
    emoji: '📱',
    gradient: 'linear-gradient(135deg, #2D3142 0%, #4F5D75 100%)',
    defaultPlatforms: ['抖音商城', '京东自营'],
  },
  appliance: {
    label: '家电家居',
    emoji: '🏠',
    gradient: 'linear-gradient(135deg, #0F766E 0%, #14B8A6 100%)',
    defaultPlatforms: ['抖音商城', '京东自营'],
  },
  clothing: {
    label: '服饰鞋包',
    emoji: '🧥',
    gradient: 'linear-gradient(135deg, #BE123C 0%, #FB7185 100%)',
    defaultPlatforms: ['抖音商城', '淘宝 / 天猫'],
  },
  daily: {
    label: '日用小物',
    emoji: '🧻',
    gradient: 'linear-gradient(135deg, #0284C7 0%, #38BDF8 100%)',
    defaultPlatforms: ['抖音商城', '拼多多百亿补贴'],
  },
  food_beauty: {
    label: '食品美妆',
    emoji: '✨',
    gradient: 'linear-gradient(135deg, #991B1B 0%, #EC4899 100%)',
    defaultPlatforms: ['抖音商城', '京东自营'],
  },
  flight: {
    label: '机票',
    emoji: '✈️',
    gradient: 'linear-gradient(135deg, #1D4ED8 0%, #38BDF8 100%)',
    defaultPlatforms: ['飞猪旅行', '携程旅行'],
  },
  hotel: {
    label: '酒店',
    emoji: '🏨',
    gradient: 'linear-gradient(135deg, #7C3AED 0%, #C084FC 100%)',
    defaultPlatforms: ['抖音团购 / 小时达', '美团酒店'],
  },
  delivery: {
    label: '外卖团购',
    emoji: '🍔',
    gradient: 'linear-gradient(135deg, #DC2626 0%, #F97316 100%)',
    defaultPlatforms: ['抖音团购 / 小时达', '美团外卖'],
  },
};

const PLATFORM_COLORS = ['#161823', '#E1251B', '#FF5000', '#2577E3', '#0093FF', '#0F9D58'];

/**
 * 自定义添加比价条目抽屉（支持七大生活品类多平台录价并即时参与智能算价）
 */
export const AddCustomItemSheet: React.FC<AddCustomItemSheetProps> = ({ onClose, onSave }) => {
  const [category, setCategory] = useState<CategoryId>('digital');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [offers, setOffers] = useState<DraftOffer[]>([
    {
      id: 'draft-1',
      platformName: '抖音商城',
      listedPrice: '',
      extraFee: '0',
      discountAmount: '0',
      discountLabel: '抖音超值购/直播间券',
    },
    {
      id: 'draft-2',
      platformName: '京东自营',
      listedPrice: '',
      extraFee: '0',
      discountAmount: '0',
      discountLabel: '平台满减/优惠券',
    },
  ]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCategoryChange = (next: CategoryId) => {
    setCategory(next);
    const defaults = CATEGORY_PRESETS[next].defaultPlatforms;
    setOffers((prev) =>
      prev.map((row, idx) => ({
        ...row,
        platformName: defaults[idx] ?? row.platformName,
      }))
    );
  };

  const addOfferRow = () => {
    setOffers((prev) => [
      ...prev,
      {
        id: `draft-${Date.now()}`,
        platformName: `自定义平台 ${prev.length + 1}`,
        listedPrice: '',
        extraFee: '0',
        discountAmount: '0',
        discountLabel: '通用红包/券',
      },
    ]);
  };

  const updateOfferRow = (id: string, patch: Partial<DraftOffer>) => {
    setOffers((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeOfferRow = (id: string) => {
    if (offers.length <= 1) return;
    setOffers((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('请先填写要比价的名称（如商品名、航线、酒店或外卖套餐）');
      return;
    }

    const validOffers: PlatformOffer[] = [];
    for (let i = 0; i < offers.length; i++) {
      const row = offers[i];
      const listed = Number(row.listedPrice);
      const extra = Math.max(0, Number(row.extraFee) || 0);
      const disc = Math.max(0, Number(row.discountAmount) || 0);
      if (!row.platformName.trim() || !Number.isFinite(listed) || listed <= 0) {
        continue;
      }
      validOffers.push({
        id: `custom-offer-${Date.now()}-${i}`,
        platformId: `custom_${i}_${row.platformName.trim()}`,
        platformName: row.platformName.trim(),
        platformColor: PLATFORM_COLORS[i % PLATFORM_COLORS.length],
        listedPrice: listed,
        extraFees:
          extra > 0
            ? [{ id: `cfee-${i}`, label: category === 'flight' ? '机建燃油费' : '配送/附加费', amount: extra }]
            : [],
        discounts:
          disc > 0
            ? [
                {
                  id: `cdisc-${Date.now()}-${i}`,
                  label: row.discountLabel.trim() || '满减/优惠券',
                  kind: 'platform_coupon',
                  minSpend: 0,
                  amount: disc,
                },
              ]
            : [],
        badges: ['用户自建比价'],
        merchantName: `${row.platformName.trim()}（手动录入）`,
        fulfillmentInfo: '随时可编辑或设置降价提醒',
        rating: 4.9,
        deepLink: 'https://www.baidu.com/',
        updatedAt: '刚刚',
      });
    }

    if (validOffers.length === 0) {
      setError('请至少填写 1 个有效的平台标价（大于 0）');
      return;
    }

    const lowestNet = Math.min(
      ...validOffers.map((o) => {
        const extra = o.extraFees.reduce((s, f) => s + f.amount, 0);
        const disc = o.discounts.reduce((s, d) => s + (d.amount ?? 0), 0);
        return Math.max(0, Math.round((o.listedPrice + extra - disc) * 100) / 100);
      })
    );

    const preset = CATEGORY_PRESETS[category];
    const newItem: ComparisonItem = {
      id: `custom-${Date.now()}`,
      category,
      title: cleanTitle,
      subtitle: subtitle.trim() || `自建${preset.label}比价 · 已录入 ${validOffers.length} 个平台`,
      coverEmoji: preset.emoji,
      coverGradient: preset.gradient,
      specs: ['自定义比价', `${validOffers.length}平台对比`],
      heatCount: 100,
      historyLow30d: lowestNet,
      priceHistory: [
        { date: '昨日', lowestPrice: Math.round((lowestNet * 1.04) * 100) / 100 },
        { date: '今日', lowestPrice: lowestNet },
      ],
      offers: validOffers,
      isCustom: true,
    };

    setSubmitting(true);
    try {
      await onSave(newItem);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>记一笔比价（自定义添加）</div>
            <div style={{ fontSize: 11, color: '#5C6578', marginTop: 2 }}>
              录入各平台标价、优惠券与配送/税费，自动算清哪家最省
            </div>
          </div>
          <button type="button" className="close-btn" aria-label="关闭" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form className="sheet-body" onSubmit={handleSubmit}>
          <div className="section-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="form-label">选择品类</div>
            <div className="mini-cat-row">
              {(Object.keys(CATEGORY_PRESETS) as CategoryId[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`mini-cat-btn ${category === cat ? 'active' : ''}`}
                  onClick={() => handleCategoryChange(cat)}
                >
                  {CATEGORY_PRESETS[cat].emoji} {CATEGORY_PRESETS[cat].label}
                </button>
              ))}
            </div>

            <div>
              <div className="form-label">比价名称 *</div>
              <input
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：戴森吹风机 HD15 / 霸王茶姬伯牙绝弦"
              />
            </div>

            <div>
              <div className="form-label">备注 / 规格（可选）</div>
              <input
                className="form-input"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="例如：国行礼盒装 / 2杯大杯去冰"
              />
            </div>
          </div>

          <div className="section-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="section-title" style={{ marginBottom: 0 }}>
              <span>各平台报价录入</span>
              <button type="button" className="text-action-btn" onClick={addOfferRow}>
                <Plus size={14} /> 添加平台
              </button>
            </div>

            {offers.map((row, index) => (
              <div key={row.id} className="draft-offer-box">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <input
                    className="form-input"
                    style={{ fontWeight: 700, padding: '6px 9px', maxWidth: '72%' }}
                    value={row.platformName}
                    onChange={(e) => updateOfferRow(row.id, { platformName: e.target.value })}
                    placeholder={`平台 ${index + 1} 名称`}
                  />
                  {offers.length > 1 && (
                    <button
                      type="button"
                      className="icon-danger-btn"
                      aria-label="删除平台"
                      onClick={() => removeOfferRow(row.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                <div className="offer-input-grid">
                  <div>
                    <div className="mini-field-label">标价 (¥) *</div>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-input"
                      value={row.listedPrice}
                      onChange={(e) => updateOfferRow(row.id, { listedPrice: e.target.value })}
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <div className="mini-field-label">附加/配送费 (¥)</div>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-input"
                      value={row.extraFee}
                      onChange={(e) => updateOfferRow(row.id, { extraFee: e.target.value })}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <div className="mini-field-label">优惠/券减 (¥)</div>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-input"
                      value={row.discountAmount}
                      onChange={(e) => updateOfferRow(row.id, { discountAmount: e.target.value })}
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && <div className="form-error">{error}</div>}

          <button type="submit" className="go-order-btn" disabled={submitting}>
            {submitting ? '保存中...' : '保存并立即开始智能比价'}
          </button>
        </form>
      </div>
    </div>
  );
};

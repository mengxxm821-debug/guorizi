import React, { useMemo, useState } from 'react';
import { Calculator, Copy, ExternalLink, Heart, TrendingDown, X } from 'lucide-react';
import { evaluateItemOffers } from '../engine/pricingEngine';
import { ComparisonItem, PricingOptions } from '../types/pricing';
import { buildPlatformSearchUrl, extractSearchKeyword } from '../utils/platformLinks';
import { PriceTrendChart } from './PriceTrendChart';

interface ComparisonDetailSheetProps {
  item: ComparisonItem;
  baseOptions: PricingOptions;
  enabledPlatformIds: Set<string>;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
  onJumpPlatform: (platformName: string, url: string) => void;
}

/**
 * 底部抽屉：全平台排行榜 + 交互式优惠券/满减/红包智能算价器 + 历史价格趋势
 */
export const ComparisonDetailSheet: React.FC<ComparisonDetailSheetProps> = ({
  item,
  baseOptions,
  enabledPlatformIds,
  isFavorite,
  onToggleFavorite,
  onClose,
  onJumpPlatform,
}) => {
  const [disabledDiscountIds, setDisabledDiscountIds] = useState<string[]>([]);
  const [customExtraRedPacket, setCustomExtraRedPacket] = useState<number>(0);

  const localOptions: PricingOptions = useMemo(
    () => ({
      ...baseOptions,
      disabledDiscountIds,
      customExtraRedPacket,
    }),
    [baseOptions, disabledDiscountIds, customExtraRedPacket]
  );

  const evaluatedOffers = useMemo(
    () => evaluateItemOffers(item.offers, localOptions, enabledPlatformIds),
    [item.offers, localOptions, enabledPlatformIds]
  );

  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    evaluatedOffers[0]?.offer.id ?? ''
  );

  const activeOfferId = evaluatedOffers.some((e) => e.offer.id === selectedOfferId)
    ? selectedOfferId
    : evaluatedOffers[0]?.offer.id ?? '';

  const toggleDiscountRule = (ruleId: string) => {
    setDisabledDiscountIds((prev) =>
      prev.includes(ruleId) ? prev.filter((id) => id !== ruleId) : [...prev, ruleId]
    );
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {item.coverEmoji} {item.title}
            </div>
            <div style={{ fontSize: 11, color: '#5C6578', marginTop: 2 }}>{item.subtitle}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="close-btn"
              aria-label="收藏"
              onClick={() => onToggleFavorite(item.id)}
              style={{ color: isFavorite ? '#FF4D2D' : '#5C6578' }}
            >
              <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
            <button type="button" className="close-btn" aria-label="关闭" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="sheet-body">
          {/* 附加自定义通用红包试算 */}
          <div className="extra-redpacket-row">
            <div>
              <div style={{ fontWeight: 700, color: '#9A3412' }}>手里还有通用红包 / 支付立减？</div>
              <div style={{ fontSize: 11, color: '#C2410C' }}>输入金额实时重算全平台最终到手价</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontWeight: 700, color: '#EA580C' }}>-¥</span>
              <input
                type="number"
                min={0}
                max={2000}
                step={1}
                className="extra-redpacket-input"
                value={customExtraRedPacket || ''}
                placeholder="0"
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setCustomExtraRedPacket(val);
                }}
              />
            </div>
          </div>

          {/* 全平台智能比价榜与算价账单 */}
          <div className="section-card">
            <h4 className="section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Calculator size={15} color="#FF4D2D" />
                全平台真实到手价对比（点击展开算价）
              </span>
              <span style={{ fontSize: 11, color: '#8B95A7', fontWeight: 500 }}>
                共 {evaluatedOffers.length} 家
              </span>
            </h4>

            {evaluatedOffers.map((entry, index) => {
              const isSelected = entry.offer.id === activeOfferId;
              return (
                <div
                  key={entry.offer.id}
                  className={`offer-detail-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelectedOfferId(entry.offer.id)}
                >
                  <div className="offer-detail-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 7,
                          background: index === 0 ? '#FF4D2D' : '#EEF1F6',
                          color: index === 0 ? '#FFF' : '#5C6578',
                          fontSize: 11,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {index + 1}
                      </span>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span
                            className="platform-dot"
                            style={{ backgroundColor: entry.offer.platformColor }}
                          />
                          <span style={{ fontWeight: 800, fontSize: 14 }}>
                            {entry.offer.platformName}
                          </span>
                          {entry.isLowest && (
                            <span
                              style={{
                                fontSize: 10,
                                background: '#FF4D2D',
                                color: '#FFF',
                                padding: '1px 6px',
                                borderRadius: 5,
                                fontWeight: 700,
                              }}
                            >
                              全网最低
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: '#5C6578', marginTop: 2 }}>
                          {entry.offer.merchantName} · {entry.offer.fulfillmentInfo}
                        </div>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 19, fontWeight: 800, color: entry.isLowest ? '#FF4D2D' : '#141824' }}>
                        ¥{entry.breakdown.finalPrice}
                      </div>
                      <div style={{ fontSize: 10, color: '#0F9D58', fontWeight: 700 }}>
                        {entry.breakdown.totalSaved > 0
                          ? `共省 ¥${entry.breakdown.totalSaved}`
                          : `标价 ¥${entry.breakdown.listedPrice}`}
                      </div>
                    </div>
                  </div>

                  <div className="offer-badges">
                    {entry.offer.badges.map((b) => (
                      <span key={b} className="offer-badge">
                        {b}
                      </span>
                    ))}
                  </div>

                  {/* 展开当前选中平台的逐项算价明细 */}
                  {isSelected && (
                    <div className="breakdown-box" onClick={(e) => e.stopPropagation()}>
                      <div className="breakdown-line">
                        <span style={{ color: '#5C6578' }}>平台展示标价</span>
                        <strong>¥{entry.breakdown.listedPrice}</strong>
                      </div>

                      {entry.breakdown.effectiveExtraFees.map((fee) => (
                        <div key={fee.label} className="breakdown-line">
                          <span style={{ color: '#5C6578' }}>{fee.label}</span>
                          <span
                            style={{
                              fontWeight: 700,
                              color: fee.waived ? '#0F9D58' : '#141824',
                              textDecoration: fee.waived ? 'line-through' : 'none',
                            }}
                          >
                            +¥{fee.amount} {fee.waived ? '（会员已免）' : ''}
                          </span>
                        </div>
                      ))}

                      <div style={{ fontSize: 11, fontWeight: 700, color: '#5C6578', marginTop: 2 }}>
                        优惠券 / 满减 / 红包明细（可手动勾选试算）：
                      </div>

                      {entry.offer.discounts.map((rule) => {
                        const applied = entry.breakdown.appliedDiscounts.find(
                          (d) => d.rule.id === rule.id
                        );
                        const skipped = entry.breakdown.skippedDiscounts.find(
                          (s) => s.rule.id === rule.id
                        );
                        const isChecked = !disabledDiscountIds.includes(rule.id);

                        return (
                          <div key={rule.id} className="discount-check-row">
                            <label className="discount-check-left">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleDiscountRule(rule.id)}
                              />
                              <span>
                                {rule.label}
                                {rule.requiresMember ? ' [会员]' : ''}
                              </span>
                            </label>
                            {applied ? (
                              <span className="discount-amount">-¥{applied.savedAmount}</span>
                            ) : (
                              <span className="discount-skipped">{skipped?.reason ?? '未生效'}</span>
                            )}
                          </div>
                        );
                      })}

                      <div
                        style={{
                          background: '#F4F7FB',
                          borderRadius: 8,
                          padding: '7px 10px',
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#334155',
                        }}
                      >
                        算价公式：{entry.breakdown.formulaSummary}
                      </div>

                      <div className="jump-action-row">
                        <button
                          type="button"
                          className="copy-kw-btn"
                          onClick={() => {
                            const kw = extractSearchKeyword(item.title);
                            void navigator.clipboard?.writeText(kw);
                          }}
                          title="复制精准比价关键词"
                        >
                          <Copy size={13} />
                          复制搜词
                        </button>
                        <button
                          type="button"
                          className="go-order-btn"
                          style={{ marginTop: 0, flex: 1 }}
                          onClick={() =>
                            onJumpPlatform(
                              entry.offer.platformName,
                              buildPlatformSearchUrl(
                                entry.offer.platformId,
                                item.title,
                                item.category
                              )
                            )
                          }
                        >
                          直达 {entry.offer.platformName}（¥{entry.breakdown.finalPrice}）
                          <ExternalLink size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 历史价格趋势 */}
          <div className="section-card">
            <h4 className="section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <TrendingDown size={15} color="#0F9D58" />
                全网最低价走势
              </span>
              <span style={{ fontSize: 11, color: '#0F9D58', fontWeight: 700 }}>
                30天最低参考 ¥{item.historyLow30d}
              </span>
            </h4>
            <PriceTrendChart points={item.priceHistory} />
          </div>
        </div>
      </div>
    </div>
  );
};

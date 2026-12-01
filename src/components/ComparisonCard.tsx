import React from 'react';
import { Bell, BellRing, ChevronRight, Flame, Heart, Sparkles } from 'lucide-react';
import { ComparisonItem, EvaluatedOffer, PriceAlert } from '../types/pricing';

interface ComparisonCardProps {
  item: ComparisonItem;
  evaluatedOffers: EvaluatedOffer[];
  isFavorite: boolean;
  priceAlert?: PriceAlert;
  onToggleFavorite: (id: string) => void;
  onOpenAlert: (item: ComparisonItem, currentLowestPrice: number) => void;
  onSelect: (item: ComparisonItem) => void;
}

/**
 * 全网比价聚合卡片：展示最低真实到手价、共省金额、降价提醒状态及各平台快览对比
 */
export const ComparisonCard: React.FC<ComparisonCardProps> = ({
  item,
  evaluatedOffers,
  isFavorite,
  priceAlert,
  onToggleFavorite,
  onOpenAlert,
  onSelect,
}) => {
  if (evaluatedOffers.length === 0) return null;

  const best = evaluatedOffers[0];
  const highest = evaluatedOffers[evaluatedOffers.length - 1];
  const maxSpread = Math.round((highest.breakdown.finalPrice - best.breakdown.finalPrice) * 100) / 100;
  const isNewHistoryLow = best.breakdown.finalPrice <= item.historyLow30d;
  const isAlertTriggered = Boolean(
    priceAlert && best.breakdown.finalPrice <= priceAlert.targetPrice
  );

  return (
    <article className="compare-card" onClick={() => onSelect(item)}>
      <div className="card-top">
        <div className="card-thumb" style={{ background: item.coverGradient }}>
          <span>{item.coverEmoji}</span>
        </div>
        <div className="card-head-info">
          <div className="card-title-row">
            <h3 className="card-title">{item.title}</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
              <button
                type="button"
                className={`fav-icon-btn ${priceAlert ? 'active' : ''}`}
                aria-label="设置降价提醒"
                title={priceAlert ? `目标提醒价 ¥${priceAlert.targetPrice}` : '设置降价提醒'}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenAlert(item, best.breakdown.finalPrice);
                }}
              >
                {priceAlert ? <BellRing size={17} /> : <Bell size={17} />}
              </button>
              <button
                type="button"
                className={`fav-icon-btn ${isFavorite ? 'active' : ''}`}
                aria-label="收藏比价"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(item.id);
                }}
              >
                <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>
          <p className="card-subtitle">{item.subtitle}</p>
          <div className="spec-row">
            {item.isCustom && <span className="spec-tag custom-badge">自建比价</span>}
            {isAlertTriggered && (
              <span className="spec-tag alert-hit-badge">
                已跌破目标 ¥{priceAlert?.targetPrice}
              </span>
            )}
            {isNewHistoryLow && <span className="spec-tag low-badge">近30天新低</span>}
            {item.specs.slice(0, 2).map((spec) => (
              <span key={spec} className="spec-tag">
                {spec}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 智能算价最低到手价横幅 */}
      <div className="best-price-banner">
        <div className="best-price-left">
          <div className="best-price-label">
            <Sparkles size={12} />
            <span>{best.offer.platformName} · 智能到手最低</span>
          </div>
          <div className="best-price-value-row">
            <span className="price-currency">¥</span>
            <span className="price-main">{best.breakdown.finalPrice}</span>
            {best.breakdown.listedPrice > best.breakdown.finalPrice && (
              <span className="price-origin">¥{best.breakdown.listedPrice}</span>
            )}
          </div>
        </div>
        <div className="save-badge">
          <div>已省 ¥{best.breakdown.totalSaved}</div>
          {maxSpread > 0 && <div style={{ fontSize: '10px', opacity: 0.9 }}>比最贵省 ¥{maxSpread}</div>}
        </div>
      </div>

      {/* 多平台实时比价快览 */}
      <div className="offer-preview-list">
        {evaluatedOffers.slice(0, 3).map((entry) => (
          <div
            key={entry.offer.id}
            className={`offer-preview-row ${entry.isLowest ? 'lowest' : ''}`}
          >
            <div className="platform-dot-wrap">
              <span
                className="platform-dot"
                style={{ backgroundColor: entry.offer.platformColor }}
              />
              <span className="platform-name-text">{entry.offer.platformName}</span>
              <span className="offer-formula-mini">
                {entry.breakdown.appliedDiscounts.length > 0
                  ? `减¥${entry.breakdown.totalDiscountSaved}`
                  : '原价'}
                {entry.breakdown.extraFeesTotal > 0
                  ? ` · 含费¥${entry.breakdown.extraFeesTotal}`
                  : ''}
              </span>
            </div>
            <div className="offer-price-right">
              <span className="offer-final-text">¥{entry.breakdown.finalPrice}</span>
              {!entry.isLowest && <span className="diff-pill">+¥{entry.diffFromLowest}</span>}
            </div>
          </div>
        ))}
      </div>

      <div className="card-footer-hint">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Flame size={12} color="#FF6B2B" />
          {(item.heatCount / 10000).toFixed(1)}万人刚比过价 · {evaluatedOffers.length}个平台
        </span>
        <span className="detail-link-text">
          算价明细 <ChevronRight size={14} />
        </span>
      </div>
    </article>
  );
};

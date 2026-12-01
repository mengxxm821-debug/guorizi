import React, { useState } from 'react';
import { BellRing, Trash2, X } from 'lucide-react';
import { ComparisonItem, PriceAlert } from '../types/pricing';

interface PriceAlertSheetProps {
  item: ComparisonItem;
  currentLowestPrice: number;
  existingAlert?: PriceAlert;
  onClose: () => void;
  onSaveAlert: (targetPrice: number) => Promise<void>;
  onDeleteAlert?: (alertId: string) => Promise<void>;
}

/**
 * 降价提醒设置抽屉
 */
export const PriceAlertSheet: React.FC<PriceAlertSheetProps> = ({
  item,
  currentLowestPrice,
  existingAlert,
  onClose,
  onSaveAlert,
  onDeleteAlert,
}) => {
  const defaultTarget =
    existingAlert?.targetPrice ?? Math.max(1, Math.round(currentLowestPrice * 0.95));
  const [targetInput, setTargetInput] = useState<string>(String(defaultTarget));
  const [saving, setSaving] = useState(false);

  const quickPresets = [
    { label: '当前价直盯', value: currentLowestPrice },
    { label: '再降 5%', value: Math.max(1, Math.round(currentLowestPrice * 0.95)) },
    { label: '再降 10%', value: Math.max(1, Math.round(currentLowestPrice * 0.9)) },
  ];

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(targetInput);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    setSaving(true);
    try {
      await onSaveAlert(Math.round(numeric * 100) / 100);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BellRing size={18} color="#FF4D2D" />
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>设置降价提醒</div>
              <div style={{ fontSize: 11, color: '#5C6578' }}>
                低于或达到目标到手价时立即通知你
              </div>
            </div>
          </div>
          <button type="button" className="close-btn" aria-label="关闭" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form className="sheet-body" onSubmit={handleConfirm}>
          <div className="section-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>
                {item.coverEmoji} {item.title}
              </div>
              <div style={{ fontSize: 12, color: '#5C6578', marginTop: 4 }}>
                当前全网最低到手价：<strong style={{ color: '#FF4D2D' }}>¥{currentLowestPrice}</strong>
              </div>
            </div>

            <div>
              <div className="form-label">期望到手提醒价（元）</div>
              <input
                type="number"
                min="0.01"
                step="0.01"
                className="form-input"
                style={{ fontSize: 18, fontWeight: 800, color: '#FF4D2D' }}
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
              />
            </div>

            <div className="mini-cat-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {quickPresets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="mini-cat-btn"
                  onClick={() => setTargetInput(String(p.value))}
                >
                  {p.label} (¥{p.value})
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              {existingAlert && onDeleteAlert && (
                <button
                  type="button"
                  className="secondary-danger-btn"
                  onClick={async () => {
                    await onDeleteAlert(existingAlert.id);
                    onClose();
                  }}
                >
                  <Trash2 size={14} /> 取消提醒
                </button>
              )}
              <button type="submit" className="go-order-btn" style={{ marginTop: 0, flex: 1 }} disabled={saving}>
                {saving ? '保存中...' : existingAlert ? '更新提醒目标价' : '开启降价提醒'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

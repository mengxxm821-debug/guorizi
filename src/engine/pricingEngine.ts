import {
  AppliedDiscountDetail,
  DiscountKind,
  DiscountRule,
  EvaluatedOffer,
  PlatformOffer,
  PriceBreakdown,
  PricingOptions,
} from '../types/pricing';

/**
 * 将金额精确到分（两位小数），避免浮点精度漂移
 */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * 计算单条优惠规则在当前基数下可减免的金额
 */
function computeRuleSaving(rule: DiscountRule, basePrice: number): number {
  if (basePrice < rule.minSpend) {
    return 0;
  }
  if (typeof rule.amount === 'number' && rule.amount > 0) {
    return roundMoney(Math.min(rule.amount, basePrice));
  }
  if (typeof rule.discountRate === 'number' && rule.discountRate > 0 && rule.discountRate < 1) {
    const rawSaved = basePrice * (1 - rule.discountRate);
    const capped =
      typeof rule.maxDiscount === 'number' ? Math.min(rawSaved, rule.maxDiscount) : rawSaved;
    return roundMoney(Math.min(capped, basePrice));
  }
  return 0;
}

/**
 * 优惠结算优先级顺序：
 * 1. 满减 / 政府与百亿补贴（按原价门槛计算）
 * 2. 店铺券 / 平台券
 * 3. 会员折扣
 * 4. 神券 / 红包
 * 5. 返现 / 积分折现
 */
const KIND_ORDER: DiscountKind[] = [
  'threshold_reduction',
  'subsidy',
  'store_coupon',
  'platform_coupon',
  'member_discount',
  'red_packet',
  'cashback',
];

/**
 * 智能到手价算价引擎
 * 自动处理满减、平台券、店铺券、神券红包、会员折扣、返现与必付附加费（机建燃油/配送费/打包费等），
 * 遵循“同类型默认互斥取最优、跨类型智能叠加”原则，算出真实到手价。
 */
export function calculateOfferBreakdown(
  offer: PlatformOffer,
  options: PricingOptions
): PriceBreakdown {
  const disabledSet = new Set(options.disabledDiscountIds ?? []);

  // 1. 计算必付附加费（如机建燃油、配送费、打包费、服务费）
  let extraFeesTotal = 0;
  let waivedFeesTotal = 0;
  const effectiveExtraFees = offer.extraFees.map((fee) => {
    const waived = Boolean(fee.waivableByMember && options.includeMemberBenefits);
    if (waived) {
      waivedFeesTotal = roundMoney(waivedFeesTotal + fee.amount);
    } else {
      extraFeesTotal = roundMoney(extraFeesTotal + fee.amount);
    }
    return {
      label: fee.label,
      amount: fee.amount,
      waived,
    };
  });

  // 2. 过滤并按优惠类型分组
  const skippedDiscounts: Array<{ rule: DiscountRule; reason: string }> = [];
  const grouped = new Map<DiscountKind, DiscountRule[]>();

  for (const rule of offer.discounts) {
    if (disabledSet.has(rule.id)) {
      skippedDiscounts.push({ rule, reason: '已手动取消勾选' });
      continue;
    }
    if (rule.requiresMember && !options.includeMemberBenefits) {
      skippedDiscounts.push({ rule, reason: '需开启会员权益' });
      continue;
    }
    if (rule.kind === 'cashback' && !options.includeCashback) {
      skippedDiscounts.push({ rule, reason: '未计入返现折现' });
      continue;
    }
    if (offer.listedPrice < rule.minSpend) {
      skippedDiscounts.push({
        rule,
        reason: `未达满 ¥${rule.minSpend} 门槛`,
      });
      continue;
    }
    const bucket = grouped.get(rule.kind) ?? [];
    bucket.push(rule);
    grouped.set(rule.kind, bucket);
  }

  // 3. 按结算顺序逐类选出最优可叠加方案
  const appliedDiscounts: AppliedDiscountDetail[] = [];
  let runningGoodsPrice = offer.listedPrice;
  let totalDiscountSaved = 0;

  for (const kind of KIND_ORDER) {
    const candidates = grouped.get(kind);
    if (!candidates || candidates.length === 0) continue;

    // 区分“可与同类型叠加”与“同类型互斥”的规则
    const stackables = candidates.filter((r) => r.stackableWithSameKind);
    const exclusives = candidates.filter((r) => !r.stackableWithSameKind);

    // 同类型互斥规则中挑选省钱最多的一张
    if (exclusives.length > 0) {
      let bestRule: DiscountRule | null = null;
      let bestSaving = 0;

      for (const rule of exclusives) {
        // 满减与补贴按商品原价基数算；折扣类按当前折后价算
        const base =
          kind === 'threshold_reduction' || kind === 'subsidy'
            ? offer.listedPrice
            : runningGoodsPrice;
        const saving = computeRuleSaving(rule, base);
        if (saving > bestSaving) {
          bestSaving = saving;
          bestRule = rule;
        }
      }

      for (const rule of exclusives) {
        if (bestRule && rule.id === bestRule.id && bestSaving > 0) {
          const actual = roundMoney(Math.min(bestSaving, runningGoodsPrice));
          appliedDiscounts.push({ rule, savedAmount: actual });
          runningGoodsPrice = roundMoney(Math.max(0, runningGoodsPrice - actual));
          totalDiscountSaved = roundMoney(totalDiscountSaved + actual);
        } else {
          skippedDiscounts.push({ rule, reason: '同类型已自动优选更高额优惠' });
        }
      }
    }

    // 可叠加规则依次生效
    for (const rule of stackables) {
      const base =
        kind === 'threshold_reduction' || kind === 'subsidy'
          ? offer.listedPrice
          : runningGoodsPrice;
      const saving = computeRuleSaving(rule, base);
      if (saving > 0) {
        const actual = roundMoney(Math.min(saving, runningGoodsPrice));
        appliedDiscounts.push({ rule, savedAmount: actual });
        runningGoodsPrice = roundMoney(Math.max(0, runningGoodsPrice - actual));
        totalDiscountSaved = roundMoney(totalDiscountSaved + actual);
      }
    }
  }

  // 4. 处理用户自定义的额外通用红包
  const customExtra = options.customExtraRedPacket ?? 0;
  if (customExtra > 0 && runningGoodsPrice > 0) {
    const actualExtra = roundMoney(Math.min(customExtra, runningGoodsPrice));
    appliedDiscounts.push({
      rule: {
        id: 'custom-extra-red-packet',
        label: '自定义额外红包',
        kind: 'red_packet',
        minSpend: 0,
        amount: actualExtra,
      },
      savedAmount: actualExtra,
    });
    runningGoodsPrice = roundMoney(Math.max(0, runningGoodsPrice - actualExtra));
    totalDiscountSaved = roundMoney(totalDiscountSaved + actualExtra);
  }

  // 5. 汇总真实到手价与总节省金额
  const finalPrice = roundMoney(Math.max(0, runningGoodsPrice + extraFeesTotal));
  const rawTotalWithoutAnyBenefit = roundMoney(
    offer.listedPrice + extraFeesTotal + waivedFeesTotal
  );
  const totalSaved = roundMoney(Math.max(0, rawTotalWithoutAnyBenefit - finalPrice));

  const parts: string[] = [`标价¥${offer.listedPrice}`];
  if (extraFeesTotal > 0) {
    parts.push(`+ 附加费¥${extraFeesTotal}`);
  }
  if (totalDiscountSaved > 0) {
    parts.push(`- 优惠¥${totalDiscountSaved}`);
  }
  const formulaSummary = `${parts.join(' ')} = ¥${finalPrice}`;

  return {
    listedPrice: offer.listedPrice,
    extraFeesTotal,
    waivedFeesTotal,
    effectiveExtraFees,
    appliedDiscounts,
    skippedDiscounts,
    totalDiscountSaved,
    finalPrice,
    totalSaved,
    formulaSummary,
  };
}

/**
 * 对同一比价条目下的所有平台报价进行批量智能算价并按真实到手价升序排序
 */
export function evaluateItemOffers(
  offers: PlatformOffer[],
  options: PricingOptions,
  enabledPlatformIds?: Set<string>
): EvaluatedOffer[] {
  const filtered = enabledPlatformIds
    ? offers.filter((o) => enabledPlatformIds.has(o.platformId))
    : offers;

  if (filtered.length === 0) return [];

  const evaluated = filtered
    .map((offer) => ({
      offer,
      breakdown: calculateOfferBreakdown(offer, options),
      isLowest: false,
      diffFromLowest: 0,
    }))
    .sort((a, b) => a.breakdown.finalPrice - b.breakdown.finalPrice);

  const lowestPrice = evaluated[0].breakdown.finalPrice;

  return evaluated.map((entry, idx) => ({
    ...entry,
    isLowest: idx === 0 || entry.breakdown.finalPrice === lowestPrice,
    diffFromLowest: roundMoney(entry.breakdown.finalPrice - lowestPrice),
  }));
}

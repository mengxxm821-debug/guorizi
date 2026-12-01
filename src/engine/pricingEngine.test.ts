import { describe, expect, it } from 'vitest';
import { AdapterRegistry } from '../adapters/registry';
import { MOCK_COMPARISON_CATALOG } from '../data/mockCatalog';
import { buildPlatformSearchUrl, extractSearchKeyword } from '../utils/platformLinks';
import { calculateOfferBreakdown, evaluateItemOffers } from './pricingEngine';
import { PlatformOffer } from '../types/pricing';

describe('智能到手价算价引擎 (pricingEngine)', () => {
  it('能正确处理同类型互斥优惠自动优选，并叠加跨类型优惠与外卖附加费', () => {
    const offer: PlatformOffer = {
      id: 'test-delivery',
      platformId: 'meituan_waimai',
      platformName: '美团外卖',
      platformColor: '#FFD100',
      listedPrice: 62,
      extraFees: [
        { id: 'pack', label: '打包费', amount: 3.5 },
        { id: 'ship', label: '配送费', amount: 5, waivableByMember: true },
      ],
      discounts: [
        {
          id: 'full-red',
          label: '满55减16',
          kind: 'threshold_reduction',
          minSpend: 55,
          amount: 16,
        },
        {
          id: 'rp-vip',
          label: '神会员膨胀红包满38减12',
          kind: 'red_packet',
          minSpend: 38,
          amount: 12,
          requiresMember: true,
        },
        {
          id: 'rp-normal',
          label: '普通红包满35减5',
          kind: 'red_packet',
          minSpend: 35,
          amount: 5,
        },
      ],
      badges: [],
      merchantName: '测试门店',
      fulfillmentInfo: '30分钟',
      rating: 4.9,
      deepLink: 'https://example.com',
      updatedAt: '刚刚',
    };

    // 开启会员权益：配送费免除，满55减16 + 优选12元神券（跳过5元普通券）=> 62 - 16 - 12 + 3.5 = 37.5
    const withMember = calculateOfferBreakdown(offer, {
      includeMemberBenefits: true,
      includeCashback: true,
    });
    expect(withMember.finalPrice).toBe(37.5);
    expect(withMember.waivedFeesTotal).toBe(5);
    expect(withMember.totalDiscountSaved).toBe(28);
    expect(withMember.appliedDiscounts.map((d) => d.rule.id)).toEqual(['full-red', 'rp-vip']);

    // 关闭会员权益：配送费5元生效，12元神券不可用，自动回退到5元普通红包 => 62 - 16 - 5 + 8.5 = 49.5
    const withoutMember = calculateOfferBreakdown(offer, {
      includeMemberBenefits: false,
      includeCashback: true,
    });
    expect(withoutMember.finalPrice).toBe(49.5);
    expect(withoutMember.extraFeesTotal).toBe(8.5);
    expect(withoutMember.appliedDiscounts.map((d) => d.rule.id)).toEqual(['full-red', 'rp-normal']);
  });

  it('能正确计算机票含机建燃油的最终含税价并按升序排序', () => {
    const flight = MOCK_COMPARISON_CATALOG.find((i) => i.id === 'flight-sha-pek')!;
    const evaluated = evaluateItemOffers(flight.offers, {
      includeMemberBenefits: true,
      includeCashback: true,
    });

    expect(evaluated.length).toBe(4);
    expect(evaluated[0].isLowest).toBe(true);
    expect(evaluated[0].breakdown.finalPrice).toBeLessThanOrEqual(evaluated[1].breakdown.finalPrice);
    // 飞猪：560 + 80 - 30 - 15 = 595
    expect(evaluated[0].offer.platformId).toBe('fliggy');
    expect(evaluated[0].breakdown.finalPrice).toBe(595);
  });

  it('支持自定义额外红包实时扣减与手动取消特定优惠券', () => {
    const iphone = MOCK_COMPARISON_CATALOG.find((i) => i.id === 'goods-iphone-16-pro')!;
    const pddOffer = iphone.offers.find((o) => o.platformId === 'pdd')!;

    const res = calculateOfferBreakdown(pddOffer, {
      includeMemberBenefits: true,
      includeCashback: true,
      disabledDiscountIds: ['pdd-cp-1'],
      customExtraRedPacket: 100,
    });

    // 7599 - 300(百亿补贴) - 100(自定义红包) = 7199（50元消费券已手动取消）
    expect(res.finalPrice).toBe(7199);
    expect(res.totalDiscountSaved).toBe(400);
  });

  it('平台适配器注册中心能按启用状态与品类过滤结果（含数码、服饰、日百与抖音通道）', () => {
    const registry = new AdapterRegistry();
    expect(registry.searchCatalog('', 'digital').length).toBeGreaterThan(0);
    expect(registry.searchCatalog('', 'clothing').length).toBeGreaterThan(0);
    expect(registry.searchCatalog('', 'daily').length).toBeGreaterThan(0);
    expect(registry.searchCatalog('抖音', 'all').length).toBeGreaterThanOrEqual(8);

    registry.updateConfig('pdd', { enabled: false });
    expect(registry.getEnabledPlatformIds().has('pdd')).toBe(false);
  });

  it('能搜到 TCL 电视及多城市机票酒店，且任意冷门词自动触发实时聚合比价', () => {
    const registry = new AdapterRegistry();
    const tclResults = registry.searchCatalog('TCL 电视', 'all');
    expect(tclResults.length).toBeGreaterThanOrEqual(2);
    expect(tclResults[0].offers.some((o) => o.platformId === 'douyin')).toBe(true);

    expect(registry.searchCatalog('', 'flight').length).toBeGreaterThanOrEqual(6);
    expect(registry.searchCatalog('', 'hotel').length).toBeGreaterThanOrEqual(5);

    // 任意未收录词（如“武汉到三亚”或“索尼 PS5 Pro”）也能即时生成全网比价方案
    const dynamicFlight = registry.searchCatalog('武汉到三亚', 'all');
    expect(dynamicFlight.length).toBe(1);
    expect(dynamicFlight[0].category).toBe('flight');

    const dynamicGoods = registry.searchCatalog('索尼 PS5 Pro', 'all');
    expect(dynamicGoods.length).toBe(1);
    expect(dynamicGoods[0].offers.some((o) => o.platformId === 'douyin')).toBe(true);

    // 停留在某个 Tab 下搜其他品类也能跨品类命中
    const crossCat = registry.searchCatalog('TCL 电视', 'digital');
    expect(crossCat.length).toBeGreaterThanOrEqual(2);
  });

  it('精准跳转链接生成器能提炼干净搜词并拼出带参数的平台直达搜索页', () => {
    const kw = extractSearchKeyword('TCL 75英寸 Q9K Mini LED 4K 超高清电视（1248分区 2400nits）');
    expect(kw).not.toContain('1248分区');
    expect(kw).toContain('TCL 75英寸 Q9K');

    const jdUrl = buildPlatformSearchUrl('jd', 'TCL 75英寸 Q9K（国补）', 'appliance');
    expect(jdUrl).toContain('search.jd.com/Search?keyword=');
    expect(jdUrl).toContain(encodeURIComponent('TCL 75英寸 Q9K'));

    const dyUrl = buildPlatformSearchUrl('douyin', '雅诗兰黛小棕瓶', 'food_beauty');
    expect(dyUrl).toContain('www.douyin.com/search/');
  });
});

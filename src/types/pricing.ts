/**
 * 比价品类枚举：数码电子、家电家居、服饰鞋包、日用小物、食品美妆、机票、酒店、外卖
 */
export type CategoryId =
  | 'digital'
  | 'appliance'
  | 'clothing'
  | 'daily'
  | 'food_beauty'
  | 'flight'
  | 'hotel'
  | 'delivery';

/**
 * 优惠类型：满减、平台券、店铺券、神券/红包、会员折扣、政府/百亿补贴、返现
 */
export type DiscountKind =
  | 'threshold_reduction'
  | 'platform_coupon'
  | 'store_coupon'
  | 'red_packet'
  | 'member_discount'
  | 'subsidy'
  | 'cashback';

/**
 * 单条优惠规则
 */
export interface DiscountRule {
  id: string;
  label: string;
  kind: DiscountKind;
  /** 触发门槛金额（0 表示无门槛） */
  minSpend: number;
  /** 立减金额（元），与 discountRate 二选一 */
  amount?: number;
  /** 折扣比例（如 0.95 表示 95 折） */
  discountRate?: number;
  /** 折扣最高减免上限（元） */
  maxDiscount?: number;
  /** 是否需要对应平台会员（如 88VIP / PLUS / 美团神会员） */
  requiresMember?: boolean;
  /** 是否可与同类型其他优惠叠加（默认同类型互斥，取最优） */
  stackableWithSameKind?: boolean;
  /** 规则说明 */
  note?: string;
}

/**
 * 必付附加费用（如机建燃油、外卖配送费、打包费、酒店税费/服务费、运费）
 */
export interface ExtraFee {
  id: string;
  label: string;
  amount: number;
  /** 是否可被会员/免运规则减免 */
  waivableByMember?: boolean;
}

/**
 * 单个平台对某个比价条目的报价
 */
export interface PlatformOffer {
  id: string;
  platformId: string;
  platformName: string;
  platformColor: string;
  /** 平台展示标价（未扣优惠、未加附加费前） */
  listedPrice: number;
  /** 必付附加费列表 */
  extraFees: ExtraFee[];
  /** 可用优惠券/满减/红包列表 */
  discounts: DiscountRule[];
  /** 履约/服务亮点标签（如“次日达”“免费取消”“直飞”“30分钟送达”） */
  badges: string[];
  /** 店铺/供应商名称或航班号/房型说明 */
  merchantName: string;
  /** 履约时效或关键参数 */
  fulfillmentInfo: string;
  /** 评分 */
  rating: number;
  /** 模拟跳转链接 */
  deepLink: string;
  /** 更新时间文案 */
  updatedAt: string;
}

/**
 * 价格走势历史点
 */
export interface PriceHistoryPoint {
  date: string;
  lowestPrice: number;
}

/**
 * 聚合后的比价主体（如一件商品、一趟航线、一家酒店、一份外卖套餐）
 */
export interface ComparisonItem {
  id: string;
  category: CategoryId;
  title: string;
  subtitle: string;
  /** 视觉标识图标/色系 */
  coverEmoji: string;
  coverGradient: string;
  /** 核心属性标签（如 256GB / 直飞 2h15m / 含双早 / 满30减15） */
  specs: string[];
  /** 热门度 / 近期比价人数 */
  heatCount: number;
  /** 近 30 天最低价（用于展示“历史新低”标识） */
  historyLow30d: number;
  /** 近 7 次历史价格曲线 */
  priceHistory: PriceHistoryPoint[];
  /** 来自各大平台的实时报价 */
  offers: PlatformOffer[];
  /** 是否为用户自定义添加的比价条目 */
  isCustom?: boolean;
}

/**
 * 降价提醒规则
 */
export interface PriceAlert {
  id: string;
  itemId: string;
  itemTitle: string;
  category: CategoryId;
  /** 用户设定的期望到手价 */
  targetPrice: number;
  /** 最近一次巡检时的全网最低到手价 */
  currentLowestPrice: number;
  /** 当前是否已跌破/达到目标价 */
  triggered: boolean;
  createdAt: string;
  lastCheckedAt: string;
}

/**
 * 后端联盟代理服务健康状态
 */
export interface ProxyHealthStatus {
  ok: boolean;
  service: string;
  timestamp: string;
  configuredCount: number;
  totalPlatforms: number;
  platforms: Array<{
    platformId: string;
    configured: boolean;
    platformName: string;
    keyEnv: string;
    secretEnv: string;
    gateway: string;
    appKeyMasked?: string;
  }>;
}

/**
 * 算价配置选项（用户可在界面实时切换）
 */
export interface PricingOptions {
  /** 是否启用已开通的平台会员权益（88VIP/PLUS/神会员等） */
  includeMemberBenefits: boolean;
  /** 是否计入返现/京豆/淘金币折现 */
  includeCashback: boolean;
  /** 用户手动勾选排除的优惠 ID 列表 */
  disabledDiscountIds?: string[];
  /** 用户自定义额外叠加红包金额（例如自己手里的通用立减券） */
  customExtraRedPacket?: number;
}

/**
 * 单条命中的优惠明细
 */
export interface AppliedDiscountDetail {
  rule: DiscountRule;
  savedAmount: number;
}

/**
 * 智能算价引擎输出结果
 */
export interface PriceBreakdown {
  listedPrice: number;
  extraFeesTotal: number;
  waivedFeesTotal: number;
  effectiveExtraFees: Array<{ label: string; amount: number; waived: boolean }>;
  appliedDiscounts: AppliedDiscountDetail[];
  skippedDiscounts: Array<{ rule: DiscountRule; reason: string }>;
  totalDiscountSaved: number;
  /** 真实到手总价 = 标价 + 实付附加费 - 命中优惠总计 */
  finalPrice: number;
  /** 相比“原价+全额附加费”总共省了多少钱 */
  totalSaved: number;
  /** 算价公式简述 */
  formulaSummary: string;
}

/**
 * 附带算价结果的平台报价
 */
export interface EvaluatedOffer {
  offer: PlatformOffer;
  breakdown: PriceBreakdown;
  isLowest: boolean;
  diffFromLowest: number;
}

/**
 * 平台适配器配置状态
 */
export interface PlatformAdapterConfig {
  platformId: string;
  platformName: string;
  categories: CategoryId[];
  brandColor: string;
  enabled: boolean;
  mode: 'mock' | 'api';
  apiEndpoint: string;
  apiKeyHint: string;
  avgLatencyMs: number;
  lastCheckedAt: string;
}

/**
 * 平台适配器标准接口（便于后续无缝接入淘宝客/京东联盟/美团/携程开放平台）
 */
export interface PlatformAdapter {
  readonly config: PlatformAdapterConfig;
  searchOffers(query: string, category: CategoryId): Promise<ComparisonItem[]>;
  testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string }>;
}

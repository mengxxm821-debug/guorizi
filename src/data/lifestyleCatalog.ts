import { CategoryId, ComparisonItem, PlatformOffer } from '../types/pricing';
import { buildPlatformSearchUrl } from '../utils/platformLinks';

interface QuickProductSeed {
  id: string;
  category: CategoryId;
  title: string;
  subtitle: string;
  emoji: string;
  gradient: string;
  specs: string[];
  basePrice: number;
  heat: number;
}

/**
 * 批量构建带抖音商城 / 京东自营 / 拼多多百亿补贴 / 淘宝天猫四平台精准直达链接的比价条目
 */
function createRetailComparisonItem(seed: QuickProductSeed): ComparisonItem {
  const { id, category, title, subtitle, emoji, gradient, specs, basePrice, heat } = seed;
  const dyListed = Math.round(basePrice * 0.98);
  const dyDisc = Math.max(5, Math.round(basePrice * 0.11));
  const jdListed = Math.round(basePrice * 1.04);
  const jdDisc = Math.max(5, Math.round(basePrice * 0.1));
  const jdMember = Math.max(2, Math.round(basePrice * 0.04));
  const pddListed = Math.round(basePrice * 0.93);
  const pddDisc = Math.max(3, Math.round(basePrice * 0.05));
  const tbListed = Math.round(basePrice * 1.02);
  const tbDisc = Math.max(5, Math.round(basePrice * 0.09));

  const offers: PlatformOffer[] = [
    {
      id: `${id}-dy`,
      platformId: 'douyin',
      platformName: '抖音商城',
      platformColor: '#161823',
      listedPrice: dyListed,
      extraFees: [],
      discounts: [
        { id: `${id}-dy-d1`, label: '抖音超值购/直播间立减', kind: 'platform_coupon', minSpend: 0, amount: dyDisc },
        { id: `${id}-dy-d2`, label: '抖音支付立减红包', kind: 'red_packet', minSpend: 0, amount: Math.max(2, Math.round(basePrice * 0.02)) },
      ],
      badges: ['抖音超值购', '运费险'],
      merchantName: '抖音官方精选旗舰店',
      fulfillmentInfo: '24-48小时发货 · 精准直达搜索页',
      rating: 4.92,
      deepLink: buildPlatformSearchUrl('douyin', title, category),
      updatedAt: '刚刚',
    },
    {
      id: `${id}-jd`,
      platformId: 'jd',
      platformName: '京东自营',
      platformColor: '#E1251B',
      listedPrice: jdListed,
      extraFees: [],
      discounts: [
        { id: `${id}-jd-d1`, label: '京东自营满减 / 补贴', kind: 'subsidy', minSpend: 0, amount: jdDisc },
        { id: `${id}-jd-d2`, label: 'PLUS 会员专享立减', kind: 'member_discount', minSpend: 0, amount: jdMember, requiresMember: true },
      ],
      badges: ['京东物流次日达', '自营保价'],
      merchantName: '京东自营官方旗舰店',
      fulfillmentInfo: '今日下单预计明日达',
      rating: 4.95,
      deepLink: buildPlatformSearchUrl('jd', title, category),
      updatedAt: '刚刚',
    },
    {
      id: `${id}-pdd`,
      platformId: 'pdd',
      platformName: '拼多多百亿补贴',
      platformColor: '#E02E24',
      listedPrice: pddListed,
      extraFees: [],
      discounts: [
        { id: `${id}-pdd-d1`, label: '百亿补贴官方直降', kind: 'subsidy', minSpend: 0, amount: pddDisc },
      ],
      badges: ['百亿补贴', '假一赔十'],
      merchantName: '百亿补贴官方精选店',
      fulfillmentInfo: '包邮直发',
      rating: 4.89,
      deepLink: buildPlatformSearchUrl('pdd', title, category),
      updatedAt: '1分钟前',
    },
    {
      id: `${id}-tb`,
      platformId: 'taobao',
      platformName: '淘宝 / 天猫',
      platformColor: '#FF5000',
      listedPrice: tbListed,
      extraFees: [],
      discounts: [
        { id: `${id}-tb-d1`, label: '天猫官方立减', kind: 'threshold_reduction', minSpend: 0, amount: tbDisc },
        { id: `${id}-tb-d2`, label: '88VIP 95折优惠', kind: 'member_discount', minSpend: 0, discountRate: 0.95, requiresMember: true },
      ],
      badges: ['官方旗舰店', '7天无理由'],
      merchantName: '天猫品牌官方旗舰店',
      fulfillmentInfo: '官方直发',
      rating: 4.93,
      deepLink: buildPlatformSearchUrl('taobao', title, category),
      updatedAt: '1分钟前',
    },
  ];

  const lowest = Math.max(1, Math.min(dyListed - dyDisc, pddListed - pddDisc));
  return {
    id,
    category,
    title,
    subtitle,
    coverEmoji: emoji,
    coverGradient: gradient,
    specs,
    heatCount: heat,
    historyLow30d: Math.round(lowest * 1.02),
    priceHistory: [
      { date: '11-11', lowestPrice: Math.round(lowest * 1.1) },
      { date: '11-22', lowestPrice: Math.round(lowest * 1.05) },
      { date: '昨日', lowestPrice: Math.round(lowest * 1.02) },
      { date: '今日', lowestPrice: lowest },
    ],
    offers,
  };
}

const SEEDS: QuickProductSeed[] = [
  // ==================== 食品美妆 (food_beauty) ====================
  {
    id: 'fb-estee-anr',
    category: 'food_beauty',
    title: '雅诗兰黛 第七代特润修护小棕瓶精华液 50ml',
    subtitle: '抗老维稳修护 · 熬夜肌必备 · 买50ml常享小样礼赠',
    emoji: '🧴',
    gradient: 'linear-gradient(135deg, #78350F 0%, #D97706 100%)',
    specs: ['50ml正装', '抖音/猫超比价', '正品溯源'],
    basePrice: 549,
    heat: 46200,
  },
  {
    id: 'fb-skii-essence',
    category: 'food_beauty',
    title: 'SK-II 护肤精华露 神仙水 230ml 礼盒装',
    subtitle: '核心 PITERA 成分 · 细腻透亮 · 节日送礼高频款',
    emoji: '✨',
    gradient: 'linear-gradient(135deg, #991B1B 0%, #DC2626 100%)',
    specs: ['230ml大容量', '百亿补贴/抖音直降', '官方礼盒'],
    basePrice: 999,
    heat: 39100,
  },
  {
    id: 'fb-yili-milk',
    category: 'food_beauty',
    title: '伊利 金典纯牛奶 250ml × 24盒 整箱装',
    subtitle: '3.6g优质乳蛋白 · 新鲜日期 · 家庭早餐囤货刚需',
    emoji: '🥛',
    gradient: 'linear-gradient(135deg, #047857 0%, #10B981 100%)',
    specs: ['24盒整箱', '低至2.1元/盒', '次日达'],
    basePrice: 59,
    heat: 58300,
  },
  {
    id: 'fb-cherry-3j',
    category: 'food_beauty',
    title: '智利进口车厘子 3J 级 5斤原箱顺丰冷链空运',
    subtitle: '果径30-32mm · 脆甜多汁 · 坏果包赔',
    emoji: '🍒',
    gradient: 'linear-gradient(135deg, #881337 0%, #E11D48 100%)',
    specs: ['3J级 5斤装', '顺丰冷链', '坏果包赔'],
    basePrice: 189,
    heat: 64500,
  },
  {
    id: 'fb-royal-catfood',
    category: 'food_beauty',
    title: '皇家 Royal Canin 室内成猫粮 I27 2kg 装',
    subtitle: '减少便臭 · 呵护肠胃去毛球 · 养猫家庭常备口粮',
    emoji: '🐱',
    gradient: 'linear-gradient(135deg, #B91C1C 0%, #F87171 100%)',
    specs: ['2kg成猫粮', '防伪可查', '宠物刚需'],
    basePrice: 159,
    heat: 24900,
  },

  // ==================== 数码电子补充 ====================
  {
    id: 'dig-airpods-pro2',
    category: 'digital',
    title: 'Apple AirPods Pro 2 主动降噪无线耳机（USB-C）',
    subtitle: 'H2芯片 · 自适应音频 · 空间音频 · 苹果生态必买',
    emoji: '🎧',
    gradient: 'linear-gradient(135deg, #334155 0%, #94A3B8 100%)',
    specs: ['USB-C新款', '国行联保', '主动降噪'],
    basePrice: 1499,
    heat: 52100,
  },
  {
    id: 'dig-ps5-slim',
    category: 'digital',
    title: 'Sony 索尼 PlayStation 5 Slim 轻薄版光驱主机',
    subtitle: '1TB高速SSD · 4K 120Hz · 畅玩黑神话悟空/双人成行',
    emoji: '🎮',
    gradient: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
    specs: ['Slim光驱版', '1TB容量', '国行/港版比价'],
    basePrice: 3199,
    heat: 37400,
  },
  {
    id: 'dig-redmi-k80',
    category: 'digital',
    title: 'Redmi 红米 K80 12GB+256GB 骁龙8 Gen3 手机',
    subtitle: '2K护眼直屏 · 6550mAh超大电池 · IP68防水 · 性价比旗舰',
    emoji: '📱',
    gradient: 'linear-gradient(135deg, #0F172A 0%, #475569 100%)',
    specs: ['骁龙8 Gen3', '支持15%国补', '2K直屏'],
    basePrice: 2399,
    heat: 44800,
  },
  {
    id: 'dig-switch-oled',
    category: 'digital',
    title: 'Nintendo 任天堂 Switch OLED 7英寸掌机主机',
    subtitle: 'OLED艳丽大屏 · 64GB存储 · 家庭聚会/健身环必备',
    emoji: '🕹️',
    gradient: 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%)',
    specs: ['OLED屏幕', '白色/红蓝可选', '百亿补贴'],
    basePrice: 1799,
    heat: 31200,
  },

  // ==================== 日用小物 & 小家电补充 ====================
  {
    id: 'daily-philips-brush',
    category: 'daily',
    title: '飞利浦 Sonicare 声波震动电动牙刷 HX2471（含刷头）',
    subtitle: '30000次/分钟声波洁齿 · 5大洁齿模式 · 30天续航',
    emoji: '🪥',
    gradient: 'linear-gradient(135deg, #0284C7 0%, #38BDF8 100%)',
    specs: ['5种模式', '全身水洗', '送替换刷头'],
    basePrice: 199,
    heat: 28700,
  },
  {
    id: 'daily-flyco-shaver',
    category: 'daily',
    title: '飞科 小飞碟 便携式双环电动剃须刀 FS891',
    subtitle: '磁吸刀头全身水洗 · Type-C快充 · 出差旅行神器',
    emoji: '🪒',
    gradient: 'linear-gradient(135deg, #1E293B 0%, #64748B 100%)',
    specs: ['磁吸刀头', 'Type-C快充', '男士礼物'],
    basePrice: 169,
    heat: 26300,
  },
  {
    id: 'daily-thermos-cup',
    category: 'daily',
    title: '膳魔师 500ml 316不锈钢 超轻一键弹盖保温杯',
    subtitle: '仅重210g · 6小时长效保温保冷 · 冬季随身小物',
    emoji: '🥤',
    gradient: 'linear-gradient(135deg, #0F766E 0%, #2DD4BF 100%)',
    specs: ['316不锈钢', '超轻210g', '长效保温'],
    basePrice: 129,
    heat: 31900,
  },
  {
    id: 'app-supor-cooker',
    category: 'appliance',
    title: '苏泊尔 4L 远红外 IH 电磁加热球釜智能电饭煲',
    subtitle: '柴火饭口感 · 24小时预约 · 适合3-6人家庭',
    emoji: '🍚',
    gradient: 'linear-gradient(135deg, #B45309 0%, #F59E0B 100%)',
    specs: ['4L球釜内胆', 'IH电磁加热', '20%国补'],
    basePrice: 459,
    heat: 29500,
  },

  // ==================== 服饰鞋包补充 ====================
  {
    id: 'cloth-camel-jacket',
    category: 'clothing',
    title: '骆驼 户外三合一冲锋衣 男女同款防风防水可拆卸抓绒',
    subtitle: '暴雨级防水透湿 · 一衣三穿 · 秋冬通勤/登山神器',
    emoji: '🏔️',
    gradient: 'linear-gradient(135deg, #065F46 0%, #059669 100%)',
    specs: ['三合一可拆卸', '防风防水', '抖音爆款'],
    basePrice: 429,
    heat: 49800,
  },
  {
    id: 'cloth-adidas-ub',
    category: 'clothing',
    title: 'Adidas 阿迪达斯 Ultraboost Light 轻质缓震跑步鞋',
    subtitle: 'Boost 爆米花中底 · 马牌耐磨橡胶大底 · 舒适脚感',
    emoji: '👟',
    gradient: 'linear-gradient(135deg, #111827 0%, #374151 100%)',
    specs: ['Boost缓震', '马牌大底', '运动通勤'],
    basePrice: 549,
    heat: 27400,
  },
];

export const LIFESTYLE_CATALOG: ComparisonItem[] = SEEDS.map(createRetailComparisonItem);

import crypto from 'node:crypto';

/**
 * 联盟开放平台签名与配置元数据
 * 生产环境在项目根目录创建 .env 文件并填入对应 AppKey / AppSecret 即可自动切入真实实时接口。
 */
export const AFFILIATE_ENV_SPEC = {
  taobao: {
    name: '淘宝联盟 (TOP)',
    keyEnv: 'TAOBAO_APP_KEY',
    secretEnv: 'TAOBAO_APP_SECRET',
    gateway: 'https://eco.taobao.com/router/rest',
  },
  jd: {
    name: '京东联盟',
    keyEnv: 'JD_APP_KEY',
    secretEnv: 'JD_APP_SECRET',
    gateway: 'https://api.jd.com/routerjson',
  },
  pdd: {
    name: '多多进宝',
    keyEnv: 'PDD_CLIENT_ID',
    secretEnv: 'PDD_CLIENT_SECRET',
    gateway: 'https://gw-api.pinduoduo.com/api/router',
  },
  douyin: {
    name: '抖音精选联盟 (商城)',
    keyEnv: 'DOUYIN_APP_KEY',
    secretEnv: 'DOUYIN_APP_SECRET',
    gateway: 'https://openapi-fxg.jinritemai.com',
  },
  douyin_life: {
    name: '抖音生活服务 (团购/小时达)',
    keyEnv: 'DOUYIN_LIFE_CLIENT_KEY',
    secretEnv: 'DOUYIN_LIFE_CLIENT_SECRET',
    gateway: 'https://open.douyin.com/goodlife/v1',
  },
  meituan_waimai: {
    name: '美团外卖联盟',
    keyEnv: 'MEITUAN_APP_KEY',
    secretEnv: 'MEITUAN_APP_SECRET',
    gateway: 'https://openapi.meituan.com/waimai/v2',
  },
  meituan_hotel: {
    name: '美团酒店联盟',
    keyEnv: 'MEITUAN_APP_KEY',
    secretEnv: 'MEITUAN_APP_SECRET',
    gateway: 'https://openapi.meituan.com/hotel/v1',
  },
  eleme: {
    name: '饿了么联盟',
    keyEnv: 'ELEME_APP_KEY',
    secretEnv: 'ELEME_APP_SECRET',
    gateway: 'https://open-api.shop.ele.me/api/v1',
  },
  ctrip: {
    name: '携程开放平台',
    keyEnv: 'CTRIP_AID',
    secretEnv: 'CTRIP_KEY',
    gateway: 'https://openservice.ctrip.com/v2/search',
  },
  fliggy: {
    name: '飞猪开放平台',
    keyEnv: 'FLIGGY_APP_KEY',
    secretEnv: 'FLIGGY_APP_SECRET',
    gateway: 'https://api.fliggy.com/open/aggregate',
  },
  qunar: {
    name: '去哪儿开放平台',
    keyEnv: 'QUNAR_APP_KEY',
    secretEnv: 'QUNAR_APP_SECRET',
    gateway: 'https://open.qunar.com/flight-hotel',
  },
  airline_direct: {
    name: '航司 NDC 直连网关',
    keyEnv: 'AIRLINE_NDC_KEY',
    secretEnv: 'AIRLINE_NDC_SECRET',
    gateway: 'https://ndc.airlines-direct.cn/v1',
  },
  jd_now: {
    name: '京东秒送开放平台',
    keyEnv: 'JD_NOW_APP_KEY',
    secretEnv: 'JD_NOW_APP_SECRET',
    gateway: 'https://openapi.jddj.com/djapi',
  },
};

/**
 * 标准联盟 API MD5 签名生成器（兼容淘宝客 / 京东联盟 / 多多进宝通用规则：
 * secret + 按键名 ASCII 升序拼接 key+value + secret，取大写 MD5）
 */
export function signAffiliateParams(params, appSecret) {
  const sortedKeys = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort();
  const baseStr = sortedKeys.map((k) => `${k}${params[k]}`).join('');
  return crypto
    .createHash('md5')
    .update(`${appSecret}${baseStr}${appSecret}`, 'utf8')
    .digest('hex')
    .toUpperCase();
}

/**
 * 读取某个平台当前是否已配置真实密钥
 */
export function getPlatformCredentialStatus(platformId, env = process.env) {
  const spec = AFFILIATE_ENV_SPEC[platformId];
  if (!spec) {
    return {
      configured: false,
      platformName: platformId,
      keyEnv: '',
      secretEnv: '',
      gateway: '',
    };
  }
  const appKey = env[spec.keyEnv]?.trim() ?? '';
  const appSecret = env[spec.secretEnv]?.trim() ?? '';
  return {
    configured: Boolean(appKey && appSecret),
    platformName: spec.name,
    keyEnv: spec.keyEnv,
    secretEnv: spec.secretEnv,
    gateway: spec.gateway,
    appKeyMasked: appKey ? `${appKey.slice(0, 4)}****${appKey.slice(-2)}` : '',
  };
}

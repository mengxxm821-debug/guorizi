import { CategoryId } from '../types/pricing';

/**
 * 从商品/航线/酒店标题中提取干净精准的搜索关键词
 * 去掉括号内冗长参数和“· 全网实时比价聚合”等后缀，确保各平台搜索结果准确命中
 */
export function extractSearchKeyword(rawTitle: string): string {
  return rawTitle
    .replace(/·\s*全网.*$/g, '')
    .replace(/·\s*外卖\/团购.*$/g, '')
    .replace(/[（(][^）)]*[）)]/g, ' ')
    .replace(/[·/｜|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 36);
}

/**
 * 为各大平台生成带具体关键词参数的精准直达搜索链接
 */
export function buildPlatformSearchUrl(
  platformId: string,
  titleOrKeyword: string,
  category?: CategoryId
): string {
  const kw = extractSearchKeyword(titleOrKeyword);
  const encoded = encodeURIComponent(kw);

  switch (platformId) {
    case 'jd':
    case 'jd_now':
      return `https://search.jd.com/Search?keyword=${encoded}&enc=utf-8`;
    case 'taobao':
      return `https://s.taobao.com/search?q=${encoded}`;
    case 'pdd':
      return `https://mobile.yangkeduo.com/search_result.html?search_key=${encoded}`;
    case 'douyin':
      return `https://www.douyin.com/search/${encoded}?type=general`;
    case 'douyin_life':
      return `https://www.douyin.com/search/${encoded}?type=general`;
    case 'ctrip':
      if (category === 'flight') {
        return `https://flights.ctrip.com/online/channel/domestic?keyword=${encoded}`;
      }
      return `https://hotels.ctrip.com/hotels/list?keyword=${encoded}`;
    case 'fliggy':
      return `https://s.fliggy.com/search?q=${encoded}`;
    case 'qunar':
      if (category === 'flight') {
        return `https://flight.qunar.com/?keyword=${encoded}`;
      }
      return `https://hotel.qunar.com/cn/?keyword=${encoded}`;
    case 'meituan_hotel':
    case 'meituan_waimai':
      return `https://www.meituan.com/s/${encoded}/`;
    case 'eleme':
      return `https://www.baidu.com/s?wd=${encodeURIComponent(`饿了么 ${kw}`)}`;
    case 'airline_direct':
      return `https://www.baidu.com/s?wd=${encodeURIComponent(`${kw} 航司官网机票`)}`;
    default:
      return `https://www.baidu.com/s?wd=${encodeURIComponent(`${kw} 比价`)}`;
  }
}

import { describe, expect, it } from 'vitest';
import { getPlatformCredentialStatus, signAffiliateParams } from '../../server/affiliateSigner.mjs';

describe('后端联盟 API 签名与密钥检测 (affiliateSigner)', () => {
  it('按 ASCII 键名升序稳定生成 32 位大写 MD5 签名', () => {
    const signA = signAffiliateParams(
      { b: '2', a: '1', method: 'taobao.tbk.item.get' },
      'my_secret_key'
    );
    const signB = signAffiliateParams(
      { method: 'taobao.tbk.item.get', a: '1', b: '2', empty: '' },
      'my_secret_key'
    );
    expect(signA).toBe(signB);
    expect(signA).toMatch(/^[A-F0-9]{32}$/);
  });

  it('能准确识别环境变量中是否已配置真实联盟密钥', () => {
    const missing = getPlatformCredentialStatus('taobao', {});
    expect(missing.configured).toBe(false);

    const ready = getPlatformCredentialStatus('taobao', {
      TAOBAO_APP_KEY: 'tbk_12345678',
      TAOBAO_APP_SECRET: 'sec_abcdef',
    });
    expect(ready.configured).toBe(true);
    expect(ready.appKeyMasked).toBe('tbk_****78');
  });
});

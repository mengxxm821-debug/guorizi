/// <reference types="vite/client" />

declare module '*server/affiliateSigner.mjs' {
  export function signAffiliateParams(
    params: Record<string, string | number | undefined | null>,
    appSecret: string
  ): string;
  export function getPlatformCredentialStatus(
    platformId: string,
    env?: Record<string, string | undefined>
  ): {
    configured: boolean;
    platformName: string;
    keyEnv: string;
    secretEnv: string;
    gateway: string;
    appKeyMasked?: string;
  };
}

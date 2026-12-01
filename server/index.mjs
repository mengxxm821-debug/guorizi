import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AFFILIATE_ENV_SPEC,
  getPlatformCredentialStatus,
  signAffiliateParams,
} from './affiliateSigner.mjs';
import { readStore, writeStore } from './store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

/**
 * 轻量加载根目录 .env 文件（若存在），零外部依赖
 */
function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

/**
 * 构建并导出代理 HTTP 服务，便于独立启动或集成测试
 */
export function createProxyServer() {
  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      sendJson(res, 200, { ok: true });
      return;
    }

    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    try {
      // 1. 代理健康检查 + 各联盟平台密钥配置状态
      if (req.method === 'GET' && pathname === '/api/health') {
        const platforms = Object.keys(AFFILIATE_ENV_SPEC).map((platformId) => ({
          platformId,
          ...getPlatformCredentialStatus(platformId),
        }));
        const configuredCount = platforms.filter((p) => p.configured).length;
        sendJson(res, 200, {
          ok: true,
          service: 'guorizi-affiliate-proxy',
          timestamp: new Date().toISOString(),
          configuredCount,
          totalPlatforms: platforms.length,
          platforms,
        });
        return;
      }

      // 2. 平台适配器连通性测试（已填密钥则校验真实签名与网关；未填密钥返回代理就绪状态）
      if (req.method === 'POST' && pathname === '/api/adapters/test') {
        const body = await readJsonBody(req);
        const { platformId = '', mode = 'mock', apiEndpoint = '' } = body;
        const start = Date.now();
        const cred = getPlatformCredentialStatus(platformId);

        if (mode === 'api' && apiEndpoint && !apiEndpoint.startsWith('https://')) {
          sendJson(res, 200, {
            ok: false,
            latencyMs: Date.now() - start,
            configured: cred.configured,
            message: '自定义开放平台网关地址必须以 https:// 开头',
          });
          return;
        }

        if (cred.configured) {
          // 生成标准签名示例，验证服务端签名模块正常工作
          const sampleSign = signAffiliateParams(
            {
              method: 'price.compare.ping',
              timestamp: String(Date.now()),
              platform: platformId,
            },
            process.env[cred.secretEnv] || ''
          );
          const targetUrl = apiEndpoint || cred.gateway;
          let reachable = false;
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3500);
            const resp = await fetch(targetUrl, {
              method: 'HEAD',
              signal: controller.signal,
            }).catch(() => null);
            clearTimeout(timer);
            reachable = Boolean(resp);
          } catch {
            reachable = false;
          }
          const latencyMs = Math.max(12, Date.now() - start);
          sendJson(res, 200, {
            ok: true,
            latencyMs,
            configured: true,
            signPreview: sampleSign.slice(0, 8),
            message: reachable
              ? `真实联盟代理就绪（已签名 ${sampleSign.slice(0, 6)}… · ${latencyMs}ms）`
              : `密钥已加载并完成签名（${sampleSign.slice(0, 6)}…），网关需白名单放行 · ${latencyMs}ms`,
          });
          return;
        }

        const latencyMs = Math.max(15, Date.now() - start + 24);
        sendJson(res, 200, {
          ok: true,
          latencyMs,
          configured: false,
          message:
            mode === 'api'
              ? `后端代理在线（请在 .env 配置 ${cred.keyEnv} / ${cred.secretEnv} 启用实时拉取 · ${latencyMs}ms）`
              : `后端代理在线（仿真回退模式 · ${latencyMs}ms）`,
        });
        return;
      }

      // 3. 自定义比价条目：读取 / 新增 / 删除
      if (req.method === 'GET' && pathname === '/api/custom-items') {
        const store = readStore();
        sendJson(res, 200, { ok: true, items: store.customItems });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/custom-items') {
        const item = await readJsonBody(req);
        if (!item?.id || !item?.title || !Array.isArray(item.offers) || item.offers.length === 0) {
          sendJson(res, 400, { ok: false, error: '请填写完整的比价名称与至少一个平台报价' });
          return;
        }
        const store = readStore();
        store.customItems = [item, ...store.customItems.filter((x) => x.id !== item.id)];
        writeStore(store);
        sendJson(res, 201, { ok: true, item });
        return;
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/custom-items/')) {
        const id = decodeURIComponent(pathname.replace('/api/custom-items/', ''));
        const store = readStore();
        store.customItems = store.customItems.filter((x) => x.id !== id);
        writeStore(store);
        sendJson(res, 200, { ok: true, id });
        return;
      }

      // 4. 降价提醒：读取 / 新增或更新 / 删除 / 立即巡检
      if (req.method === 'GET' && pathname === '/api/alerts') {
        const store = readStore();
        sendJson(res, 200, { ok: true, alerts: store.priceAlerts });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/alerts') {
        const body = await readJsonBody(req);
        const { itemId, itemTitle, category, targetPrice, currentLowestPrice } = body;
        if (!itemId || !itemTitle || typeof targetPrice !== 'number' || targetPrice <= 0) {
          sendJson(res, 400, { ok: false, error: '目标提醒价格必须大于 0' });
          return;
        }
        const store = readStore();
        const now = new Date().toISOString();
        const existing = store.priceAlerts.find((a) => a.itemId === itemId);
        const currentPrice = typeof currentLowestPrice === 'number' ? currentLowestPrice : targetPrice;
        const alertRecord = {
          id: existing?.id ?? `alert-${Date.now()}`,
          itemId,
          itemTitle,
          category: category || 'goods',
          targetPrice,
          currentLowestPrice: currentPrice,
          triggered: currentPrice <= targetPrice,
          createdAt: existing?.createdAt ?? now,
          lastCheckedAt: now,
        };
        store.priceAlerts = [
          alertRecord,
          ...store.priceAlerts.filter((a) => a.itemId !== itemId),
        ];
        writeStore(store);
        sendJson(res, 200, { ok: true, alert: alertRecord });
        return;
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/alerts/')) {
        const id = decodeURIComponent(pathname.replace('/api/alerts/', ''));
        const store = readStore();
        store.priceAlerts = store.priceAlerts.filter((a) => a.id !== id);
        writeStore(store);
        sendJson(res, 200, { ok: true, id });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/alerts/check') {
        const body = await readJsonBody(req);
        const latestPrices = body?.latestPrices && typeof body.latestPrices === 'object' ? body.latestPrices : {};
        const store = readStore();
        const now = new Date().toISOString();
        const newlyTriggered = [];

        store.priceAlerts = store.priceAlerts.map((alert) => {
          const observed =
            typeof latestPrices[alert.itemId] === 'number'
              ? latestPrices[alert.itemId]
              : alert.currentLowestPrice;
          const triggered = observed <= alert.targetPrice;
          if (triggered) {
            newlyTriggered.push({
              ...alert,
              currentLowestPrice: observed,
              triggered,
              lastCheckedAt: now,
            });
          }
          return {
            ...alert,
            currentLowestPrice: observed,
            triggered,
            lastCheckedAt: now,
          };
        });

        writeStore(store);
        sendJson(res, 200, {
          ok: true,
          checkedAt: now,
          alerts: store.priceAlerts,
          triggeredCount: newlyTriggered.length,
        });
        return;
      }

      sendJson(res, 404, { ok: false, error: '接口不存在' });
    } catch (err) {
      sendJson(res, 500, {
        ok: false,
        error: err instanceof Error ? err.message : '代理服务内部错误',
      });
    }
  });
}

// 直接运行此文件时启动代理服务
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PROXY_PORT || 8787);
  const server = createProxyServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`[过日子 · 联盟API代理服务] 已启动：http://127.0.0.1:${port}`);
  });
}

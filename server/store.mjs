import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const DEFAULT_STORE = {
  customItems: [],
  priceAlerts: [
    {
      id: 'alert-demo-iphone',
      itemId: 'goods-iphone-16-pro',
      itemTitle: 'Apple iPhone 16 Pro 256GB 沙漠色钛金属',
      category: 'digital',
      targetPrice: 7300,
      currentLowestPrice: 7249,
      triggered: true,
      createdAt: new Date().toISOString(),
      lastCheckedAt: new Date().toISOString(),
    },
  ],
};

function ensureStoreFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
  }
}

export function readStore() {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      customItems: Array.isArray(parsed.customItems) ? parsed.customItems : [],
      priceAlerts: Array.isArray(parsed.priceAlerts) ? parsed.priceAlerts : [],
    };
  } catch {
    return { ...DEFAULT_STORE };
  }
}

export function writeStore(data) {
  ensureStoreFile();
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

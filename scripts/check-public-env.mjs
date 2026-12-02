#!/usr/bin/env node
/**
 * 零洩漏 PUBLIC_*_API_URL 產物驗收腳本（CMS 第 3 步）
 *
 * 從 repo 根目錄 .env 讀取三個 PUBLIC_*_API_URL，檢查是否已編入 dist/client 產物。
 * 僅輸出三行 `NAME=PASS` 或 `NAME=FAIL`，絕不輸出任何網址、hostname、path、query 或秘密。
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TARGET_KEYS = [
  'PUBLIC_WISHLIST_API_URL',
  'PUBLIC_BOOTH_API_URL',
  'PUBLIC_GACHA_API_URL',
];

const TEXT_EXTENSIONS = new Set(['.html', '.js', '.mjs']);

const WEBSITE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_PATH = resolve(WEBSITE_ROOT, '.env');
const CLIENT_DIR = resolve(WEBSITE_ROOT, 'dist', 'client');

function parseTargetEnv(envPath) {
  const values = new Map();
  if (!existsSync(envPath)) {
    return values;
  }

  let raw;
  try {
    raw = readFileSync(envPath, 'utf8');
  } catch {
    return values;
  }

  const targetSet = new Set(TARGET_KEYS);
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eqIndex = normalized.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = normalized.slice(0, eqIndex).trim();
    if (!targetSet.has(key)) continue;

    let value = normalized.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1).trim();
    }

    if (value) {
      values.set(key, value);
    }
  }

  return values;
}

function collectClientTextContents(dir) {
  const contents = [];
  if (!existsSync(dir)) {
    return contents;
  }

  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const fullPath = join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile() && TEXT_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
        try {
          contents.push(readFileSync(fullPath, 'utf8'));
        } catch {
          // Ignore unreadable file; overall result will FAIL if match is missing.
        }
      }
    }
  }

  return contents;
}

function buildExactCandidates(value) {
  const candidates = new Set([
    value,
    value.replaceAll('&', '&amp;'),
    value.replaceAll('/', '\\/'),
    JSON.stringify(value).slice(1, -1),
  ]);
  try {
    candidates.add(encodeURI(value));
    candidates.add(encodeURIComponent(value));
  } catch {
    // Ignore encoding edge cases
  }
  return candidates;
}

function isValueCompiled(value, clientContents) {
  if (!value || clientContents.length === 0) {
    return false;
  }

  // 只比對完整值及其安全編碼變體，不以 hostname 寬鬆放行（三個 Apps Script URL 共用 script.google.com）
  const exactCandidates = buildExactCandidates(value);

  for (const text of clientContents) {
    for (const candidate of exactCandidates) {
      if (text.includes(candidate)) {
        return true;
      }
    }
  }

  return false;
}

const envValues = parseTargetEnv(ENV_PATH);
const clientContents =
  existsSync(CLIENT_DIR) && statSync(CLIENT_DIR).isDirectory()
    ? collectClientTextContents(CLIENT_DIR)
    : [];

let allPass = true;
for (const key of TARGET_KEYS) {
  const value = envValues.get(key) ?? '';
  const passed = isValueCompiled(value, clientContents);
  if (!passed) {
    allPass = false;
  }
  process.stdout.write(`${key}=${passed ? 'PASS' : 'FAIL'}\n`);
}

process.exit(allPass ? 0 : 1);

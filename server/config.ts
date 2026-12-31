import { existsSync } from 'node:fs';
import path from 'node:path';

export interface TeableConfig {
  baseUrl: string;
  token: string;
  tableId: string;
  /** Optional column name to field ID overrides. */
  fieldIds: Record<string, string>;
  timeoutMs: number;
}

export interface Config {
  port: number;
  timezone: string;
  allowedOrigins: string[];
  /** Names of Teable variables that still need a value. */
  missingTeable: string[];
  teable: TeableConfig;
}

export function loadEnvFile() {
  const file = path.resolve(process.cwd(), 'server/.env');
  if (existsSync(file)) process.loadEnvFile(file);
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const get = (key: string, fallback = '') => env[key]?.trim() || fallback;

  const timezone = get('APP_TIMEZONE', 'Asia/Kolkata');
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone });
  } catch {
    throw new Error(`APP_TIMEZONE is not a valid timezone: ${timezone}`);
  }

  const required = ['TEABLE_ACCESS_TOKEN', 'TEABLE_TABLE_ID'];

  return {
    port: Number(get('PORT', '3001')),
    timezone,
    allowedOrigins: get('CLIENT_ORIGIN').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean),
    missingTeable: required.filter((key) => !get(key)),
    teable: {
      baseUrl: get('TEABLE_BASE_URL', 'https://app.teable.ai').replace(/\/+$/, '').replace(/\/api$/, ''),
      token: get('TEABLE_ACCESS_TOKEN'),
      tableId: get('TEABLE_TABLE_ID'),
      fieldIds: parseIds('TEABLE_FIELD_IDS', get('TEABLE_FIELD_IDS')),
      timeoutMs: Number(get('TEABLE_TIMEOUT_MS', '12000')),
    },
  };
}

function parseIds(key: string, value: string): Record<string, string> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === 'object' && Object.values(parsed).every((v) => typeof v === 'string')) {
      return parsed as Record<string, string>;
    }
  } catch {
    // Reported below.
  }
  throw new Error(`${key} must be a JSON object of field name to field ID.`);
}

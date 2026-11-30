import { sanitizeSave } from './schema.js';
import { BACKUP_REMIND_MS } from '../data/progression.js';

export const MAX_CODE_LENGTH = 20000;
const PREFIX = 'VPBR1';
const SEGMENTS = 3;
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const CHECKSUM_DIGITS = 8;
const HEX = 16;
const BASE64_BLOCK = 4;

export const IMPORT_ERROR_TEXT = {
  format: '存檔碼的格式不對,請確認有完整複製。',
  checksum: '存檔碼好像少了或打錯了幾個字,請重新複製一次。',
  version: '這個存檔碼來自比較新的遊戲版本,請先更新遊戲。',
  invalid: '這個存檔碼的內容無法使用。',
  tooLong: '存檔碼太長了,請確認貼上的內容。',
};

function fnv1a(text) {
  let hash = FNV_OFFSET;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), FNV_PRIME) >>> 0;
  }
  return hash.toString(HEX).padStart(CHECKSUM_DIGITS, '0');
}

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(payload) {
  const padded = payload.replaceAll('-', '+').replaceAll('_', '/');
  const binary = atob(padded.padEnd(Math.ceil(padded.length / BASE64_BLOCK) * BASE64_BLOCK, '='));
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function exportCode(save) {
  const payload = toBase64Url(JSON.stringify(save));
  return `${PREFIX}.${payload}.${fnv1a(payload)}`;
}

const fail = (reason) => ({ ok: false, reason });

function decodePayload(payload) {
  try {
    return { value: JSON.parse(fromBase64Url(payload)) };
  } catch {
    return null;
  }
}

export function importCode(text, now) {
  if (typeof text !== 'string') return fail('format');
  const trimmed = text.trim();
  if (trimmed.length > MAX_CODE_LENGTH) return fail('tooLong');
  const parts = trimmed.split('.');
  if (parts.length !== SEGMENTS || parts[0] !== PREFIX) return fail('format');
  const [, payload, checksum] = parts;
  if (fnv1a(payload) !== checksum) return fail('checksum');
  const decoded = decodePayload(payload);
  if (!decoded) return fail('format');
  return sanitizeSave(decoded.value, now);
}

export function shouldRemindBackup(save, now) {
  return save.dirtySinceExport === true && now - (save.lastExportAt ?? save.createdAt) > BACKUP_REMIND_MS;
}

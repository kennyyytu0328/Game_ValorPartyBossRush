import { t } from '../i18n/index.js';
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

const IMPORT_ERROR_CODES = ['format', 'checksum', 'version', 'invalid', 'tooLong'];

export function importErrorText(code) {
  const known = IMPORT_ERROR_CODES.includes(code) ? code : 'invalid';
  return t(`save.importError.${known}`);
}

// Getter-backed so each read resolves in the current language.
export const IMPORT_ERROR_TEXT = Object.defineProperties({}, Object.fromEntries(
  IMPORT_ERROR_CODES.map((code) => [code, { enumerable: true, get: () => importErrorText(code) }]),
));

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

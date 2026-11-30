import { sanitizeSave } from './schema.js';

export const SLOT_COUNT = 3;
const KEY_PREFIX = 'vpbr.save.';
const PROBE_KEY = 'vpbr.probe';
const PROBE_VALUE = '1';

const EMPTY = { status: 'empty' };
const CORRUPT = { status: 'corrupt' };
const FAIL = { ok: false };
const DONE = { ok: true };

function defaultBackend() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function probe(backend) {
  if (!backend) return false;
  try {
    backend.setItem(PROBE_KEY, PROBE_VALUE);
    backend.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

const validSlot = (n) => Number.isInteger(n) && n >= 1 && n <= SLOT_COUNT;
const keyOf = (n) => `${KEY_PREFIX}${n}`;

function parseSlot(text) {
  try {
    const result = sanitizeSave(JSON.parse(text), Date.now());
    return result.ok ? { status: 'ok', save: result.save } : CORRUPT;
  } catch {
    return CORRUPT;
  }
}

export function createStorage(backend) {
  const store = backend === undefined ? defaultBackend() : backend;
  const available = probe(store);

  function loadSlot(n) {
    if (!available || !validSlot(n)) return EMPTY;
    let text;
    try {
      text = store.getItem(keyOf(n));
    } catch {
      return EMPTY;
    }
    return typeof text === 'string' ? parseSlot(text) : EMPTY;
  }

  function saveSlot(n, save) {
    if (!available || !validSlot(n)) return FAIL;
    try {
      store.setItem(keyOf(n), JSON.stringify(save));
      return DONE;
    } catch {
      return FAIL;
    }
  }

  function deleteSlot(n) {
    if (!available || !validSlot(n)) return FAIL;
    try {
      store.removeItem(keyOf(n));
      return DONE;
    } catch {
      return FAIL;
    }
  }

  return { available, loadSlot, saveSlot, deleteSlot };
}

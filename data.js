export const attributes = {
  MOTION: '運動', FORCE: '作用', MATTER: '物質', VITALITY: '生命',
  MIND: '精神', EMOTION: '感情', VOICE: '言語', BOND: '関係',
  SHIFT: '変化', DIMENSION: '時空', ORDER: '秩序', ESSENCE: '存在',
  FATE: '運命', VALUE: '価値',
};
export const rarities = ['N', 'R', 'SR', 'SSR', 'UR'];
export const textFields = {
  word: '英単語・熟語', homonymKey: '同綴異語キー', ipa: '発音記号（IPA）',
  etymology: '語源', coreImage: 'コアイメージ', attributeReason: '属性判定理由',
  nuance: 'ニュアンス', usage: '使用場面・堅さ',
};
export const listFields = { partOfSpeech: '品詞', meanings: '日本語の意味' };
const defaults = { sound: true, volume: 0.45, view: 'grid' };
const settingsKey = 'lexica-settings';
export function readSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem(settingsKey));
    return validSettings(settings) ? settings : { ...defaults };
  } catch { return { ...defaults }; }
}
export function writeSettings(settings) {
  localStorage.setItem(settingsKey, JSON.stringify(settings));
}
function validSettings(settings) {
  return settings && typeof settings.sound === 'boolean' &&
    Number.isFinite(settings.volume) && settings.volume >= 0 && settings.volume <= 1 &&
    ['grid', 'list'].includes(settings.view);
}
export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}
function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date;
}
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const normalize = value => value.normalize('NFC').trim().toLowerCase();
const keyOf = card => JSON.stringify([normalize(card.word), normalize(card.homonymKey)]);
export function validateCard(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('カードをオブジェクトで指定してください。');
  const card = {};
  for (const [key, label] of Object.entries(textFields)) {
    if (!nonempty(input[key])) throw new Error(`${label}（${key}）は空でない文字列が必要です。`);
    card[key] = input[key].trim();
  }
  for (const [key, label] of Object.entries(listFields)) {
    if (!Array.isArray(input[key]) || !input[key].length || !input[key].every(nonempty)) {
      throw new Error(`${label}（${key}）は空でない文字列の配列が必要です。`);
    }
    card[key] = input[key].map(value => value.trim());
  }
  if (typeof input.attribute !== 'string' || !Object.hasOwn(attributes, input.attribute)) throw new Error('属性ID（attribute）が無効です。');
  if (!rarities.includes(input.rarity)) throw new Error('レア度（rarity）が無効です。');
  if (!Array.isArray(input.examples) || input.examples.length < 2) throw new Error('例文（examples）は最低2件必要です。');
  card.examples = input.examples.map((example, index) => {
    if (!nonempty(example?.en) || !nonempty(example?.ja)) throw new Error(`例文 ${index + 1} に英文（en）と日本語訳（ja）が必要です。`);
    return { en: example.en.trim(), ja: example.ja.trim() };
  });
  return { ...card, attribute: input.attribute, rarity: input.rarity };
}
export function parseImport(text) {
  const trimmed = text.trim();
  const fenced = /^\x60{3}(?:json)?[^\S\r\n]*\r?\n([\s\S]*?)\r?\n\x60{3}$/i.exec(trimmed);
  let data;
  try { data = JSON.parse(fenced?.[1] ?? trimmed); }
  catch (error) { throw new Error(`JSON の構文エラー — ${error.message}`); }
  if (!Array.isArray(data?.cards) || 'format' in data || 'version' in data || 'settings' in data) {
    throw new Error('登録用JSONを {"cards": [...]} の形式で入力してください。バックアップは設定画面から復元できます。');
  }
  if (!data.cards.length) throw new Error('登録対象のカードがありません。');
  const errors = [];
  const cards = [];
  for (const [index, input] of data.cards.entries()) {
    try { cards.push(validateCard(input)); }
    catch (error) { errors.push(`${index + 1}件目 — ${error.message}`); }
  }
  return { cards, errors };
}
const database = new Promise((resolve, reject) => {
  const request = indexedDB.open('lexica', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('cards', { keyPath: 'id' }).createIndex('identity', 'identity', { unique: true });
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
  request.onblocked = () => reject(new Error('別のタブで LEXICA を閉じてから再読み込みしてください。'));
});
async function transaction(mode, operation) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('cards', mode);
    let result;
    let failure;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('データの保存に失敗しました。'));
    const store = tx.objectStore('cards');
    const run = callback => {
      try { result = callback(); }
      catch (error) { failure = error; tx.abort(); }
    };
    run(() => operation(store, run));
  });
}
function readAll(store, run, callback) {
  const request = store.getAll();
  request.onsuccess = () => run(() => callback(request.result));
}
export const getCards = () => transaction('readonly', (store, run) => readAll(store, run, cards => cards));
export const removeCard = id => transaction('readwrite', store => { store.delete(id); });
function insertCards(cards, replace = false) {
  return transaction('readwrite', (store, run) => readAll(store, run, current => {
    const keys = new Set(replace ? [] : current.map(keyOf));
    const ids = new Set(replace ? [] : current.map(card => card.id));
    if (replace) store.clear();
    let added = 0;
    for (const card of cards) {
      const identity = keyOf(card);
      if (keys.has(identity)) continue;
      const id = ids.has(card.id) ? crypto.randomUUID() : card.id;
      store.add({ ...card, id, identity });
      keys.add(identity);
      ids.add(id);
      added++;
    }
    return { added, duplicates: cards.length - added };
  }));
}
export function importCards(cards) {
  const date = new Date();
  const acquiredDate = localDate(date);
  const timestamp = date.toISOString();
  return insertCards(cards.map(card => ({
    ...card, id: crypto.randomUUID(), acquiredDate, createdAt: timestamp, updatedAt: timestamp,
  })));
}
export function updateCard(id, input) {
  const fields = validateCard(input);
  if (!validDate(input.acquiredDate)) throw new Error('有効な獲得日を指定してください。');
  return transaction('readwrite', (store, run) => readAll(store, run, cards => {
    const previous = cards.find(card => card.id === id);
    if (!previous) throw new Error('このカードは削除されています。');
    const identity = keyOf(fields);
    if (cards.some(card => card.id !== id && keyOf(card) === identity)) throw new Error('同じ単語と同綴異語キーのカードが既にあります。');
    store.put({ ...previous, ...fields, identity, acquiredDate: input.acquiredDate, updatedAt: new Date().toISOString() });
  }));
}
export function makeBackup(cards, settings) {
  return { format: 'lexica-backup', version: 1, exportedAt: new Date().toISOString(),
    cards: cards.map(({ identity, ...card }) => card), settings };
}
export function parseBackup(text) {
  let backup;
  try { backup = JSON.parse(text); }
  catch { throw new Error('バックアップファイルのJSONを読み取れません。'); }
  if (backup?.format !== 'lexica-backup' || backup.version !== 1 || !Array.isArray(backup.cards) || !validSettings(backup.settings)) {
    throw new Error('LEXICA バックアップの形式またはバージョンが無効です。');
  }
  const ids = new Set();
  const keys = new Set();
  const cards = backup.cards.map((input, index) => {
    try {
      const card = validateCard(input);
      const { id, acquiredDate, createdAt, updatedAt } = input;
      const validTimestamp = timestamp => typeof timestamp === 'string' && Number.isFinite(Date.parse(timestamp));
      if (!nonempty(id) || !validDate(acquiredDate) || !validTimestamp(createdAt) || !validTimestamp(updatedAt)) throw new Error('内部管理情報が無効です。');
      const key = keyOf(card);
      if (ids.has(id) || keys.has(key)) throw new Error('バックアップ内に重複カードがあります。');
      ids.add(id);
      keys.add(key);
      return { ...card, id, acquiredDate, createdAt, updatedAt };
    } catch (error) { throw new Error(`バックアップ ${index + 1}件目 — ${error.message}`); }
  });
  return { cards, settings: backup.settings };
}
export const restoreCards = (backup, replace) => insertCards(backup.cards, replace);

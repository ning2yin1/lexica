import { icon } from './assets/icons.js';
import {
  attributes, rarities, textFields, listFields, readSettings, writeSettings, localDate,
  getCards, parseImport, importCards, updateCard, removeCard, makeBackup, parseBackup, restoreCards,
} from './data.js';
import { unlockSound, play } from './sound.js';

const main = document.querySelector('#app');
const nav = document.querySelector('#nav');
const announce = document.querySelector('#announcement');
const e = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
let cards = [];
let settings = readSettings();
let ready = false;
let promptText;
let pendingBackup;
let busy = false;
const filters = { query: '', attribute: '', rarity: '', sort: 'newest', panel: '' };
const sortOptions = {
  newest: '獲得日が新しい順', oldest: '獲得日が古い順', high: 'レア度が高い順',
  low: 'レア度が低い順', alpha: 'アルファベット順',
};
document.querySelector('#brand-icon').innerHTML = icon('ESSENCE');
const headings = (jp, en) => `<div class="page-heading"><span>${en}</span><h1>${jp}</h1></div>`;
const button = (action, label, symbol, style = '') =>
  `<button type="button" class="button ${style}" data-action="${action}">${symbol ? icon(symbol) : ''}${label}</button>`;
const rarityMark = rarity => `<span class="rarity-tag rarity-${rarity}">${rarity}</span>`;
const attributeOptions = Object.entries(attributes).map(([id, jp]) => [id, `${jp} · ${id}`]);
const rarityOptions = rarities.map(rarity => [rarity, rarity]);
function options(entries, selected) {
  return entries.map(([value, label]) => `<option value="${e(value)}"${value === selected ? ' selected' : ''}>${e(label)}</option>`).join('');
}
function cardFace(card, fitWord = false) {
  const diamonds = '<i></i>'.repeat(rarities.indexOf(card.rarity) + 1);
  const word = `<strong class="card-word" lang="en">${e(card.word)}</strong>`;
  return `<div class="card-face rarity-${card.rarity}" data-attribute="${card.attribute}">
    <span class="card-frame"></span><span class="corners"></span>
    ${rarityMark(card.rarity)}
    <div class="card-art">${icon(card.attribute)}<i></i><b></b></div>
    <span class="card-attribute">${card.attribute}</span>
    ${fitWord ? `<div class="card-word-slot">${word}</div>` : word}
    <span class="diamonds" aria-hidden="true">${diamonds}</span>
  </div>`;
}
function collectionPage() {
  main.innerHTML = `${headings('コレクション', 'COLLECTION')}
  <section class="collection-summary" aria-label="所持カード集計">
    <div class="total"><span>所持カード</span><strong>${cards.length.toLocaleString('ja-JP')}</strong><span>枚</span></div>
    <div class="rarities">${rarities.map(rarity => `<div class="rarity-count rarity-${rarity}">${rarityMark(rarity)}<strong>${cards.filter(card => card.rarity === rarity).length}</strong></div>`).join('')}</div>
  </section>
  <div class="toolbar">
    <label class="search">${icon('search')}<input id="search" type="search" aria-label="単語・意味を検索" placeholder="単語・意味を検索" value="${e(filters.query)}"></label>
    <div class="toolbar-controls">
      <button class="button" data-action="filter" aria-controls="filters" aria-expanded="${filters.panel === 'filter'}">${icon('filter')}<span>絞り込み</span>${filters.attribute || filters.rarity ? '<i class="filter-dot"></i>' : ''}</button>
      <button class="button" data-action="sort" aria-controls="filters" aria-expanded="${filters.panel === 'sort'}">${icon('sort')}<span>並び替え</span></button>
      <div class="view-switch" aria-label="表示形式">
        ${['grid', 'list'].map((view, index) => `<button type="button" data-action="${view}" aria-label="${['カード表示', 'リスト表示'][index]}" aria-pressed="${settings.view === view}">${icon(view)}</button>`).join('')}
      </div>
    </div>
  </div><div id="filters"></div><div id="results"></div>`;
  renderFilters();
  renderResults();
}
function renderFilters() {
  const panel = document.querySelector('#filters');
  panel.className = filters.panel ? 'filter-panel' : '';
  panel.innerHTML = filters.panel === 'filter' ? `
    <label>属性<select data-filter="attribute">${options([['', 'すべて'], ...attributeOptions], filters.attribute)}</select></label>
    <label>レア度<select data-filter="rarity">${options([['', 'すべて'], ...rarityOptions], filters.rarity)}</select></label>`
    : filters.panel === 'sort' ? `<label>表示順<select data-filter="sort">${options(Object.entries(sortOptions), filters.sort)}</select></label>` : '';
}
const collator = new Intl.Collator('en', { sensitivity: 'base' });
const wordMeasure = document.createElement('canvas').getContext('2d');
const wordLayout = new ResizeObserver(([{ target }]) => {
  const slots = [...target.querySelectorAll('.card-word-slot')];
  if (!slots.length) return;
  const { fontSize, fontWeight, fontFamily } = getComputedStyle(slots[0]);
  const baseSize = parseFloat(fontSize);
  const width = slots[0].clientWidth - 1;
  if (width <= 0) return;
  wordMeasure.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  const measure = text => wordMeasure.measureText(text).width;
  for (const slot of slots) {
    const label = slot.firstElementChild;
    const words = label.textContent.trim().split(/\s+/u);
    let lines = [words.join(' ')];
    let required = measure(lines[0]);
    if (required > width && words.length > 1) {
      // Choose the split with the smallest widest line, leaving each word intact.
      let left = 1;
      let right = words.length - 1;
      while (left <= right) {
        const split = Math.floor((left + right) / 2);
        const first = words.slice(0, split).join(' ');
        const second = words.slice(split).join(' ');
        const firstWidth = measure(first);
        const secondWidth = measure(second);
        const widest = Math.max(firstWidth, secondWidth);
        if (widest < required) {
          lines = [first, second];
          required = widest;
        }
        if (firstWidth < secondWidth) left = split + 1;
        else right = split - 1;
      }
    }
    label.textContent = lines.join('\n');
    label.style.fontSize = required > width ? `${baseSize * width / required}px` : '';
  }
});
function renderResults() {
  wordLayout.disconnect();
  const query = filters.query.trim().toLowerCase();
  const age = (a, b) => a.acquiredDate.localeCompare(b.acquiredDate) || a.createdAt.localeCompare(b.createdAt);
  const rank = (a, b) => rarities.indexOf(a.rarity) - rarities.indexOf(b.rarity);
  const sort = { newest: (a, b) => age(b, a), oldest: age,
    high: (a, b) => rank(b, a), low: rank, alpha: (a, b) => collator.compare(a.word, b.word) };
  const visible = cards.filter(card =>
    (!filters.attribute || card.attribute === filters.attribute) &&
    (!filters.rarity || card.rarity === filters.rarity) &&
    [card.word, ...card.meanings].some(value => value.toLowerCase().includes(query)))
    .sort((a, b) => sort[filters.sort](a, b) || age(b, a));
  const results = document.querySelector('#results');
  if (!visible.length) {
    results.innerHTML = cards.length ? `<div class="empty compact"><h2>該当するカードがありません</h2>${button('reset', '検索・絞り込みを解除', '')}</div>`
      : `<section class="empty">
          <div class="empty-art" aria-hidden="true"><div class="card-silhouette left"></div><div class="card-silhouette right"></div><div class="card-silhouette center">${icon('ESSENCE')}</div></div>
          <h2>コレクションを始めましょう</h2>
          <p>出会った英単語や熟語を、<br>あなただけのカードに。</p>
          <a class="button primary" href="#add">${icon('add')}カードを登録</a>
        </section>`;
    return;
  }
  const list = settings.view === 'list';
  results.innerHTML = `<div class="${list ? 'card-list' : 'card-grid'}">${visible.map(card => `<a class="card-link" href="#card/${encodeURIComponent(card.id)}">${list
    ? `<span class="list-art rarity-${card.rarity}">${icon(card.attribute)}</span><span class="list-text"><strong lang="en">${e(card.word)}</strong><small>${e(card.meanings.join('、'))}</small></span><span class="list-labels">${rarityMark(card.rarity)}<small>${attributes[card.attribute]}</small></span>`
    : cardFace(card, true)}</a>`).join('')}</div>`;
  if (!list) wordLayout.observe(results.firstElementChild);
}
function description(label, value) {
  return `<div class="description"><dt>${label}</dt><dd>${e(value)}</dd></div>`;
}
function detailPage(card) {
  main.innerHTML = `<div class="page-actions"><a class="button" href="#collection">${icon('back')}コレクション</a>${button('edit', '編集', '')}</div>
    <div class="detail-card">${cardFace(card)}</div>
    <article class="dictionary">
      <section class="panel"><h1 lang="en">${e(card.word)}</h1><p class="ipa">${e(card.ipa)}</p>
      <p class="part-of-speech">${e(card.partOfSpeech.join('、'))}</p>
      <h2>日本語の意味</h2><ul>${card.meanings.map(value => `<li>${e(value)}</li>`).join('')}</ul></section>
      <section class="panel"><h2>語源とコアイメージ</h2><dl>
      ${description('語源', card.etymology)}${description('コアイメージ', card.coreImage)}
      ${description('属性', `${attributes[card.attribute]} · ${card.attribute}`)}${description('属性判定理由', card.attributeReason)}</dl></section>
      <section class="panel"><h2>例文</h2>${card.examples.map(example => `<div class="example"><p lang="en">${e(example.en)}</p><p>${e(example.ja)}</p></div>`).join('')}</section>
      <section class="panel"><h2>使い方</h2><dl>${description('ニュアンス', card.nuance)}${description('使用場面・堅さ', card.usage)}</dl></section>
      <section class="panel"><dl>${description('レア度', card.rarity)}${description('獲得日', card.acquiredDate)}</dl></section>
      ${button('delete', 'カードを削除', '', 'danger')}
    </article>`;
}
function exampleEditor(example = { en: '', ja: '' }) {
  return `<fieldset class="example-fields"><legend>例文</legend>
    <label>英文<textarea lang="en" name="en" required>${e(example.en)}</textarea></label>
    <label>日本語訳<textarea name="ja" required>${e(example.ja)}</textarea></label>
    ${button('remove-example', 'この例文を削除', '', 'danger')}</fieldset>`;
}
function editPage(card) {
  const field = (key, label) => {
    if (['word', 'homonymKey', 'ipa'].includes(key)) return `<label>${label}<input name="${key}" required value="${e(card[key])}"></label>`;
    const value = Array.isArray(card[key]) ? card[key].join('\n') : card[key];
    return `<label>${label}${Array.isArray(card[key]) ? '（1行に1項目）' : ''}<textarea name="${key}" required>${e(value)}</textarea></label>`;
  };
  main.innerHTML = `<div class="page-actions"><a class="button" href="#card/${encodeURIComponent(card.id)}">${icon('back')}カード詳細</a></div>
    ${headings('カードを編集', 'EDIT CARD')}
    <form id="edit-form" class="panel form-stack">
      ${Object.entries(textFields).slice(0, 3).map(([key, label]) => field(key, label)).join('')}
      ${Object.entries(listFields).map(([key, label]) => field(key, label)).join('')}
      ${Object.entries(textFields).slice(3).map(([key, label]) => field(key, label)).join('')}
      <div class="field-pair"><label>属性<select name="attribute">${options(attributeOptions, card.attribute)}</select></label>
      <label>レア度<select name="rarity">${options(rarityOptions, card.rarity)}</select></label></div>
      <label>獲得日<input type="date" name="acquiredDate" value="${e(card.acquiredDate)}" required></label>
      <div id="example-editors">${card.examples.map(exampleEditor).join('')}</div>
      ${button('add-example', '例文を追加', 'add')}
      <p class="message" id="edit-message" role="alert"></p>
      <button class="button primary">変更を保存</button>
    </form>`;
}
function addPage() {
  main.innerHTML = `${headings('カード登録', 'ADD CARDS')}
    <section class="panel form-stack"><h2>ChatGPTで登録用JSONを作成</h2>
      <p>コマンドをコピーしてChatGPTに貼り付け、その末尾に登録したい単語や熟語を入力してください。</p>
      ${button('copy', '生成コマンドをコピー', 'copy')}<div id="copy-message" class="message" role="status"></div>
    </section>
    <form id="import-form" class="panel form-stack">
      <label for="import-json">登録用JSON</label>
      <textarea id="import-json" rows="9" placeholder='{ "cards": […] }' required spellcheck="false" autocapitalize="off"></textarea>
      <button class="button primary">${icon('add')}コレクションに追加</button>
      <div class="message" id="import-message" role="status"></div>
    </form>`;
  fetchPrompt().catch(() => {});
}
function settingsPage() {
  pendingBackup = null;
  main.innerHTML = `${headings('設定', 'SETTINGS')}
    <section class="panel form-stack"><h2>効果音</h2>
      <label class="setting-row">効果音を再生<input type="checkbox" id="sound-enabled"${settings.sound ? ' checked' : ''}></label>
      <label>音量 <output id="volume-value">${Math.round(settings.volume * 100)}%</output><input type="range" id="sound-volume" value="${settings.volume}" min="0" max="1" step="0.01"></label>
    </section>
    <section class="panel form-stack"><h2>バックアップと復元</h2>
      <p>カード、獲得日、設定をJSONファイルに保存できます。</p>
      ${button('export', 'バックアップを保存', '')}
      <label>バックアップファイル<input id="backup-file" type="file" accept=".json,application/json"></label>
      <div class="field-pair restore-actions" hidden>${button('merge', '統合する', '')}${button('replace', '全置換する', '', 'danger')}</div>
      <p class="message" id="backup-message" role="status"></p>
    </section><p class="version">LEXICA <span id="app-version"></span></p>`;
  document.querySelector('#app-version').textContent = '1.0.0';
}
function route() {
  const [page, encodedId] = location.hash.slice(1).split('/');
  let id;
  try { id = decodeURIComponent(encodedId ?? ''); } catch { id = ''; }
  return { page: page || 'collection', card: cards.find(card => card.id === id) };
}
let activePage = '';
function render() {
  wordLayout.disconnect();
  const { page, card } = route();
  const section = ['add', 'settings'].includes(page) ? page : 'collection';
  nav.innerHTML = [['collection', 'コレクション'], ['add', 'カード登録'], ['settings', '設定']].map(([key, label]) =>
    `<a href="#${key}"${section === key ? ' aria-current="page"' : ''}>${icon(key)}<span>${label}</span></a>`).join('');
  if (page !== activePage) {
    window.scrollTo(0, 0);
    activePage = page;
  }
  if (page === 'add') addPage();
  else if (page === 'settings') settingsPage();
  else if (page === 'card' && card) detailPage(card);
  else if (page === 'edit' && card) editPage(card);
  else collectionPage();
}
function message(id, text, error = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('is-error', error);
}
async function refresh() { cards = await getCards(); }
function fetchPrompt() {
  return promptText ??= fetch('./assets/prompt.txt').then(response => {
    if (!response.ok) throw new Error('生成コマンドを読み込めませんでした。');
    return response.text();
  }).catch(error => { promptText = undefined; throw error; });
}
async function copyPrompt() {
  try {
    if (navigator.clipboard?.write && globalThis.ClipboardItem) {
      const content = fetchPrompt().then(text => new Blob([text], { type: 'text/plain' }));
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': content })]);
    } else {
      await navigator.clipboard.writeText(await fetchPrompt());
    }
    message('copy-message', '生成コマンドをコピーしました。');
    play('copy', settings);
  } catch {
    const copyMessage = document.getElementById('copy-message');
    if (!copyMessage) return;
    try {
      const text = await fetchPrompt();
      message('copy-message', '下のテキストを選択してコピーしてください。');
      const field = document.createElement('textarea');
      field.setAttribute('aria-label', 'ChatGPT用生成コマンド全文');
      field.value = text;
      field.readOnly = true;
      copyMessage.append(field);
      field.select();
    } catch (error) { message('copy-message', error.message, true); }
    play('error', settings);
  }
}
async function backupAction(action) {
  if (action === 'export') {
    const data = JSON.stringify(makeBackup(await getCards(), settings), null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `lexica-backup-${localDate()}.json` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    message('backup-message', 'バックアップを書き出しました。');
    return;
  }
  if (!pendingBackup) return;
  const replace = action === 'replace';
  if (replace && !confirm('現在のカードをすべて削除し、バックアップのカードと設定で置き換えますか？')) return;
  const backup = pendingBackup;
  const result = await restoreCards(backup, replace);
  settings = { ...backup.settings };
  await refresh();
  writeSettings(settings);
  if (route().page === 'settings') settingsPage();
  message('backup-message', `${result.added}枚を復元しました。重複 ${result.duplicates}枚。`);
  play('success', settings);
}
document.addEventListener('click', async event => {
  const control = event.target.closest('button, a[href^="#"]');
  if (!control || !ready) return;
  unlockSound(settings);
  const { page, card } = route();
  const isCardLink = control.classList.contains('card-link');
  play(isCardLink ? 'open' : page === 'card' && control.hash === '#collection' ? 'close' : 'tap', settings);
  const action = control.dataset.action;
  if (action === 'filter' || action === 'sort') {
    filters.panel = filters.panel === action ? '' : action;
    document.querySelectorAll('[aria-controls="filters"]').forEach(el => el.setAttribute('aria-expanded', el.dataset.action === filters.panel));
    renderFilters();
  }
  if (action === 'reset') {
    Object.assign(filters, { query: '', attribute: '', rarity: '' });
    collectionPage();
  }
  if (action === 'grid' || action === 'list') {
    settings.view = action;
    try { writeSettings(settings); } catch { announce.textContent = '表示設定を保存できませんでした。'; }
    document.querySelectorAll('.view-switch button').forEach(el => el.setAttribute('aria-pressed', el.dataset.action === action));
    renderResults();
  }
  if (action === 'edit' && card) location.hash = `edit/${encodeURIComponent(card.id)}`;
  if (action === 'add-example') document.querySelector('#example-editors').insertAdjacentHTML('beforeend', exampleEditor());
  if (action === 'remove-example') {
    if (document.querySelectorAll('.example-fields').length > 2) control.closest('fieldset').remove();
    else message('edit-message', '例文は最低2件必要です。', true);
  }
  if (action === 'copy') await copyPrompt();
  if (busy) return;
  if (action === 'delete' && card && confirm(`「${card.word}」を削除しますか？`)) {
    busy = true;
    try {
      await removeCard(card.id);
      await refresh();
      location.hash = 'collection';
    } catch (error) { alert(error.message); play('error', settings); }
    finally { busy = false; }
  }
  if (['export', 'merge', 'replace'].includes(action)) {
    busy = true;
    try { await backupAction(action); }
    catch (error) { message('backup-message', error.message, true); play('error', settings); }
    finally { busy = false; }
  }
});
main.addEventListener('input', event => {
  if (event.target.id === 'search') {
    filters.query = event.target.value;
    renderResults();
  }
  if (event.target.id === 'sound-volume') {
    settings.volume = Number(event.target.value);
    document.querySelector('#volume-value').textContent = `${Math.round(settings.volume * 100)}%`;
  }
});
main.addEventListener('change', async event => {
  const target = event.target;
  if (target.dataset.filter) {
    filters[target.dataset.filter] = target.value;
    const indicator = document.querySelector('[data-action="filter"] .filter-dot');
    if (filters.attribute || filters.rarity) {
      if (!indicator) document.querySelector('[data-action="filter"]').insertAdjacentHTML('beforeend', '<i class="filter-dot"></i>');
    } else indicator?.remove();
    renderResults();
  }
  if (['sound-enabled', 'sound-volume'].includes(target.id)) {
    if (target.id === 'sound-enabled') settings.sound = target.checked;
    try { writeSettings(settings); } catch { announce.textContent = '効果音設定を保存できませんでした。'; }
    unlockSound(settings);
    play('tap', settings);
  }
  if (target.id === 'backup-file') {
    pendingBackup = null;
    const actions = document.querySelector('.restore-actions');
    actions.hidden = true;
    const file = target.files[0];
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      if (!target.isConnected || target.files[0] !== file) return;
      pendingBackup = backup;
      actions.hidden = false;
      message('backup-message', `${backup.cards.length}枚のバックアップです。統合では既存カードを優先します。どちらの復元方法でも設定を復元します。`);
    } catch (error) {
      if (!target.isConnected || target.files[0] !== file) return;
      message('backup-message', error.message, true);
      play('error', settings);
    }
  }
});
main.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  unlockSound(settings);
  busy = true;
  const form = event.target;
  const submit = form.querySelector('button:not([type="button"])');
  submit.disabled = true;
  try {
    if (form.id === 'import-form') {
      const field = form.querySelector('textarea');
      const { cards: inputs, errors } = parseImport(field.value);
      const { added, duplicates } = await importCards(inputs);
      await refresh();
      message('import-message', [`追加 ${added}枚 · 重複 ${duplicates}枚 · エラー ${errors.length}件`, ...errors].join('\n'), errors.length > 0);
      if (!errors.length) field.value = '';
      if (added) play('success', settings);
      else if (errors.length) play('error', settings);
    } else {
      const { card } = route();
      if (!card) throw new Error('カードが見つかりません。');
      const fields = new FormData(form);
      const updated = Object.fromEntries(fields);
      for (const key of Object.keys(listFields)) updated[key] = fields.get(key).split(/\r?\n/).map(value => value.trim()).filter(Boolean);
      const japanese = fields.getAll('ja');
      updated.examples = fields.getAll('en').map((en, index) => ({ en, ja: japanese[index] }));
      await updateCard(card.id, updated);
      await refresh();
      location.hash = `card/${encodeURIComponent(card.id)}`;
    }
  } catch (error) {
    message(form.id === 'import-form' ? 'import-message' : 'edit-message', error.message, true);
    play('error', settings);
  } finally {
    busy = false;
    submit.disabled = false;
  }
});
for (const type of ['gesturestart', 'gesturechange']) {
  document.addEventListener(type, event => event.preventDefault(), { passive: false });
}
window.addEventListener('hashchange', () => { if (ready) render(); });
try {
  await refresh();
  ready = true;
  render();
} catch (error) {
  main.textContent = `コレクションを読み込めませんでした。 ${error.message}`;
} finally { main.removeAttribute('aria-busy'); }
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Service Worker', error));
}

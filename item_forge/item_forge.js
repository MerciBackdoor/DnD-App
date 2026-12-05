const KEY = 'dnd_item_forge_items';
const DRAFT = 'dnd_item_forge_draft';

const RARITY = [
  ['Обычный', '#9e9e9d', '50–100 зм'],
  ['Необычный', '#2ecc71', '101–500 зм'],
  ['Редкий', '#4a90e2', '501–5 000 зм'],
  ['Очень редкий', '#b44cff', '5 001–50 000 зм'],
  ['Легендарный', '#ff9500', '50 001–250 000 зм'],
  ['Артефакт', '#e74c3c', 'не продаётся'],
  ['Редкость варьируется', '#5bc0be', 'цена варьируется'],
  ['Редкость не указана', '#777777', 'цена не указана']
];
const TYPES = ['Оружие ближнего боя', 'Оружие дальнего боя', 'Оружие', 'Боеприпасы', 'Доспех', 'Щит', 'Волшебная палочка', 'Жезл', 'Посох', 'Зелье', 'Кольцо', 'Свиток', 'Чудесный предмет'];
const YN = ['Да', 'Нет'];
const SELECTS = [
  ['rarity', 'Редкость', RARITY.map(r => r[0]), 'Обычный'],
  ['type', 'Тип', TYPES, 'Чудесный предмет'],
  ['custom', 'Настройка', ['Требуется', 'Не требуется'], 'Не требуется'],
  ['consumable', 'Расходуемый', YN, 'Нет'],
  ['charges', 'Заряды', YN, 'Нет'],
  ['curse', 'Проклятие', YN, 'Нет']
];

const $ = id => document.getElementById(id);
const form = $('form');
let items = [];
let editingId = null;
let shownId = null;

const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const fmt = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
const rInfo = name => RARITY.find(r => r[0] === name) || RARITY[7];
const cost = name => rInfo(name)[2];

function load() {
  try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { items = []; }
  items.forEach((i, n) => { if (!i.id) i.id = Date.now() + n; });
}
function store() {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {}
}
function saveDraft() {
  try { localStorage.setItem(DRAFT, JSON.stringify({ id: editingId, data: Object.fromEntries(new FormData(form)) })); } catch (e) {}
}

function buildForm() {
  $('selects').innerHTML = SELECTS.map(([k, n, opts, def]) =>
    `<label>${n}<select name="${k}">${opts.map(o => `<option${o === def ? ' selected' : ''}>${o}</option>`).join('')}</select></label>`).join('');
  $('filter').innerHTML = '<option value="">Все редкости</option>' + RARITY.map(r => `<option>${r[0]}</option>`).join('');
}

function syncCurse() { $('curse-label').hidden = form.curse.value !== 'Да'; }

function fill(data) {
  form.reset();
  Object.entries(data || {}).forEach(([k, v]) => { if (form.elements[k] && typeof v === 'string') form.elements[k].value = v; });
  syncCurse();
}

function setMode() {
  $('form-title').textContent = editingId ? 'Редактирование' : 'Новый предмет';
  $('submit-btn').textContent = editingId ? 'Сохранить изменения' : 'Создать предмет';
}

function resetForm() {
  editingId = null;
  fill({});
  setMode();
  saveDraft();
}

function renderList() {
  const q = $('search').value.trim().toLowerCase();
  const f = $('filter').value;
  const shown = items.filter(i => (!f || i.rarity === f) && (!q || (i.name + ' ' + i.type).toLowerCase().includes(q)));
  $('list').innerHTML = '';
  shown.forEach(i => {
    const li = document.createElement('li');
    li.style.setProperty('--rc', rInfo(i.rarity)[1]);
    li.classList.toggle('on', i.id === shownId);
    li.innerHTML = `<div class="t"><div class="n">${esc(i.name)}</div><div class="r">${esc(i.rarity)}</div></div><button type="button" data-a="edit" title="Править">⚙</button><button type="button" data-a="del" class="ghost" title="Удалить">×</button>`;
    li.addEventListener('click', e => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'edit') editItem(i.id);
      else if (a === 'del') delItem(i.id);
      else show(i.id);
    });
    $('list').appendChild(li);
  });
  $('count').textContent = `Предметов: ${items.length}`;
}

function show(id) {
  const i = items.find(x => x.id === id);
  shownId = id;
  renderList();
  if (!i) { $('preview').innerHTML = ''; return; }
  const cursed = i.curse === 'Да';
  $('preview').innerHTML = `
    <div class="card" style="--rc:${rInfo(i.rarity)[1]}">
      <h2>${fmt(i.name)}</h2>
      <div class="sub">${esc(i.type)}, ${esc(i.rarity).toLowerCase()}${i.custom === 'Требуется' ? ' (требуется настройка)' : ''}</div>
      <div class="row2"><b>Стоимость:</b>${esc(i.cost || cost(i.rarity))}</div>
      <div class="row2"><b>Расходуемый:</b>${esc(i.consumable)} · <b>Заряды:</b>${esc(i.charges)} · <b>Проклятие:</b>${esc(i.curse)}</div>
      ${i.appearance ? `<div class="row2"><b>Внешний вид:</b>${fmt(i.appearance)}</div>` : ''}
      ${i.effect ? `<div class="row2"><b>Эффект:</b>${fmt(i.effect)}</div>` : ''}
      ${cursed && i.curseDescription ? `<div class="row2 curse"><b>Проклятие:</b>${fmt(i.curseDescription)}</div>` : ''}
      <div class="foot"><span class="author">${i.author ? 'Автор: ' + esc(i.author) : ''}</span>
        <div><button type="button" id="pin-btn">На стол</button><button type="button" id="dl-btn">JSON</button></div></div>
    </div>`;
  $('pin-btn').onclick = () => parent.postMessage({ type: 'dnd-desktop-create-item-card', item: i }, '*');
  $('dl-btn').onclick = () => download(i.name + '.json', i);
}

function download(name, data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = name.replace(/[\\/:*?"<>|]/g, '_');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function editItem(id) {
  const i = items.find(x => x.id === id);
  if (!i) return;
  editingId = id;
  fill(i);
  setMode();
  saveDraft();
  main.scrollTo({ top: 0, behavior: 'smooth' });
}

function delItem(id) {
  const i = items.find(x => x.id === id);
  if (!i || !confirm(`Удалить «${i.name}»?`)) return;
  items = items.filter(x => x.id !== id);
  if (editingId === id) resetForm();
  if (shownId === id) { shownId = null; $('preview').innerHTML = ''; }
  store();
  renderList();
}

function normalize(o) {
  if (!o || typeof o !== 'object' || !o.name) throw new Error('bad');
  const s = k => (typeof o[k] === 'string' ? o[k] : '');
  const rarity = RARITY.some(r => r[0] === o.rarity) ? o.rarity : 'Редкость не указана';
  return {
    id: Date.now() + Math.floor(Math.random() * 1e6),
    name: s('name'), rarity, type: s('type') || 'Чудесный предмет',
    custom: s('custom') || 'Не требуется', consumable: s('consumable') || 'Нет', charges: s('charges') || 'Нет', curse: s('curse') || 'Нет',
    appearance: s('appearance'), effect: s('effect'), curseDescription: s('curseDescription'), author: s('author'), cost: cost(rarity)
  };
}

form.addEventListener('submit', e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  const item = normalize(d);
  if (d.curse !== 'Да') item.curseDescription = '';
  if (editingId) {
    item.id = editingId;
    items = items.map(x => x.id === editingId ? item : x);
  } else items.push(item);
  store();
  resetForm();
  renderList();
  show(item.id);
});

form.addEventListener('input', () => { syncCurse(); saveDraft(); });
form.addEventListener('change', () => { syncCurse(); saveDraft(); });
$('clear-btn').addEventListener('click', () => { if (confirm('Очистить форму?')) resetForm(); });
$('search').addEventListener('input', renderList);
$('filter').addEventListener('change', renderList);
$('export-btn').addEventListener('click', () => { if (items.length) download('item_forge_items.json', items); });
$('import-btn').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', e => {
  const files = [...e.target.files];
  e.target.value = '';
  files.forEach(file => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        (Array.isArray(data) ? data : [data]).forEach(o => items.push(normalize(o)));
        store();
        renderList();
      } catch (err) { alert(`Файл «${file.name}»: неверный формат.`); }
    };
    r.readAsText(file);
  });
});

const main = document.querySelector('main');
buildForm();
load();
try {
  const d = JSON.parse(localStorage.getItem(DRAFT));
  if (d) { editingId = items.some(x => x.id === d.id) ? d.id : null; fill(d.data); }
} catch (e) {}
setMode();
renderList();

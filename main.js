/* main.js — поиск + фильтры + AI */
const API_ROOT = "http://localhost:3000";

const resultsEl = document.getElementById('results');
const countEl = document.getElementById('count');
const searchInput = document.getElementById('mainSearch');
const searchBtn = document.getElementById('searchBtn');
const clearBtn = document.getElementById('clearBtn');
const topBtn = document.getElementById('topBtn');
const typeFilter = document.getElementById('typeFilter');
const ratingFilter = document.getElementById('ratingFilter');

const aiChat = document.getElementById('aiChat');
const aiInput = document.getElementById('aiInput');
const aiSend = document.getElementById('aiSend');
const aiStatus = document.getElementById('aiStatus');

let lastResults = [];
let debounceTimer = null;

const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 900'><rect width='100%' height='100%' fill='#0b0b0b'/><text x='50%' y='45%' text-anchor='middle' font-size='72' fill='#ff6a00'>🎬</text><text x='50%' y='88%' text-anchor='middle' font-size='20' fill='#9aa0a6'>Нет постера</text></svg>`
);

function escapeHtml(s){ if(!s) return ''; return String(s).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

function isAnime(f){
  try{
    const g = (f.genres||[]).map(x => (x.genre||'').toLowerCase());
    const c = (f.countries||[]).map(x => (x.country||'').toLowerCase());
    return g.includes('аниме') || c.includes('япония') || (f.type && f.type.toLowerCase().includes('anime'));
  }catch(e){ return false; }
}

function skel(cnt=6){
  resultsEl.innerHTML='';
  for(let i=0;i<cnt;i++){
    const s = document.createElement('div');
    s.className='card';
    s.innerHTML = `<div class="poster" style="background:linear-gradient(180deg,#111,#0b0b0b);height:160px"></div><div class="card-body"><div style="height:14px;background:rgba(255,255,255,0.03);border-radius:6px;width:60%"></div><div style="height:12px;margin-top:8px;background:rgba(255,255,255,0.02);border-radius:6px;width:40%"></div></div>`;
    resultsEl.appendChild(s);
  }
}

function clearResults(){ lastResults = []; resultsEl.innerHTML=''; countEl.textContent='Введите запрос'; }

function render(list){
  resultsEl.innerHTML = '';
  countEl.textContent = `Найдено: ${list.length || 0}`;
  if(!list || list.length === 0){ resultsEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:40px">Ничего не найдено</div>`; return; }

  list.forEach(f=>{
    const title = f.nameRu || f.nameEn || f.nameOriginal || 'Без названия';
    const rating = f.ratingKinopoisk || f.rating || '—';
    const year = f.year || '';
    const preview = f.posterUrlPreview || f.posterUrl || '';
    const type = isAnime(f) ? 'Аниме' : (f.type === 'TV_SERIES' ? 'Сериал' : 'Фильм');

    const card = document.createElement('article');
    card.className='card';

    const tag = document.createElement('div'); tag.className='tag-small'; tag.textContent = type;
    card.appendChild(tag);

    const posterDiv = document.createElement('div'); posterDiv.className='poster';
    const img = document.createElement('img'); img.alt = title + ' постер';
    img.src = preview || PLACEHOLDER;
    img.onerror = ()=> img.src = PLACEHOLDER;
    posterDiv.appendChild(img);
    card.appendChild(posterDiv);

    const body = document.createElement('div'); body.className='card-body';
    body.innerHTML = `<div class="title-card">${escapeHtml(title)}</div><div class="meta">⭐ ${escapeHtml(rating)} · ${escapeHtml(year)}</div>`;
    card.appendChild(body);

    card.addEventListener('click', ()=>{
      try{ localStorage.setItem('currentFilm', JSON.stringify(Object.assign({}, f, { fullPoster: f.posterUrl || f.posterUrlPreview || '' }))); }catch(e){}
      window.location.href = 'film.html';
    });

    resultsEl.appendChild(card);
  });
}

/* Apply filters (type + rating) */
function applyFilters(list = lastResults){
  if(!Array.isArray(list)) list = [];
  let out = [...list];
  const t = typeFilter?.value;
  const rating = ratingFilter?.value;

  if(t === 'ANIME') out = out.filter(isAnime);
  if(t === 'TV_SERIES') out = out.filter(f => (!isAnime(f)) && (f.type === 'TV_SERIES'));
  if(t === 'FILM') out = out.filter(f => f.type === 'FILM');

  if(rating) out = out.filter(f => Number(f.ratingKinopoisk || f.rating || 0) >= Number(rating));
  render(out);
}

/* Search */
async function searchKP(q){
  const trimmed = q && q.trim();
  if(!trimmed){ clearResults(); return; }
  skel(6);
  countEl.textContent = 'Поиск...';
  try{
    const r = await fetch(`${API_ROOT}/api/search?q=${encodeURIComponent(trimmed)}`);
    if(!r.ok) throw new Error('Ошибка сервера ' + r.status);
    const data = await r.json();
    lastResults = data.films || data.items || [];
    applyFilters(lastResults);
  }catch(err){
    console.error(err);
    resultsEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:40px">Ошибка: ${escapeHtml(err.message)}</div>`;
    countEl.textContent = 'Ошибка';
    lastResults = [];
  }
}

/* Top */
async function loadTop(){
  skel(6);
  countEl.textContent = 'Загрузка ТОП-250...';
  try{
    const r = await fetch(`${API_ROOT}/api/top`);
    if(!r.ok) throw new Error('Ошибка сервера ' + r.status);
    const data = await r.json();
    lastResults = data.films || data.items || [];
    applyFilters(lastResults);
    countEl.textContent = 'ТОП-250';
  }catch(err){
    console.error(err);
    resultsEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:40px">Ошибка: ${escapeHtml(err.message)}</div>`;
    countEl.textContent = 'Ошибка';
    lastResults = [];
  }
}

/* debounce + events */
searchInput.addEventListener('input', (e)=>{
  const v = e.target.value;
  if(!v.trim()){ clearResults(); return; }
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(()=> searchKP(v), 380);
});
searchBtn.addEventListener('click', ()=> searchKP(searchInput.value));
clearBtn.addEventListener('click', ()=> { searchInput.value=''; clearResults(); searchInput.focus(); });
topBtn.addEventListener('click', loadTop);
typeFilter?.addEventListener('change', ()=> applyFilters());
ratingFilter?.addEventListener('change', ()=> applyFilters());
document.addEventListener('keydown', (e)=>{ if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k'){ e.preventDefault(); searchInput.focus(); searchInput.select(); } if(e.key === 'Enter' && document.activeElement === searchInput){ searchKP(searchInput.value); } });

/* AI: ask */
async function askAI(){
  const text = aiInput.value && aiInput.value.trim();
  if(!text) return;
  appendAIUser(text);
  aiInput.value = '';
  appendAIBot('Думаю...');

  aiStatus.textContent = 'Запрос отправлен…';

  const controller = new AbortController();
  const timeout = setTimeout(()=> controller.abort(), 15000);

  try{
    const r = await fetch(`${API_ROOT}/api/ai`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ message: text }),
      signal: controller.signal
    });
    clearTimeout(timeout);
    if(!r.ok){
      let t;
      try{ t = await r.json(); } catch(e){ t = await r.text(); }
      replaceLastAIBot('Ошибка AI: ' + (t?.reply || t || r.status));
      aiStatus.textContent = '';
      return;
    }
    const data = await r.json();
    replaceLastAIBot(data.reply || 'AI ничего не ответил');
    aiStatus.textContent = '';
  }catch(err){
    clearTimeout(timeout);
    console.error('askAI error', err);
    if(err.name === 'AbortError'){ replaceLastAIBot('AI отвечает слишком долго (тайм-аут)'); aiStatus.textContent = 'AI: тайм-аут'; }
    else { replaceLastAIBot('Ошибка соединения с AI'); aiStatus.textContent = ''; }
  }
}
function appendAIUser(t){ const d=document.createElement('div'); d.className='ai-user'; d.textContent=t; aiChat.appendChild(d); aiChat.scrollTop=aiChat.scrollHeight; }
function appendAIBot(t){ const d=document.createElement('div'); d.className='ai-bot'; d.textContent=t; aiChat.appendChild(d); aiChat.scrollTop=aiChat.scrollHeight; }
function replaceLastAIBot(t){ const msgs = aiChat.querySelectorAll('.ai-bot'); if(!msgs.length) return appendAIBot(t); msgs[msgs.length-1].textContent=t; aiChat.scrollTop=aiChat.scrollHeight; }
aiSend.addEventListener('click', askAI);
aiInput.addEventListener('keydown', e => { if(e.key === 'Enter') askAI(); });

/* init */
clearResults();

const STORAGE_KEY = 'pm_inspirations';
const HITOKOTO_API = 'https://v1.hitokoto.cn/';
let currentFilter = '全部';

function getInspirations() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveInspirations(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.error('保存失败:', err);
  }
}

function updateHeaderCount() {
  const el = document.getElementById('inspoCount');
  if (el) {
    el.textContent = String(getInspirations().length);
  }
}

function calcLuckScore(hitokoto) {
  const len = (hitokoto || '').length;
  const base = Math.min(100, 55 + Math.floor(len * 0.8));
  const variance = Math.floor(Math.random() * 20) - 5;
  return Math.min(100, Math.max(0, base + variance));
}

function escapeHtml(text) {
  if (text == null || text === '') return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

const EMPTY_STATE_SVG = `<svg class="empty-state-icon" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="50" cy="50" r="40" stroke="#555" stroke-width="2" stroke-dasharray="6 4" fill="none"/>
  <ellipse cx="50" cy="48" rx="20" ry="16" stroke="#666" stroke-width="1.5" fill="#333"/>
  <circle cx="43" cy="46" r="2.5" fill="#666"/>
  <circle cx="57" cy="46" r="2.5" fill="#666"/>
  <path d="M42 56 Q50 60 58 56" stroke="#555" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M25 35 Q50 20 75 35" stroke="#555" stroke-width="1.5" fill="none" stroke-dasharray="3 2"/>
</svg>`;

const LIKE_ICON_SVG = (isLiked) => `
  <svg class="card-like-icon" viewBox="0 0 24 24" width="18" height="18" fill="${isLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
  </svg>
`;

/**
 * 灵感卡片组件：根据参数生成单张卡片的 HTML 结构
 * @param {Object} params
 * @param {string} params.content - 灵感内容
 * @param {string} params.category - 分类
 * @param {string} [params.createdAt] - 创建时间（ISO 字符串）
 * @param {number} params.index - 在完整列表中的索引（用于编辑/删除/点赞）
 * @param {boolean} [params.liked] - 是否已点赞
 * @param {string} [params.extraClass] - 卡片额外 class（如入场动画）
 * @returns {string} 卡片 HTML 字符串
 */
function createCardComponent(params) {
  const { content, category, createdAt, index, liked = false, extraClass = '' } = params;
  const categoryEsc = escapeHtml(category);
  const contentEsc = escapeHtml(content);
  const timeText = createdAt ? formatTime(createdAt) : '';
  const likeClass = liked ? 'card-like is-liked' : 'card-like';

  return `
    <div class="card${extraClass ? ' ' + extraClass.trim() : ''}" data-index="${index}" data-category="${categoryEsc}">
      <div class="card-content" data-index="${index}">${contentEsc}</div>
      <div class="card-meta">
        <span class="card-category">${categoryEsc}</span>
        <div class="card-meta-right">
          ${timeText ? `<span class="card-time">${escapeHtml(timeText)}</span>` : ''}
          <button type="button" class="${likeClass}" data-index="${index}" title="点赞" aria-label="点赞">${LIKE_ICON_SVG(liked)}</button>
          <div class="card-actions">
            <button class="card-edit" data-index="${index}">编辑</button>
            <button class="card-delete" data-index="${index}">删除</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function formatTime(isoString) {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const sameDay = date.toDateString() === now.toDateString();
    if (sameDay) {
      return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function renderCards(opts = {}) {
  const { highlightFirst = false } = opts;
  const container = document.getElementById('cardsList');
  if (!container) return;

  const list = getInspirations();
  const filtered = currentFilter === '全部'
    ? list
    : list.filter(item => item.category === currentFilter);

  if (list.length === 0) {
    container.innerHTML = '<p class="empty-hint">暂无灵感，写下第一条吧</p>';
    updateHeaderCount();
    return;
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        ${EMPTY_STATE_SVG}
        <p class="empty-state-text">目前这里空空如也</p>
      </div>
    `;
    return;
  }

  const displayIndices = filtered.map(f => list.indexOf(f));
  container.innerHTML = filtered.map((item, i) => {
    const realIndex = displayIndices[i];
    const extraClass = highlightFirst && realIndex === 0 ? 'card-jelly-in' : '';
    return createCardComponent({
      content: item.content,
      category: item.category,
      createdAt: item.createdAt,
      index: realIndex,
      liked: Boolean(item.liked),
      extraClass,
    });
  }).join('');

  container.querySelectorAll('.card-like').forEach(btn => {
    btn.addEventListener('click', () => {
      const index = parseInt(btn.dataset.index, 10);
      const list = getInspirations();
      const item = list[index];
      if (!item) return;
      list[index] = { ...item, liked: !item.liked };
      saveInspirations(list);
      renderCards();
    });
  });

  container.querySelectorAll('.card-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const index = parseInt(btn.dataset.index, 10);
      const list = getInspirations();
      list.splice(index, 1);
      saveInspirations(list);
      renderCards();
      updateJsonPreview();
      updateHeaderCount();
    });
  });

  container.querySelectorAll('.card-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const index = parseInt(btn.dataset.index, 10);
      const list = getInspirations();
      const item = list[index];
      if (!item) return;

      const card = container.querySelector(`.card[data-index="${index}"]`);
      if (!card) return;
      const contentEl = card.querySelector('.card-content');
      const metaEl = card.querySelector('.card-meta');
      if (!contentEl || !metaEl) return;

      card.classList.add('is-editing');

      const textarea = document.createElement('textarea');
      textarea.className = 'card-edit-input';
      textarea.value = item.content;
      textarea.rows = 3;

      const select = document.createElement('select');
      select.className = 'card-edit-select';
      ['需求', '吐槽', '竞品分析', '脑洞'].forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        if (cat === item.category) opt.selected = true;
        select.appendChild(opt);
      });

      const saveBtn = document.createElement('button');
      saveBtn.className = 'card-save-edit';
      saveBtn.textContent = '保存';

      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'card-cancel-edit';
      cancelBtn.textContent = '取消';

      const editRow = document.createElement('div');
      editRow.className = 'card-edit-row';
      editRow.appendChild(saveBtn);
      editRow.appendChild(cancelBtn);

      contentEl.replaceWith(textarea);
      metaEl.innerHTML = '';
      metaEl.appendChild(select);
      metaEl.appendChild(editRow);

      textarea.focus();

      const finishEdit = (save) => {
        card.classList.remove('is-editing');
        if (save) {
          const newContent = textarea.value.trim();
          if (newContent) {
            list[index] = { ...item, content: newContent, category: select.value };
            saveInspirations(list);
            renderCards();
            updateJsonPreview();
          } else {
            renderCards();
          }
        } else {
          renderCards();
        }
      };

      saveBtn.addEventListener('click', () => finishEdit(true));
      cancelBtn.addEventListener('click', () => finishEdit(false));
    });
  });

  updateHeaderCount();
}

function updateJsonPreview(customData) {
  const el = document.getElementById('jsonPreview');
  if (!el) return;
  if (customData !== undefined) {
    el.textContent = typeof customData === 'string'
      ? customData
      : JSON.stringify(customData, null, 2);
  } else {
    el.textContent = localStorage.getItem(STORAGE_KEY) || '[]';
  }
}

function showQuoteFallback(message) {
  const quoteTitle = document.getElementById('quoteTitle');
  const quoteOrigin = document.getElementById('quoteOrigin');
  const quoteLuck = document.getElementById('quoteLuck');
  if (quoteTitle) quoteTitle.textContent = message || '今日金句暂时无法获取，不妨先记录一条灵感吧';
  if (quoteOrigin) quoteOrigin.textContent = '';
  if (quoteLuck) quoteLuck.textContent = '';
}

function animateQuote() {
  const quoteTitle = document.getElementById('quoteTitle');
  const quoteOrigin = document.getElementById('quoteOrigin');
  const quoteLuck = document.getElementById('quoteLuck');
  [quoteTitle, quoteOrigin, quoteLuck].forEach(el => {
    if (el) {
      el.classList.remove('animate-fade-in');
      void el.offsetWidth;
      el.classList.add('animate-fade-in');
    }
  });
}

// 表单提交
const inspoForm = document.getElementById('inspoForm');
if (inspoForm) {
  inspoForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const contentEl = document.getElementById('content');
    const categoryEl = document.getElementById('category');
    const content = contentEl?.value?.trim() || '';
    const category = categoryEl?.value || '需求';

    if (!content) return;

    const list = getInspirations();
    list.unshift({
      content,
      category,
      createdAt: new Date().toISOString()
    });
    saveInspirations(list);
    renderCards({ highlightFirst: true });
    updateJsonPreview();
    if (contentEl) contentEl.value = '';
  });
}

// 自定义清空确认弹窗
const modalOverlay = document.getElementById('modalOverlay');
const modalCancel = document.getElementById('modalCancel');
const modalConfirm = document.getElementById('modalConfirm');

function openModal() {
  if (modalOverlay) {
    modalOverlay.classList.add('is-open');
    modalOverlay.setAttribute('aria-hidden', 'false');
  }
}

function closeModal() {
  if (modalOverlay) {
    modalOverlay.classList.remove('is-open');
    modalOverlay.setAttribute('aria-hidden', 'true');
  }
}

function clearAllInspirations() {
  saveInspirations([]);
  renderCards();
  updateJsonPreview();
  updateHeaderCount();
}

// 清空所有灵感
const btnClear = document.getElementById('btnClear');
if (btnClear) {
  btnClear.addEventListener('click', () => {
    openModal();
  });
}

if (modalCancel) {
  modalCancel.addEventListener('click', () => {
    closeModal();
  });
}

if (modalConfirm) {
  modalConfirm.addEventListener('click', () => {
    clearAllInspirations();
    closeModal();
  });
}

if (modalOverlay) {
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });
}

// 分类过滤器
document.querySelectorAll('.filter-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const filter = tab.dataset.filter;
    if (!filter) return;
    currentFilter = filter;
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    renderCards();
  });
});

// 导出 JSON
const btnExport = document.getElementById('btnExport');
if (btnExport) {
  btnExport.addEventListener('click', () => {
    const list = getInspirations();
    const json = JSON.stringify(list, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pm-inspirations-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

// 获取金句
const btnQuote = document.getElementById('btnQuote');
if (btnQuote) {
  btnQuote.addEventListener('click', async () => {
    const quoteTitle = document.getElementById('quoteTitle');
    const quoteOrigin = document.getElementById('quoteOrigin');
    const quoteLuck = document.getElementById('quoteLuck');

    btnQuote.disabled = true;
    if (quoteTitle) quoteTitle.textContent = '加载中...';
    if (quoteOrigin) quoteOrigin.textContent = '';
    if (quoteLuck) quoteLuck.textContent = '';

    try {
      const res = await fetch(HITOKOTO_API);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const hitokoto = data?.hitokoto || '';
      const from = data?.from || '';
      const score = calcLuckScore(hitokoto);

      if (quoteTitle) quoteTitle.textContent = hitokoto || '今日暂无金句';
      if (quoteOrigin) quoteOrigin.textContent = from ? `——出自：${from}` : '';
      if (quoteLuck) quoteLuck.textContent = `今日运气评分：${score} 分`;

      updateJsonPreview({ ...data, luckScore: score });
      animateQuote();
    } catch (err) {
      showQuoteFallback('获取失败，请稍后重试');
      updateJsonPreview({ error: String(err?.message || '网络异常') });
    } finally {
      btnQuote.disabled = false;
    }
  });
}

// 初始化
renderCards();
updateJsonPreview();
updateHeaderCount();

// ========== 搬运数据小实验（从输入框 → 标题）==========
// 第一步：找到页面上的输入框和标题这两个元素
var testInput = document.getElementById('testInput');   // 抓「输入框」
var testTitle = document.getElementById('testTitle');   // 抓「标题」

// 第二步：给输入框加一个「监听」：只要用户一打字，就执行下面的函数
testInput.addEventListener('input', function () {
  // 这一行是在「抓取文字」：把输入框里当前的内容拿出来
  var 你打的字 = testInput.value;

  // 这一行是在「贴上文字」：把抓到的内容塞进标题里显示出来
  testTitle.textContent = 你打的字;
});

/* Skydive robotics dashboard: local JSON, filters, leaderboard and cards. */
(() => {
  'use strict';

  const PAGE_SIZE = 24;
  const state = {
    data: null,
    query: '',
    environment: 'all',
    embodiment: 'all',
    outcome: 'all',
    task: 'all',
    sort: 'heat',
    limit: PAGE_SIZE,
  };

  const ENV = { simulation: '仿真', hardware: '真机' };
  const EMBODIMENT = {
    'single-arm': '单臂',
    'dual-arm': '双臂',
    humanoid: '人形',
    'mobile-robot': '移动',
    'dexterous-hand': '灵巧手',
    quadruped: '四足',
    wheeled: '轮式',
    gripper: '夹爪',
  };
  const TASK = {
    manipulation: '操作',
    'pick-and-place': '抓放',
    grasping: '抓取',
    stacking: '堆叠',
    sorting: '分拣',
    locomotion: '移动',
    assembly: '装配',
    'long-horizon': '长程',
    reaching: '伸取',
    'door-opening': '开门',
    navigation: '导航',
    alignment: '对齐',
    'data-collection': '数据采集',
    'peg-insertion': '插孔',
    'button-pressing': '按键',
    memory: '记忆',
    'cloth-folding': '叠衣',
    drawing: '绘画',
  };
  const OUTCOME = {
    success: '作者报告成功',
    partial: '部分完成',
    unknown: '结果未知',
    unlabeled: '未标注',
  };
  const KIND = {
    video: '演示',
    project: '项目',
    tool: '工具',
    benchmark: '基准',
    guide: '指南',
    prompt: '提示词',
    paper: '论文',
  };

  const refs = {
    stats: document.getElementById('stat-strip'),
    leaderboard: document.getElementById('leaderboard'),
    grid: document.getElementById('card-grid'),
    resultCount: document.getElementById('result-count'),
    empty: document.getElementById('empty'),
    loadMore: document.getElementById('load-more'),
    search: document.getElementById('search'),
    sort: document.getElementById('sort'),
    clear: document.getElementById('clear-filters'),
    snapshotTotal: document.getElementById('snapshot-total'),
    snapshotVideos: document.getElementById('snapshot-videos'),
    snapshotEnv: document.getElementById('snapshot-env'),
    snapshotOutcomes: document.getElementById('snapshot-outcomes'),
    snapshotDate: document.getElementById('snapshot-date'),
    snapshotCommit: document.getElementById('snapshot-commit'),
    notesDate: document.getElementById('notes-date'),
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const safeUrl = value => {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
    } catch {
      return '';
    }
  };

  const link = (href, text, className) => {
    const node = el('a', className, text);
    const safe = safeUrl(href);
    if (safe) {
      node.href = safe;
      node.target = '_blank';
      node.rel = 'noopener noreferrer';
    }
    return node;
  };

  const formatNumber = value => new Intl.NumberFormat('zh-CN').format(Number(value) || 0);
  const formatScore = value => (Number.isFinite(Number(value)) ? Number(value).toFixed(1) : '—');
  const label = (map, value) => map[value] || value || '未标注';
  const envLabel = value => label(ENV, value);
  const embodimentLabel = value => label(EMBODIMENT, value);
  const taskLabel = value => label(TASK, value);
  const platformLabel = value => (value === 'Others' ? '其他' : value);
  const platformClass = value => {
    if (value === '小红书') return 'platform-rednote';
    if (value === 'X') return 'platform-x';
    if (value === 'GitHub') return 'platform-github';
    return 'platform-other';
  };
  const outcomeClass = value => `outcome-${value}`;
  const kindLabel = value => KIND[value] || '记录';
  const originalLabel = kind => {
    if (kind === 'video') return '原帖 ↗';
    if (kind === 'paper') return '论文 ↗';
    if (kind === 'prompt') return '提示词 ↗';
    if (kind === 'guide') return '指南 ↗';
    if (kind === 'benchmark') return '基准 ↗';
    if (kind === 'tool') return '工具 ↗';
    return '项目页 ↗';
  };

  const heatOf = entry => (entry.heat && typeof entry.heat === 'object' ? entry.heat : null);

  const compare = (a, b) => {
    if (state.sort === 'newest') {
      return String(b.added || '').localeCompare(String(a.added || '')) || heatOf(b)?.score - heatOf(a)?.score || a.id.localeCompare(b.id);
    }
    if (state.sort === 'title') {
      return a.name_zh.localeCompare(b.name_zh, 'zh-CN') || a.id.localeCompare(b.id);
    }
    const scoreA = Number(heatOf(a)?.score) || -1;
    const scoreB = Number(heatOf(b)?.score) || -1;
    const rankA = Number(heatOf(a)?.rank) || 1e9;
    const rankB = Number(heatOf(b)?.rank) || 1e9;
    return scoreB - scoreA || rankA - rankB || a.id.localeCompare(b.id);
  };

  const matches = entry => {
    if (state.environment !== 'all' && !(entry.environment || []).includes(state.environment)) return false;
    if (state.embodiment !== 'all' && !(entry.embodiment || []).includes(state.embodiment)) return false;
    if (state.outcome !== 'all' && entry.outcome !== state.outcome) return false;
    if (state.task !== 'all' && !(entry.tasks || []).includes(state.task)) return false;
    if (!state.query) return true;
    const haystack = [
      entry.name,
      entry.name_zh,
      entry.author,
      entry.zh,
      entry.en,
      entry.platform,
      ...(entry.tasks || []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(state.query.toLowerCase());
  };

  const filtered = () => (state.data ? state.data.entries.filter(matches).sort(compare) : []);

  const renderSnapshot = data => {
    const stats = data.stats || {};
    const meta = data.meta || {};
    const outcomes = stats.outcomes || {};
    refs.snapshotTotal.textContent = formatNumber(stats.total);
    refs.snapshotVideos.textContent = formatNumber(stats.videos);
    refs.snapshotEnv.textContent = `${formatNumber(stats.simulation)} / ${formatNumber(stats.hardware)}`;
    refs.snapshotOutcomes.textContent = `${formatNumber(outcomes.success)} / ${formatNumber(outcomes.partial)} / ${formatNumber(outcomes.unknown)}`;
    const date = String(meta.source_checked || meta.generated_at || '').slice(0, 10);
    if (date) {
      refs.snapshotDate.textContent = date;
      refs.notesDate.textContent = date;
      refs.notesDate.setAttribute('datetime', date);
    }
    refs.snapshotCommit.textContent = String(meta.source_commit || '').slice(0, 7) || '—';
  };

  const renderStats = data => {
    const stats = data.stats || {};
    const outcomes = stats.outcomes || {};
    const items = [
      [formatNumber(stats.total), '条公开记录'],
      [formatNumber(stats.videos), `演示视频 · ${formatNumber(stats.projects)} 个项目`],
      [`${formatNumber(stats.simulation)} / ${formatNumber(stats.hardware)}`, '仿真 / 真机'],
      [formatNumber(outcomes.success), `作者报告成功 · ${formatNumber(outcomes.partial)} 部分完成`],
    ];
    refs.stats.replaceChildren(
      ...items.map(([value, label]) => {
        const card = el('div', 'stat');
        card.append(el('strong', '', value), el('span', '', label));
        return card;
      })
    );
  };

  const renderLeaderboard = entries => {
    const withHeat = entries
      .filter(entry => heatOf(entry)?.rank)
      .sort((a, b) => Number(heatOf(a).rank) - Number(heatOf(b).rank))
      .slice(0, 10);
    refs.leaderboard.replaceChildren(
      ...withHeat.map((entry, index) => {
        const heat = heatOf(entry);
        const item = el('li');
        item.append(el('span', 'lead-rank', String(heat.rank || index + 1).padStart(2, '0')));
        const main = el('div', 'lead-main');
        main.append(link(entry.url, entry.name_zh, ''), el('p', '', `${entry.author || '作者未标注'} · ${platformLabel(entry.platform)} · ${(entry.environment || []).map(envLabel).join(' / ') || kindLabel(entry.kind)}`));
        const score = el('div', 'lead-score');
        score.append(el('strong', '', formatScore(heat.score)), el('span', '', `${formatNumber(heat.count)} 赞`));
        item.append(main, score);
        return item;
      })
    );
  };

  const card = entry => {
    const heat = heatOf(entry);
    const score = Number(heat?.score);
    const article = el('article', 'record-card');
    const top = el('div', 'record-top');
    top.append(
      el('span', 'record-rank', heat?.rank ? `#${String(heat.rank).padStart(2, '0')}` : '—'),
      el('span', `badge ${platformClass(entry.platform)}`, platformLabel(entry.platform)),
      el('span', `badge ${outcomeClass(entry.outcome)}`, OUTCOME[entry.outcome] || OUTCOME.unlabeled)
    );
    article.append(top);

    const title = el('h3');
    title.append(link(entry.url, entry.name_zh, ''));
    article.append(title);

    if (entry.name && entry.name !== entry.name_zh) article.append(el('p', 'record-en', entry.name));
    article.append(el('p', 'record-meta', `作者 · ${entry.author || '未标注'}`));
    article.append(el('p', 'record-desc', entry.zh || entry.en || '该记录由上游整理，暂无摘要。'));

    const tags = el('ul', 'record-tags');
    const seen = new Set();
    const addTag = value => {
      if (!value || seen.has(value)) return;
      seen.add(value);
      tags.append(el('li', '', value));
    };
    (entry.environment || []).forEach(value => addTag(envLabel(value)));
    (entry.embodiment || []).forEach(value => addTag(embodimentLabel(value)));
    (entry.tasks || []).slice(0, 3).forEach(value => addTag(taskLabel(value)));
    if (!tags.children.length) addTag(kindLabel(entry.kind));
    article.append(tags);

    const foot = el('div', 'record-foot');
    const heatWrap = el('div', 'heat');
    const bar = el('span', 'heat-bar');
    const fill = el('i');
    fill.style.width = `${Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0}%`;
    bar.append(fill);
    heatWrap.append(bar, el('span', '', Number.isFinite(score) ? `热度 ${formatScore(score)} · ${formatNumber(heat.count)} 赞` : '热度未标注'));
    foot.append(heatWrap, link(entry.url, originalLabel(entry.kind), 'record-link'));
    article.append(foot);
    return article;
  };

  const updateChips = () => {
    document.querySelectorAll('.chip[data-filter]').forEach(chip => {
      const active = state[chip.dataset.filter] === chip.dataset.value;
      chip.setAttribute('aria-pressed', String(active));
    });
  };

  const hasFilters = () => Boolean(state.query) || ['environment', 'embodiment', 'outcome', 'task'].some(key => state[key] !== 'all');

  const render = () => {
    if (!state.data) return;
    const entries = filtered();
    const visible = entries.slice(0, state.limit);
    refs.grid.replaceChildren(...visible.map(card));
    refs.resultCount.textContent = `${formatNumber(entries.length)} 条记录 · 显示 ${formatNumber(visible.length)} 条`;
    refs.empty.hidden = entries.length > 0;
    refs.loadMore.hidden = entries.length <= state.limit;
    refs.loadMore.textContent = `加载更多（剩余 ${formatNumber(Math.max(0, entries.length - state.limit))} 条）`;
    refs.clear.hidden = !hasFilters();
    updateChips();
  };

  const bind = () => {
    refs.search.addEventListener('input', event => {
      state.query = event.target.value.trim();
      state.limit = PAGE_SIZE;
      render();
    });
    refs.sort.addEventListener('change', event => {
      state.sort = event.target.value;
      state.limit = PAGE_SIZE;
      render();
    });
    document.querySelectorAll('.chip[data-filter]').forEach(chip => {
      chip.addEventListener('click', () => {
        state[chip.dataset.filter] = chip.dataset.value;
        state.limit = PAGE_SIZE;
        render();
      });
    });
    refs.clear.addEventListener('click', () => {
      state.query = '';
      state.environment = 'all';
      state.embodiment = 'all';
      state.outcome = 'all';
      state.task = 'all';
      state.limit = PAGE_SIZE;
      refs.search.value = '';
      render();
    });
    refs.loadMore.addEventListener('click', () => {
      state.limit += PAGE_SIZE;
      render();
    });
  };

  const load = async () => {
    try {
      const response = await fetch('data.json?v=20261216-01', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      state.data = await response.json();
      renderSnapshot(state.data);
      renderStats(state.data);
      renderLeaderboard(state.data.entries || []);
      bind();
      render();
    } catch (error) {
      refs.resultCount.textContent = '数据加载失败';
      refs.empty.hidden = false;
      refs.empty.textContent = '看板数据未能加载。请刷新页面重试；数据文件仍可单独打开。';
    }
  };

  load();
})();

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
    radarTotal: document.getElementById('radar-total'),
    radarSim: document.getElementById('radar-sim'),
    radarHardware: document.getElementById('radar-hardware'),
    radarSuccess: document.getElementById('radar-success'),
    footerDate: document.getElementById('footer-date'),
    footerCommit: document.getElementById('footer-commit'),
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

  const renderRadar = data => {
    const stats = data.stats || {};
    const meta = data.meta || {};
    const outcomes = stats.outcomes || {};
    refs.radarTotal.textContent = formatNumber(stats.total);
    refs.radarSim.textContent = formatNumber(stats.simulation);
    refs.radarHardware.textContent = formatNumber(stats.hardware);
    refs.radarSuccess.textContent = formatNumber(outcomes.success);
    const date = String(meta.source_checked || meta.generated_at || '').slice(0, 10);
    if (date) refs.footerDate.textContent = date;
    refs.footerCommit.textContent = String(meta.source_commit || '').slice(0, 7) || '—';
  };

  const renderStats = data => {
    const stats = data.stats || {};
    const outcomes = stats.outcomes || {};
    const items = [
      [formatNumber(stats.total), 'RECORDS / 记录'],
      [formatNumber(stats.videos), 'DEMOS / 演示'],
      [formatNumber(stats.simulation), 'SIM / 仿真'],
      [formatNumber(stats.hardware), 'HARDWARE / 真机'],
      [formatNumber(outcomes.success), 'SUCCESS / 成功'],
    ];
    refs.stats.replaceChildren(
      ...items.map(([value, label]) => {
        const cell = el('div', 'tick');
        cell.append(el('strong', '', value), el('span', '', label));
        return cell;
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
        const bar = el('span', 'lead-bar');
        const fill = el('i');
        fill.style.width = `${Math.max(0, Math.min(100, Number(heat.score) || 0))}%`;
        bar.append(fill);
        score.append(el('strong', '', formatScore(heat.score)), el('span', '', `${formatNumber(heat.count)} 赞`), bar);
        item.append(main, score);
        return item;
      })
    );
  };

  const card = (entry, index = 0) => {
    const heat = heatOf(entry);
    const score = Number(heat?.score);
    const article = el('article', 'record-card');
    article.dataset.env = (entry.environment || [])[0] || 'other';
    article.style.setProperty('--i', String(index));
    const media = el('figure', 'record-media');
    if (entry.cover) {
      const img = el('img');
      img.src = entry.cover;
      img.alt = `${entry.name_zh} 封面`;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => {
        media.classList.add('is-fallback');
        media.replaceChildren(
          el('span', 'fallback-code', String(entry.kind || 'record').toUpperCase()),
          el('span', 'fallback-text', 'NO PREVIEW')
        );
      });
      media.append(img);
    } else {
      media.classList.add('is-fallback');
      media.append(
        el('span', 'fallback-code', String(entry.kind || 'record').toUpperCase()),
        el('span', 'fallback-text', 'NO PREVIEW')
      );
    }
    article.append(media);

    const body = el('div', 'record-body');
    const top = el('div', 'record-top');
    top.append(
      el('span', 'record-rank', heat?.rank ? `#${String(heat.rank).padStart(2, '0')}` : '—'),
      el('span', `badge ${platformClass(entry.platform)}`, platformLabel(entry.platform)),
      el('span', `badge ${outcomeClass(entry.outcome)}`, OUTCOME[entry.outcome] || OUTCOME.unlabeled)
    );
    body.append(top);

    const title = el('h3');
    title.append(link(entry.url, entry.name_zh, ''));
    body.append(title);

    if (entry.name && entry.name !== entry.name_zh) body.append(el('p', 'record-en', entry.name));
    body.append(el('p', 'record-meta', `作者 · ${entry.author || '未标注'}`));
    body.append(el('p', 'record-desc', entry.zh || entry.en || '该记录由上游整理，暂无摘要。'));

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
    body.append(tags);

    const foot = el('div', 'record-foot');
    const heatWrap = el('div', 'heat');
    const bar = el('span', 'heat-bar');
    const fill = el('i');
    fill.style.width = `${Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0}%`;
    bar.append(fill);
    heatWrap.append(bar, el('span', '', Number.isFinite(score) ? `热度 ${formatScore(score)} · ${formatNumber(heat.count)} 赞` : '热度未标注'));
    foot.append(heatWrap, link(entry.url, originalLabel(entry.kind), 'record-link'));
    body.append(foot);
    article.append(body);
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
    refs.grid.replaceChildren(...visible.map((entry, index) => card(entry, index)));
    refs.resultCount.textContent = `${formatNumber(entries.length)} MATCH · ${formatNumber(visible.length)} SHOWN`;
    refs.empty.hidden = entries.length > 0;
    refs.loadMore.hidden = entries.length <= state.limit;
    refs.loadMore.textContent = `LOAD MORE · ${formatNumber(Math.max(0, entries.length - state.limit))}`;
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
      const response = await fetch('data.json?v=20261216-03', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      state.data = await response.json();
      renderRadar(state.data);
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

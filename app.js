(() => {
  'use strict';
  const STORAGE_KEY = 'custom-room-signup-v1';
  const MAX_TEAM = 5;
  const MAX_ROOM = 10;
  const NICK_RE = /^[\p{L}\p{N}_\- ]{2,16}$/u;
  const TAG_RE = /^\d{1,5}$/;
  const CODE_RE = /^[A-Z0-9-]{4,12}$/;
  const MODE_LABELS = { standard: 'STANDARD / 标准', swiftplay: 'SWIFTPLAY / 迅捷', spikerush: 'SPIKE RUSH / 爆能快攻' };
  const MAP_LABELS = { ascent: 'ASCENT / 亚海悬城', bind: 'BIND / 源工重镇', lotus: 'LOTUS / 莲华古城', sunset: 'SUNSET / 日落之城' };
  const SERVER_LABELS = { shanghai: 'SHANGHAI / 上海', hongkong: 'HONG KONG / 香港', tokyo: 'TOKYO / 东京' };
  const DEMO = [
    { nickname: 'Jett', tag: '1024', team: 'attackers', role: '决斗', note: '首发' },
    { nickname: 'Sage', tag: '2048', team: 'defenders', role: '哨卫', note: '首发' },
    { nickname: 'Omen', tag: '3141', team: 'defenders', role: '控场', note: '' },
    { nickname: 'Killjoy', tag: '7788', team: 'attackers', role: '哨卫', note: '19:30 在线' },
    { nickname: '夜露', tag: '0420', team: 'attackers', role: '先锋', note: '' },
    { nickname: 'Fade', tag: '9090', team: 'defenders', role: '先锋', note: '' }
  ];

  const $ = id => document.getElementById(id);
  const els = {
    headerCode: $('header-room-code'), ticketCode: $('ticket-room-code'), footerCode: $('footer-room-code'),
    attackSlots: $('attack-slots'), defenseSlots: $('defense-slots'), attackCount: $('attack-count'), defenseCount: $('defense-count'),
    capacityText: $('capacity-text'), capacityBar: $('capacity-bar'), roomStatus: $('room-status'), roomClock: $('room-clock'),
    rosterSummary: $('roster-summary'), form: $('signup-form'), nickname: $('nickname'), tagline: $('tagline'),
    teamSelect: $('team-select'), roleSelect: $('role-select'), note: $('note'), previewName: $('preview-name'), previewTag: $('preview-tag'),
    formMessage: $('form-message'), toast: $('toast')
  };

  function makeUid() {
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }
  function demoPlayers() {
    const now = Date.now();
    return DEMO.map((p, i) => ({
      uid: makeUid(), nickname: p.nickname, tag: p.tag, riotId: p.nickname + '#' + p.tag,
      team: p.team, role: p.role, note: p.note, joinedAt: now - (DEMO.length - i) * 87000
    }));
  }
  function randomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    const bytes = new Uint8Array(6);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    for (let i = 0; i < bytes.length; i++) out += chars[bytes[i] % chars.length];
    return out.slice(0, 2) + '-' + out.slice(2);
  }
  function defaultState() {
    return {
      roomCode: randomCode(), players: demoPlayers(),
      config: { mode: 'standard', map: 'ascent', server: 'shanghai', cheats: false, autobalance: true }
    };
  }
  function loadState() {
    const base = defaultState();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (err) { saved = null; }
    const merged = {
      roomCode: saved && CODE_RE.test(saved.roomCode || '') ? saved.roomCode : base.roomCode,
      players: saved && Array.isArray(saved.players) ? saved.players : base.players,
      config: Object.assign({}, base.config, saved && saved.config ? saved.config : {})
    };
    const urlRoom = new URLSearchParams(location.search).get('room');
    if (urlRoom && CODE_RE.test(urlRoom.toUpperCase())) merged.roomCode = urlRoom.toUpperCase();
    return merged;
  }
  let state = loadState();
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) { /* storage blocked */ }
  }
  function cleanNickname(value) {
    return String(value || '').replace(/[＃#]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function normalizeTag(value) {
    return String(value || '').replace(/[^0-9]/g, '').slice(0, 5);
  }
  function parseFullId(value) {
    const m = String(value || '').trim().match(/^(.+?)\s*[#＃]\s*(\d{1,5})$/);
    if (!m) return null;
    return { nickname: cleanNickname(m[1]), tag: m[2] };
  }
  function teamLabel(team) {
    return team === 'attackers' ? 'ATTACKERS / 进攻方' : 'DEFENDERS / 防守方';
  }
  function teamCount(team) {
    return state.players.filter(p => p.team === team).length;
  }
  function chooseTeam(requested) {
    if (requested === 'attackers' || requested === 'defenders') return teamCount(requested) < MAX_TEAM ? requested : null;
    if (!state.config.autobalance) return teamCount('attackers') < MAX_TEAM ? 'attackers' : (teamCount('defenders') < MAX_TEAM ? 'defenders' : null);
    if (teamCount('attackers') <= teamCount('defenders')) return teamCount('attackers') < MAX_TEAM ? 'attackers' : 'defenders';
    return teamCount('defenders') < MAX_TEAM ? 'defenders' : 'attackers';
  }
  function initials(name) {
    const latin = String(name).match(/[A-Za-z0-9]+/);
    if (latin) return latin[0].slice(0, 2).toUpperCase();
    return Array.from(String(name).trim())[0] || '?';
  }
  function timeLabel(ts) {
    return new Date(ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }
  function showFormMessage(text, kind) {
    els.formMessage.textContent = text || '';
    els.formMessage.className = 'form-message' + (kind ? ' ' + kind : '');
    if (text) window.setTimeout(() => {
      if (els.formMessage.textContent === text) showFormMessage('', '');
    }, 4200);
  }
  let toastTimer = 0;
  function toast(message, isError) {
    els.toast.textContent = message;
    els.toast.className = 'toast show' + (isError ? ' error' : '');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { els.toast.className = 'toast'; }, 2400);
  }
  function updatePreview() {
    const name = cleanNickname(els.nickname.value) || '玩家昵称';
    const tag = normalizeTag(els.tagline.value) || '0000';
    els.previewName.textContent = name;
    els.previewTag.textContent = '#' + tag;
  }
  function makeSpan(className, text) {
    const s = document.createElement('span');
    s.className = className;
    s.textContent = text;
    return s;
  }
  function createPlayerSlot(player, index) {
    const slot = document.createElement('div');
    slot.className = 'player-slot filled';
    slot.dataset.uid = player.uid;
    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = initials(player.nickname);
    const main = document.createElement('div');
    main.className = 'player-main';
    const idRow = document.createElement('div');
    idRow.className = 'player-id';
    const name = document.createElement('strong');
    name.textContent = player.nickname;
    const tag = document.createElement('span');
    tag.textContent = '#' + player.tag;
    idRow.append(name, tag);
    const sub = document.createElement('div');
    sub.className = 'player-sub';
    sub.append(makeSpan('', 'SLOT ' + String(index + 1).padStart(2, '0')));
    sub.append(makeSpan('', player.role || '自由人'));
    sub.append(makeSpan('', player.note || timeLabel(player.joinedAt)));
    main.append(idRow, sub);
    const side = document.createElement('div');
    side.className = 'player-side';
    const ready = makeSpan('ready-tag', 'READY');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-player';
    remove.setAttribute('aria-label', '移除 ' + player.riotId);
    remove.textContent = '×';
    remove.addEventListener('click', () => removePlayer(player.uid));
    side.append(ready, remove);
    slot.append(avatar, main, side);
    return slot;
  }
  function createEmptySlot(team, index) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'player-slot empty';
    btn.dataset.team = team;
    btn.setAttribute('aria-label', '选择' + teamLabel(team) + '第' + (index + 1) + '个空位');
    const mark = document.createElement('span');
    mark.className = 'empty-mark';
    const plus = document.createElement('i');
    plus.textContent = '+';
    const text = document.createElement('span');
    text.textContent = 'EMPTY SLOT ' + String(index + 1).padStart(2, '0');
    mark.append(plus, text);
    btn.append(mark);
    return btn;
  }
  function renderTeam(team) {
    const container = team === 'attackers' ? els.attackSlots : els.defenseSlots;
    const players = state.players.filter(p => p.team === team).slice(0, MAX_TEAM);
    container.textContent = '';
    for (let i = 0; i < MAX_TEAM; i++) container.append(players[i] ? createPlayerSlot(players[i], i) : createEmptySlot(team, i));
  }
  function renderClock() {
    els.roomClock.textContent = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }
  function render() {
    const total = state.players.length;
    const a = teamCount('attackers');
    const d = teamCount('defenders');
    els.headerCode.textContent = state.roomCode;
    els.ticketCode.textContent = state.roomCode;
    els.footerCode.textContent = state.roomCode;
    els.attackCount.textContent = a + '/5';
    els.defenseCount.textContent = d + '/5';
    els.capacityText.textContent = total + ' / 10';
    els.capacityBar.style.width = Math.min(100, total * 10) + '%';
    els.rosterSummary.textContent = total + ' PLAYERS CONNECTED';
    els.roomStatus.textContent = total >= MAX_ROOM ? 'MATCH READY' : 'WAITING FOR ' + (MAX_ROOM - total) + ' PLAYERS';
    renderClock();
    renderTeam('attackers');
    renderTeam('defenders');
  }
  function applyConfig() {
    $('config-mode').value = state.config.mode;
    $('config-map').value = state.config.map;
    $('config-server').value = state.config.server;
    $('config-cheats').checked = !!state.config.cheats;
    $('config-autobalance').checked = !!state.config.autobalance;
  }
  function removePlayer(uid) {
    const player = state.players.find(p => p.uid === uid);
    state.players = state.players.filter(p => p.uid !== uid);
    saveState(); render();
    toast((player ? player.riotId : '选手') + ' 已移出名单');
  }
  function addPlayer(event) {
    event.preventDefault();
    const nickname = cleanNickname(els.nickname.value);
    const tag = normalizeTag(els.tagline.value);
    if (!NICK_RE.test(nickname)) return showFormMessage('昵称需为 2–16 位中英文、数字、空格、_ 或 -', 'error');
    if (!TAG_RE.test(tag)) return showFormMessage('数字标签需为 1–5 位数字', 'error');
    const riotId = nickname + '#' + tag;
    if (state.players.some(p => String(p.riotId).toLowerCase() === riotId.toLowerCase())) return showFormMessage('该 Riot ID 已在名单中', 'error');
    if (state.players.length >= MAX_ROOM) return showFormMessage('房间 10 个席位已满', 'error');
    const team = chooseTeam(els.teamSelect.value);
    if (!team) return showFormMessage('目标队伍席位已满，请选择另一队伍或自动补位', 'error');
    state.players.push({
      uid: makeUid(), nickname: nickname, tag: tag, riotId: riotId, team: team,
      role: els.roleSelect.value, note: els.note.value.trim(), joinedAt: Date.now()
    });
    saveState(); render();
    els.nickname.value = '';
    els.tagline.value = '';
    els.note.value = '';
    els.teamSelect.value = 'auto';
    els.roleSelect.value = '决斗';
    updatePreview();
    showFormMessage('报名成功：' + riotId + ' → ' + teamLabel(team), 'ok');
    toast(riotId + ' 已加入 ' + teamLabel(team));
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch (err) { /* fallback below */ }
    const area = document.createElement('textarea');
    area.value = text; area.style.position = 'fixed'; area.style.opacity = '0';
    document.body.append(area); area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    area.remove();
    return ok;
  }
  function exportRoster() {
    const lines = ['CUSTOM ROOM SIGNUP', 'ROOM CODE: ' + state.roomCode, 'EXPORTED: ' + new Date().toLocaleString('zh-CN'),
      'MODE: ' + MODE_LABELS[state.config.mode], 'MAP: ' + MAP_LABELS[state.config.map], 'SERVER: ' + SERVER_LABELS[state.config.server],
      'CHEATS: ' + (state.config.cheats ? 'ON' : 'OFF'), 'PLAYERS: ' + state.players.length + '/10', ''];
    const section = (label, team) => {
      lines.push(label);
      const list = state.players.filter(p => p.team === team);
      if (!list.length) lines.push('  （空）');
      list.forEach((p, i) => lines.push('  ' + String(i + 1).padStart(2, '0') + '. ' + p.riotId + '  |  ' + (p.role || '自由人') + (p.note ? '  |  ' + p.note : '')));
      lines.push('');
    };
    section('ATTACKERS / 进攻方', 'attackers');
    section('DEFENDERS / 防守方', 'defenders');
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'room-' + state.roomCode + '-roster.txt';
    document.body.append(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('名单已导出为 TXT');
  }
  function bindEvents() {
    els.form.addEventListener('submit', addPlayer);
    els.form.addEventListener('reset', event => window.setTimeout(() => { updatePreview(); if (event.isTrusted) showFormMessage('', ''); }, 0));
    els.nickname.addEventListener('input', () => {
      const parsed = parseFullId(els.nickname.value);
      if (parsed) { els.nickname.value = parsed.nickname; els.tagline.value = parsed.tag; showFormMessage('已识别完整 Riot ID', 'ok'); }
      updatePreview();
    });
    els.tagline.addEventListener('input', () => {
      const parsed = parseFullId(els.tagline.value);
      if (parsed) { els.nickname.value = parsed.nickname; els.tagline.value = parsed.tag; showFormMessage('已识别完整 Riot ID', 'ok'); }
      else els.tagline.value = normalizeTag(els.tagline.value);
      updatePreview();
    });
    [els.attackSlots, els.defenseSlots].forEach(container => container.addEventListener('click', event => {
      const empty = event.target.closest('.player-slot.empty');
      if (!empty) return;
      els.teamSelect.value = empty.dataset.team;
      els.nickname.focus();
      toast('已选择 ' + teamLabel(empty.dataset.team) + '，请填写 Riot ID');
    }));
    document.querySelectorAll('[data-config]').forEach(control => control.addEventListener('change', () => {
      state.config[control.dataset.config] = control.type === 'checkbox' ? control.checked : control.value;
      saveState(); toast('房间配置已更新');
    }));
    document.querySelectorAll('[data-mode-tab]').forEach(tab => tab.addEventListener('click', () => {
      document.querySelectorAll('[data-mode-tab]').forEach(t => t.classList.toggle('active', t.dataset.modeTab === 'custom'));
      if (tab.dataset.modeTab !== 'custom') toast('报名页面保留在 CUSTOM GAME 模式');
    }));
    $('copy-code').addEventListener('click', async () => toast((await copyText(state.roomCode) ? '房间代码已复制：' : '请手动记录：') + state.roomCode));
    $('copy-invite').addEventListener('click', async () => {
      const url = location.href.split('?')[0].split('#')[0] + '?room=' + encodeURIComponent(state.roomCode);
      const text = '自定义房间报名：' + url + '｜房间代码 ' + state.roomCode + '｜当前 ' + state.players.length + '/10 人';
      toast(await copyText(text) ? '邀请信息已复制' : text);
    });
    $('export-roster').addEventListener('click', exportRoster);
    $('load-demo').addEventListener('click', () => { state.players = demoPlayers(); saveState(); render(); toast('已载入 6 人演示名单'); });
    $('clear-roster').addEventListener('click', () => {
      if (!window.confirm('清空本机保存的全部报名记录？')) return;
      state.players = []; saveState(); render(); toast('名单已清空');
    });
    $('leave-party').addEventListener('click', () => {
      if (!window.confirm('退出模拟房间并清空本机名单？')) return;
      state.players = []; saveState(); render(); toast('已退出模拟房间');
    });
    $('start-match').addEventListener('click', () => {
      if (state.players.length < MAX_ROOM) return toast('还差 ' + (MAX_ROOM - state.players.length) + ' 人，继续邀请好友', true);
      document.body.classList.add('match-ready');
      window.setTimeout(() => document.body.classList.remove('match-ready'), 1600);
      toast('房间已满，模拟对阵启动');
    });
  }
  applyConfig(); bindEvents(); updatePreview(); render(); saveState();
  window.setInterval(renderClock, 30000);
})();

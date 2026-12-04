(() => {
  'use strict';
  const SITE_ID = 'lnuxe-vcr-20261204';
  const DEFAULT_ROOM = '2049';
  const POLL_MS = 10000;
  const LAST_ROOM_KEY = 'valorant-room-last-v1';
  const CACHE_KEY = 'valorant-room-cache-v1';
  const NICK_RE = /^[\p{L}\p{N}_\- ]{2,16}$/u;
  const TAG_RE = /^\d{1,5}$/;
  const ROOM_RE = /^\d{3,12}$/;
  const RANKS = ['未定', '青铜', '白银', '黄金', '白金', '钻石', '超凡', '不朽', '辐能'];
  const ROLES = ['决斗', '先锋', '控场', '哨卫', '自由人'];
  const TEAM_LABEL = { attackers: '进攻方', defenders: '防守方' };

  const form = document.getElementById('signup-form');
  const roomInput = document.getElementById('room-no');
  const gameInput = document.getElementById('game-id');
  const teamSelect = document.getElementById('team-select');
  const rankSelect = document.getElementById('rank-select');
  const roleSelect = document.getElementById('role-select');
  const message = document.getElementById('message');
  const roomDisplay = document.getElementById('room-display');
  const roomCaption = document.getElementById('room-caption');
  const capacity = document.getElementById('capacity');
  const attackCount = document.getElementById('attack-count');
  const defenseCount = document.getElementById('defense-count');
  const attackSlots = document.getElementById('attack-slots');
  const defenseSlots = document.getElementById('defense-slots');
  const clearRoom = document.getElementById('clear-room');
  const refreshRoom = document.getElementById('refresh-room');
  const syncState = document.getElementById('sync-state');
  const startDate = document.getElementById('start-date');
  const startTime = document.getElementById('start-time');
  const setStart = document.getElementById('set-start');
  const startTimeDisplay = document.getElementById('start-time-display');

  let players = [];
  let currentRoom = '';
  let syncing = false;
  let roomTimer = null;
  let startAt = null;

  function makeClientId() {
    if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }
  const clientId = makeClientId();

  function uid() { return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
  function normalizeRoom(value) { return String(value || '').replace(/[^0-9]/g, '').slice(0, 12); }
  function parseGameId(value) {
    const text = String(value || '').trim().replace(/＃/g, '#').replace(/\s+/g, ' ');
    const parts = text.split('#');
    if (parts.length !== 2) return null;
    const nickname = parts[0].trim().replace(/\s+/g, ' ');
    const tag = parts[1].trim().replace(/[^0-9]/g, '').slice(0, 5);
    if (!NICK_RE.test(nickname) || !TAG_RE.test(tag)) return null;
    return { nickname: nickname, tag: tag, gameId: nickname + '#' + tag };
  }
  function readLastRoom() {
    try { return normalizeRoom(localStorage.getItem(LAST_ROOM_KEY) || ''); } catch (err) { return ''; }
  }
  function writeLastRoom(room) {
    try { localStorage.setItem(LAST_ROOM_KEY, room); } catch (err) { /* storage blocked */ }
  }
  function readCache(room) {
    try {
      const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      return Array.isArray(all[room]) ? all[room] : [];
    } catch (err) { return []; }
  }
  function writeCache(room, list) {
    try {
      const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      all[room] = list;
      localStorage.setItem(CACHE_KEY, JSON.stringify(all));
    } catch (err) { /* storage blocked */ }
  }
  function topicFor(room) { return SITE_ID + '-room-' + room; }
  function setSync(text, kind) {
    syncState.textContent = text;
    syncState.className = 'sync' + (kind ? ' ' + kind : '');
  }
  function showMessage(text, kind) {
    message.textContent = text || '';
    message.className = 'message' + (kind ? ' ' + kind : '');
  }
  function updateRoomHeader() {
    const label = currentRoom || '----';
    roomDisplay.textContent = label;
    roomCaption.textContent = '房间 ' + label;
  }
  function teamCount(list, team) { return list.filter(item => item.team === team).length; }
  function chooseTeamFor(list, requested) {
    const a = teamCount(list, 'attackers');
    const d = teamCount(list, 'defenders');
    if (requested === 'attackers') return a < 5 ? 'attackers' : null;
    if (requested === 'defenders') return d < 5 ? 'defenders' : null;
    if (a <= d) return a < 5 ? 'attackers' : (d < 5 ? 'defenders' : null);
    return d < 5 ? 'defenders' : (a < 5 ? 'attackers' : null);
  }
  function applyOp(list, op) {
    if (!op || op.v !== 1 || op.room !== currentRoom) return;
    if (op.op === 'add') {
      const p = op.player;
      if (!p || !p.uid || !p.gameId) return;
      if (list.length >= 10) return;
      const lower = String(p.gameId).toLowerCase();
      if (list.some(item => String(item.gameId).toLowerCase() === lower)) return;
      const team = chooseTeamFor(list, p.preferredTeam || 'auto');
      if (!team) return;
      list.push({ uid: p.uid, nickname: p.nickname, tag: p.tag, gameId: p.gameId, rank: p.rank || '未定', role: p.role || '自由人', team: team, createdAt: p.createdAt || Date.now() });
      return;
    }
    if (op.op === 'patch') {
      const i = list.findIndex(item => item.uid === op.uid);
      if (i < 0) return;
      const patch = op.patch || {};
      if (patch.team && patch.team !== list[i].team && teamCount(list, patch.team) >= 5) return;
      Object.assign(list[i], patch);
      return;
    }
    if (op.op === 'delete') {
      const i = list.findIndex(item => item.uid === op.uid);
      if (i >= 0) list.splice(i, 1);
      return;
    }
    if (op.op === 'clear') { list.length = 0; return; }
    if (op.op === 'start') { startAt = op.value || null; }
  }
  async function publish(op, at) {
    const payload = Object.assign({}, op, { v: 1, by: clientId, at: at || Date.now() });
    const res = await fetch('https://ntfy.sh/' + topicFor(op.room), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('publish ' + res.status);
  }
  async function waitForEvent(op, at) {
    for (let i = 0; i < 8; i++) {
      try {
        const events = await fetchEvents(currentRoom);
        if (events.some(ev => ev.op.at === at && ev.op.op === op.op)) return true;
      } catch (err) { /* retry */ }
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    return false;
  }
  async function fetchEvents(room) {
    const url = 'https://ntfy.sh/' + topicFor(room) + '/json?poll=1&since=all';
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('ntfy ' + res.status);
    const text = await res.text();
    const events = [];
    text.split(/\r?\n/).forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const e = JSON.parse(trimmed);
        if (!e || e.event !== 'message') return;
        const op = JSON.parse(e.message);
        if (op && op.v === 1 && op.room === room) events.push({ id: e.id, time: e.time, op: op });
      } catch (err) { /* skip non json */ }
    });
    events.sort((a, b) => (a.time - b.time) || a.id.localeCompare(b.id));
    return events;
  }
  async function refresh(options) {
    if (!ROOM_RE.test(currentRoom)) { players = []; render(); setSync('请输入房间号', 'error'); return false; }
    if (syncing) return false;
    syncing = true;
    if (!(options && options.silent)) setSync('正在同步', 'loading');
    try {
      const next = [];
      startAt = null;
      const events = await fetchEvents(currentRoom);
      events.forEach(ev => applyOp(next, ev.op));
      players = next;
      writeCache(currentRoom, players);
      render();
      setSync('已同步', 'ok');
      return true;
    } catch (err) {
      players = readCache(currentRoom);
      render();
      setSync('同步失败，显示本机缓存', 'error');
      return false;
    } finally { syncing = false; }
  }
  async function commit(op, successMessage) {
    setSync('正在同步', 'loading');
    const at = Date.now();
    try { await publish(op, at); } catch (err) {
      setSync('同步失败，显示本机缓存', 'error');
      showMessage('同步失败，操作未提交', 'error');
      return false;
    }
    await waitForEvent(op, at);
    let ok = await refresh({ silent: true });
    if (!ok) { await new Promise(resolve => setTimeout(resolve, 300)); ok = await refresh({ silent: true }); }
    if (ok) showMessage(successMessage, 'ok');
    return ok;
  }
  function makeText(tagName, className, text) {
    const node = document.createElement(tagName);
    node.className = className;
    node.textContent = text;
    return node;
  }
  function makeSelect(options, value, onChange, className, label) {
    const select = document.createElement('select');
    select.className = className;
    select.setAttribute('aria-label', label);
    options.forEach(optionText => {
      const option = document.createElement('option');
      option.value = optionText;
      option.textContent = optionText;
      select.append(option);
    });
    select.value = options.includes(value) ? value : options[0];
    select.addEventListener('change', () => onChange(select.value));
    return select;
  }
  function updateRecord(id, patch) {
    const item = players.find(record => record.uid === id);
    if (!item) return;
    commit({ room: currentRoom, op: 'patch', uid: id, patch: patch }, '已更新选手信息');
  }
  function switchTeam(id) {
    const item = players.find(record => record.uid === id);
    if (!item) return;
    const target = item.team === 'attackers' ? 'defenders' : 'attackers';
    if (teamCount(players, target) >= 5) return showMessage('目标队伍已满', 'error');
    updateRecord(id, { team: target });
  }
  function deleteRecord(id) {
    commit({ room: currentRoom, op: 'delete', uid: id }, '已移除选手');
  }
  function createEmptySlot(team, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'empty-slot';
    button.textContent = '+ 空位 ' + String(index + 1).padStart(2, '0');
    button.addEventListener('click', () => {
      teamSelect.value = team;
      gameInput.focus();
      showMessage('已选择' + TEAM_LABEL[team] + '，请填写游戏 ID', 'ok');
    });
    return button;
  }
  function createPlayerCard(item, team) {
    const card = document.createElement('div');
    card.className = 'player-card';
    const idLine = makeText('strong', 'player-id', '');
    const name = item.nickname || String(item.gameId).split('#')[0];
    const tag = item.tag || String(item.gameId).split('#')[1] || '0000';
    idLine.append(document.createTextNode(name));
    idLine.append(makeText('b', '', '#' + tag));
    const rank = makeSelect(RANKS, item.rank || '未定', value => updateRecord(item.uid, { rank: value }), 'inline-select', '段位');
    const role = makeSelect(ROLES, item.role || '自由人', value => updateRecord(item.uid, { role: value }), 'inline-select', '位置');
    const switchButton = makeText('button', 'switch-team', team === 'attackers' ? '→防' : '→攻');
    switchButton.type = 'button';
    switchButton.title = '切换攻防';
    switchButton.addEventListener('click', () => switchTeam(item.uid));
    const del = makeText('button', 'delete', '×');
    del.type = 'button';
    del.setAttribute('aria-label', '删除 ' + item.gameId);
    del.addEventListener('click', () => deleteRecord(item.uid));
    card.append(idLine, rank, role, switchButton, del);
    return card;
  }
  function renderTeam(team, container) {
    const teamPlayers = players.filter(item => item.team === team).slice(0, 5);
    container.textContent = '';
    for (let i = 0; i < 5; i++) container.append(teamPlayers[i] ? createPlayerCard(teamPlayers[i], team) : createEmptySlot(team, i));
  }
  function render() {
    const a = teamCount(players, 'attackers');
    const d = teamCount(players, 'defenders');
    capacity.textContent = players.length + ' / 10';
    attackCount.textContent = a + '/5';
    defenseCount.textContent = d + '/5';
    clearRoom.disabled = players.length === 0;
    updateRoomHeader();
    if (startAt) {
      const d = new Date(startAt);
      const pad = n => String(n).padStart(2, '0');
      startTimeDisplay.textContent = '最终开局时间：' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
      startTimeDisplay.className = 'start-time ok';
    } else {
      startTimeDisplay.textContent = '最终开局时间：未设置';
      startTimeDisplay.className = 'start-time';
    }
    renderTeam('attackers', attackSlots);
    renderTeam('defenders', defenseSlots);
  }

  roomInput.addEventListener('input', () => {
    roomInput.value = normalizeRoom(roomInput.value);
    currentRoom = normalizeRoom(roomInput.value);
    writeLastRoom(currentRoom);
    players = [];
    startAt = null;
    render();
    setSync('正在同步', 'loading');
    clearTimeout(roomTimer);
    roomTimer = setTimeout(() => { refresh(); }, 250);
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const parsed = parseGameId(gameInput.value);
    const room = normalizeRoom(roomInput.value);
    if (!parsed) return showMessage('请填写游戏 ID，格式：昵称#1234', 'error');
    if (!ROOM_RE.test(room)) return showMessage('请填写 3–12 位数字房间号', 'error');
    const previousRoom = currentRoom;
    currentRoom = room;
    roomInput.value = room;
    writeLastRoom(room);
    if (previousRoom !== room) { players = []; render(); }
    const ok = await refresh({ silent: true });
    if (!ok) return;
    if (players.length >= 10) return showMessage('房间 10 个席位已满', 'error');
    const lower = parsed.gameId.toLowerCase();
    if (players.some(item => String(item.gameId).toLowerCase() === lower)) return showMessage('该游戏 ID 已报名此房间', 'error');
    const op = { room: room, op: 'add', player: { uid: uid(), nickname: parsed.nickname, tag: parsed.tag, gameId: parsed.gameId, preferredTeam: teamSelect.value, rank: rankSelect.value, role: roleSelect.value, createdAt: Date.now() } };
    const done = await commit(op, '已保存：' + parsed.gameId + ' → 共享名单');
    if (done) { gameInput.value = ''; gameInput.focus(); }
  });
  refreshRoom.addEventListener('click', () => refresh());
  clearRoom.addEventListener('click', async () => {
    if (!ROOM_RE.test(currentRoom) || !players.length) return;
    if (!window.confirm('清空本房间报名名单？')) return;
    await commit({ room: currentRoom, op: 'clear' }, '本房间名单已清空');
  });
  setStart.addEventListener('click', async () => {
    if (!startDate.value || !startTime.value) return showMessage('请选择开局日期和开局时间', 'error');
    const ts = new Date(startDate.value + 'T' + startTime.value).getTime();
    if (Number.isNaN(ts)) return showMessage('开局时间格式不正确', 'error');
    if (!ROOM_RE.test(currentRoom)) return showMessage('请先填写有效房间号', 'error');
    await commit({ room: currentRoom, op: 'start', value: ts }, '开局时间已同步');
  });

  const params = new URLSearchParams(location.search);
  let startRoom = normalizeRoom(params.get('room'));
  if (!ROOM_RE.test(startRoom)) startRoom = normalizeRoom(readLastRoom());
  if (!ROOM_RE.test(startRoom)) startRoom = DEFAULT_ROOM;
  currentRoom = startRoom;
  roomInput.value = startRoom;
  writeLastRoom(startRoom);
  render();
  setSync('正在同步', 'loading');
  refresh();
  setInterval(() => { if (!document.hidden) refresh({ silent: true }); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh({ silent: true }); });
  window.addEventListener('online', () => refresh({ silent: true }));
})();

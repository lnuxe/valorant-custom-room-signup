(() => {
  'use strict';
  const STORAGE_KEY = 'valorant-room-roster-v1';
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

  let records = loadRecords();
  let currentRoom = '';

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
  function loadRecords() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(data)) return [];
      return data.filter(item => item && item.uid && item.gameId && item.room && (item.team === 'attackers' || item.team === 'defenders'));
    } catch (err) { return []; }
  }
  function saveRecords() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); } catch (err) { /* storage blocked */ }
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
  function visibleRecords() {
    if (!ROOM_RE.test(currentRoom)) return [];
    return records.filter(item => item.room === currentRoom).slice(0, 10);
  }
  function countTeam(team) { return visibleRecords().filter(item => item.team === team).length; }
  function chooseTeam(requested) {
    const a = countTeam('attackers');
    const d = countTeam('defenders');
    if (requested === 'attackers') return a < 5 ? 'attackers' : null;
    if (requested === 'defenders') return d < 5 ? 'defenders' : null;
    if (a <= d) return a < 5 ? 'attackers' : (d < 5 ? 'defenders' : null);
    return d < 5 ? 'defenders' : (a < 5 ? 'attackers' : null);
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
    const item = records.find(record => record.uid === id);
    if (!item) return;
    Object.assign(item, patch);
    saveRecords(); render(); showMessage('已更新选手信息', 'ok');
  }
  function switchTeam(id) {
    const item = records.find(record => record.uid === id);
    if (!item) return;
    const target = item.team === 'attackers' ? 'defenders' : 'attackers';
    if (countTeam(target) >= 5) return showMessage('目标队伍已满', 'error');
    updateRecord(id, { team: target });
  }
  function deleteRecord(id) {
    records = records.filter(record => record.uid !== id);
    saveRecords(); render(); showMessage('已移除选手', 'ok');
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
    const players = visibleRecords().filter(item => item.team === team).slice(0, 5);
    container.textContent = '';
    for (let i = 0; i < 5; i++) container.append(players[i] ? createPlayerCard(players[i], team) : createEmptySlot(team, i));
  }
  function render() {
    const visible = visibleRecords();
    const a = countTeam('attackers');
    const d = countTeam('defenders');
    capacity.textContent = visible.length + ' / 10';
    attackCount.textContent = a + '/5';
    defenseCount.textContent = d + '/5';
    clearRoom.disabled = visible.length === 0;
    updateRoomHeader();
    renderTeam('attackers', attackSlots);
    renderTeam('defenders', defenseSlots);
  }

  const params = new URLSearchParams(location.search);
  const urlRoom = normalizeRoom(params.get('room'));
  if (ROOM_RE.test(urlRoom)) { currentRoom = urlRoom; roomInput.value = urlRoom; }
  else currentRoom = normalizeRoom(roomInput.value);

  roomInput.addEventListener('input', () => {
    roomInput.value = normalizeRoom(roomInput.value);
    currentRoom = normalizeRoom(roomInput.value);
    render();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const parsed = parseGameId(gameInput.value);
    const room = normalizeRoom(roomInput.value);
    if (!parsed) return showMessage('请填写游戏 ID，格式：昵称#1234', 'error');
    if (!ROOM_RE.test(room)) return showMessage('请填写 3–12 位数字房间号', 'error');
    currentRoom = room;
    roomInput.value = room;
    const visible = visibleRecords();
    if (visible.length >= 10) return showMessage('房间 10 个席位已满', 'error');
    if (visible.some(item => String(item.gameId).toLowerCase() === parsed.gameId.toLowerCase())) return showMessage('该游戏 ID 已报名此房间', 'error');
    const team = chooseTeam(teamSelect.value);
    if (!team) return showMessage('目标队伍已满，请切换攻防', 'error');
    records.unshift({
      uid: uid(), nickname: parsed.nickname, tag: parsed.tag, gameId: parsed.gameId,
      room: room, team: team, rank: rankSelect.value, role: roleSelect.value, createdAt: Date.now()
    });
    saveRecords(); render();
    gameInput.value = '';
    gameInput.focus();
    showMessage('已保存：' + parsed.gameId + ' → ' + TEAM_LABEL[team] + ' / ' + rankSelect.value + ' / ' + roleSelect.value, 'ok');
  });
  clearRoom.addEventListener('click', () => {
    if (!ROOM_RE.test(currentRoom) || !visibleRecords().length) return;
    if (!window.confirm('清空本房间报名名单？')) return;
    records = records.filter(item => item.room !== currentRoom);
    saveRecords(); render(); showMessage('本房间名单已清空', 'ok');
  });

  render();
})();

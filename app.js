(() => {
  'use strict';
  const STORAGE_KEY = 'valorant-room-signup-v1';
  const NICK_RE = /^[\p{L}\p{N}_\- ]{2,16}$/u;
  const TAG_RE = /^\d{1,5}$/;
  const ROOM_RE = /^\d{3,12}$/;

  const form = document.getElementById('signup-form');
  const roomInput = document.getElementById('room-no');
  const gameInput = document.getElementById('game-id');
  const message = document.getElementById('message');
  const recordsList = document.getElementById('records');
  const empty = document.getElementById('empty');
  const count = document.getElementById('count');
  const clearAll = document.getElementById('clear-all');

  function uid() {
    return 'r-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }
  function normalizeRoom(value) {
    return String(value || '').replace(/[^0-9]/g, '').slice(0, 12);
  }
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
      return data.filter(item => item && item.uid && item.gameId && item.room);
    } catch (err) { return []; }
  }
  function saveRecords() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); } catch (err) { /* storage blocked */ }
  }
  function showMessage(text, kind) {
    message.textContent = text || '';
    message.className = 'message' + (kind ? ' ' + kind : '');
  }
  function timeLabel(ts) {
    return new Date(ts).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  function makeText(tagName, className, text) {
    const node = document.createElement(tagName);
    node.className = className;
    node.textContent = text;
    return node;
  }
  function deleteRecord(id) {
    records = records.filter(item => item.uid !== id);
    saveRecords(); render(); showMessage('记录已删除', 'ok');
  }
  function render() {
    count.textContent = records.length + ' 条';
    clearAll.disabled = records.length === 0;
    empty.hidden = records.length > 0;
    recordsList.textContent = '';
    records.forEach(item => {
      const li = document.createElement('li');
      const main = makeText('div', 'record-main', '');
      const idLine = makeText('strong', 'record-id', '');
      idLine.append(document.createTextNode(item.nickname || item.gameId.split('#')[0]));
      const tag = makeText('b', '', '#' + (item.tag || item.gameId.split('#')[1] || '0000'));
      idLine.append(tag);
      const meta = makeText('span', 'record-meta', '房间 ' + item.room + ' · ' + timeLabel(item.createdAt));
      main.append(idLine, meta);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'delete';
      del.setAttribute('aria-label', '删除 ' + item.gameId);
      del.textContent = '×';
      del.addEventListener('click', () => deleteRecord(item.uid));
      li.append(main, del);
      recordsList.append(li);
    });
  }

  let records = loadRecords();
  const params = new URLSearchParams(location.search);
  const urlRoom = normalizeRoom(params.get('room'));
  if (ROOM_RE.test(urlRoom)) roomInput.value = urlRoom;

  roomInput.addEventListener('input', () => { roomInput.value = normalizeRoom(roomInput.value); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const parsed = parseGameId(gameInput.value);
    const room = normalizeRoom(roomInput.value);
    if (!parsed) return showMessage('请填写游戏 ID，格式：昵称#1234', 'error');
    if (!ROOM_RE.test(room)) return showMessage('请填写 3–12 位数字房间号', 'error');
    const duplicate = records.some(item => item.gameId.toLowerCase() === parsed.gameId.toLowerCase() && item.room === room);
    if (duplicate) return showMessage('该游戏 ID 已报名此房间', 'error');
    records.unshift({
      uid: uid(), nickname: parsed.nickname, tag: parsed.tag, gameId: parsed.gameId,
      room: room, createdAt: Date.now()
    });
    saveRecords(); render();
    roomInput.value = room;
    gameInput.value = '';
    gameInput.focus();
    showMessage('已保存：' + parsed.gameId + ' → 房间 ' + room, 'ok');
  });
  clearAll.addEventListener('click', () => {
    if (!records.length || !window.confirm('清空全部报名记录？')) return;
    records = []; saveRecords(); render(); showMessage('记录已清空', 'ok');
  });

  render();
})();

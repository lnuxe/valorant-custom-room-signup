(() => {
  'use strict';
  const TOPIC_PREFIX = 'lnuxe-vcr-20261204';
  const BROKERS = [
    { url: 'wss://broker.hivemq.com:8884/mqtt', name: 'hivemq' },
    { url: 'wss://test.mosquitto.org:8081/mqtt', name: 'mosquitto' },
    { url: 'wss://broker.emqx.io:8084/mqtt', name: 'emqx' }
  ];
  const DEFAULT_ROOM = '2049';
  const LAST_ROOM_KEY = 'valorant-room-last-v2';
  const CACHE_KEY = 'valorant-room-cache-v2';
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

  let state = { v: 1, room: '', players: [], startAt: null, rev: 0 };
  let currentRoom = '';
  let currentTopic = '';
  let roomTimer = null;
  let lastIncomingRev = 0;

  function uid() { return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }
  function normalizeRoom(value) { return String(value || '').replace(/[^0-9]/g, '').slice(0, 12); }
  function topicFor(room) { return TOPIC_PREFIX + '/room-' + room + '/state'; }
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
      const item = all[room];
      if (!item || !Array.isArray(item.players)) return { players: [], startAt: null, rev: 0 };
      return { players: item.players, startAt: item.startAt || null, rev: Number(item.rev) || 0 };
    } catch (err) { return { players: [], startAt: null, rev: 0 }; }
  }
  function writeCache(room, doc) {
    try {
      const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      all[room] = { players: doc.players, startAt: doc.startAt || null, rev: doc.rev || 0 };
      localStorage.setItem(CACHE_KEY, JSON.stringify(all));
    } catch (err) { /* storage blocked */ }
  }
  function setSync(text, kind) {
    syncState.textContent = text;
    syncState.className = 'sync' + (kind ? ' ' + kind : '');
  }
  function showMessage(text, kind) {
    message.textContent = text || '';
    message.className = 'message' + (kind ? ' ' + kind : '');
  }
  function formatStart(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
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
  function normalizeTeam(team) { return team === 'defenders' ? 'defenders' : 'attackers'; }
  function sanitizePlayers(list) {
    const out = [];
    if (!Array.isArray(list)) return out;
    list.forEach(item => {
      if (!item || !item.gameId) return;
      if (out.length >= 10) return;
      const id = String(item.gameId);
      if (out.some(x => String(x.gameId).toLowerCase() === id.toLowerCase())) return;
      out.push({
        uid: String(item.uid || uid()),
        nickname: String(item.nickname || id.split('#')[0] || '选手'),
        tag: String(item.tag || id.split('#')[1] || '0000'),
        gameId: id,
        rank: RANKS.includes(item.rank) ? item.rank : '未定',
        role: ROLES.includes(item.role) ? item.role : '自由人',
        team: normalizeTeam(item.team),
        createdAt: Number(item.createdAt) || Date.now()
      });
    });
    return out;
  }

  // ---- minimal MQTT 3.1.1 over WebSocket, one client per broker ----
  function encodeRemaining(n) {
    const out = [];
    let value = n;
    do {
      let byte = value % 128;
      value = Math.floor(value / 128);
      if (value > 0) byte |= 128;
      out.push(byte);
    } while (value > 0);
    return new Uint8Array(out);
  }
  function concatBytes(list) {
    let total = 0;
    list.forEach(item => { total += item.length; });
    const out = new Uint8Array(total);
    let offset = 0;
    list.forEach(item => { out.set(item, offset); offset += item.length; });
    return out;
  }
  function encodeString(text) {
    const bytes = new TextEncoder().encode(text);
    return concatBytes([new Uint8Array([bytes.length >> 8, bytes.length & 255]), bytes]);
  }
  function makePacket(header, body) {
    return concatBytes([new Uint8Array([header]), encodeRemaining(body.length), body]);
  }
  function decodePackets(buffer) {
    const out = [];
    let i = 0;
    while (i < buffer.length) {
      const header = buffer[i];
      let mult = 1;
      let length = 0;
      let j = i + 1;
      let byte = 0;
      do {
        if (j >= buffer.length) return out;
        byte = buffer[j];
        j += 1;
        length += (byte & 127) * mult;
        mult *= 128;
      } while (byte & 128);
      const start = j;
      const end = start + length;
      if (end > buffer.length) return out;
      out.push({ header: header, body: buffer.subarray(start, end) });
      i = end;
    }
    return out;
  }
  function readTopic(body) {
    const length = (body[0] << 8) | body[1];
    return { value: new TextDecoder().decode(body.subarray(2, 2 + length)), next: 2 + length };
  }

  function createClient(config, onMessage, onStateChange) {
    let ws = null;
    let connected = false;
    let pingTimer = null;
    let retryTimer = null;
    let topic = null;
    let packetId = 0;

    function connect() {
      clearTimeout(retryTimer);
      try { ws = new WebSocket(config.url, ['mqtt']); } catch (err) { scheduleRetry(); return; }
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => {
        const body = concatBytes([encodeString('MQTT'), new Uint8Array([4, 0x02, 0x00, 0x3c]), encodeString('vcr-' + Math.random().toString(16).slice(2, 10))]);
        ws.send(makePacket(0x10, body));
      };
      ws.onmessage = event => {
        if (!(event.data instanceof ArrayBuffer)) return;
        decodePackets(new Uint8Array(event.data)).forEach(packet => {
          const type = packet.header >> 4;
          if (type === 2) {
            connected = true;
            if (topic) sendSubscribe(topic);
            startPing();
            onStateChange(config.name, true);
            return;
          }
          if (type === 3) {
            const info = readTopic(packet.body);
            const qos = (packet.header >> 1) & 3;
            let offset = info.next;
            if (qos > 0) offset += 2;
            onMessage(info.value, new TextDecoder().decode(packet.body.subarray(offset)));
          }
        });
      };
      ws.onclose = () => {
        const wasConnected = connected;
        connected = false;
        clearInterval(pingTimer);
        if (wasConnected) onStateChange(config.name, false);
        scheduleRetry();
      };
      ws.onerror = () => { try { ws.close(); } catch (err) { /* ignore */ } };
    }
    function scheduleRetry() {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(connect, 3000);
    }
    function startPing() {
      clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        if (ws && ws.readyState === 1) ws.send(new Uint8Array([0xc0, 0x00]));
      }, 30000);
    }
    function sendSubscribe(nextTopic) {
      if (!ws || ws.readyState !== 1) return;
      packetId = (packetId % 65535) + 1;
      const body = concatBytes([new Uint8Array([packetId >> 8, packetId & 255]), encodeString(nextTopic), new Uint8Array([0])]);
      ws.send(makePacket(0x82, body));
    }
    function sendUnsubscribe(oldTopic) {
      if (!ws || ws.readyState !== 1 || !oldTopic) return;
      packetId = (packetId % 65535) + 1;
      const body = concatBytes([new Uint8Array([packetId >> 8, packetId & 255]), encodeString(oldTopic)]);
      ws.send(makePacket(0xa2, body));
    }
    return {
      name: config.name,
      start: connect,
      isConnected: () => connected,
      subscribe: nextTopic => {
        const old = topic;
        topic = nextTopic;
        if (connected) {
          if (old && old !== nextTopic) sendUnsubscribe(old);
          sendSubscribe(nextTopic);
        }
      },
      publish: (target, payload) => {
        if (!connected || !ws || ws.readyState !== 1) return false;
        ws.send(makePacket(0x31, concatBytes([encodeString(target), new TextEncoder().encode(payload)])));
        return true;
      }
    };
  }

  const hub = (() => {
    let onDoc = null;
    let currentTopic = '';
    let pendingPayload = null;
    const status = {};
    const clients = BROKERS.map(config => createClient(config,
      (topic, payload) => { if (onDoc && topic === currentTopic) onDoc(topic, payload); },
      (name, connected) => {
        status[name] = connected;
        const online = Object.keys(status).filter(key => status[key]);
        if (online.length) {
          setSync('实时同步中 · ' + online.length + ' 条线路', 'ok');
          if (pendingPayload) {
            const payload = pendingPayload;
            clients.forEach(client => { if (client.isConnected()) client.publish(currentTopic, payload); });
          }
        } else {
          setSync('连接中…', 'loading');
        }
      }
    ));
    return {
      start: handler => { onDoc = handler; clients.forEach(client => client.start()); },
      subscribe: topic => { currentTopic = topic; clients.forEach(client => client.subscribe(topic)); },
      publish: (topic, payload) => {
        pendingPayload = payload;
        let sent = false;
        clients.forEach(client => { if (client.publish(topic, payload)) sent = true; });
        return sent;
      }
    };
  })();

  function renderTeam(team, container) {
    const teamPlayers = state.players.filter(item => item.team === team).slice(0, 5);
    container.textContent = '';
    for (let i = 0; i < 5; i++) container.append(teamPlayers[i] ? createPlayerCard(teamPlayers[i], team) : createEmptySlot(team, i));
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
    idLine.append(document.createTextNode(item.nickname || String(item.gameId).split('#')[0]));
    idLine.append(makeText('b', '', '#' + (item.tag || '0000')));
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
  function render() {
    const a = teamCount(state.players, 'attackers');
    const d = teamCount(state.players, 'defenders');
    capacity.textContent = state.players.length + ' / 10';
    attackCount.textContent = a + '/5';
    defenseCount.textContent = d + '/5';
    clearRoom.disabled = state.players.length === 0;
    const label = currentRoom || '----';
    roomDisplay.textContent = label;
    roomCaption.textContent = '房间 ' + label;
    const formatted = formatStart(state.startAt);
    if (formatted) {
      startTimeDisplay.textContent = '最终开局时间：' + formatted;
      startTimeDisplay.className = 'start-time ok';
    } else {
      startTimeDisplay.textContent = '最终开局时间：未设置';
      startTimeDisplay.className = 'start-time';
    }
    renderTeam('attackers', attackSlots);
    renderTeam('defenders', defenseSlots);
  }
  function publishState(nextState, successMessage) {
    state = nextState;
    writeCache(currentRoom, state);
    render();
    const sent = hub.publish(currentTopic, JSON.stringify(state));
    if (sent) showMessage(successMessage, 'ok');
    else showMessage('已存到本机，网络恢复后自动同步', 'error');
    return true;
  }
  function draft() {
    return { v: 1, room: currentRoom, players: state.players.map(item => Object.assign({}, item)), startAt: state.startAt, rev: Date.now() };
  }
  function updateRecord(id, patch) {
    const next = draft();
    const item = next.players.find(record => record.uid === id);
    if (!item) return;
    if (patch.team && patch.team !== item.team && teamCount(next.players, patch.team) >= 5) {
      showMessage('目标队伍已满', 'error');
      return;
    }
    Object.assign(item, patch);
    publishState(next, '已更新选手信息');
  }
  function switchTeam(id) {
    const item = state.players.find(record => record.uid === id);
    if (!item) return;
    updateRecord(id, { team: normalizeTeam(item.team === 'attackers' ? 'defenders' : 'attackers') });
  }
  function deleteRecord(id) {
    const next = draft();
    next.players = next.players.filter(record => record.uid !== id);
    publishState(next, '已移除选手');
  }
  function applyIncoming(topic, payload) {
    if (topic !== currentTopic) return;
    let doc;
    try { doc = JSON.parse(payload); } catch (err) { return; }
    if (!doc || doc.v !== 1 || String(doc.room) !== currentRoom) return;
    const rev = Number(doc.rev) || 0;
    if (rev < lastIncomingRev) return;
    lastIncomingRev = rev;
    state = { v: 1, room: currentRoom, players: sanitizePlayers(doc.players), startAt: Number(doc.startAt) || null, rev: rev };
    writeCache(currentRoom, state);
    render();
  }
  function joinRoom(room) {
    currentRoom = room;
    currentTopic = room ? topicFor(room) : '';
    state = { v: 1, room: room, players: [], startAt: null, rev: 0 };
    lastIncomingRev = 0;
    const cached = readCache(room);
    state.players = sanitizePlayers(cached.players);
    state.startAt = cached.startAt;
    state.rev = cached.rev;
    render();
    if (currentTopic) hub.subscribe(currentTopic);
  }

  roomInput.addEventListener('input', () => {
    roomInput.value = normalizeRoom(roomInput.value);
    writeLastRoom(roomInput.value);
    clearTimeout(roomTimer);
    roomTimer = setTimeout(() => { joinRoom(normalizeRoom(roomInput.value)); }, 250);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const parsed = parseGameId(gameInput.value);
    const room = normalizeRoom(roomInput.value);
    if (!parsed) return showMessage('请填写游戏 ID，格式：昵称#1234（标签只能是数字）', 'error');
    if (!ROOM_RE.test(room)) return showMessage('请填写 3–12 位数字房间号', 'error');
    if (room !== currentRoom) joinRoom(room);
    roomInput.value = room;
    writeLastRoom(room);
    if (state.players.length >= 10) return showMessage('房间 10 个席位已满', 'error');
    const lower = parsed.gameId.toLowerCase();
    if (state.players.some(item => String(item.gameId).toLowerCase() === lower)) return showMessage('该游戏 ID 已报名此房间', 'error');
    const next = draft();
    const team = chooseTeamFor(next.players, teamSelect.value);
    if (!team) return showMessage('攻防两边都满了，先删掉一个选手', 'error');
    next.players.push({
      uid: uid(),
      nickname: parsed.nickname,
      tag: parsed.tag,
      gameId: parsed.gameId,
      rank: RANKS.includes(rankSelect.value) ? rankSelect.value : '未定',
      role: ROLES.includes(roleSelect.value) ? roleSelect.value : '自由人',
      team: team,
      createdAt: Date.now()
    });
    publishState(next, '已保存：' + parsed.gameId + ' → ' + TEAM_LABEL[team]);
    gameInput.value = '';
    gameInput.focus();
  });
  refreshRoom.addEventListener('click', () => {
    if (currentTopic) hub.subscribe(currentTopic);
  });
  clearRoom.addEventListener('click', () => {
    if (!ROOM_RE.test(currentRoom) || !state.players.length) return;
    if (!window.confirm('清空本房间报名名单？')) return;
    const next = draft();
    next.players = [];
    publishState(next, '本房间名单已清空');
  });
  setStart.addEventListener('click', () => {
    if (!startDate.value || !startTime.value) return showMessage('请选择开局日期和开局时间', 'error');
    const ts = new Date(startDate.value + 'T' + startTime.value).getTime();
    if (isNaN(ts)) return showMessage('开局时间格式不正确', 'error');
    if (!ROOM_RE.test(currentRoom)) return showMessage('请先填写有效房间号', 'error');
    const next = draft();
    next.startAt = ts;
    publishState(next, '最终开局时间已同步：' + formatStart(ts));
  });

  hub.start(applyIncoming);

  const params = new URLSearchParams(location.search);
  let startRoom = normalizeRoom(params.get('room'));
  if (!ROOM_RE.test(startRoom)) startRoom = normalizeRoom(readLastRoom());
  if (!ROOM_RE.test(startRoom)) startRoom = DEFAULT_ROOM;
  roomInput.value = startRoom;
  writeLastRoom(startRoom);
  joinRoom(startRoom);
})();

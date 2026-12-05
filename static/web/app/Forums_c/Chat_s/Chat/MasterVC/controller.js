// Krogoth Chat: a General lobby everyone joins, and direct messages between
// registered users. Messages are sent with the REST API below; the websocket
// (/ws/chat/) pushes new messages, typing and presence. See krogoth_gantry/chat/.
const API = '/krogoth_gantry/chat/';
const LOBBY = 'lobby';
const TYPING_SEND_EVERY = 2500;
const TYPING_SHOW_FOR = 4000;
const GROUP_WITHIN_MS = 5 * 60 * 1000;

// Conversation keys: 'lobby', or 'dm:<user id>' for a direct message conversation.
const dmKey = (userId) => `dm:${userId}`;

function initials(name) {
  const parts = String(name || '?').replace(/[_.-]+/g, ' ').trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}

function hue(name) {
  let hash = 0;
  for (const ch of String(name || '')) {
    hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  }
  return Math.abs(hash) % 360;
}

function dayLabel(date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

export default class {
  me = kg.signal(null);
  status = kg.signal('connecting'); // connecting | online | offline
  error = kg.signal('');
  maxLength = kg.signal(1000);

  active = kg.signal(LOBBY);
  messages = kg.signal([]);
  hasMore = kg.signal(false);
  loadingMessages = kg.signal(false);
  loadingOlder = kg.signal(false);

  conversations = kg.signal([]); // [{user, last_message, unread}]
  lobbyUnread = kg.signal(0);
  users = kg.signal([]); // everyone else, for "New message"
  online = kg.signal(new Set());
  typing = kg.signal({}); // conversation key -> {username: expires}

  draft = kg.signal('');
  sending = kg.signal(false);
  picking = kg.signal(false); // choosing who to message
  userSearch = kg.signal('');
  showMembers = kg.signal(true);

  narrow = kg.media('(max-width: 767px)');
  wide = kg.media('(min-width: 1280px)');
  // On narrow screens the conversation list and the conversation take turns.
  showingConversation = kg.signal(false);

  host = kg.inject(kg.ng.ElementRef);

  activeUser = kg.computed(() => {
    const key = this.active();
    if (key === LOBBY) return null;
    const id = Number(key.slice(3));
    return (
      this.conversations().find((c) => c.user.id === id)?.user ??
      this.users().find((u) => u.id === id) ??
      null
    );
  });

  onlineUsers = kg.computed(() => {
    const online = this.online();
    const me = this.me();
    const list = this.users().filter((u) => online.has(u.id));
    if (me && online.has(me.id)) list.unshift({ ...me, isMe: true });
    return list;
  });

  pickable = kg.computed(() => {
    const term = this.userSearch().trim().toLowerCase();
    const online = this.online();
    return this.users()
      .filter((u) => !term || u.username.toLowerCase().includes(term))
      .map((u) => ({ ...u, online: online.has(u.id) }))
      .sort((a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username));
  });

  // Messages with day separators and sender grouping, ready for the template.
  rows = kg.computed(() => {
    const me = this.me();
    const rows = [];
    let previous = null;
    for (const message of this.messages()) {
      const date = new Date(message.date);
      if (!previous || new Date(previous.date).toDateString() !== date.toDateString()) {
        rows.push({ kind: 'day', key: `day-${message.id}`, label: dayLabel(date) });
        previous = null;
      }
      const grouped =
        !!previous &&
        previous.sender.id === message.sender.id &&
        date - new Date(previous.date) < GROUP_WITHIN_MS;
      rows.push({
        kind: 'message',
        key: message.id,
        message,
        mine: !!me && message.sender.id === me.id,
        grouped,
        date,
      });
      previous = message;
    }
    return rows;
  });

  typingText = kg.computed(() => {
    const now = Date.now();
    const names = Object.entries(this.typing()[this.active()] ?? {})
      .filter(([, expires]) => expires > now)
      .map(([name]) => name);
    if (!names.length) return '';
    if (names.length === 1) return `${names[0]} is typing`;
    if (names.length === 2) return `${names[0]} and ${names[1]} are typing`;
    return 'Several people are typing';
  });

  dmUnread = kg.computed(() => this.conversations().reduce((sum, c) => sum + (c.unread || 0), 0));

  socket = null;
  destroyed = false;
  reconnectDelay = 1000;
  reconnectTimer = null;
  typingTimer = null;
  lastTypingSent = 0;
  lastTypingKey = null;
  readTimer = null;
  needsRefresh = false;
  sendQueue = Promise.resolve();

  constructor() {
    kg.title('Chat');
    this.showMembers.set(kg.storage.get('showMembers', true));
    this.start();
    // Drop typing indicators once they expire.
    this.typingTimer = setInterval(() => this.expireTyping(), 1000);
  }

  ngOnDestroy() {
    this.destroyed = true;
    clearInterval(this.typingTimer);
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.readTimer);
    this.socket?.close();
  }

  // ---- loading ---------------------------------------------------------------

  async start() {
    try {
      const [users, conversations] = await Promise.all([
        kg.http.get(`${API}users/`),
        kg.http.get(`${API}conversations/`),
      ]);
      this.users.set(users);
      this.conversations.set(conversations);
      const wanted = Number(kg.query().with);
      if (wanted && users.some((u) => u.id === wanted)) {
        this.open(dmKey(wanted));
      } else {
        this.loadMessages(LOBBY);
      }
    } catch (error) {
      this.error.set(kg.describeError(error));
    }
    this.connect();
  }

  async loadMessages(key) {
    this.loadingMessages.set(true);
    try {
      const target = key === LOBBY ? LOBBY : key.slice(3);
      const page = await kg.http.get(`${API}messages/`, { params: { with: target } });
      if (this.active() !== key) return;
      this.messages.set(page.messages);
      this.hasMore.set(page.has_more);
      this.scrollToBottom(true);
      this.markRead();
    } catch (error) {
      kg.snack(kg.describeError(error));
    } finally {
      this.loadingMessages.set(false);
    }
  }

  async loadOlder() {
    const first = this.messages()[0];
    if (!first || this.loadingOlder()) return;
    const key = this.active();
    const scroller = this.scroller();
    const fromBottom = scroller ? scroller.scrollHeight - scroller.scrollTop : 0;
    this.loadingOlder.set(true);
    try {
      const target = key === LOBBY ? LOBBY : key.slice(3);
      const page = await kg.http.get(`${API}messages/`, { params: { with: target, before: first.id } });
      if (this.active() !== key) return;
      this.messages.update((messages) => [...page.messages, ...messages]);
      this.hasMore.set(page.has_more);
      // Keep the message that was on screen in place.
      setTimeout(() => {
        const el = this.scroller();
        if (el) el.scrollTop = el.scrollHeight - fromBottom;
      });
    } catch (error) {
      kg.snack(kg.describeError(error));
    } finally {
      this.loadingOlder.set(false);
    }
  }

  // ---- websocket -------------------------------------------------------------

  async connect() {
    if (this.destroyed) return;
    this.status.set('connecting');
    let session;
    try {
      session = await kg.http.get(`${API}session/`);
    } catch (error) {
      this.scheduleReconnect();
      return;
    }
    if (this.destroyed) return;
    this.me.set(session.me);
    this.maxLength.set(session.max_length);
    this.online.set(new Set(session.online));

    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(
      `${scheme}://${location.host}/ws/chat/?ticket=${encodeURIComponent(session.ticket)}`
    );
    this.socket = socket;
    let opened = false;
    socket.onopen = () => {
      opened = true;
      this.status.set('online');
      this.reconnectDelay = 1000;
      this.online.update((set) => new Set(set).add(session.me.id));
    };
    socket.onmessage = (event) => this.onEvent(event.data);
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.status.set('offline');
      this.scheduleReconnect();
      // Catch up on anything missed while disconnected, once connected again.
      if (opened) this.needsRefresh = true;
    };
  }

  scheduleReconnect() {
    if (this.destroyed) return;
    this.status.set('offline');
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(async () => {
      await this.connect();
      if (this.needsRefresh) {
        this.needsRefresh = false;
        this.refresh();
      }
    }, this.reconnectDelay);
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, 15000);
  }

  reconnectNow() {
    this.reconnectDelay = 1000;
    clearTimeout(this.reconnectTimer);
    this.socket?.close();
    this.connect();
  }

  async refresh() {
    try {
      this.conversations.set(await kg.http.get(`${API}conversations/`));
    } catch {}
    this.loadMessages(this.active());
  }

  onEvent(raw) {
    let event;
    try {
      event = JSON.parse(raw);
    } catch {
      return;
    }
    const me = this.me();
    switch (event.type) {
      case 'message':
        this.receive(event);
        break;
      case 'typing': {
        if (!me || event.user.id === me.id) return;
        const key = event.conversation === LOBBY ? LOBBY : dmKey(event.user.id);
        this.typing.update((all) => ({
          ...all,
          [key]: { ...(all[key] ?? {}), [event.user.username]: Date.now() + TYPING_SHOW_FOR },
        }));
        break;
      }
      case 'presence':
        this.online.update((set) => {
          const next = new Set(set);
          event.online ? next.add(event.user.id) : next.delete(event.user.id);
          return next;
        });
        if (event.online && !this.users().some((u) => u.id === event.user.id) && event.user.id !== me?.id) {
          // Someone who signed up after this page was opened.
          this.users.update((users) => [...users, { ...event.user }]);
        }
        break;
    }
  }

  receive(event) {
    const me = this.me();
    const message = event.message;
    const mine = !!me && message.sender.id === me.id;
    const key = event.conversation === LOBBY ? LOBBY : dmKey(mine ? message.to : message.sender.id);

    // The sender stopped typing.
    this.typing.update((all) => {
      if (!all[key]?.[message.sender.username]) return all;
      const { [message.sender.username]: _, ...rest } = all[key];
      return { ...all, [key]: rest };
    });

    if (key !== LOBBY) {
      const partner = mine ? this.findUser(message.to) : message.sender;
      this.conversations.update((list) => {
        const existing = list.find((c) => c.user.id === partner.id);
        const unreadHere = !mine && !(this.active() === key && this.visible());
        const updated = {
          user: existing?.user ?? { ...partner },
          last_message: message,
          unread: (existing?.unread ?? 0) + (unreadHere ? 1 : 0),
        };
        return [updated, ...list.filter((c) => c.user.id !== partner.id)];
      });
    } else if (this.active() !== LOBBY && !mine) {
      this.lobbyUnread.update((n) => n + 1);
    }

    if (this.active() === key) {
      if (this.messages().some((m) => m.id === message.id)) return;
      const stick = mine || this.nearBottom();
      this.messages.update((messages) => [...messages, message]);
      if (stick) this.scrollToBottom();
      if (key !== LOBBY && !mine) this.markRead();
    } else if (key !== LOBBY && !mine) {
      kg.snack(`${message.sender.username}: ${message.text.slice(0, 80)}`, undefined, 4000);
    }
  }

  // ---- actions ---------------------------------------------------------------

  open(key) {
    this.picking.set(false);
    this.showingConversation.set(true);
    if (this.active() === key && this.messages().length) {
      // The pane may have been hidden (narrow screens): show the newest messages.
      this.scrollToBottom(true);
      if (key !== LOBBY) this.markRead();
      else this.lobbyUnread.set(0);
      return;
    }
    this.active.set(key);
    this.messages.set([]);
    this.hasMore.set(false);
    this.draft.set('');
    if (key === LOBBY) {
      this.lobbyUnread.set(0);
    }
    this.loadMessages(key);
    setTimeout(() => this.host.nativeElement.querySelector('.composer textarea')?.focus());
  }

  openUser(user) {
    if (user.isMe) return;
    if (!this.users().some((u) => u.id === user.id)) {
      this.users.update((users) => [...users, user]);
    }
    this.open(dmKey(user.id));
  }

  back() {
    this.showingConversation.set(false);
  }

  startPicking() {
    this.userSearch.set('');
    this.picking.set(true);
    setTimeout(() => this.host.nativeElement.querySelector('.picker input')?.focus());
  }

  toggleMembers() {
    this.showMembers.update((v) => !v);
    kg.storage.set('showMembers', this.showMembers());
  }

  async send() {
    const text = this.draft().trim();
    if (!text) return;
    const key = this.active();
    // Clear the box right away so the next message can be typed while this one
    // is on its way. Sends are queued so messages keep their order.
    this.draft.set('');
    this.lastTypingSent = 0;
    this.resizeComposer();
    this.sendQueue = this.sendQueue.then(() => this.post(key, text));
    await this.sendQueue;
  }

  async post(key, text) {
    this.sending.set(true);
    try {
      const message = await kg.http.post(`${API}messages/`, {
        to: key === LOBBY ? LOBBY : Number(key.slice(3)),
        text,
      });
      // The websocket delivers it too; this covers a dropped connection.
      this.receive({ type: 'message', conversation: key === LOBBY ? LOBBY : 'dm', message });
    } catch (error) {
      kg.snack(kg.describeError(error));
      // Give the text back if nothing new was typed meanwhile.
      if (this.active() === key && !this.draft().trim()) {
        this.draft.set(text);
        this.resizeComposer();
      }
    } finally {
      this.sending.set(false);
    }
  }

  onComposerKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      const box = event.target;
      this.send();
      // Empty the box now, not on the next change detection, so fast typists
      // do not add to the message that was just sent.
      if (!this.draft()) box.value = '';
    }
  }

  onComposerInput() {
    this.resizeComposer();
    const now = Date.now();
    const key = this.active();
    // Throttled per conversation: switching conversations sends right away.
    const due = now - this.lastTypingSent > TYPING_SEND_EVERY || this.lastTypingKey !== key;
    if (this.draft().trim() && due && this.socket?.readyState === 1) {
      this.lastTypingSent = now;
      this.lastTypingKey = key;
      this.socket.send(JSON.stringify({ type: 'typing', to: key === LOBBY ? LOBBY : Number(key.slice(3)) }));
    }
  }

  // ---- helpers ---------------------------------------------------------------

  markRead() {
    const key = this.active();
    if (key === LOBBY) return;
    const last = this.messages().at(-1);
    const id = Number(key.slice(3));
    this.conversations.update((list) => list.map((c) => (c.user.id === id ? { ...c, unread: 0 } : c)));
    if (!last) return;
    clearTimeout(this.readTimer);
    this.readTimer = setTimeout(() => {
      kg.http.post(`${API}read/`, { with: id, last_id: last.id }).catch(() => {});
    }, 400);
  }

  expireTyping() {
    const now = Date.now();
    const all = this.typing();
    let changed = false;
    const next = {};
    for (const [key, names] of Object.entries(all)) {
      const alive = Object.fromEntries(Object.entries(names).filter(([, expires]) => expires > now));
      if (Object.keys(alive).length !== Object.keys(names).length) changed = true;
      if (Object.keys(alive).length) next[key] = alive;
    }
    if (changed) this.typing.set(next);
  }

  findUser(id) {
    return this.users().find((u) => u.id === id) ??
      this.conversations().find((c) => c.user.id === id)?.user ?? { id, username: 'user ' + id };
  }

  isOnline(id) {
    return this.online().has(id);
  }

  visible() {
    return !this.narrow() || this.showingConversation();
  }

  scroller() {
    return this.host.nativeElement.querySelector('.messages');
  }

  nearBottom() {
    const el = this.scroller();
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }

  scrollToBottom(instant = false, attempt = 0) {
    // Angular redraws on the next animation frame, so the pane may still be
    // hidden or not yet hold the new messages: wait until it has a height.
    setTimeout(() => {
      const el = this.scroller();
      if ((!el || !el.clientHeight) && attempt < 20) {
        this.scrollToBottom(instant, attempt + 1);
        return;
      }
      el?.scrollTo({ top: el.scrollHeight, behavior: instant ? 'auto' : 'smooth' });
    }, attempt ? 30 : 16);
  }

  resizeComposer() {
    setTimeout(() => {
      const area = this.host.nativeElement.querySelector('.composer textarea');
      if (!area) return;
      area.style.height = 'auto';
      area.style.height = Math.min(area.scrollHeight, 160) + 'px';
    });
  }

  initials(name) {
    return initials(name);
  }

  avatarColor(name) {
    return `hsl(${hue(name)} 65% 46%)`;
  }

  preview(conversation) {
    const message = conversation.last_message;
    const mine = this.me() && message.sender.id === this.me().id;
    return (mine ? 'You: ' : '') + message.text.replace(/\s+/g, ' ');
  }

  shortTime(iso) {
    const date = new Date(iso);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
    if (now - date < 6 * 24 * 3600 * 1000) {
      return date.toLocaleDateString(undefined, { weekday: 'short' });
    }
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
}

// One thread and its replies: /ThreadDetail/<thread id>
const API = '/krogoth_examples/forum_viewsets/';

const rows = (data) => (Array.isArray(data) ? data : (data?.results ?? []));

export default class {
  threadId = kg.path()[0] ?? '';
  thread = kg.signal(null);
  replies = kg.signal([]);
  loading = kg.signal(true);
  error = kg.signal('');

  reply = kg.signal('');
  posting = kg.signal(false);

  constructor() {
    this.load();
  }

  async load() {
    if (!this.threadId) {
      this.error.set('No thread was chosen.');
      this.loading.set(false);
      return;
    }
    try {
      const id = encodeURIComponent(this.threadId);
      const [thread, replies] = await Promise.all([
        kg.http.get(`${API}ForumThreadOP/${id}/`),
        kg.http.get(`${API}ForumThreadReply/`, { params: { parent: this.threadId } }),
      ]);
      this.thread.set(thread);
      kg.title(thread.title);
      this.replies.set(
        rows(replies)
          .filter((reply) => reply.parent === this.threadId && reply.not_deleted !== false)
          .sort((a, b) => new Date(a.pub_date) - new Date(b.pub_date))
      );
    } catch (error) {
      this.error.set(error?.status === 404 ? 'This thread does not exist.' : kg.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  async postReply() {
    const content = this.reply().trim();
    if (!content || this.posting()) {
      return;
    }
    this.posting.set(true);
    try {
      const reply = await kg.http.post(`${API}ForumThreadReply/`, {
        parent: this.threadId,
        content,
      });
      this.replies.update((replies) => [...replies, reply]);
      this.reply.set('');
      kg.snack('Reply posted');
    } catch (error) {
      kg.snack(kg.describeError(error));
    } finally {
      this.posting.set(false);
    }
  }

  authorName(post) {
    return post.author?.base_user?.username ?? 'Unknown';
  }

  initials(post) {
    return this.authorName(post).slice(0, 2).toUpperCase();
  }
}

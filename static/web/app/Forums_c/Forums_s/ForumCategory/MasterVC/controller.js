// The threads of one forum: /ForumCategory/<forum id>
const API = '/krogoth_examples/forum_viewsets/';

const rows = (data) => (Array.isArray(data) ? data : (data?.results ?? []));

export default class {
  categoryId = kg.path()[0] ?? '';
  category = kg.signal(null);
  threads = kg.signal([]);
  loading = kg.signal(true);
  error = kg.signal('');

  constructor() {
    this.load();
  }

  async load() {
    if (!this.categoryId) {
      this.error.set('No forum was chosen.');
      this.loading.set(false);
      return;
    }
    try {
      const id = encodeURIComponent(this.categoryId);
      const [category, threads] = await Promise.all([
        kg.http.get(`${API}ForumThreadCategory/${id}/`),
        kg.http.get(`${API}ForumThreadOP/`, { params: { category: this.categoryId } }),
      ]);
      this.category.set(category);
      kg.title(category.title);
      this.threads.set(
        rows(threads)
          .filter((thread) => thread.category === this.categoryId && thread.not_deleted !== false)
          .sort((a, b) => new Date(this.lastActivity(b)) - new Date(this.lastActivity(a)))
      );
    } catch (error) {
      this.error.set(error?.status === 404 ? 'This forum does not exist.' : kg.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  authorName(post) {
    return post.author?.base_user?.username ?? 'Unknown';
  }

  initials(post) {
    return this.authorName(post).slice(0, 2).toUpperCase();
  }

  lastActivity(thread) {
    return thread.date_modified || thread.pub_date;
  }
}

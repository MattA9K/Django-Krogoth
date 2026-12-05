// Lists the forum categories. Opening one shows its threads (ForumCategory KApp).
const API = '/krogoth_examples/forum_viewsets/';

// The API pages its results ({ count, results }) unless pagination is off.
const rows = (data) => (Array.isArray(data) ? data : (data?.results ?? []));

const slug = (text) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

export default class {
  categories = kg.signal([]);
  loading = kg.signal(true);
  error = kg.signal('');
  isStaff = kg.auth.isStaff;

  // "New forum" form, for staff.
  adding = kg.signal(false);
  saving = kg.signal(false);
  newTitle = kg.signal('');
  newDescription = kg.signal('');

  constructor() {
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      const data = await kg.http.get(`${API}ForumThreadCategory/`);
      this.categories.set(
        rows(data).sort((a, b) => a.weight - b.weight || a.title.localeCompare(b.title))
      );
    } catch (error) {
      this.error.set(kg.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  async addCategory() {
    const title = this.newTitle().trim();
    if (!title) {
      return;
    }
    this.saving.set(true);
    try {
      await kg.http.post(`${API}ForumThreadCategory/`, {
        uid: slug(title) || `forum-${Date.now()}`,
        title,
        description: this.newDescription().trim() || 'No description.',
        weight: this.categories().length,
      });
      this.newTitle.set('');
      this.newDescription.set('');
      this.adding.set(false);
      kg.snack(`Created "${title}"`);
      await this.load();
    } catch (error) {
      kg.snack(kg.describeError(error));
    } finally {
      this.saving.set(false);
    }
  }
}

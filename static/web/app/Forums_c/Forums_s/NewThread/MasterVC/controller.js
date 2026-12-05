// Starts a thread in a forum: /NewThread/<forum id>
const API = '/krogoth_examples/forum_viewsets/';

export default class {
  categoryId = kg.path()[0] ?? '';
  category = kg.signal(null);
  error = kg.signal('');

  title = kg.signal('');
  content = kg.signal('');
  posting = kg.signal(false);

  constructor() {
    this.load();
  }

  async load() {
    if (!this.categoryId) {
      this.error.set('No forum was chosen. Open a forum and choose "New thread".');
      return;
    }
    try {
      const category = await kg.http.get(
        `${API}ForumThreadCategory/${encodeURIComponent(this.categoryId)}/`
      );
      this.category.set(category);
      kg.title(`New thread in ${category.title}`);
    } catch (error) {
      this.error.set(error?.status === 404 ? 'This forum does not exist.' : kg.describeError(error));
    }
  }

  async submit(form) {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }
    this.posting.set(true);
    this.error.set('');
    try {
      const thread = await kg.http.post(`${API}ForumThreadOP/`, {
        category: this.categoryId,
        title: this.title().trim(),
        content: this.content().trim(),
      });
      kg.snack('Thread posted');
      kg.navigate(['/ThreadDetail', thread.uid]);
    } catch (error) {
      this.error.set(kg.describeError(error));
    } finally {
      this.posting.set(false);
    }
  }
}

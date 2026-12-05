// Messages sent with the Contact us KApp (staff only).
export default class {
  messages = kg.signal([]);
  loading = kg.signal(true);
  error = kg.signal('');
  showArchived = kg.signal(kg.storage.get('showArchived', false));

  visible = kg.computed(() =>
    this.messages().filter((message) => this.showArchived() || !message.is_hidden)
  );
  unread = kg.computed(
    () => this.messages().filter((message) => !message.was_read && !message.is_hidden).length
  );

  constructor() {
    // Remember the toggle between visits.
    kg.effect(() => kg.storage.set('showArchived', this.showArchived()));
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      const data = await kg.http.get('/krogoth_examples/contact/list/');
      this.messages.set(data.items ?? []);
    } catch (error) {
      this.error.set(kg.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }
}

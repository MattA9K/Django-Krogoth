// The signed-in user's notes, stored by the kapp_notes Django app.
const API = '/kapp_notes/note/';

export default class {
  notes = kg.signal([]);
  loading = kg.signal(true);
  creating = kg.signal(false);
  saving = kg.signal(false);
  error = kg.signal('');
  search = kg.signal('');

  selectedId = kg.signal(null);
  title = kg.signal('');
  body = kg.signal('');

  // On narrow screens the list and the editor take turns.
  narrow = kg.media('(max-width: 767px)');

  selected = kg.computed(() => this.notes().find((note) => note.id === this.selectedId()) ?? null);

  filtered = kg.computed(() => {
    const term = this.search().trim().toLowerCase();
    if (!term) {
      return this.notes();
    }
    return this.notes().filter((note) =>
      `${note.title} ${note.body}`.toLowerCase().includes(term)
    );
  });

  dirty = kg.computed(() => {
    const note = this.selected();
    return !!note && (note.title !== this.title() || (note.body ?? '') !== this.body());
  });

  constructor() {
    this.load();
  }

  ngOnDestroy() {
    // Leaving the page: keep what was typed.
    if (this.dirty()) {
      this.save();
    }
  }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      this.notes.set(await kg.http.get(API));
      // /Notes/12 opens note 12.
      const id = Number(kg.path()[0]);
      const note = this.notes().find((n) => n.id === id);
      if (note) {
        this.select(note);
      }
    } catch (error) {
      this.error.set(kg.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  preview(note) {
    return (note.body || '').split('\n').find((line) => line.trim()) || 'No text';
  }

  select(note) {
    this.selectedId.set(note.id);
    this.title.set(note.title);
    this.body.set(note.body ?? '');
  }

  async open(note) {
    if (note.id === this.selectedId()) {
      return;
    }
    if (this.dirty()) {
      await this.save();
    }
    this.select(note);
  }

  async close() {
    if (this.dirty()) {
      await this.save();
    }
    this.selectedId.set(null);
  }

  async create() {
    this.creating.set(true);
    try {
      const note = await kg.http.post(API, { title: 'Untitled note', body: '' });
      this.notes.update((notes) => [note, ...notes]);
      this.search.set('');
      this.select(note);
    } catch (error) {
      kg.snack(kg.describeError(error));
    } finally {
      this.creating.set(false);
    }
  }

  async save() {
    const note = this.selected();
    if (!note || !this.dirty() || this.saving()) {
      return;
    }
    this.saving.set(true);
    try {
      const saved = await kg.http.patch(`${API}${note.id}/`, {
        title: this.title().trim() || 'Untitled note',
        body: this.body(),
      });
      // Newest first, like the API.
      this.notes.update((notes) => [saved, ...notes.filter((n) => n.id !== saved.id)]);
      if (this.selectedId() === saved.id) {
        this.title.set(saved.title);
      }
    } catch (error) {
      kg.snack(kg.describeError(error));
    } finally {
      this.saving.set(false);
    }
  }

  async remove(note) {
    if (!confirm(`Delete "${note.title}"? This cannot be undone.`)) {
      return;
    }
    try {
      await kg.http.delete(`${API}${note.id}/`);
      this.notes.update((notes) => notes.filter((n) => n.id !== note.id));
      this.selectedId.set(null);
      kg.snack('Note deleted');
    } catch (error) {
      kg.snack(kg.describeError(error));
    }
  }
}

// A contact form anyone can use. Messages appear in the Contact inbox KApp
// (staff only) and in the Django admin.
export default class {
  title = kg.signal('');
  sender = kg.signal(kg.auth.user()?.email ?? '');
  body = kg.signal('');

  sending = kg.signal(false);
  sent = kg.signal(false);
  error = kg.signal('');

  async send(form) {
    if (form.invalid) {
      form.control.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    this.error.set('');
    try {
      await kg.http.post('/krogoth_examples/contact/create/', {
        title: this.title().trim(),
        sender: this.sender().trim(),
        body: this.body().trim(),
      });
      this.sent.set(true);
    } catch (error) {
      this.error.set(kg.describeError(error));
    } finally {
      this.sending.set(false);
    }
  }

  reset() {
    this.title.set('');
    this.body.set('');
    this.sent.set(false);
  }
}

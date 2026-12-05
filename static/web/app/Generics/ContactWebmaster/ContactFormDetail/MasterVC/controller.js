// One contact message: /ContactFormDetail/<id> (staff only). Opening it marks it as read.
const API = '/krogoth_examples/contact/detail/';

export default class {
  messageId = Number(kg.path()[0]);
  message = kg.signal(null);
  loading = kg.signal(true);
  error = kg.signal('');
  archiving = kg.signal(false);

  replyLink = kg.computed(() => {
    const message = this.message();
    if (!message) {
      return '';
    }
    const subject = encodeURIComponent(`Re: ${message.title}`);
    return `mailto:${message.sender}?subject=${subject}`;
  });

  constructor() {
    this.load();
  }

  async load() {
    if (!Number.isInteger(this.messageId)) {
      this.error.set('No message was chosen.');
      this.loading.set(false);
      return;
    }
    try {
      const message = await kg.http.get(`${API}${this.messageId}/`);
      this.message.set(message);
      kg.title(message.title);
    } catch (error) {
      this.error.set(error?.status === 404 ? 'This message does not exist.' : kg.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  async archive() {
    this.archiving.set(true);
    try {
      await kg.http.delete(`${API}${this.messageId}/`);
      kg.snack('Message archived');
      kg.navigate('/ListAllContactForms');
    } catch (error) {
      kg.snack(kg.describeError(error));
    } finally {
      this.archiving.set(false);
    }
  }
}

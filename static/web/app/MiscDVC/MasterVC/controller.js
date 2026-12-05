// controller.js is this KApp's class, written as an ES module. Its fields and
// methods can be used in view.html.
//
// `kg` is the Krogoth toolkit, available everywhere in this file:
//   kg.http.get(url) / post / put / patch / delete   Promise-based requests
//   kg.signal, kg.computed, kg.effect                 Angular signals
//   kg.path(), kg.query()                             URL segments after the KApp name, query string
//   kg.navigate('/Forums'), kg.title('Page title'), kg.snack('Saved')
//   kg.auth.user(), kg.auth.signedIn(), kg.auth.isStaff()
//   kg.storage.get(key) / set(key, value)             localStorage private to this KApp
export default class {
  heading = 'Hello from a new KApp';
  clicks = kg.signal(0);
  user = kg.auth.user;

  increment() {
    this.clicks.update((count) => count + 1);
  }
}

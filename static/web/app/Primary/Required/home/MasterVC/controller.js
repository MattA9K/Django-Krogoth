// The welcome page, shown at "/" (KROGOTH_HOME_KAPP in jawn/settings.py).
export default class {
  site = kg.site;
  signedIn = kg.auth.signedIn;
  isStaff = kg.auth.isStaff;

  cards = [
    {
      title: 'Notes',
      icon: 'notebook-pen',
      route: '/Notes',
      text: 'Private notes for every signed-in user, saved through a Django REST Framework API.',
      action: 'Open Notes',
    },
    {
      title: 'Forums',
      icon: 'messages-square',
      route: '/Forums',
      text: 'Categories, threads and replies: a small forum made of four KApps.',
      action: 'Browse the forums',
    },
    {
      title: 'Contact us',
      icon: 'send',
      route: '/SendToHost',
      text: 'A contact form anyone can use. Staff read the messages in the Contact inbox.',
      action: 'Send a message',
    },
  ];

  // Shown as text, so the {{ }} below is not evaluated.
  files = [
    {
      name: 'view.html',
      icon: 'file-code',
      code: [
        '<h1>{{ greeting() }}</h1>',
        '',
        '<button mat-flat-button (click)="wave()">',
        '  Wave',
        '</button>',
      ].join('\n'),
    },
    {
      name: 'controller.js',
      icon: 'file-code',
      code: [
        'export default class {',
        "  greeting = kg.signal('Hello!');",
        '',
        '  wave() {',
        "    this.greeting.set('Hello again!');",
        "    kg.snack('Waved');",
        '  }',
        '}',
      ].join('\n'),
    },
  ];
}

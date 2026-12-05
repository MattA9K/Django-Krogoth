import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  // KApps are compiled at runtime and may keep their state in plain class
  // fields (like AngularJS $scope). For change detection to reach them, every
  // component between the root and the KApp host is "Eager" instead of the
  // Angular 22 default of OnPush.
  changeDetection: ChangeDetectionStrategy.Eager,
  host: {
    // Ensure root component fills the entire viewport
    class: 'flex min-h-full w-full flex-auto flex-col',
  },
  template: `<router-outlet />`,
})
export class App {}

import { Component, inject, input, signal } from '@angular/core';
import { form, FormField, required, submit } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { Auth, describeError, Krogoth } from '@/app/core/krogoth';
import { AuthAside } from '@/app/domains/auth/ui/aside';

@Component({
  selector: 'auth-sign-in',
  templateUrl: './sign-in.html',
  imports: [
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    FormField,
    AuthAside,
  ],
})
export default class AuthSignIn {
  // Dependencies
  private router = inject(Router);
  private auth = inject(Auth);
  protected site = inject(Krogoth).site;

  /** Where to go after signing in (?redirect=/SomeKApp). */
  redirect = input<string>();

  // State
  protected error = signal<string | null>(null);
  protected signInFormModel = signal({
    username: '',
    password: '',
  });
  protected signInForm = form(this.signInFormModel, (form) => {
    required(form.username, { message: 'You must enter your username' });
    required(form.password, { message: 'You must enter a password' });
  });

  signIn(event: Event) {
    event.preventDefault();
    this.error.set(null);

    submit(this.signInForm, async () => {
      const { username, password } = this.signInFormModel();
      try {
        await this.auth.signIn(username.trim(), password);
      } catch (error) {
        this.error.set(describeError(error));
        return;
      }
      const redirect = this.redirect();
      await this.router.navigateByUrl(
        redirect && redirect.startsWith('/') ? redirect : '/'
      );
    });
  }
}

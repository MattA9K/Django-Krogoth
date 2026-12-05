import { Component, inject, input, signal } from '@angular/core';
import {
  email,
  form,
  FormField,
  minLength,
  required,
  submit,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { Auth, describeError, Krogoth } from '@/app/core/krogoth';
import { AuthAside } from '@/app/domains/auth/ui/aside';

@Component({
  selector: 'auth-sign-up',
  templateUrl: './sign-up.html',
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
export default class AuthSignUp {
  // Dependencies
  private router = inject(Router);
  private auth = inject(Auth);
  protected site = inject(Krogoth).site;

  /** Where to go after signing up (?redirect=/SomeKApp). */
  redirect = input<string>();

  // State
  protected error = signal<string | null>(null);
  protected signUpFormModel = signal({
    username: '',
    email: '',
    password: '',
  });
  protected signUpForm = form(this.signUpFormModel, (form) => {
    required(form.username, { message: 'You must choose a username' });
    required(form.email, { message: 'You must enter an email address' });
    email(form.email, { message: 'You must enter a valid email address' });
    required(form.password, { message: 'You must enter a password' });
    minLength(form.password, 8, {
      message: 'Use at least 8 characters',
    });
  });

  signUp(event: Event) {
    event.preventDefault();
    this.error.set(null);

    submit(this.signUpForm, async () => {
      const { username, email, password } = this.signUpFormModel();
      try {
        await this.auth.signUp({
          username: username.trim(),
          email: email.trim(),
          password,
        });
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

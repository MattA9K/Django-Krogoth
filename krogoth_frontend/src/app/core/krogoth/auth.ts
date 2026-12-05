import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthToken } from './auth-token';
import { Krogoth, KROGOTH_API } from './krogoth';

export type SignUpData = {
  username: string;
  email: string;
  password: string;
};

/** Sign in, sign up and sign out against Django (rest_auth + DRF tokens). */
@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  private token = inject(AuthToken);
  private krogoth = inject(Krogoth);

  readonly user = this.krogoth.user;
  readonly signedIn = this.krogoth.signedIn;
  readonly isStaff = this.krogoth.isStaff;

  async signIn(username: string, password: string): Promise<void> {
    const response = await firstValueFrom(
      this.http.post<{ key: string }>(KROGOTH_API.login, {
        username,
        password,
      })
    );
    this.token.set(response.key);
    await this.krogoth.load();
  }

  async signUp(data: SignUpData): Promise<void> {
    await firstValueFrom(this.http.post(KROGOTH_API.register, data));
    await this.signIn(data.username, data.password);
  }

  async signOut(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(KROGOTH_API.logout, {}));
    } catch {
      // The token is forgotten locally whether or not Django could delete it.
    }
    this.token.clear();
    await this.krogoth.load();
  }
}

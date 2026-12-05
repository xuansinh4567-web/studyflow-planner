import bcrypt from 'bcryptjs';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import jwt from 'jsonwebtoken';
import type { AuthUser } from '../contracts/schemas.js';
import { Errors } from '../contracts/errors.js';
import type { UserRepo } from '../repos/userRepo.js';

const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export interface GoogleTokenPayload {
  sub: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
}

export type GoogleTokenVerifier = (idToken: string, clientId: string) => Promise<GoogleTokenPayload>;

async function defaultVerifyGoogleIdToken(idToken: string, clientId: string): Promise<GoogleTokenPayload> {
  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: clientId,
  });
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const emailVerified = payload.email_verified === true;
  const fullName =
    typeof payload.name === 'string' && payload.name.trim().length > 0
      ? payload.name.trim()
      : email.split('@')[0] || 'Google User';

  if (!sub || !email) {
    throw Errors.unauthorized('Google ID token thiếu thông tin định danh');
  }
  return { sub, email, emailVerified, fullName };
}

export class AuthService {
  constructor(
    private readonly userRepo: UserRepo,
    private readonly jwtSecret: string,
    private readonly googleClientId = '',
    private readonly verifyGoogle: GoogleTokenVerifier = defaultVerifyGoogleIdToken
  ) {}

  getGoogleClientId(): string {
    return this.googleClientId;
  }

  async register(input: { email: string; password: string; fullName: string }) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.userRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw Errors.conflict('Email đã được đăng ký');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const userId = await this.userRepo.create(normalizedEmail, passwordHash, input.fullName.trim());
    const user: AuthUser = { id: userId, email: normalizedEmail, fullName: input.fullName.trim() };
    const token = this.signToken(user);
    return { token, user };
  }

  async login(input: { email: string; password: string }) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const row = await this.userRepo.findByEmail(normalizedEmail);
    if (!row) {
      throw Errors.unauthorized('Email hoặc mật khẩu không đúng');
    }
    if (!row.password_hash) {
      throw Errors.unauthorized('Tài khoản này đăng nhập bằng Google, vui lòng dùng nút Tiếp tục với Google');
    }

    const valid = await bcrypt.compare(input.password, row.password_hash);
    if (!valid) {
      throw Errors.unauthorized('Email hoặc mật khẩu không đúng');
    }

    const user: AuthUser = { id: row.id, email: row.email, fullName: row.full_name };
    const token = this.signToken(user);
    return { token, user };
  }

  async loginWithGoogle(idToken: string) {
    if (!this.googleClientId) {
      throw Errors.badRequest('Máy chủ chưa cấu hình GOOGLE_CLIENT_ID');
    }

    let profile: GoogleTokenPayload;
    try {
      profile = await this.verifyGoogle(idToken, this.googleClientId);
    } catch {
      throw Errors.unauthorized('Xác thực Google thất bại hoặc token đã hết hạn');
    }

    if (!profile.emailVerified) {
      throw Errors.unauthorized('Email Google chưa được xác minh');
    }

    const existingOAuth = await this.userRepo.findByOAuth('google', profile.sub);
    if (existingOAuth) {
      const user: AuthUser = {
        id: existingOAuth.id,
        email: existingOAuth.email,
        fullName: existingOAuth.full_name,
      };
      return { token: this.signToken(user), user };
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    const existingByEmail = await this.userRepo.findByEmail(normalizedEmail);
    let userId: number;
    let fullName: string;

    if (existingByEmail) {
      userId = existingByEmail.id;
      fullName = existingByEmail.full_name;
    } else {
      fullName = profile.fullName;
      userId = await this.userRepo.create(normalizedEmail, '', fullName);
    }

    await this.userRepo.linkOAuth(userId, 'google', profile.sub);
    const user: AuthUser = { id: userId, email: normalizedEmail, fullName };
    return { token: this.signToken(user), user };
  }

  verifyToken(token: string): AuthUser {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as {
        sub: number | string;
        email: string;
        fullName: string;
      };
      return {
        id: Number(decoded.sub),
        email: decoded.email,
        fullName: decoded.fullName,
      };
    } catch {
      throw Errors.unauthorized('Phiên đăng nhập hết hạn hoặc không hợp lệ');
    }
  }

  private signToken(user: AuthUser): string {
    return jwt.sign(
      { sub: user.id, email: user.email, fullName: user.fullName },
      this.jwtSecret,
      { expiresIn: '7d' }
    );
  }
}

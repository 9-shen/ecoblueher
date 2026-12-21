import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AffiliateStatus, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { Response } from 'express';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from '../common/auth/jwt-auth.guard';
import { SAFE_USER_DETAIL_SELECT } from '../common/auth/user-select';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    let sponsorId: string | null = null;
    const rawRef = dto.referralCode?.trim().toUpperCase();
    if (rawRef) {
      const sponsor = await this.prisma.user.findFirst({
        where: {
          referralCode: { equals: rawRef, mode: 'insensitive' },
          status: 'active',
        },
        select: { id: true },
      });
      if (sponsor) {
        sponsorId = sponsor.id;
      }
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const userId = `u-${randomBytes(6).toString('hex')}`;
    const referralCode = await this.generateUniqueReferralCode(dto.name);

    const user = await this.prisma.user.create({
      data: {
        id: userId,
        name: dto.name.trim(),
        email,
        passwordHash,
        phone: dto.phone?.trim() ?? '',
        role: UserRole.customer,
        status: 'active',
        referralCode,
        sponsorId,
        affiliateStatus: AffiliateStatus.none,
        walletBalance: 0,
        programBalances: { affiliate: 0, mlm: 0, cashback: 0 },
      },
      select: SAFE_USER_DETAIL_SELECT,
    });

    const tokens = await this.signTokens(user.id, user.email, user.role);
    return { user, tokens };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const record = await this.prisma.user.findUnique({
      where: { email },
      select: {
        ...SAFE_USER_DETAIL_SELECT,
        passwordHash: true,
      },
    });

    if (!record) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const valid = await argon2.verify(record.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (record.status !== 'active') {
      throw new ForbiddenException('Your account has been suspended.');
    }

    const { passwordHash: _redacted, ...user } = record;
    const tokens = await this.signTokens(user.id, user.email, user.role);
    return { user, tokens };
  }

  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is missing.');
    }

    let payload: { sub: string; email: string; role: UserRole; type?: string };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Invalid token type.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: SAFE_USER_DETAIL_SELECT,
    });

    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('Account is inactive or no longer exists.');
    }

    const tokens = await this.signTokens(user.id, user.email, user.role);
    return { user, tokens };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_DETAIL_SELECT,
    });
    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('Session is no longer valid.');
    }
    return user;
  }

  private resolveCookieDomain(): string | undefined {
    const explicit = this.config.get<string>('COOKIE_DOMAIN')?.trim();
    if (explicit) return explicit;

    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    if (!isProd) return undefined;

    const frontendUrlRaw = this.config.get<string>('FRONTEND_URL', '');
    const firstOrigin = frontendUrlRaw.split(',')[0]?.trim();
    if (!firstOrigin) return undefined;

    try {
      const { hostname } = new URL(firstOrigin);
      if (
        hostname === 'localhost' ||
        /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
        !hostname.includes('.')
      ) {
        return undefined;
      }
      const parts = hostname.split('.');
      // Share HttpOnly auth cookies across subdomains (e.g. api.ecoblueher.com <-> platform.ecoblueher.com)
      return `.${parts.slice(-2).join('.')}`;
    } catch {
      return undefined;
    }
  }

  setAuthCookies(res: Response, tokens: TokenPair): void {
    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    const domain = this.resolveCookieDomain();

    res.cookie(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      ...(domain ? { domain } : {}),
      maxAge: 15 * 60 * 1000, // 15 minutes
    });

    res.cookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/api/v1/auth',
      ...(domain ? { domain } : {}),
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
  }

  clearAuthCookies(res: Response): void {
    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    const domain = this.resolveCookieDomain();

    res.clearCookie(ACCESS_TOKEN_COOKIE, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      ...(domain ? { domain } : {}),
    });

    res.clearCookie(REFRESH_TOKEN_COOKIE, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/api/v1/auth',
      ...(domain ? { domain } : {}),
    });
  }

  private async signTokens(
    userId: string,
    email: string,
    role: UserRole,
  ): Promise<TokenPair> {
    const accessSecret = this.config.get<string>('JWT_ACCESS_SECRET');
    const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET');
    const accessExpiresIn = this.config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m');
    const refreshExpiresIn = this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, email, role, type: 'access' },
        { secret: accessSecret, expiresIn: accessExpiresIn as never },
      ),
      this.jwtService.signAsync(
        { sub: userId, email, role, type: 'refresh' },
        { secret: refreshSecret, expiresIn: refreshExpiresIn as never },
      ),
    ]);

    return { accessToken, refreshToken };
  }

  private async generateUniqueReferralCode(name: string): Promise<string> {
    const prefix =
      name
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 6) || 'USER';

    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = randomBytes(2).toString('hex').toUpperCase();
      const candidate = `ECO-${prefix}-${suffix}`;
      const exists = await this.prisma.user.findUnique({
        where: { referralCode: candidate },
        select: { id: true },
      });
      if (!exists) return candidate;
    }

    return `ECO-${randomBytes(4).toString('hex').toUpperCase()}`;
  }
}

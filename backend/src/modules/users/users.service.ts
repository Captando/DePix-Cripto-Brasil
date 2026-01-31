import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { config } from '../../config';
import { ConflictError, UnauthorizedError, NotFoundError } from '../../common/errors';
import { logger } from '../../common/utils/logger';

export interface RegisterInput {
  email: string;
  password: string;
  phone?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: {
    id: string;
    email: string;
    kycLevel: string;
    dailyLimit: number;
    monthlyLimit: number;
  };
  token: string;
}

export interface JwtPayload {
  userId: string;
  email: string;
}

export class UsersService {
  async register(input: RegisterInput): Promise<AuthResult> {
    const { email, password, phone } = input;

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictError('Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user with default limits
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash,
        phone,
        dailyLimit: new Prisma.Decimal(config.DEFAULT_DAILY_LIMIT_BRL),
        monthlyLimit: new Prisma.Decimal(config.DEFAULT_MONTHLY_LIMIT_BRL),
      },
    });

    logger.info('User registered', { userId: user.id, email: user.email });

    // Generate token
    const token = this.generateToken(user.id, user.email);

    return {
      user: {
        id: user.id,
        email: user.email,
        kycLevel: user.kycLevel,
        dailyLimit: Number(user.dailyLimit),
        monthlyLimit: Number(user.monthlyLimit),
      },
      token,
    };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const { email, password } = input;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      throw new UnauthorizedError('Invalid credentials');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('Account is disabled');
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.passwordHash);

    if (!isValid) {
      throw new UnauthorizedError('Invalid credentials');
    }

    logger.info('User logged in', { userId: user.id });

    // Generate token
    const token = this.generateToken(user.id, user.email);

    return {
      user: {
        id: user.id,
        email: user.email,
        kycLevel: user.kycLevel,
        dailyLimit: Number(user.dailyLimit),
        monthlyLimit: Number(user.monthlyLimit),
      },
      token,
    };
  }

  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundError('User');
    }

    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      kycLevel: user.kycLevel,
      dailyLimit: Number(user.dailyLimit),
      monthlyLimit: Number(user.monthlyLimit),
      createdAt: user.createdAt,
    };
  }

  verifyToken(token: string): JwtPayload {
    try {
      const payload = jwt.verify(token, config.JWT_SECRET) as JwtPayload;
      return payload;
    } catch (error) {
      throw new UnauthorizedError('Invalid token');
    }
  }

  private generateToken(userId: string, email: string): string {
    const payload: JwtPayload = { userId, email };

    return jwt.sign(payload, config.JWT_SECRET, {
      expiresIn: config.JWT_EXPIRES_IN,
    });
  }
}

export const usersService = new UsersService();

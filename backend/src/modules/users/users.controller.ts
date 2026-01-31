import { Request, Response } from 'express';
import { z } from 'zod';
import { usersService } from './users.service';
import { asyncHandler } from '../../common/middleware';

const registerSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string(),
});

export const usersController = {
  register: asyncHandler(async (req: Request, res: Response) => {
    const input = registerSchema.parse(req.body);

    const result = await usersService.register(input);

    res.status(201).json({
      success: true,
      data: result,
    });
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const input = loginSchema.parse(req.body);

    const result = await usersService.login(input);

    res.json({
      success: true,
      data: result,
    });
  }),

  getProfile: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const profile = await usersService.getProfile(userId);

    res.json({
      success: true,
      data: profile,
    });
  }),
};

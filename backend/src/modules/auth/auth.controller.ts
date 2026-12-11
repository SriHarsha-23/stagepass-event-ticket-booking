import { Request, Response } from 'express';
import {
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  otpRequestSchema,
  otpVerifySchema,
  registerSchema,
  resetPasswordSchema
} from './auth.schema.js';
import { AuthService } from './auth.service.js';

export class AuthController {
  constructor(private readonly service = new AuthService()) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const data = registerSchema.parse(req.body);
    const result = await this.service.register(data);
    res.status(201).json(result);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const data = loginSchema.parse(req.body);
    const result = await this.service.login(data);
    res.status(200).json(result);
  };

  requestOtp = async (req: Request, res: Response): Promise<void> => {
    const data = otpRequestSchema.parse(req.body);
    const result = await this.service.requestLoginOtp(data);
    res.status(200).json(result);
  };

  verifyOtp = async (req: Request, res: Response): Promise<void> => {
    const data = otpVerifySchema.parse(req.body);
    const result = await this.service.verifyLoginOtp(data);
    res.status(200).json(result);
  };

  forgotPassword = async (req: Request, res: Response): Promise<void> => {
    const data = forgotPasswordSchema.parse(req.body);
    const result = await this.service.forgotPassword(data);
    res.status(200).json(result);
  };

  resetPassword = async (req: Request, res: Response): Promise<void> => {
    const data = resetPasswordSchema.parse(req.body);
    const result = await this.service.resetPassword(data);
    res.status(200).json(result);
  };

  googleAuth = async (req: Request, res: Response): Promise<void> => {
    const data = googleAuthSchema.parse(req.body);
    const result = await this.service.googleLogin(data.credential);
    res.status(200).json(result);
  };

  me = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getProfile(req.user!.userId);
    res.status(200).json(result);
  };
}
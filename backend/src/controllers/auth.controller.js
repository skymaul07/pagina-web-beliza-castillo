import * as authService from '../services/auth.service.js';

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email y password son obligatorios' });
    }

    const result = await authService.loginService(email, password);
    res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
};

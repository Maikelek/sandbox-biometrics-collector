import React, { useState } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  TextField,
  Button,
  IconButton,
  Paper,
  Alert,
  InputAdornment,
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useUser } from '../context/UserContext';
import ForgotPasswordDialog from '../components/ForgotPasswordDialog';
import AuthLayout from '../components/AuthLayout';

const Login = () => {
  const navigate = useNavigate();
  const { setUser, sessionExpired, setSessionExpired } = useUser();
  const { t } = useTranslation();

  const [isFirstLogin, setIsFirstLogin] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    validation: ''
  });

  const [errors, setErrors] = useState({});
  const [loginError, setLoginError] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: '' }));
    setLoginError('');
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.email.match(/^\S+@\S+\.\S+$/)) newErrors.email = t('error-email');
    if (formData.password.length === 0 && !isFirstLogin) newErrors.password = t('error-password-required');
    if (isFirstLogin && !formData.validation) newErrors.validation = t('error-validation-required');
    return newErrors;
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (submitting) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth', {
        email: formData.email,
        password: formData.password,
        validation: isFirstLogin ? formData.validation : undefined
      });

      setSessionExpired(false);
      setUser(res.data.user);
      navigate('/');
    } catch (error) {
      const data = error.response?.data;
      if (error.response?.status === 403 && data?.needsValidation) {
        setIsFirstLogin(true);
      } else if (data?.needsValidation) {
        setErrors(prev => ({ ...prev, validation: t('error-validation-wrong') }));
      } else if (error.response?.status === 401) {
        setLoginError(t('error-wrong-credentials'));
      } else if (error.response?.status === 429) {
        setLoginError(t('error-too-many-attempts'));
      } else {
        console.error('Login error:', error);
        setLoginError(t('server-error'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
        <Paper
          component="form"
          noValidate
          onSubmit={handleSubmit}
          elevation={0}
          sx={{
            p: { xs: 3, sm: 4.5 },
            width: '100%',
            maxWidth: 420,
            boxSizing: 'border-box',
            border: 1,
            borderColor: 'divider',
            borderRadius: '18px',
            boxShadow: (theme) => theme.shadows[4],
          }}
        >
          <Typography variant="h4" component="h1" align="center" sx={{ fontSize: { xs: '1.625rem', sm: '1.875rem' } }}>
            {t('login')}
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 0.75, mb: 3 }}>
            {t('login.subtitle')}
          </Typography>

          {sessionExpired && !loginError && (
            <Alert severity="info" sx={{ mb: 2 }} onClose={() => setSessionExpired(false)}>
              {t('session-expired')}
            </Alert>
          )}

          {isFirstLogin && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {t('validation-code-info')}
            </Alert>
          )}

          {loginError && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setLoginError('')}>
              {loginError}
            </Alert>
          )}

          <TextField
            disabled={isFirstLogin}
            label={t('email')}
            name="email"
            type="email"
            autoComplete="email"
            fullWidth
            margin="normal"
            value={formData.email}
            onChange={handleChange}
            error={Boolean(errors.email)}
            helperText={errors.email}
          />
          
          <TextField
            disabled={isFirstLogin}
            label={t('password')}
            name="password"
            autoComplete="current-password"
            type={showPassword ? 'text' : 'password'}
            fullWidth
            margin="normal"
            value={formData.password}
            onChange={handleChange}
            error={Boolean(errors.password)}
            helperText={errors.password}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => setShowPassword(!showPassword)}
                    edge="end"
                    disabled={isFirstLogin}
                    aria-label={showPassword ? t('hide-password') : t('show-password')}
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          {isFirstLogin && (
            <TextField
              label={t('validation-code')}
              name="validation"
              autoComplete="one-time-code"
              autoFocus
              fullWidth
              margin="normal"
              value={formData.validation}
              onChange={handleChange}
              error={Boolean(errors.validation)}
              helperText={errors.validation}
            />
          )}

          <Button
            variant="contained"
            color="primary"
            fullWidth
            size="large"
            sx={{ mt: 3, mb: 1 }}
            type="submit"
            disabled={submitting}
          >
            {t('submit')}
          </Button>
          
          {isFirstLogin && (
            <Button
              type="button"
              variant="text"
              size="small"
              fullWidth
              onClick={() => {
                setIsFirstLogin(false);
                setFormData(prev => ({ ...prev, validation: '' }));
                setErrors({});
              }}
            >
              {t('validation-back')}
            </Button>
          )}

          <Box mt={1} textAlign="center">
            <Button type="button" variant="text" size="small" onClick={() => setForgotOpen(true)}>
              {t('forgot-password')}
            </Button>
          </Box>

          <Box mt={2} pt={2} textAlign="center" sx={{ borderTop: 1, borderColor: 'divider' }}>
            <Typography variant="body2" color="text.secondary">
              {t('no-account')}{' '}
              <Button type="button" variant="text" onClick={() => navigate('/register')} size="small">
                {t('register-here')}
              </Button>
            </Typography>
          </Box>
        </Paper>

      <ForgotPasswordDialog open={forgotOpen} onClose={() => setForgotOpen(false)} />
    </AuthLayout>
  );
};

export default Login;
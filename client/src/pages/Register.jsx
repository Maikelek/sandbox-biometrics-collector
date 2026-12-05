import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import {
  Box,
  Typography,
  TextField,
  Button,
  ToggleButton,
  ToggleButtonGroup,
  IconButton,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Alert,
  InputAdornment,
} from '@mui/material';
import { CheckCircle, Fingerprint, Visibility, VisibilityOff } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import AuthLayout from '../components/AuthLayout';

const Register = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    passwordRepeat: '',
    biometricConsent: false,
  });

  const [errors, setErrors] = useState({});
  const [consent, setConsent] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [scroll, setScroll] = useState('paper');
  const [showAlert, setShowAlert] = useState(false);

  const [showPassword, setShowPassword] = useState(false); 
  const [showRepeatPassword, setShowRepeatPassword] = useState(false); 
  const [submitting, setSubmitting] = useState(false);

  const allFieldsFilled = useMemo(() => {
    return formData.name.trim() !== '' &&
           formData.email.trim() !== '' &&
           formData.password !== '' &&
           formData.passwordRepeat !== '';
  }, [formData]);

  const handleLangChange = (_, lang) => lang && i18n.changeLanguage(lang);

  const handleDialogOpen = () => {
    setScroll('paper');
    setDialogOpen(true);
  };

  const handleDialogClose = () => setDialogOpen(false);

  const handleAgree = () => {
    setConsent(true);
    setShowAlert(false);
    setDialogOpen(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = t('error-name');
    if (!formData.email.match(/^\S+@\S+\.\S+$/)) newErrors.email = t('error-email');
    if (formData.password.length < 6) newErrors.password = t('error-password');
    if (formData.password !== formData.passwordRepeat)
      newErrors.passwordRepeat = t('error-password-match');
    return newErrors;
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (submitting) return;
    const validationErrors = validate();
    
    if (!consent) {
      setSuccess(false);
      setShowAlert(true);
    }

    if (!consent || Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    
    setShowAlert(false);
    setSubmitting(true);

    try {
      const res = await api.post("/register", {
        ...formData,
        biometricConsent: consent,
      });

      if (res.status === 200) {
        setSuccess(true);
        setShowAlert(true);
        setFormData({ name: '', email: '', password: '', passwordRepeat: '', biometricConsent: false });
        setConsent(false);
        setErrors({});
      }
    } catch (error) {
      const status = error.response?.status;
      const msg = error.response?.data?.message;
      if (status === 409) {
        setErrors({ email: t('error-email-used') });
      } else if (status === 502) {
        setErrors({ general: t('error-email-not-sent') });
      } else if (status === 429) {
        setErrors({ general: t('error-too-many-attempts') });
      } else if (status === 400 && msg) {
        const lower = msg.toLowerCase();
        if (lower.includes("nick")) setErrors({ name: t('error-name') });
        else if (lower.includes("email")) setErrors({ email: t('error-email') });
        else if (lower.includes("match")) setErrors({ passwordRepeat: t('error-password-match') });
        else if (lower.includes("password")) setErrors({ password: t('error-password') });
        else if (lower.includes("biometric")) setShowAlert(true);
        else setErrors({ general: t('server-error') });
      } else {
        console.error(error);
        setErrors({ general: t('server-error') });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const descriptionElementRef = useRef(null);
  useEffect(() => {
    if (dialogOpen) {
      const { current: descriptionElement } = descriptionElementRef;
      if (descriptionElement !== null) {
        descriptionElement.focus();
      }
    }
  }, [dialogOpen]);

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
            maxWidth: 480,
            boxSizing: 'border-box',
            border: 1,
            borderColor: 'divider',
            borderRadius: '18px',
            boxShadow: (theme) => theme.shadows[4],
          }}
        >
          <Typography variant="h4" component="h1" align="center" sx={{ fontSize: { xs: '1.625rem', sm: '1.875rem' } }}>
            {t('register')}
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 0.75, mb: 3 }}>
            {t('register.subtitle')}
          </Typography>

          {showAlert && (
            <Alert
              severity={success ? "success" : "error"}
              onClose={() => setShowAlert(false)}
              sx={{ mb: 2 }}
            >
              {success ? t('registered') : t('biometric-consent-required')}
            </Alert>
          )}

          {errors.general && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErrors(prev => ({ ...prev, general: '' }))}>
              {errors.general}
            </Alert>
          )}

          <TextField
            label={t('name')}
            name="name"
            autoComplete="nickname"
            fullWidth
            margin="normal"
            value={formData.name}
            onChange={handleChange}
            error={Boolean(errors.name)}
            helperText={errors.name}
          />
          <TextField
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
            label={t('password')}
            name="password"
            autoComplete="new-password"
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
                    aria-label={showPassword ? t('hide-password') : t('show-password')}
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
          <TextField
            label={t('password-repeat')}
            name="passwordRepeat"
            autoComplete="new-password"
            type={showRepeatPassword ? 'text' : 'password'}
            fullWidth
            margin="normal"
            value={formData.passwordRepeat}
            onChange={handleChange}
            error={Boolean(errors.passwordRepeat)}
            helperText={errors.passwordRepeat}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => setShowRepeatPassword(!showRepeatPassword)}
                    edge="end"
                    aria-label={showRepeatPassword ? t('hide-password') : t('show-password')}
                  >
                    {showRepeatPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />

          <Button
            type="button"
            variant="outlined"
            color={consent ? 'success' : 'primary'}
            onClick={handleDialogOpen}
            startIcon={<Fingerprint />}
            endIcon={consent ? <CheckCircle titleAccess={t('consent-given')} /> : null}
            sx={{ mt: 2, py: 1 }}
            fullWidth
          >
            {t('show-biometric-terms')}
          </Button>

          <Button
            variant="contained"
            color="primary"
            fullWidth
            size="large"
            sx={{ mt: 3, mb: 1 }}
            type="submit"
            disabled={!allFieldsFilled || submitting}
          >
            {t('submit')}
          </Button>

          <Box mt={2} pt={2} textAlign="center" sx={{ borderTop: 1, borderColor: 'divider' }}>
            <Typography variant="body2" color="text.secondary">
              {t('have-account')}{' '}
              <Button type="button" variant="text" onClick={() => navigate('/login')} size="small">
                {t('login-here')}
              </Button>
            </Typography>
          </Box>
        </Paper>

      <Dialog
        open={dialogOpen}
        onClose={handleDialogClose}
        scroll={scroll}
        aria-labelledby="scroll-dialog-title"
        aria-describedby="scroll-dialog-description"
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle
          id="scroll-dialog-title"
          sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}
        >
          {t('biometric-consent-title')}
          <Box sx={{ flexShrink: 0 }}>
            <ToggleButtonGroup
              size="small"
              value={i18n.language}
              exclusive
              onChange={handleLangChange}
            >
              <ToggleButton value="en">EN</ToggleButton>
              <ToggleButton value="sk">SK</ToggleButton>
            </ToggleButtonGroup>
          </Box>
        </DialogTitle>
        <DialogContent dividers={scroll === 'paper'}>
          <DialogContentText
            id="scroll-dialog-description"
            ref={descriptionElementRef}
            tabIndex={-1}
            sx={{ whiteSpace: 'pre-line' }}
          >
            {t('biometric-consent-text')}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleDialogClose}>{t('cancel')}</Button>
          <Button onClick={handleAgree} variant="contained">{t('agree')}</Button>
        </DialogActions>
      </Dialog>
    </AuthLayout>
  );
};

export default Register;
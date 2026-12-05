import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  FormControlLabel,
  Checkbox,
  CircularProgress,
  Snackbar,
  Alert,
  Paper,
  Divider,
  Stack,
  FormGroup,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import AdminLayout from '../../components/AdminLayout';

const SectionLabel = ({ children }) => (
  <Typography variant="overline" component="h2" color="text.secondary" sx={{ display: 'block', lineHeight: 2 }}>
    {children}
  </Typography>
);

const AdminUserEdit = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { id: userId } = useParams();
  const isEditMode = userId && userId !== 'add';

  const [user, setUser] = useState({
    user_email: '',
    user_name: '',
    user_isAdmin: 0,
    user_isValid: 1,
    user_consent: 0,
    user_id: isEditMode ? userId : null,
    user_registration_date: null,
    user_consent_change_date: null,
  });

  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEditMode);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [profile, setProfile] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [profileMessage, setProfileMessage] = useState(null);
  const navigateTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(navigateTimerRef.current), []);

  useEffect(() => {
    if (isEditMode) {
      api
        .get(`/admin/user/${userId}`)
        .then((res) => {
          setUser(res.data);
          setLoading(false);
        })
        .catch((err) => {
          console.error('Error fetching user:', err);
          setLoadError(err.response?.status === 404 ? 'user-not-found' : 'server-error');
          setLoading(false);
        });
    }
  }, [userId, isEditMode]);

  const loadProfile = React.useCallback(() => {
    if (!isEditMode) return;
    api
      .get(`/admin/user/${userId}/profile`)
      .then((res) => setProfile(res.data))
      .catch((err) => console.error('Error fetching typing profile:', err));
  }, [userId, isEditMode]);

  useEffect(loadProfile, [loadProfile]);

  const handleDeleteProfile = () => {
    setDeleteOpen(false);
    api
      .delete(`/admin/user/${userId}/profile`)
      .then(() => {
        setProfileMessage({ severity: 'success', text: t('admin.users.deleteProfileSuccess') });
        loadProfile();
      })
      .catch((err) => {
        console.error('Error deleting typing profile:', err);
        setProfileMessage({ severity: 'error', text: t('admin.users.deleteProfileError') });
      });
  };

  const handleChange = (e) => {
    setUser({ ...user, [e.target.name]: e.target.value });
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }));
  };

  const handleCheckboxChange = (e) => {
    setUser({ ...user, [e.target.name]: e.target.checked ? 1 : 0 });
  };

  const validate = () => {
    const newErrors = {};

    if (!user.user_email.match(/^\S+@\S+\.\S+$/)) {
      newErrors.user_email = t('error-email');
    }

    if (!user.user_name.trim()) {
      newErrors.user_name = t('error-name');
    }

    if (newPassword && newPassword.length < 6) {
      newErrors.newPassword = t('error-password-length');
    }

    return newErrors;
  };

  const handleSave = () => {
    if (saving) return;
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const userData = { ...user };
    if (newPassword.trim()) {
      userData.user_password = newPassword;
    }

    setSaving(true);
    setSaveError('');

    const request = isEditMode
      ? api.put(`/admin/user/${userId}`, userData)
      : api.post(`/admin/users`, userData);

    request
      .then(() => {
        setSnackbarOpen(true);
        navigateTimerRef.current = setTimeout(() => navigate('/admin/users'), 1500);
      })
      .catch((err) => {
        console.error('Error saving user:', err);
        const status = err.response?.status;
        if (status === 409) {
          setErrors((prev) => ({ ...prev, user_email: t('error-email-used') }));
        } else {
          setSaveError(err.response?.data?.message || t('server-error'));
        }
        setSaving(false);
      });
  };

  if (loading) {
    return (
      <AdminLayout>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout maxWidth={640}>
        <Button
          variant="text"
          color="inherit"
          startIcon={<ArrowBack />}
          onClick={() => navigate('/admin/users')}
          sx={{ mb: 2, color: 'text.secondary' }}
        >
          {t('users')}
        </Button>
        <Paper 
          variant="outlined"
          sx={{ 
            p: { xs: 2.5, sm: 4 },
            width: '100%',
            boxShadow: (theme) => theme.shadows[1],
          }}
        >
          <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.5rem', sm: '1.75rem' } }}>
            {isEditMode ? t('admin.users.editTitle') : t('admin.users.addTitle')}
          </Typography>

          {(loadError || saveError) && (
            <Alert severity="error" sx={{ mt: 2 }} onClose={loadError ? undefined : () => setSaveError('')}>
              {loadError ? t(loadError) : saveError}
            </Alert>
          )}
          
          <Stack spacing={2} sx={{ mt: 3 }}>
            {isEditMode && (
              <TextField
                fullWidth
                label={t('id')}
                name="user_id"
                value={user.user_id}
                disabled
              />
            )}

            <TextField
              fullWidth
              label={t('admin.users.email')}
              name="user_email"
              value={user.user_email}
              onChange={handleChange}
              error={Boolean(errors.user_email)}
              helperText={errors.user_email}
            />

            <TextField
              fullWidth
              label={t('admin.users.name')}
              name="user_name"
              value={user.user_name}
              onChange={handleChange}
              error={Boolean(errors.user_name)}
              helperText={errors.user_name}
            />

            <Divider sx={{ my: 1 }} />

            <SectionLabel>{t('admin.users.permissions')}</SectionLabel>
            <FormGroup sx={{ mt: '0 !important' }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={user.user_isAdmin === 1}
                  onChange={handleCheckboxChange}
                  name="user_isAdmin"
                />
              }
              label={t('admin.users.isAdmin')}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={user.user_isValid === 1}
                  onChange={handleCheckboxChange}
                  name="user_isValid"
                />
              }
              label={t('admin.users.isValid')}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={user.user_consent === 1}
                  onChange={handleCheckboxChange}
                  name="user_consent"
                />
              }
              label={t('admin.users.consent')}
            />
            </FormGroup>

            <Divider sx={{ my: 1 }} />

            <SectionLabel>{t('password')}</SectionLabel>

            <TextField
              fullWidth
              type="password"
              label={t('admin.users.newPassword')}
              name="newPassword"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setErrors((prev) => ({ ...prev, newPassword: '' }));
              }}
              error={Boolean(errors.newPassword)}
              helperText={errors.newPassword || t('admin.users.leaveBlankToKeep')}
            />

            {isEditMode && profile && (
              <>
                <Divider sx={{ my: 1 }} />
                <SectionLabel>{t('admin.users.typingProfile')}</SectionLabel>
                <Box sx={{ mt: '0 !important' }}>
                  {profile.sampleCount === 0 && profile.calibrationCount === 0 ? (
                    <Typography variant="body2" color="text.secondary">{t('admin.users.profileEmpty')}</Typography>
                  ) : (
                    <>
                      <Typography variant="body2">{t('admin.users.profileSamples', { count: profile.sampleCount })}</Typography>
                      <Typography variant="body2">
                        {t('admin.users.profileCalibration', { count: profile.calibrationCount, keystrokes: profile.calibrationKeystrokes })}
                      </Typography>
                    </>
                  )}
                  <Typography variant="body2" fontWeight={600} sx={{ mt: 0.5 }}>
                    {profile.calibrated ? t('admin.users.profileCalibrated') : t('admin.users.profileNotCalibrated')}
                  </Typography>
                  <Button color="error" variant="outlined" size="small" sx={{ mt: 1.5 }} onClick={() => setDeleteOpen(true)}>
                    {t('admin.users.deleteProfile')}
                  </Button>
                </Box>
              </>
            )}

            {isEditMode && (
              <>
                <Divider sx={{ my: 1 }} />
                <TextField
                  fullWidth
                  label={t('admin.users.registrationDate')}
                  name="user_registration_date"
                  value={user.user_registration_date ? new Date(user.user_registration_date).toLocaleString() : t('n/a')}
                  disabled
                />
                <TextField
                  fullWidth
                  label={t('admin.users.consentChangeDate')}
                  name="user_consent_change_date"
                  value={user.user_consent_change_date ? new Date(user.user_consent_change_date).toLocaleString() : t('n/a')}
                  disabled
                />
              </>
            )}
          </Stack>
          
          <Stack 
            direction={{ xs: 'column-reverse', sm: 'row' }}
            spacing={1.5} 
            justifyContent="flex-end" 
            sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'divider' }}
          >
            <Button 
              variant="outlined"
              onClick={() => navigate('/admin/users')}
              size="large"
              sx={{ minWidth: 120 }}
            >
              {t('cancel')}
            </Button>
            <Button 
              variant="contained" 
              color="primary" 
              onClick={handleSave}
              disabled={saving || Boolean(loadError)}
              size="large"
              sx={{ minWidth: 120 }}
            >
              {t('save')}
            </Button>
          </Stack>

        </Paper>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <DialogTitle>{t('admin.users.deleteProfileTitle')}</DialogTitle>
        <DialogContent>
          <Typography>{t('admin.users.deleteProfileMessage', { name: user.user_name })}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteOpen(false)}>{t('cancel')}</Button>
          <Button onClick={handleDeleteProfile} color="error" variant="contained">{t('delete')}</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(profileMessage)}
        autoHideDuration={4000}
        onClose={() => setProfileMessage(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {profileMessage ? (
          <Alert onClose={() => setProfileMessage(null)} severity={profileMessage.severity} sx={{ width: '100%' }}>
            {profileMessage.text}
          </Alert>
        ) : undefined}
      </Snackbar>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnackbarOpen(false)} severity="success" sx={{ width: '100%' }}>
          {isEditMode ? t('admin.users.updateSuccess') : t('admin.users.createSuccess')}
        </Alert>
      </Snackbar>
    </AdminLayout>
  );
};

export default AdminUserEdit;
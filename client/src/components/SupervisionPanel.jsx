import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, IconButton, Paper, Stack, Tooltip, Typography,
} from '@mui/material';
import { PersonRemove } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import api from '../api';

const POLL_MS = 5000;

const SupervisionPanel = () => {
  const { t } = useTranslation();
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const refresh = useCallback(() =>
    api.get('/admin/supervision/active')
      .then((res) => setSession(res.data))
      .catch((err) => console.error('Error loading supervision:', err)), []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const run = async (request) => {
    setBusy(true);
    setError(false);
    try {
      await request();
    } catch (err) {
      if (err.response?.status !== 409) {
        console.error('Supervision change failed:', err);
        setError(true);
      }
    }
    await refresh();
    setBusy(false);
  };

  const open = () => run(() => api.post('/admin/supervision'));
  const close = () => run(() => api.delete(`/admin/supervision/${session.id}`));
  const remove = (userId) => run(() => api.delete(`/admin/supervision/${session.id}/participant/${userId}`));

  return (
    <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>{t('admin.supervision.title')}</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{t('admin.supervision.error')}</Alert>}

      {!session ? (
        <Stack spacing={2} alignItems="flex-start">
          <Typography variant="body2" color="text.secondary">{t('admin.supervision.none')}</Typography>
          <Button variant="contained" onClick={open} disabled={busy}>{t('admin.supervision.open')}</Button>
        </Stack>
      ) : (
        <Stack spacing={2}>
          <Box>
            <Typography variant="caption" color="text.secondary">{t('admin.supervision.code')}</Typography>
            <Typography
              data-testid="join-code"
              sx={{ fontFamily: 'monospace', fontSize: { xs: '2rem', sm: '3rem' }, letterSpacing: '0.2em', fontWeight: 700 }}
            >
              {session.joinCode}
            </Typography>
          </Box>

          <Box>
            <Typography variant="subtitle2">
              {t('admin.supervision.participants')} ({session.participants.filter((p) => !p.removed).length})
            </Typography>
            {session.participants.length === 0 ? (
              <Typography variant="body2" color="text.secondary">{t('admin.supervision.noParticipants')}</Typography>
            ) : (
              <Stack component="ul" spacing={0.5} sx={{ m: 0, mt: 0.5, p: 0, listStyle: 'none' }}>
                {session.participants.map((p) => (
                  <Stack component="li" key={p.userId} direction="row" alignItems="center" spacing={1}>
                    <Typography variant="body2" sx={p.removed ? { textDecoration: 'line-through', color: 'text.disabled' } : undefined}>
                      {p.name}
                    </Typography>
                    {p.removed ? (
                      <Chip size="small" label={t('admin.supervision.removed')} />
                    ) : (
                      <Tooltip title={t('admin.supervision.remove')}>
                        <IconButton
                          size="small"
                          aria-label={`${t('admin.supervision.remove')}: ${p.name}`}
                          onClick={() => remove(p.userId)}
                          disabled={busy}
                        >
                          <PersonRemove fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Stack>
                ))}
              </Stack>
            )}
          </Box>

          <Box>
            <Button variant="outlined" color="error" onClick={close} disabled={busy}>
              {t('admin.supervision.close')}
            </Button>
          </Box>
        </Stack>
      )}
    </Paper>
  );
};

export default SupervisionPanel;

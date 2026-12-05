import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, CircularProgress, FormControl, FormControlLabel, FormHelperText,
  Paper, Radio, RadioGroup, Snackbar, Stack, TextField, Typography,
} from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api';
import AdminLayout from '../../components/AdminLayout';
import ExplanationView from '../../components/ExplanationView';

const AdminReviewDetail = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();

  const [review, setReview] = useState(null);
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [decision, setDecision] = useState('');
  const [note, setNote] = useState('');
  const [retestProblem, setRetestProblem] = useState(null);
  const [fieldError, setFieldError] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const load = useCallback(() =>
    api.get(`/admin/review/${id}`)
      .then((res) => { setReview(res.data); setLoadError(''); })
      .catch((err) => {
        console.error('Error loading review:', err);
        setLoadError(err.response?.status === 404 ? 'admin.reviews.notFound' : 'server-error');
      })
      .finally(() => setLoading(false)), [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const loadAll = async () => {
      const first = await api.get('/admin/problems', { params: { page: 1 } });
      const pageCount = Math.ceil(first.data.total / first.data.problems.length) || 1;
      const rest = await Promise.all(
        Array.from({ length: pageCount - 1 }, (_, i) => api.get('/admin/problems', { params: { page: i + 2 } }))
      );
      setProblems([first, ...rest].flatMap((r) => r.data.problems || []));
    };
    loadAll().catch((err) => console.error('Error loading problems:', err));
  }, []);

  const submit = async () => {
    if (!decision) return;
    if (decision === 'retest' && !retestProblem) {
      setFieldError(t('admin.reviews.retestRequired'));
      return;
    }
    setSaving(true);
    try {
      await api.put(`/admin/review/${id}`, {
        decision,
        note: note.trim() || undefined,
        retestProblemId: decision === 'retest' ? retestProblem.id : undefined,
      });
      setMessage({ severity: 'success', text: t('admin.reviews.saved') });
      setDecision('');
      setNote('');
      await load();
    } catch (err) {
      console.error('Error saving decision:', err);
      setMessage({
        severity: 'error',
        text: err.response?.status === 409 ? t('admin.reviews.alreadyClosed') : t('admin.reviews.saveError'),
      });
    } finally {
      setSaving(false);
    }
  };

  const closeRetest = async () => {
    setSaving(true);
    try {
      await api.put(`/admin/review/${id}/close`, { note: note.trim() || undefined });
      setMessage({ severity: 'success', text: t('admin.reviews.saved') });
      await load();
    } catch (err) {
      console.error('Error closing review:', err);
      setMessage({ severity: 'error', text: t('admin.reviews.saveError') });
    } finally {
      setSaving(false);
    }
  };

  const back = (
    <Button
      variant="text"
      color="inherit"
      startIcon={<ArrowBack />}
      onClick={() => navigate('/admin/reviews')}
      sx={{ mb: 2, color: 'text.secondary' }}
    >
      {t('admin.reviews.back')}
    </Button>
  );

  if (loading) {
    return <AdminLayout maxWidth={800}><Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box></AdminLayout>;
  }
  if (loadError) {
    return <AdminLayout maxWidth={800}>{back}<Alert severity="error">{t(loadError)}</Alert></AdminLayout>;
  }

  const { profileSummary: profile } = review;
  const history = review.history || [];
  const closed = review.status === 'closed';
  const otherProblems = problems.filter((p) => p.id !== review.problem.id);

  return (
    <AdminLayout maxWidth={800}>
      {back}
      <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 4 } }}>
        <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.5rem', sm: '1.75rem' } }}>
          {t('admin.reviews.detailTitle', { id: review.id })}
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2.5 }}>
          {review.user.name} · {review.problem.name} · {new Date(review.createdAt).toLocaleString()}
        </Typography>

        <ExplanationView explanation={review.explanation} verdict={review.verdict} score={review.score} />

        <Box sx={{ mt: 3, p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
          <Typography variant="subtitle2">{t('admin.reviews.profileTitle')}</Typography>
          <Typography variant="body2">{t('admin.users.profileSamples', { count: profile.sampleCount })}</Typography>
          <Typography variant="body2">
            {t('admin.users.profileCalibration', { count: profile.calibrationCount, keystrokes: profile.calibrationKeystrokes })}
          </Typography>
          <Typography variant="body2">
            {profile.calibrated ? t('admin.users.profileCalibrated') : t('admin.users.profileNotCalibrated')}
          </Typography>
        </Box>

        <Box sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="h6" component="h2" sx={{ mb: 1 }}>{t('admin.reviews.decisionTitle')}</Typography>

          {review.decision && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {t('admin.reviews.decided', {
                name: review.decidedBy ? review.decidedBy.name : '-',
                date: review.decidedAt ? new Date(review.decidedAt).toLocaleString() : '-',
                decision: t(`admin.reviews.kind.${review.decision}`),
              })}
              {review.retestProblem && ` ${t('admin.reviews.retestTask', { name: review.retestProblem.name })}`}
              {review.note && ` — ${review.note}`}
            </Alert>
          )}

          {history.length > 0 && (
            <Box sx={{ mb: 2.5 }}>
              <Typography variant="subtitle2" component="h3" sx={{ mb: 0.5 }}>{t('admin.reviews.historyTitle')}</Typography>
              <Box component="ol" sx={{ m: 0, pl: 0, listStyle: 'none', borderLeft: 2, borderColor: 'divider' }}>
                {history.map((h) => (
                  <Box component="li" key={h.id} sx={{ pl: 1.5, py: 0.5 }}>
                    <Typography variant="body2">
                      {t('admin.reviews.historyEntry', {
                        date: h.decidedAt ? new Date(h.decidedAt).toLocaleString() : '-',
                        name: h.decidedBy ? h.decidedBy.name : '-',
                        decision: t(`admin.reviews.kind.${h.decision}`),
                      })}
                      {h.retestProblem && ` · ${t('admin.reviews.retestTask', { name: h.retestProblem.name })}`}
                    </Typography>
                    {h.note && (
                      <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{h.note}</Typography>
                    )}
                  </Box>
                ))}
              </Box>
            </Box>
          )}

          {!closed && (
            <Stack spacing={2}>
              <FormControl>
                  <RadioGroup value={decision} onChange={(e) => { setDecision(e.target.value); setFieldError(''); }}>
                    <FormControlLabel value="confirmed_own" control={<Radio />} label={t('admin.reviews.confirmedOwn')} />
                    <FormControlLabel value="retest" control={<Radio />} label={t('admin.reviews.retest')} />
                    <FormControlLabel value="other" control={<Radio />} label={t('admin.reviews.other')} />
                  </RadioGroup>
              </FormControl>

              {decision === 'retest' && (
                <FormControl error={Boolean(fieldError)}>
                  <Autocomplete
                    options={otherProblems}
                    getOptionLabel={(p) => p.name}
                    value={retestProblem}
                    onChange={(e, value) => { setRetestProblem(value); setFieldError(''); }}
                    isOptionEqualToValue={(a, b) => a.id === b.id}
                    renderInput={(params) => <TextField {...params} label={t('admin.reviews.retestProblem')} error={Boolean(fieldError)} />}
                  />
                  <FormHelperText>{fieldError || t('admin.reviews.retestHint', { name: review.problem.name })}</FormHelperText>
                </FormControl>
              )}

              <TextField
                label={t('admin.reviews.note')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                multiline
                minRows={2}
                slotProps={{ htmlInput: { maxLength: 2000 } }}
              />

              <Stack direction="row" spacing={1.5}>
                <Button variant="contained" onClick={submit} disabled={saving || !decision}>{t('admin.reviews.submit')}</Button>
                {review.status === 'retest_pending' && (
                  <Button variant="outlined" onClick={closeRetest} disabled={saving}>{t('admin.reviews.closeRetest')}</Button>
                )}
              </Stack>
            </Stack>
          )}
        </Box>
      </Paper>

      <Snackbar
        open={Boolean(message)}
        autoHideDuration={4000}
        onClose={() => setMessage(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {message ? <Alert onClose={() => setMessage(null)} severity={message.severity} sx={{ width: '100%' }}>{message.text}</Alert> : undefined}
      </Snackbar>
    </AdminLayout>
  );
};

export default AdminReviewDetail;

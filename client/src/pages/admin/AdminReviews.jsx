import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Chip, CircularProgress, Pagination, Paper, Stack, Tab, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tabs, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import { FactCheck } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import api from '../../api';
import AdminLayout from '../../components/AdminLayout';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';

const PAGE_SIZE = 20;
const STATUSES = ['open', 'retest_pending', 'closed'];
const SORTS = ['score', 'date'];
const verdictColor = { uncertain: 'warning', suspicious: 'error' };

const AdminReviews = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [status, setStatus] = useState('open');
  const [sort, setSort] = useState('score');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ total: 0, reviews: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api.get('/admin/reviews', { params: { status, page, sort } })
      .then((res) => { setData(res.data); setError(false); })
      .catch((err) => { console.error('Error loading reviews:', err); setError(true); })
      .finally(() => setLoading(false));
  }, [status, page, sort]);

  useEffect(load, [load]);

  const totalPages = Math.ceil(data.total / PAGE_SIZE);

  return (
    <AdminLayout>
      <PageHeader icon={<FactCheck />} title={t('admin.reviews.title')} subtitle={t('admin.reviews.subtitle')} />

      <Tabs
        value={status}
        onChange={(e, value) => { setStatus(value); setPage(1); }}
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        {STATUSES.map((s) => <Tab key={s} value={s} label={t(`admin.reviews.status.${s}`)} />)}
      </Tabs>

      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary" id="reviews-sort-label">{t('admin.reviews.sortBy')}</Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={sort}
          aria-labelledby="reviews-sort-label"
          onChange={(e, value) => { if (value) { setSort(value); setPage(1); } }}
        >
          {SORTS.map((s) => <ToggleButton key={s} value={s}>{t(`admin.reviews.sort.${s}`)}</ToggleButton>)}
        </ToggleButtonGroup>
      </Stack>

      {loading ? (
        <Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box>
      ) : error ? (
        <EmptyState color="error" icon={<FactCheck />} title={t('admin.loadError')} />
      ) : data.reviews.length === 0 ? (
        <EmptyState icon={<FactCheck />} title={t('admin.reviews.empty')} />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t('admin.reviews.student')}</TableCell>
                <TableCell>{t('admin.reviews.task')}</TableCell>
                <TableCell>{t('admin.reviews.verdict')}</TableCell>
                <TableCell align="right">{t('admin.reviews.score')}</TableCell>
                <TableCell>{t('admin.reviews.date')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.reviews.map((r) => (
                <TableRow
                  key={r.id}
                  hover
                  tabIndex={0}
                  role="link"
                  onClick={() => navigate(`/admin/review/${r.id}`)}
                  onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/admin/review/${r.id}`); }}
                  sx={{ cursor: 'pointer' }}
                >
                  <TableCell>{r.user.name}</TableCell>
                  <TableCell>{r.problem.name}</TableCell>
                  <TableCell>
                    <Stack direction="row" gap={0.5} flexWrap="wrap">
                      <Chip size="small" color={verdictColor[r.verdict] || 'default'} label={t(`explain.verdict.${r.verdict}`)} />
                      {r.status === 'retest_pending' && (
                        <Chip
                          size="small"
                          variant="outlined"
                          color={r.hasRetest ? 'success' : 'default'}
                          label={t(r.hasRetest ? 'admin.reviews.retestDone' : 'admin.reviews.retestWaiting')}
                        />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" component="span">
                      {Number.isFinite(r.score) ? r.score.toFixed(2) : '-'}
                      {Number.isFinite(r.threshold) ? ` / ${r.threshold.toFixed(2)}` : ''}
                    </Typography>
                  </TableCell>
                  <TableCell>{new Date(r.createdAt).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {totalPages > 1 && (
        <Stack alignItems="center" sx={{ mt: 4 }}>
          <Pagination count={totalPages} page={page} onChange={(e, v) => setPage(v)} color="primary" />
        </Stack>
      )}
    </AdminLayout>
  );
};

export default AdminReviews;

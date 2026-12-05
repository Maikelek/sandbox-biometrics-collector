import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Box,
  Typography,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  Button,
  Paper,
  TableContainer,
  CircularProgress,
  Pagination,
  Stack,
  useMediaQuery,
  useTheme,
  Card,
  CardContent,
  Divider,
  TextField,
  Alert,
  LinearProgress,
} from '@mui/material';
import { CheckCircle, AccessTime, School, Category, PlayArrow, Code, SearchOff, ErrorOutline, Lock } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import NavBar from '../components/NavBar';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import { useUser } from "../context/UserContext";
import { Link } from 'react-router-dom';
import api from '../api';

const difficultyColor = {
  Easy: 'success',
  Medium: 'warning',
  Hard: 'error',
};

const lockText = (t, problem) => (problem.locked ? t(`lock.${problem.lockReason || 'noConsent'}`) : null);

const ProblemFlags = ({ problem }) => {
  const { t } = useTranslation();
  return (
    <>
      {problem.isCalibration && (
        <Chip label={t('problems.calibration_tag')} size="small" color="info" variant="outlined" />
      )}
      {problem.collects === false && (
        <Chip label={t('problems.no_collection_tag')} size="small" variant="outlined" />
      )}
    </>
  );
};

const LockReason = ({ problem }) => {
  const { t } = useTranslation();
  if (!problem.locked) return null;
  return (
    <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mt: 0.5 }}>
      <Lock fontSize="inherit" color="action" />
      <Typography variant="caption" color="text.secondary">
        {lockText(t, problem)}
        {problem.lockReason === 'noConsent' && (
          <>
            {' '}
            <Link to="/profile">{t('lock.go_to_profile')}</Link>
          </>
        )}
      </Typography>
    </Stack>
  );
};

const SUPERVISION_REFRESH_MS = 30000;

const useSupervisionStatus = (enabled, onChange) => {
  const [supervised, setSupervised] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastRef = useRef(null);

  const refresh = useCallback(() => {
    if (!enabled) return Promise.resolve();
    return api
      .get('/supervision/me')
      .then((res) => {
        const active = !!res.data?.active;
        if (lastRef.current !== null && lastRef.current !== active) onChangeRef.current();
        lastRef.current = active;
        setSupervised(active);
      })
      .catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const interval = setInterval(refresh, SUPERVISION_REFRESH_MS);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [enabled, refresh]);

  const markJoined = useCallback(() => {
    lastRef.current = true;
    setSupervised(true);
  }, []);

  return { supervised, markJoined };
};

const SupervisionJoin = ({ supervised, retestPending, onJoined }) => {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const join = async (e) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.post('/supervision/join', { code: code.trim() });
      setCode('');
      onJoined();
    } catch (err) {
      const status = err.response?.status;
      if (status === 404) setError('supervision.invalid_code');
      else if (status === 403) setError('supervision.removed');
      else if (status === 429) setError('supervision.rate_limited');
      else setError('supervision.join_error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, mb: 3 }}>
      {retestPending && (
        <Alert severity="info" sx={{ mb: 2 }}>{t('supervision.retest_pending')}</Alert>
      )}
      {supervised ? (
        <Alert severity="success">{t('supervision.active')}</Alert>
      ) : (
        <Box component="form" onSubmit={join} noValidate>
          <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
            {t('supervision.title')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            {t('supervision.hint')}
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }}>
            <TextField
              size="small"
              label={t('supervision.code_label')}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              error={!!error}
              helperText={error ? t(error) : ' '}
              slotProps={{ htmlInput: { autoComplete: 'off', maxLength: 12 } }}
            />
            <Button type="submit" variant="contained" disabled={busy || !code.trim()}>
              {t('supervision.join')}
            </Button>
          </Stack>
        </Box>
      )}
    </Paper>
  );
};

const CalibrationCard = ({ calibration }) => {
  const { t } = useTranslation();
  const { done, required, keystrokes, requiredKeystrokes } = calibration;
  const tasksDone = done >= required;
  const percent = Math.min(100, Math.round((Math.min(keystrokes, requiredKeystrokes) / requiredKeystrokes) * 100));

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, mb: 3 }}>
      <Typography variant="h6" component="h2" gutterBottom>
        {t('calibration.title')}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {t('calibration.description')}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {t('calibration.progress', { done, required })}
        {' · '}
        {t('calibration.keystrokes', { keystrokes, requiredKeystrokes })}
      </Typography>
      <LinearProgress variant="determinate" value={percent} sx={{ mt: 1.5, borderRadius: 1 }} />
      {tasksDone && keystrokes < requiredKeystrokes && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          {t('calibration.more_keystrokes')}
        </Typography>
      )}
    </Paper>
  );
};

const MobileDetailRow = ({ icon, label, children }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.5 }}>
    <Stack direction="row" alignItems="center" spacing={1}>
      {icon}
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
    </Stack>
    <Box>{children}</Box>
  </Box>
);

const MobileProblemList = ({ problems }) => {
  const { t } = useTranslation();
  return (
    <Stack spacing={2}>
      {problems.map((problem) => (
        <Card key={problem.id}>
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
              <Typography variant="h6" component="h2" sx={{ wordBreak: 'break-word' }}>
                {problem.name}
              </Typography>
              <Chip
                label={`#${problem.id}`}
                size="small"
                variant="outlined"
                sx={{ flexShrink: 0 }}
              />
            </Stack>

            <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ mt: 0.5 }}>
              <ProblemFlags problem={problem} />
            </Stack>
            <LockReason problem={problem} />

            <Divider sx={{ my: 1.5 }} />
            
            <MobileDetailRow 
              icon={<School fontSize="small" color="primary" />} 
              label={t('problems.difficulty')}
            >
              <Chip
                label={t(`problems.levels.${(problem.difficulty || '').toLowerCase()}`)}
                color={difficultyColor[problem.difficulty]}
                size="small"
              />
            </MobileDetailRow>

            <MobileDetailRow 
              icon={problem.solved ? <CheckCircle fontSize="small" color="success" /> : <AccessTime fontSize="small" color="action" />} 
              label={t('problems.status')}
            >
              <Chip
                label={problem.solved ? t('problems.status_solved') : t('problems.status_unsolved')}
                color={problem.solved ? 'success' : 'default'}
                variant="outlined"
                size="small"
              />
            </MobileDetailRow>
            
            <Box mt={1}>
                <Typography variant="body2" mb={0.75} display="flex" alignItems="center" color="text.secondary">
                    <Category fontSize="small" color="primary" sx={{ mr: 1 }} /> {t('problems.tags')}
                </Typography>
                <Box>
                    {problem.tags.length > 0 ? (
                        problem.tags.map((tag, index) => (
                            <Chip
                                key={index}
                                label={tag}
                                size="small"
                                sx={{ mr: 0.5, mb: 0.5 }}
                                variant="outlined"
                            />
                        ))
                    ) : (
                        <Typography variant="caption" color="text.secondary">
                            {t('problems.no_tags')}
                        </Typography>
                    )}
                </Box>
            </Box>

            <Button 
              variant="contained" 
              fullWidth 
              size="medium"
              sx={{ mt: 2 }}
              {...(problem.locked
                ? { disabled: true, 'aria-disabled': true }
                : { component: Link, to: `/editor/${problem.id}` })}
              startIcon={<PlayArrow />}
            >
              {t('problems.solve')}
            </Button>
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
};

const DesktopProblemTable = ({ problems }) => {
  const { t } = useTranslation();
  return (
    <TableContainer component={Paper} variant="outlined">
        <Table>
            <TableHead>
                <TableRow>
                    <TableCell sx={{ width: '5%' }}>#</TableCell>
                    <TableCell sx={{ width: '30%' }}>{t('problems.name')}</TableCell>
                    <TableCell sx={{ width: '15%' }}>{t('problems.difficulty')}</TableCell>
                    <TableCell sx={{ width: '35%' }}>{t('problems.tags')}</TableCell>
                    <TableCell sx={{ width: '15%' }}>{t('problems.status')}</TableCell>
                    <TableCell sx={{ width: '10%' }} align="right">{t('problems.actions')}</TableCell>
                </TableRow>
            </TableHead>
            <TableBody>
                {problems.map((problem) => (
                    <TableRow key={problem.id} hover>
                        <TableCell sx={{ color: 'text.secondary' }}>{problem.id}</TableCell>
                        <TableCell>
                           {problem.locked ? (
                             <Typography variant="body2" aria-disabled="true" sx={{ fontWeight: 600, color: 'text.disabled' }}>
                               {problem.name}
                             </Typography>
                           ) : (
                             <Typography 
                              variant="body2" 
                              component={Link} 
                              to={`/editor/${problem.id}`}
                              sx={{
                                  textDecoration: 'none',
                                  fontWeight: 600,
                                  color: 'primary.main',
                                  '&:hover': { textDecoration: 'underline' }
                              }}
                             >
                              {problem.name}
                             </Typography>
                           )}
                           <LockReason problem={problem} />
                        </TableCell>
                        <TableCell>
                            <Chip
                                label={t(`problems.levels.${(problem.difficulty || '').toLowerCase()}`)}
                                color={difficultyColor[problem.difficulty]}
                                size="small"
                            />
                        </TableCell>
                        <TableCell>
                            <Stack direction="row" gap={0.5} flexWrap="wrap">
                                {problem.tags.map((tag, index) => (
                                    <Chip
                                        key={index}
                                        label={tag}
                                        size="small"
                                        variant="outlined"
                                    />
                                ))}
                                <ProblemFlags problem={problem} />
                            </Stack>
                        </TableCell>
                        <TableCell>
                            <Chip
                                label={problem.solved ? t('problems.status_solved') : t('problems.status_unsolved')}
                                color={problem.solved ? 'success' : 'default'}
                                variant="outlined"
                                size="small"
                                icon={problem.solved ? <CheckCircle fontSize="small" /> : <AccessTime fontSize="small" />}
                            />
                        </TableCell>
                        <TableCell align="right">
                            <Button variant="contained" 
                                size="small"
                                {...(problem.locked
                                    ? { disabled: true, 'aria-disabled': true }
                                    : { component: Link, to: `/editor/${problem.id}` })}
                                startIcon={<PlayArrow fontSize="small" />}
                            >
                                {t('problems.solve')}
                            </Button>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    </TableContainer>
  );
};

const Problems = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { user } = useUser();
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [calibration, setCalibration] = useState(null);
  const [retestPending, setRetestPending] = useState(false);
  const limit = 8;
  const userId = user ? user.id : null;

  const fetchProblems = useCallback((currentPage) => {
    if (!userId) {
        setLoading(false);
        return;
    }

    setLoading(true);
    setLoadError(false);
    api
      .get(`/problem`, { params: { page: currentPage } })
      .then((res) => {
        const { problems, done, total, calibration: cal, retestPending: retest } = res.data;
        setCalibration(cal || null);
        setRetestPending(!!retest);

        const enhancedProblems = problems.map((problem) => ({
          ...problem,
          tags: problem.tags ? problem.tags.split(',').map((tag) => tag.trim()).filter(tag => tag.length > 0) : [],
          solved: done.includes(problem.id),
        }));

        setProblems(enhancedProblems);
        setTotalPages(Math.ceil(total / limit));
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error loading problems:', err);
        setLoadError(true);
        setLoading(false);
      });
  }, [userId]);

  useEffect(() => {
    fetchProblems(page);
  }, [fetchProblems, page]);

  const handlePageChange = (event, value) => {
    setPage(value);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  const isStudentWithConsent = !!user && !user.isAdmin && user.consent === 1;
  const showCalibration =
    isStudentWithConsent && calibration &&
    (calibration.done < calibration.required || calibration.keystrokes < calibration.requiredKeystrokes);
  const reloadPage = useCallback(() => fetchProblems(page), [fetchProblems, page]);
  const { supervised, markJoined } = useSupervisionStatus(isStudentWithConsent, reloadPage);
  const onJoined = useCallback(() => {
    markJoined();
    reloadPage();
  }, [markJoined, reloadPage]);

  return (
    <>
      <NavBar />
      <Box 
        sx={{ 
          px: { xs: 2, sm: 4, md: 6 },
          py: { xs: 3, sm: 4, md: 6 },
          maxWidth: 1280,
          mx: 'auto',
        }}
      >
        <PageHeader icon={<Code />} title={t('problems.title')} />

        {loading ? (
          <Box display="flex" justifyContent="center" py={8}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {isStudentWithConsent && (
              <SupervisionJoin supervised={supervised} retestPending={retestPending} onJoined={onJoined} />
            )}
            {showCalibration && <CalibrationCard calibration={calibration} />}
            {problems.length > 0 && (isMobile ? <MobileProblemList problems={problems} /> : <DesktopProblemTable problems={problems} />)}

            {totalPages > 1 && (
                <Stack spacing={2} sx={{ mt: 4 }} alignItems="center">
                    <Pagination
                      count={totalPages}
                      page={page}
                      onChange={handlePageChange}
                      color="primary"
                      showFirstButton 
                      showLastButton
                      size={isMobile ? "small" : "medium"}
                    />
                </Stack>
            )}
            
            {loadError && (
                 <Box mt={problems.length > 0 ? 3 : 0}>
                    <EmptyState icon={<ErrorOutline />} color="error" title={t('problems.load_error')} />
                 </Box>
            )}

            {problems.length === 0 && !loading && !loadError && (
                 <EmptyState icon={<SearchOff />} title={t('problems.no_problems_found')} />
            )}
          </>
        )}
      </Box>
    </>
  );
};

export default Problems;
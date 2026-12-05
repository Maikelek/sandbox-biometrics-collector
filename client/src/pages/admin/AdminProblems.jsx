import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Typography,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  IconButton,
  Paper,
  TableContainer,
  CircularProgress,
  Pagination,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  Button,
  useMediaQuery,
  useTheme,
  Divider,
} from '@mui/material';
import { Edit, Delete, Add, FactCheck, Psychology, SearchOff } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import TestCaseDialog from '../../components/TestCaseDialog';

const difficultyColor = {
  easy: 'success',
  medium: 'warning',
  hard: 'error',
};

const MobileProblemList = ({ problems, handleEdit, handleDelete, handleViewTestCases }) => {
  const { t } = useTranslation();
  return (
    <Stack spacing={2}>
      {problems.map((problem) => (
        <Paper key={problem.id} variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} mb={1}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ wordBreak: 'break-word' }}>
              {problem.name}
            </Typography>
            <Chip
              label={t(`problems.levels.${(problem.difficulty || '').toLowerCase()}`)}
              color={difficultyColor[(problem.difficulty || '').toLowerCase()] || 'default'}
              size="small"
              variant="outlined"
              sx={{ flexShrink: 0 }}
            />
          </Stack>
          
          <Divider sx={{ my: 1.5 }} />

          <Box mb={1}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {t('problems.tags')}
            </Typography>
            {problem.tags.map((tag, index) => (
              <Chip
                key={index}
                label={tag}
                variant="outlined"
                size="small"
                sx={{ mr: 0.5, mb: 0.5 }}
              />
            ))}
          </Box>
          
          <Box display="flex" justifyContent="flex-end" pt={1} sx={{ borderTop: 1, borderColor: 'divider' }}>
            <IconButton
              aria-label={`${t('admin.testCases.title')}: ${problem.name}`}
              color="secondary"
              onClick={() => handleViewTestCases(problem.id)}
            >
              <FactCheck />
            </IconButton>
            <IconButton
              aria-label={`${t('admin.users.edit')}: ${problem.name}`}
              color="primary"
              onClick={() => handleEdit(problem.id)}
            >
              <Edit />
            </IconButton>
            <IconButton
              aria-label={`${t('delete')}: ${problem.name}`}
              color="error"
              onClick={() => handleDelete(problem)}
            >
              <Delete />
            </IconButton>
          </Box>
        </Paper>
      ))}
    </Stack>
  );
};

const DesktopProblemTable = ({ problems, handleEdit, handleDelete, handleViewTestCases }) => {
  const { t } = useTranslation();
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table sx={{ minWidth: 700 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 72 }}>#</TableCell>
            <TableCell>{t('problems.name')}</TableCell>
            <TableCell>{t('problems.difficulty')}</TableCell>
            <TableCell>{t('problems.tags')}</TableCell>
            <TableCell align="right">{t('problems.actions')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {problems.map((problem) => (
            <TableRow key={problem.id} hover>
              <TableCell sx={{ color: 'text.secondary' }}>{problem.id}</TableCell>
              <TableCell>
                <Typography variant="body2" fontWeight={600}>{problem.name}</Typography>
              </TableCell>
              <TableCell>
                <Chip
                  label={t(`problems.levels.${(problem.difficulty || '').toLowerCase()}`)}
                  color={difficultyColor[(problem.difficulty || '').toLowerCase()] || 'default'}
                  size="small"
                />
              </TableCell>
              <TableCell>
                <Stack direction="row" gap={0.5} flexWrap="wrap">
                  {problem.tags.map((tag, index) => (
                    <Chip
                      key={index}
                      label={tag}
                      variant="outlined"
                      size="small"
                    />
                  ))}
                </Stack>
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                <IconButton
                  aria-label={`${t('admin.testCases.title')}: ${problem.name}`}
                  color="secondary"
                  onClick={() => handleViewTestCases(problem.id)}
                >
                  <FactCheck />
                </IconButton>
                <IconButton
                  aria-label={`${t('admin.users.edit')}: ${problem.name}`}
                  color="primary"
                  onClick={() => handleEdit(problem.id)}
                >
                  <Edit />
                </IconButton>
                <IconButton
                  aria-label={`${t('delete')}: ${problem.name}`}
                  color="error"
                  onClick={() => handleDelete(problem)}
                >
                  <Delete />
                </IconButton>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

const AdminProblems = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md')); 

  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedProblem, setSelectedProblem] = useState(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [testCaseDialogOpen, setTestCaseDialogOpen] = useState(false);
  const [selectedProblemId, setSelectedProblemId] = useState(null);
  const limit = 8;

  const fetchProblems = useCallback(() => {
    setLoading(true);
    api
      .get(`/admin/problems?page=${page}`, {
        params: { limit },
      })
      .then((res) => {
        const { problems, total } = res.data;
        const enhanced = problems.map((p) => ({
          ...p,
          tags: p.tags ? p.tags.split(',').map((tag) => tag.trim()) : [],
        }));
        setProblems(enhanced);
        setTotalPages(Math.ceil((total || 0) / limit));
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error fetching problems:', err);
        setErrorMessage('admin.loadError');
        setLoading(false);
      });
  }, [page, limit]);

  useEffect(() => {
    fetchProblems();
  }, [fetchProblems]);

  const handlePageChange = (event, value) => {
    setPage(value);
  };

  const handleEdit = (problemId) => {
    navigate(`/admin/problem/${problemId}`);
  };

  const handleDelete = (problem) => {
    setSelectedProblem(problem);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    api
      .delete(`/admin/problems`, {
        data: { id: selectedProblem.id },
      })
      .then(() => {
        setSnackbarOpen(true);
        setDeleteDialogOpen(false);
        fetchProblems();
      })
      .catch((err) => {
        console.error('Error deleting problem:', err);
        setErrorMessage('admin.deleteError');
        setDeleteDialogOpen(false);
      });
  };

  const handleViewTestCases = (problemId) => {
    setSelectedProblemId(problemId);
    setTestCaseDialogOpen(true);
  };

  return (
    <AdminLayout>
        <PageHeader
          icon={<Psychology />}
          title={t('admin.problems.title')}
          action={
            <Button
              variant="contained"
              color="primary"
              startIcon={<Add />}
              onClick={() => navigate('/admin/problem/add')}
            >
              {t('admin.problems.add')}
            </Button>
          }
        />

        {loading ? (
          <Box display="flex" justifyContent="center" py={8}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {problems.length === 0
              ? <EmptyState icon={<SearchOff />} title={t('problems.no_problems_found')} />
              : isMobile ? <MobileProblemList problems={problems} handleEdit={handleEdit} handleDelete={handleDelete} handleViewTestCases={handleViewTestCases} /> : <DesktopProblemTable problems={problems} handleEdit={handleEdit} handleDelete={handleDelete} handleViewTestCases={handleViewTestCases} />}

            {totalPages > 1 && (
            <Stack spacing={2} sx={{ mt: 4 }} alignItems="center">
              <Pagination
                count={totalPages}
                page={page}
                onChange={handlePageChange}
                color="primary"
                showFirstButton
                showLastButton
                size={isMobile ? 'small' : 'medium'}
              />
            </Stack>
            )}
          </>
        )}

        <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
          <DialogTitle>{t('admin.problems.confirmDeleteTitle')}</DialogTitle>
          <DialogContent>
            <Typography>
              {t('admin.problems.confirmDeleteMessage', {
                name: selectedProblem?.name,
              })}
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteDialogOpen(false)}>{t('cancel')}</Button>
            <Button onClick={confirmDelete} color="error" variant="contained">
              {t('delete')}
            </Button>
          </DialogActions>
        </Dialog>

        <TestCaseDialog
          open={testCaseDialogOpen}
          onClose={() => setTestCaseDialogOpen(false)}
          problemId={selectedProblemId}
        />

        <Snackbar
          open={Boolean(errorMessage)}
          autoHideDuration={6000}
          onClose={() => setErrorMessage('')}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert onClose={() => setErrorMessage('')} severity="error" sx={{ width: '100%' }}>
            {errorMessage && t(errorMessage)}
          </Alert>
        </Snackbar>

        <Snackbar
          open={snackbarOpen}
          autoHideDuration={4000}
          onClose={() => setSnackbarOpen(false)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert
            onClose={() => setSnackbarOpen(false)}
            severity="success"
            sx={{ width: '100%' }}
          >
            {t('admin.problems.deletedSuccess')}
          </Alert>
        </Snackbar>
    </AdminLayout>
  );
};

export default AdminProblems;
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
  Avatar,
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
} from '@mui/material';
import { Edit, Delete, Person, VerifiedUser, People, PersonAdd, PersonSearch } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';

const UserAvatar = ({ name }) => (
  <Avatar sx={{ width: 32, height: 32, fontSize: '0.875rem', bgcolor: 'action.selected', color: 'primary.main' }}>
    {name?.charAt(0).toUpperCase() || 'U'}
  </Avatar>
);

const RoleChip = ({ role }) => {
  const { t } = useTranslation();
  return (
    <Chip
      label={t(`${role}`)}
      icon={role === 'admin' ? <VerifiedUser fontSize="small" /> : <Person fontSize="small" />}
      color={role === 'admin' ? 'secondary' : 'default'}
      variant="outlined"
      size="small"
    />
  );
};

const MobileUserList = ({ users, handleEdit, handleDelete }) => {
  const { t } = useTranslation();
  return (
    <Stack spacing={2}>
      {users.map((user) => (
        <Paper key={user.id} variant="outlined" sx={{ p: 2 }}>
          <Box display="flex" justifyContent="space-between" alignItems="center" gap={1}>
            <Box display="flex" alignItems="center" gap={1.5} minWidth={0}>
              <UserAvatar name={user.name} />
              <Typography variant="subtitle1" fontWeight={600} noWrap>
                {user.name}
              </Typography>
            </Box>
            <RoleChip role={user.role} />
          </Box>
          <Box display="flex" justifyContent="flex-end" mt={1.5} pt={1} sx={{ borderTop: 1, borderColor: 'divider' }}>
            <IconButton
              aria-label={`${t('admin.users.edit')}: ${user.name}`}
              color="primary"
              onClick={() => handleEdit(user.id)}
            >
              <Edit />
            </IconButton>
            <IconButton
              aria-label={`${t('delete')}: ${user.name}`}
              color="error"
              onClick={() => handleDelete(user)}
            >
              <Delete />
            </IconButton>
          </Box>
        </Paper>
      ))}
    </Stack>
  );
};

const DesktopUserTable = ({ users, handleEdit, handleDelete }) => {
  const { t } = useTranslation();
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table sx={{ minWidth: 650 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 72 }}>#</TableCell>
            <TableCell>{t('admin.users.name')}</TableCell>
            <TableCell>{t('role')}</TableCell>
            <TableCell align="right">{t('problems.actions')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id} hover>
              <TableCell sx={{ color: 'text.secondary' }}>{user.id}</TableCell>
              <TableCell>
                <Box display="flex" alignItems="center" gap={1.5}>
                  <UserAvatar name={user.name} />
                  <Typography variant="body2" fontWeight={500}>{user.name}</Typography>
                </Box>
              </TableCell>
              <TableCell>
                <RoleChip role={user.role} />
              </TableCell>
              <TableCell align="right">
                <IconButton
                  aria-label={`${t('admin.users.edit')}: ${user.name}`}
                  color="primary"
                  onClick={() => handleEdit(user.id)}
                >
                  <Edit />
                </IconButton>
                <IconButton
                  aria-label={`${t('delete')}: ${user.name}`}
                  color="error"
                  onClick={() => handleDelete(user)}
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

const AdminUsers = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const limit = 8;

  const fetchUsers = useCallback(() => {
    setLoading(true);
    api
      .get(`/admin/users?page=${page}`, {
        params: { limit },
      })
      .then((res) => {
        const { users, total } = res.data;
        const mappedUsers = users.map((user) => ({
          ...user,
          role: user.isAdmin ? 'admin' : 'user',
        }));
        setUsers(mappedUsers);
        setTotalPages(Math.ceil(total / limit));
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error fetching users:', err);
        setErrorMessage('admin.loadError');
        setLoading(false);
      });
  }, [page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handlePageChange = (event, value) => {
    setPage(value);
  };

  const handleEdit = (userId) => {
    navigate(`/admin/user/${userId}`);
  };

  const handleAddUser = () => {
    navigate('/admin/user/add');
  };

  const handleDelete = (user) => {
    setSelectedUser(user);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    api
      .delete(`/admin/users`, {
        data: { id: selectedUser.id },
      })
      .then(() => {
        setSnackbarOpen(true);
        setDeleteDialogOpen(false);
        fetchUsers();
      })
      .catch((err) => {
        console.error('Error deleting user:', err);
        setErrorMessage('admin.deleteError');
        setDeleteDialogOpen(false);
      });
  };

  return (
    <AdminLayout>
        <PageHeader
          icon={<People />}
          title={t('admin.users.title')}
          action={
            <Button
              variant="contained"
              color="primary"
              startIcon={<PersonAdd />}
              onClick={handleAddUser}
            >
              {t('admin.users.addUser')}
            </Button>
          }
        />

        {loading ? (
          <Box display="flex" justifyContent="center" py={8}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {users.length === 0
              ? <EmptyState icon={<PersonSearch />} title={t('admin.users.empty')} />
              : isMobile ? <MobileUserList users={users} handleEdit={handleEdit} handleDelete={handleDelete} /> : <DesktopUserTable users={users} handleEdit={handleEdit} handleDelete={handleDelete} />}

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

        <Dialog
          open={deleteDialogOpen}
          onClose={() => setDeleteDialogOpen(false)}
        >
          <DialogTitle>{t('admin.users.confirmDeleteTitle')}</DialogTitle>
          <DialogContent>
            <Typography>
              {t('admin.users.confirmDeleteMessage', {
                name: selectedUser?.name,
              })}
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteDialogOpen(false)}>
              {t('cancel')}
            </Button>
            <Button onClick={confirmDelete} color="error" variant="contained">
              {t('delete')}
            </Button>
          </DialogActions>
        </Dialog>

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
            {t('admin.users.deletedSuccess')}
          </Alert>
        </Snackbar>
    </AdminLayout>
  );
};

export default AdminUsers;
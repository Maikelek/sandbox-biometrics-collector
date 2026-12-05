import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Card, CardActionArea, CardContent, Grid, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Dashboard, People, Psychology, ArrowForward, FactCheck } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import AdminLayout from '../../components/AdminLayout';
import PageHeader from '../../components/PageHeader';
import SupervisionPanel from '../../components/SupervisionPanel';
import api from '../../api';

const sections = [
  { path: '/admin/users', icon: <People />, titleKey: 'users', descKey: 'admin.dashboard.usersDesc' },
  { path: '/admin/problems', icon: <Psychology />, titleKey: 'problems', descKey: 'admin.dashboard.problemsDesc' },
  { path: '/admin/reviews', icon: <FactCheck />, titleKey: 'admin.reviews.openCount', descKey: 'admin.reviews.openCountDesc', countKey: true },
];

const AdminDashboard = () => {
  const { t } = useTranslation();
  const [openReviews, setOpenReviews] = useState(null);

  useEffect(() => {
    api.get('/admin/reviews', { params: { status: 'open' } })
      .then((res) => setOpenReviews(res.data.total))
      .catch((err) => console.error('Error loading reviews:', err));
  }, []);

  return (
    <AdminLayout>
      <PageHeader icon={<Dashboard />} title={t('admin.dashboard')} />

      <SupervisionPanel />

      <Grid container spacing={3}>
        {sections.map(({ path, icon, titleKey, descKey, countKey }) => (
          <Grid size={{ xs: 12, sm: 6 }} key={path}>
            <Card sx={{ height: '100%', transition: 'box-shadow 0.2s ease, border-color 0.2s ease', '&:hover': { borderColor: 'primary.main', boxShadow: (theme) => theme.shadows[3] } }}>
              <CardActionArea component={Link} to={path} sx={{ height: '100%' }}>
                <CardContent sx={{ p: 3, display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                  <Box
                    aria-hidden
                    sx={(theme) => ({
                      width: 44,
                      height: 44,
                      flexShrink: 0,
                      borderRadius: '12px',
                      display: 'grid',
                      placeItems: 'center',
                      color: 'primary.main',
                      bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.16 : 0.1),
                    })}
                  >
                    {icon}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="h6" component="h2">{t(titleKey)}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      {countKey ? t(descKey, { count: openReviews ?? '-' }) : t(descKey)}
                    </Typography>
                  </Box>
                  <ArrowForward aria-hidden sx={{ color: 'text.secondary', alignSelf: 'center' }} />
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>
    </AdminLayout>
  );
};

export default AdminDashboard;

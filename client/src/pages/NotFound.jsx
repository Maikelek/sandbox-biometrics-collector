import React from 'react';
import { Box, Typography, Button } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import SearchOffRoundedIcon from '@mui/icons-material/SearchOffRounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';

const NotFound = () => {
  const { t } = useTranslation();

  return (
    <Box
      component="main"
      sx={(theme) => ({
        minHeight: '100vh',
        bgcolor: 'background.default',
        backgroundImage: `radial-gradient(ellipse 60% 50% at 50% 30%, ${alpha(
          theme.palette.primary.main,
          theme.palette.mode === 'dark' ? 0.16 : 0.1
        )}, transparent 70%)`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        px: 3,
        textAlign: 'center',
      })}
    >
      <Box
        aria-hidden
        sx={(theme) => ({
          width: 88,
          height: 88,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          mb: 3,
          color: 'primary.main',
          bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.16 : 0.1),
        })}
      >
        <SearchOffRoundedIcon sx={{ fontSize: 44 }} />
      </Box>

      <Typography
        variant="h1"
        sx={{
          fontSize: { xs: '4rem', md: '5.5rem' },
          lineHeight: 1,
          mb: 2,
          color: 'text.primary',
        }}
      >
        404
      </Typography>

      <Typography variant="h5" component="h2" sx={{ mb: 1.5 }}>
        {t('notfound.title')}
      </Typography>

      <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 460, mb: 4 }}>
        {t('notfound.message')}
      </Typography>

      <Button
        component={Link}
        to="/"
        variant="contained"
        size="large"
        startIcon={<HomeRoundedIcon />}
        sx={{ px: 4 }}
      >
        {t('notfound.backHome')}
      </Button>
    </Box>
  );
};

export default NotFound;

import React from 'react';
import { Box, Container, IconButton, ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Brightness4, Brightness7 } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useThemeContext } from '../context/ThemeContext';
import BrandMark from './BrandMark';

const AuthLayout = ({ children }) => {
  const { t, i18n } = useTranslation();
  const { themeMode, toggleTheme } = useThemeContext();
  const handleLangChange = (_, lang) => lang && i18n.changeLanguage(lang);

  return (
    <Box
      sx={(theme) => ({
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'background.default',
        backgroundImage: `radial-gradient(ellipse 80% 50% at 50% -10%, ${alpha(
          theme.palette.primary.main,
          theme.palette.mode === 'dark' ? 0.18 : 0.12
        )}, transparent 70%)`,
      })}
    >
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          px: { xs: 2, sm: 3 },
          py: 1.5,
          width: '100%',
        }}
      >
        <BrandMark />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ToggleButtonGroup value={i18n.language} exclusive onChange={handleLangChange} size="small" aria-label={t('language')}>
            <ToggleButton value="en" sx={{ px: 1.25, py: 0.5 }}>EN</ToggleButton>
            <ToggleButton value="sk" sx={{ px: 1.25, py: 0.5 }}>SK</ToggleButton>
          </ToggleButtonGroup>
          <Tooltip title={t('toggle_theme')}>
            <IconButton onClick={toggleTheme} color="inherit" aria-label={t('toggle_theme')}>
              {themeMode === 'dark' ? <Brightness7 /> : <Brightness4 />}
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      <Container
        component="main"
        maxWidth="sm"
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          py: { xs: 2, sm: 4 },
          px: 2,
        }}
      >
        {children}
      </Container>
    </Box>
  );
};

export default AuthLayout;

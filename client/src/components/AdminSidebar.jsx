import React, { useState } from 'react';
import {
  AppBar, Drawer, List, ListItemButton, ListItemIcon, ListItemText, IconButton, Toolbar,
  Tooltip, Divider, Box, Menu, MenuItem, Typography, useTheme, useMediaQuery
} from '@mui/material';
import {
  Brightness4, Brightness7, Translate, Dashboard, Logout, People, Psychology, ManageAccounts,
  Menu as MenuIcon, Close, FactCheck
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { useThemeContext } from '../context/ThemeContext';
import { logout } from '../auth';
import BrandMark from './BrandMark';

export const drawerWidth = 240;
const miniDrawerWidth = 72;

const isActivePath = (pathname, path) => {
  if (path === '/admin') return pathname === '/admin';
  if (path === '/admin/users') return pathname.startsWith('/admin/user');
  if (path === '/admin/problems') return pathname.startsWith('/admin/problem');
  if (path === '/admin/reviews') return pathname.startsWith('/admin/review');
  return pathname === path;
};

const AdminSidebar = () => {
  const { t, i18n } = useTranslation();
  const { user, setUser } = useUser();
  const { themeMode, toggleTheme } = useThemeContext();
  const theme = useTheme();
  const { pathname } = useLocation();

  const isSmallScreen = useMediaQuery('(max-width:899px)');

  const [mobileOpen, setMobileOpen] = useState(false);
  const [langAnchor, setLangAnchor] = useState(null);

  const openLangMenu = (e) => setLangAnchor(e.currentTarget);
  const closeLangMenu = () => setLangAnchor(null);

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    closeLangMenu();
  };

  const handleLogout = async () => {
    try {
      if (await logout()) setUser(null);
    } catch (err) {
      console.log(err);
      alert(t('server-error'));
    }
  };

  const menuItems = [
    { icon: <Dashboard />, label: t('admin'), path: '/admin' },
    { icon: <People />, label: t('users'), path: '/admin/users' },
    { icon: <Psychology />, label: t('problems'), path: '/admin/problems' },
    { icon: <FactCheck />, label: t('nav.typingReview'), path: '/admin/reviews' },
    { icon: <ManageAccounts />, label: t('profile'), path: '/profile' }
  ];

  const drawerOpen = isSmallScreen ? mobileOpen : true;
  const currentDrawerWidth = drawerOpen ? drawerWidth : miniDrawerWidth;

  const navItemSx = {
    mx: 1.5,
    my: 0.25,
    px: 1.5,
    minHeight: 44,
    justifyContent: drawerOpen ? 'initial' : 'center',
  };

  const drawerContent = (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: drawerOpen ? 'space-between' : 'center',
          px: 2.5,
          minHeight: 64,
        }}
      >
        <Box display="flex" alignItems="center" gap={1.25}>
          <BrandMark component={Link} to="/admin" />
          {drawerOpen && (
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', mt: 0.25 }}>
              {t('admin.panel')}
            </Typography>
          )}
        </Box>

        {isSmallScreen && drawerOpen && (
          <IconButton onClick={() => setMobileOpen(false)} aria-label={t('close')} edge="end">
            <Close />
          </IconButton>
        )}
      </Box>

      <Divider />

      <List sx={{ py: 1.5 }}>
        {menuItems.map(({ icon, label, path }) => (
          <Tooltip
            key={label}
            title={!drawerOpen ? label : ''}
            placement="right"
          >
            <ListItemButton
              component={Link}
              to={path}
              selected={isActivePath(pathname, path)}
              sx={navItemSx}
            >
              <ListItemIcon>
                {icon}
              </ListItemIcon>
              {drawerOpen && <ListItemText primary={label} slotProps={{ primary: { fontWeight: 500, fontSize: '0.925rem' } }} />}
            </ListItemButton>
          </Tooltip>
        ))}
      </List>

      <Box sx={{ flexGrow: 1 }} />

      <Divider />

      <List sx={{ py: 1 }}>
        <ListItemButton aria-label={t('language')} onClick={openLangMenu} sx={navItemSx}>
          <ListItemIcon><Translate /></ListItemIcon>
          {drawerOpen && (
            <ListItemText
              primary={t('language')}
              secondary={i18n.language === 'sk' ? 'Slovenčina' : 'English'}
              slotProps={{ primary: { fontSize: '0.875rem' }, secondary: { fontSize: '0.75rem' } }}
            />
          )}
        </ListItemButton>
        <Menu
          anchorEl={langAnchor}
          open={Boolean(langAnchor)}
          onClose={closeLangMenu}
          anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
          transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        >
          <MenuItem onClick={() => changeLanguage('en')} selected={i18n.language === 'en'}>English</MenuItem>
          <MenuItem onClick={() => changeLanguage('sk')} selected={i18n.language === 'sk'}>Slovenčina</MenuItem>
        </Menu>

        <ListItemButton aria-label={t('toggle_theme')} onClick={toggleTheme} sx={navItemSx}>
          <ListItemIcon>{themeMode === 'dark' ? <Brightness7 /> : <Brightness4 />}</ListItemIcon>
          {drawerOpen && <ListItemText primary={t('toggle_theme')} slotProps={{ primary: { fontSize: '0.875rem' } }} />}
        </ListItemButton>

        {user && (
          <ListItemButton aria-label={t('logout')} onClick={handleLogout} sx={{ ...navItemSx, color: 'error.main' }}>
            <ListItemIcon sx={{ color: 'inherit' }}><Logout /></ListItemIcon>
            {drawerOpen && <ListItemText primary={t('logout')} slotProps={{ primary: { fontSize: '0.875rem', fontWeight: 500 } }} />}
          </ListItemButton>
        )}
      </List>
    </>
  );

  return (
    <>
      {isSmallScreen && (
        <AppBar position="fixed" sx={{ zIndex: theme.zIndex.drawer - 1 }}>
          <Toolbar sx={{ gap: 1 }}>
            <IconButton
              onClick={() => setMobileOpen(true)}
              edge="start"
              aria-label={t('admin.openSidebar')}
            >
              <MenuIcon />
            </IconButton>
            <BrandMark component={Link} to="/admin" />
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', mt: 0.25 }}>
              {t('admin.panel')}
            </Typography>
          </Toolbar>
        </AppBar>
      )}

      <Drawer
        variant={isSmallScreen ? 'temporary' : 'permanent'}
        open={drawerOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          width: currentDrawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: currentDrawerWidth,
            boxSizing: 'border-box',
            overflowX: 'hidden',
            transition: 'width 0.3s ease',
          }
        }}
      >
        {drawerContent}
      </Drawer>
    </>
  );
};

export default AdminSidebar;

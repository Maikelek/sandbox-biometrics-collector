import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AppBar, Box, Toolbar, IconButton, Menu, MenuItem, Container, Tooltip, Avatar,
  ListItemIcon, Divider
} from '@mui/material';
import {
  Brightness4, Brightness7, Translate, Person, AdminPanelSettings, Code, Logout
} from '@mui/icons-material';
import BrandMark from './BrandMark';
import { useTranslation } from 'react-i18next';
import { useUser } from "../context/UserContext";
import { logout } from '../auth';
import { useThemeContext } from '../context/ThemeContext';

const NavBar = () => {
  const { t, i18n } = useTranslation();
  const { user, setUser } = useUser();
  const { themeMode, toggleTheme } = useThemeContext();
  const [langAnchor, setLangAnchor] = useState(null);
  const openLangMenu = (event) => setLangAnchor(event.currentTarget);
  const closeLangMenu = () => setLangAnchor(null);
  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    closeLangMenu();
  };

  const [userAnchor, setUserAnchor] = useState(null);
  const openUserMenu = (event) => setUserAnchor(event.currentTarget);
  const closeUserMenu = () => setUserAnchor(null);

  const handleLogout  = async e => {   
    e.preventDefault();
    try {
      if (await logout()) setUser(null);
    } catch (error) {
      console.log(error);
      alert(t('server-error'));
    }
  };

  return (

    <AppBar position="static">
      <Container maxWidth="xl">
        <Toolbar disableGutters sx={{ justifyContent: 'space-between' }}>

          <BrandMark component={Link} to="/" />

          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 } }}>
            <Tooltip title={t('language')}>
              <IconButton aria-label={t('language')} onClick={openLangMenu} color="inherit">
                <Translate />
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={langAnchor}
              open={Boolean(langAnchor)}
              onClose={closeLangMenu}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <MenuItem onClick={() => changeLanguage('en')} selected={i18n.language === 'en'}>English</MenuItem>
              <MenuItem onClick={() => changeLanguage('sk')} selected={i18n.language === 'sk'}>Slovenčina</MenuItem>
            </Menu>

            <Tooltip title={t('toggle_theme')}>
              <IconButton aria-label={t('toggle_theme')} onClick={toggleTheme} color="inherit">
                {themeMode === 'dark' ? <Brightness7 /> : <Brightness4 />}
              </IconButton>
            </Tooltip>

            <Tooltip title={t('open_settings')}>
              <IconButton onClick={openUserMenu} sx={{ p: 0.25, ml: 0.5 }} aria-label={t('open_settings')}>
                <Avatar
                  alt={user?.name || t('user')}
                  sx={{ width: 36, height: 36, fontSize: '0.95rem', bgcolor: 'primary.main', color: 'primary.contrastText' }}
                >
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </Avatar>
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={userAnchor}
              open={Boolean(userAnchor)}
              onClose={closeUserMenu}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{ paper: { sx: { minWidth: 220 } } }}
            >
              <MenuItem component={Link} to="/profile" onClick={closeUserMenu}>
                <ListItemIcon><Person fontSize="small" /></ListItemIcon>
                {t('profile')}
              </MenuItem>
              
              {user?.isAdmin === 1 && <MenuItem component={Link} to="/admin" onClick={closeUserMenu}>
                <ListItemIcon><AdminPanelSettings fontSize="small" /></ListItemIcon>
                {t('admin')}
              </MenuItem> }

              <MenuItem component={Link} to="/problems" onClick={closeUserMenu}>
                <ListItemIcon><Code fontSize="small" /></ListItemIcon>
                {t('problems')}
              </MenuItem>

              <Divider />
              <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
                <ListItemIcon sx={{ color: 'inherit' }}><Logout fontSize="small" /></ListItemIcon>
                {t('logout')}
              </MenuItem>
            </Menu>
          </Box>
        </Toolbar>
      </Container>
    </AppBar>
  );
};

export default NavBar;

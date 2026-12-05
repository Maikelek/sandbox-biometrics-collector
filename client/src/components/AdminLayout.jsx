import React from 'react';
import { Box } from '@mui/material';
import AdminSidebar, { drawerWidth } from './AdminSidebar';

const AdminLayout = ({ children, maxWidth = 1200, sx }) => (
  <>
    <AdminSidebar />
    <Box
      component="main"
      sx={{
        ml: { xs: 0, md: `${drawerWidth}px` },
        minHeight: '100vh',
        bgcolor: 'background.default',
        px: { xs: 2, sm: 3, md: 4 },
        pt: { xs: '80px', sm: '88px', md: 4 },
        pb: { xs: 4, md: 6 },
      }}
    >
      <Box sx={{ maxWidth, mx: 'auto', width: '100%', ...sx }}>{children}</Box>
    </Box>
  </>
);

export default AdminLayout;

import React from 'react';
import { Box, CircularProgress } from '@mui/material';

const Loading = () => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100vh',
      width: '100%',
      bgcolor: 'background.default',
    }}
  >
    <CircularProgress size={44} thickness={4} />
  </Box>
);

export default Loading;

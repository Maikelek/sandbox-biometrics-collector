import React from 'react';
import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

const EmptyState = ({ icon, title, description, action, color = 'primary' }) => (
  <Box
    sx={{
      textAlign: 'center',
      py: { xs: 6, md: 8 },
      px: 3,
      border: 1,
      borderStyle: 'dashed',
      borderColor: 'divider',
      borderRadius: '16px',
      bgcolor: 'background.paper',
    }}
  >
    {icon && (
      <Box
        aria-hidden
        sx={(theme) => ({
          width: 56,
          height: 56,
          mx: 'auto',
          mb: 2,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          color: `${color}.main`,
          bgcolor: alpha(theme.palette[color].main, theme.palette.mode === 'dark' ? 0.16 : 0.1),
          '& svg': { fontSize: 28 },
        })}
      >
        {icon}
      </Box>
    )}
    <Typography variant="subtitle1" fontWeight={600} color={color === 'error' ? 'error' : 'text.primary'}>
      {title}
    </Typography>
    {description && (
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 420, mx: 'auto' }}>
        {description}
      </Typography>
    )}
    {action && <Box sx={{ mt: 3 }}>{action}</Box>}
  </Box>
);

export default EmptyState;

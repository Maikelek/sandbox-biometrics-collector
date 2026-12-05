import React from 'react';
import { Box, Typography } from '@mui/material';
import { Fingerprint } from '@mui/icons-material';

const BrandMark = ({ showText = true, size = 32, sx, ...rest }) => (
  <Box
    sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25, color: 'text.primary', textDecoration: 'none', ...sx }}
    {...rest}
  >
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        borderRadius: '9px',
        display: 'grid',
        placeItems: 'center',
        color: 'primary.contrastText',
        bgcolor: 'primary.main',
        flexShrink: 0,
        '& svg': { fontSize: size * 0.65 },
      }}
    >
      <Fingerprint />
    </Box>
    {showText && (
      <Typography component="span" variant="h6" sx={{ fontWeight: 750, letterSpacing: '-0.01em' }}>
        SBC
      </Typography>
    )}
  </Box>
);

export default BrandMark;

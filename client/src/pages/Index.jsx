import React from 'react';
import { Link } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  Container,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import CodeIcon from '@mui/icons-material/Code';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import NavBar from '../components/NavBar';

const featureIcons = {
  1: <FingerprintIcon />,
  2: <CodeIcon />,
  3: <AdminPanelSettingsIcon />,
};

const sectionTitleSx = { fontSize: { xs: '1.5rem', md: '1.875rem' }, textAlign: 'center' };

const Index = () => {
  const { t } = useTranslation();

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <NavBar />

      <Box
        component="section"
        sx={(theme) => ({
          minHeight: { xs: '52vh', md: '56vh' },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          textAlign: 'center',
          px: 3,
          py: { xs: 8, md: 10 },
          backgroundImage: `radial-gradient(ellipse 70% 60% at 50% 0%, ${alpha(
            theme.palette.primary.main,
            theme.palette.mode === 'dark' ? 0.2 : 0.12
          )}, transparent 70%)`,
        })}
      >
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontSize: { xs: '2.125rem', sm: '2.75rem', md: '3.25rem' }, fontWeight: 800, mb: 2, maxWidth: 800 }}
        >
          {t('index.title')}
        </Typography>
        <Typography
          variant="h6"
          component="p"
          color="text.secondary"
          sx={{ mb: 4, maxWidth: 600, fontWeight: 400, lineHeight: 1.6, fontSize: { xs: '1rem', sm: '1.125rem' } }}
        >
          {t('index.subtitle')}
        </Typography>
        <Button
          variant="contained"
          size="large"
          component={Link}
          to="/problems"
          startIcon={<RocketLaunchIcon />}
          sx={{ px: 4.5, py: 1.5 }}
        >
          {t('index.button')}
        </Button>
      </Box>

      <Container component="section" maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Typography variant="h4" component="h2" sx={sectionTitleSx}>
          {t('index.featuresTitle')}
        </Typography>

        <Grid container spacing={3} justifyContent="center" sx={{ mt: { xs: 3, md: 4 } }}>
          {[1, 2, 3].map((index) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={index}>
              <Card
                sx={{
                  height: '100%',
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                  '&:hover': { transform: 'translateY(-2px)', boxShadow: (theme) => theme.shadows[4] },
                }}
              >
                <CardContent sx={{ p: 3 }}>
                  <Box
                    aria-hidden
                    sx={(theme) => ({
                      width: 44,
                      height: 44,
                      borderRadius: '12px',
                      display: 'grid',
                      placeItems: 'center',
                      mb: 2,
                      color: 'primary.main',
                      bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.16 : 0.1),
                    })}
                  >
                    {featureIcons[index]}
                  </Box>
                  <Typography variant="h6" component="h3" gutterBottom>
                    {t(`index.feature${index}Title`)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t(`index.feature${index}Desc`)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>

      <Box component="section" sx={{ py: { xs: 6, md: 8 }, px: 2, bgcolor: 'background.paper', borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="h4" component="h2" sx={sectionTitleSx}>
          {t('index.infoSectionTitle')}
        </Typography>

        <Box maxWidth="md" mx="auto" mt={{ xs: 3, md: 4 }}>
          {[1, 2, 3].map((i) => (
            <Accordion key={i}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography sx={{ fontWeight: 600 }}>
                  {t(`index.info${i}Title`)}
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2">
                  {t(`index.info${i}Desc`)}
                </Typography>
              </AccordionDetails>
            </Accordion>
          ))}
        </Box>
      </Box>

      <Box
        component="footer"
        sx={{ py: 4, mt: 'auto', textAlign: 'center', color: 'text.secondary' }}
      >
        <Typography variant="body2">
          © {new Date().getFullYear()} {t('index.rights')}
        </Typography>
      </Box>
    </Box>
  );
};

export default Index;

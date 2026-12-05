import React, { useState } from 'react';
import {
    Button,
    Alert,
    Box,
    Card,
    Typography,
    Divider,
    Avatar,
    Chip,
    Stack,
    Container,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import { Verified, Cancel, Email, AdminPanelSettings, Person, Fingerprint, VerifiedUser } from '@mui/icons-material';
import NavBar from '../components/NavBar';
import { useUser } from "../context/UserContext";
import api from '../api';

const ProfileRow = ({ icon, label, children }) => (
    <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={{ xs: 1, sm: 2 }}
        sx={{ py: 2 }}
    >
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ color: 'text.secondary' }}>
            {icon}
            <Typography variant="body2" fontWeight={500} color="text.secondary">{label}</Typography>
        </Stack>
        <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            {children}
        </Stack>
    </Stack>
);

const Profile = () => {
    const { t } = useTranslation();
    const { user, setUser } = useUser();
    const [savingConsent, setSavingConsent] = useState(false);
    const [consentError, setConsentError] = useState('');

    const handleConsentChange = async () => {
        const nextConsent = !user.consent;
        if (!nextConsent && !window.confirm(t('consent-withdraw-confirm'))) return;

        setSavingConsent(true);
        setConsentError('');
        try {
            const res = await api.put('/auth/consent', { consent: nextConsent });
            setUser(res.data.user);
        } catch (err) {
            console.error('Error updating consent:', err);
            setConsentError(t('server-error'));
        } finally {
            setSavingConsent(false);
        }
    };

    if (!user) {
        return (
            <Box sx={{ p: 4, textAlign: 'center', mt: 10 }}>
                <Typography variant="h5" color="error">{t('user-not-found')}</Typography>
            </Box>
        );
    }

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                minHeight: '100vh',
                backgroundColor: 'background.default',
            }}
        >
            <NavBar />

            <Container
                component="main"
                maxWidth="md"
                sx={{
                    flexGrow: 1,
                    display: 'flex',
                    alignItems: { xs: 'flex-start', md: 'center' },
                    justifyContent: 'center',
                    py: { xs: 3, md: 8 },
                }}
            >
                <Card sx={{ width: '100%', overflow: 'hidden' }}>
                    <Box
                        sx={(theme) => ({
                            px: { xs: 3, md: 5 },
                            pt: { xs: 4, md: 5 },
                            pb: { xs: 3, md: 4 },
                            backgroundImage: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.14 : 0.08)}, transparent)`,
                        })}
                    >
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={{ xs: 2, sm: 3 }}
                            alignItems="center"
                            textAlign={{ xs: 'center', sm: 'left' }}
                        >
                            <Avatar
                                sx={(theme) => ({
                                    width: { xs: 88, md: 104 },
                                    height: { xs: 88, md: 104 },
                                    fontSize: { xs: 36, md: 42 },
                                    bgcolor: 'primary.main',
                                    color: 'primary.contrastText',
                                    boxShadow: `0 0 0 4px ${theme.palette.background.paper}, 0 0 0 6px ${alpha(theme.palette.primary.main, 0.3)}`,
                                })}
                            >
                                {user?.name?.charAt(0).toUpperCase() || 'U'}
                            </Avatar>

                            <Box sx={{ minWidth: 0 }}>
                                <Typography variant="h4" component="h1" sx={{ wordBreak: 'break-word', fontSize: { xs: '1.625rem', md: '2rem' } }}>
                                    {user?.name}
                                </Typography>
                                <Typography
                                    variant="body1"
                                    color="text.secondary"
                                    sx={{ mt: 0.5, display: 'flex', alignItems: 'center', justifyContent: { xs: 'center', sm: 'flex-start' }, gap: 1, wordBreak: 'break-all' }}
                                >
                                    <Email sx={{ fontSize: 18 }} /> {user?.email}
                                </Typography>
                            </Box>
                        </Stack>
                    </Box>

                    <Divider />

                    <Stack divider={<Divider flexItem />} sx={{ px: { xs: 3, md: 5 }, py: 1 }}>
                        <ProfileRow icon={<Person fontSize="small" />} label={t('role')}>
                            <Chip
                                label={user.isAdmin === 1 ? t('admin') : t('user')}
                                icon={<AdminPanelSettings fontSize="small" />}
                                color={user.isAdmin === 1 ? 'info' : 'default'}
                                variant="outlined"
                                size="small"
                            />
                        </ProfileRow>

                        <Box>
                            <ProfileRow icon={<Fingerprint fontSize="small" />} label={t('biometric-consent')}>
                                <Chip
                                    icon={user.consent ? <Verified /> : <Cancel />}
                                    label={user.consent ? t('yes') : t('no')}
                                    color={user.consent ? 'success' : 'error'}
                                    variant="outlined"
                                    size="small"
                                />
                                <Button
                                    size="small"
                                    variant={user.consent ? 'text' : 'contained'}
                                    color={user.consent ? 'error' : 'primary'}
                                    onClick={handleConsentChange}
                                    disabled={savingConsent}
                                >
                                    {user.consent ? t('consent-withdraw') : t('consent-give')}
                                </Button>
                            </ProfileRow>

                            {consentError && (
                                <Alert severity="error" sx={{ mb: 2 }} onClose={() => setConsentError('')}>{consentError}</Alert>
                            )}
                        </Box>

                        <ProfileRow icon={<VerifiedUser fontSize="small" />} label={t('account-status')}>
                            <Chip
                                label={user.isValid ? t('valid') : t('invalid')}
                                color={user.isValid ? 'success' : 'error'}
                                variant="outlined"
                                size="small"
                            />
                        </ProfileRow>
                    </Stack>
                </Card>
            </Container>
        </Box>
    );
};

export default Profile;

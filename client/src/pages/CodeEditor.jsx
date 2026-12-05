import React, { useState, useEffect, useRef, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import { useParams, Link } from 'react-router-dom';
import { useUser } from "../context/UserContext";
import {
    Box,
    Typography,
    Paper,
    Divider,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    useTheme,
    Button,
    Stack,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Tabs,
    Tab,
    useMediaQuery,
    CircularProgress,
    Chip,
    Alert,
    Tooltip,
} from '@mui/material';
import { styled } from '@mui/system';
import { useTranslation } from 'react-i18next';
import NavBar from '../components/NavBar';
import EmptyState from '../components/EmptyState';
import api from '../api';
import useKeystrokeCapture from '../hooks/useKeystrokeCapture';
import { PlayArrow, Description, Code, Terminal, CheckCircle, Cancel, FiberManualRecord, RestartAlt, Lightbulb, ErrorOutline, Lock } from '@mui/icons-material';
import { monoFontFamily } from '../theme';

const MainContainer = styled('div')(({ theme }) => ({
    display: 'flex',
    height: 'calc(100vh - 64px)',
    width: '100%',
    backgroundColor: theme.palette.background.default,
    [theme.breakpoints.down('sm')]: {
        flexDirection: 'column',
        height: 'calc(100vh - 56px)',
    },
}));

const LeftPane = styled(Paper)(({ theme }) => ({
    width: '35%',
    minWidth: '300px',
    maxWidth: 560,
    padding: theme.spacing(3, 3.5),
    overflowY: 'auto',
    borderRadius: 0,
    boxShadow: 'none',
    borderRight: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.paper,
    [theme.breakpoints.down('sm')]: {
        width: '100%',
        minWidth: 'auto',
        maxWidth: 'none',
        borderRight: 0,
        flex: 1,
        padding: theme.spacing(2.5, 2),
    },
}));

const RightPane = styled('div')(({ theme }) => ({
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    padding: theme.spacing(2.5, 3, 3),
    gap: theme.spacing(2),
    backgroundColor: theme.palette.background.default,
    [theme.breakpoints.down('sm')]: {
        padding: theme.spacing(1.5),
        gap: theme.spacing(1.5),
    },
}));

const languageMap = {
    python: 'Python',
    java: 'Java',
    c: 'C',
};

const fileExtension = { python: 'py', java: 'java', c: 'c' };

const RUNNABLE_LANGUAGES = ['python'];

const getStarterCode = (language, problem) => {
    switch (language) {
        case 'python':
            return problem?.starter_code_py || `# ${problem?.name}`;
        case 'java':
            return problem?.starter_code_java || `// ${problem?.name}`;
        case 'c':
            return problem?.starter_code_c || `// ${problem?.name}`;
        default:
            return '';
    }
};

const storageKey = (userId, problemId, language) => `sbc:code:${userId}:${problemId}:${language}`;

const readSavedCode = (key) => {
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
};

const formatValue = (value) => (typeof value === 'string' ? value : JSON.stringify(value));

const monoSx = { whiteSpace: 'pre-wrap', fontFamily: monoFontFamily, fontSize: '0.8125rem', wordBreak: 'break-word' };

const ResultLine = ({ label, children, secondary }) => (
    <Typography variant="body2" component="div" color={secondary ? 'text.secondary' : 'text.primary'} sx={{ ...monoSx, mt: 0.5 }}>
        <Box component="span" sx={{ fontFamily: 'inherit', color: 'text.secondary', fontWeight: 600 }}>{label}:</Box> {children}
    </Typography>
);

const FormattedOutput = ({ results, status, hint, isRunning, t }) => {
    const theme = useTheme();

    if (isRunning) {
        return (
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 1 }}>
                <CircularProgress size={18} />
                <Typography color="text.secondary">{t('editor.running')}...</Typography>
            </Stack>
        );
    }

    if (results && results.length > 0) {
        const allPassed = results.every((r) => r.passed);
        return (
            <Box>
                <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    sx={{ mb: 2, color: allPassed ? 'success.main' : 'error.main' }}
                >
                    {allPassed ? <CheckCircle /> : <ErrorOutline />}
                    <Typography variant="h6" component="p" color="inherit">
                        {status}
                    </Typography>
                </Stack>
                {hint && (
                    <Alert severity="info" sx={{ mb: 2 }}>{hint}</Alert>
                )}
                {results.map((r, idx) => (
                    <Paper
                        key={idx}
                        variant="outlined"
                        sx={{
                            p: 2,
                            mb: 1.5,
                            borderLeft: `4px solid ${r.passed ? theme.palette.success.main : theme.palette.error.main}`,
                            backgroundColor: 'background.subtle',
                        }}
                    >
                        <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" mb={1}>
                            <Typography variant="subtitle2">
                                {t('editor.testCase')} #{idx + 1}
                            </Typography>
                            <Chip
                                label={r.passed ? t('editor.passed') : t('editor.failed')}
                                icon={r.passed ? <CheckCircle fontSize="small" /> : <Cancel fontSize="small" />}
                                color={r.passed ? 'success' : 'error'}
                                variant="outlined"
                                size="small"
                            />
                        </Stack>
                        <ResultLine label={t('editor.input')}>{formatValue(r.input)}</ResultLine>
                        <ResultLine label={t('editor.expected')}>{r.expected}</ResultLine>
                        <ResultLine label={t('editor.output')}>{r.output}</ResultLine>
                        {r.stdout && (
                            <ResultLine label={t('editor.printed')} secondary>{r.stdout}</ResultLine>
                        )}
                    </Paper>
                ))}
            </Box>
        );
    }

    return (
        <Typography color="text.secondary" sx={{ ...monoSx, fontSize: '0.875rem' }}>
            {status}
        </Typography>
    );
};

const CodeEditor = () => {
    const { user } = useUser();
    const { t, i18n } = useTranslation();
    const { id: problemId } = useParams();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const editorRef = useRef(null);
    const saveTimersRef = useRef({});
    const runAbortRef = useRef(null);

    const [problem, setProblem] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [lockReason, setLockReason] = useState(null);
    const [language, setLanguage] = useState('python');
    const [status, setStatus] = useState(null);
    const [testResults, setTestResults] = useState(null);
    const [isRunning, setIsRunning] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [tabValue, setTabValue] = useState(0);

    const recording = user?.consent === 1;
    const { attach: attachKeystrokes, flush: flushKeystrokes } = useKeystrokeCapture({
        enabled: recording,
        problemId,
        language,
    });

    useEffect(() => {
        const controller = new AbortController();
        setLoadError(false);
        setLockReason(null);

        api
            .get(`/problem/info/${problemId}`, {
                params: { lang: i18n.language },
                signal: controller.signal,
            })
            .then((res) => setProblem(res.data))
            .catch((err) => {
                if (controller.signal.aborted) return;
                console.error('Error loading problem:', err);
                if (err.response?.status === 403 && err.response.data?.lockReason) {
                    setLockReason(err.response.data.lockReason);
                }
                setLoadError(true);
            });

        return () => controller.abort();
    }, [problemId, i18n.language]);

    useEffect(() => {
        setProblem(null);
        setTestResults(null);
        setStatus(null);
        setTabValue(0);
        runAbortRef.current?.abort();
        setIsRunning(false);
    }, [problemId]);

    useEffect(() => () => {
        Object.values(saveTimersRef.current).forEach(clearTimeout);
        runAbortRef.current?.abort();
    }, []);

    const handleEditorDidMount = useCallback((editor) => {
        editorRef.current = editor;
        attachKeystrokes(editor);
    }, [attachKeystrokes]);

    const handleEditorChange = useCallback((value) => {
        if (!user) return;
        const key = storageKey(user.id, problemId, language);
        clearTimeout(saveTimersRef.current[key]);
        saveTimersRef.current[key] = setTimeout(() => {
            delete saveTimersRef.current[key];
            try {
                window.localStorage.setItem(key, value ?? '');
            } catch {
            }
        }, 500);
    }, [user, problemId, language]);

    const handleLanguageChange = (event) => {
        flushKeystrokes();
        setLanguage(event.target.value);
    };

    const handleResetCode = () => {
        if (!editorRef.current || !problem) return;
        if (!window.confirm(t('editor.resetConfirm'))) return;
        const model = editorRef.current.getModel();
        editorRef.current.executeEdits('reset', [{ range: model.getFullModelRange(), text: getStarterCode(language, problem) }]);
        editorRef.current.focus();
    };

    const handleRunCode = async () => {
        const code = editorRef.current?.getValue();
        if (!problem || isRunning) return;

        if (!code || !code.trim()) {
            setTestResults(null);
            setStatus({ key: 'editor.emptyCode' });
            if (isMobile) setTabValue(2); else setDialogOpen(true);
            return;
        }

        flushKeystrokes();

        const controller = new AbortController();
        runAbortRef.current = controller;

        setIsRunning(true);
        setTestResults(null);
        setStatus(null);
        if (isMobile) setTabValue(2); else setDialogOpen(true);

        try {
            const response = await api.post(
                '/code',
                { code, language, problemId: Number(problemId) },
                { signal: controller.signal }
            );

            const results = response.data.results || [];
            setTestResults(results.length > 0 ? results : null);
            if (results.length === 0) {
                setStatus({ key: 'editor.noOutput' });
            } else {
                setStatus({
                    key: response.data.passedAll ? 'editor.allTestsPassed' : 'editor.someTestsFailed',
                    hint: response.data.passedAll && response.data.calibrationPending ? 'editor.calibrationPending' : null,
                });
            }
        } catch (err) {
            if (controller.signal.aborted) return;
            console.error('Error running code:', err);
            setTestResults(null);
            const httpStatus = err.response?.status;
            if (httpStatus === 403 && err.response?.data?.lockReason) {
                setStatus({ key: `lock.${err.response.data.lockReason}` });
            } else if (httpStatus === 429 || httpStatus === 503) {
                setStatus({ key: 'editor.runnerBusy' });
            } else {
                setStatus({ key: 'editor.runError', params: { error: err.response?.data?.error || t('server-error') } });
            }
        } finally {
            if (!controller.signal.aborted) setIsRunning(false);
        }
    };

    if (loadError || !problem) {
        return (
            <>
                <NavBar />
                <Box sx={{ p: { xs: 2, sm: 4 }, mt: { xs: 4, sm: 8 }, maxWidth: 560, mx: 'auto', textAlign: 'center' }}>
                    {lockReason ? (
                        <EmptyState
                            icon={<Lock />}
                            title={t(`lock.${lockReason}`)}
                            action={<Button component={Link} to="/problems" variant="contained">{t('lock.back_to_problems')}</Button>}
                        />
                    ) : loadError ? (
                        <EmptyState icon={<ErrorOutline />} color="error" title={t('editor.failedToLoadProblem')} />
                    ) : (
                        <CircularProgress />
                    )}
                </Box>
            </>
        );
    }

    const canRun = RUNNABLE_LANGUAGES.includes(language);
    const modelPath = `user-${user?.id}/problem-${problemId}/solution.${fileExtension[language]}`;
    const savedCode = user ? readSavedCode(storageKey(user.id, problemId, language)) : null;
    const outputStatus = status
        ? t(status.key, status.params)
        : t('editor.runCodeToSeeOutput');
    const outputHint = status && status.hint ? t(status.hint) : null;

    const panelProps = (tab) => (isMobile
        ? { role: 'tabpanel', id: `editor-panel-${tab}`, 'aria-labelledby': `editor-tab-${tab}` }
        : {});

    const show = (tab, display = 'flex') => (isMobile && tabValue !== tab ? 'none' : display);

    return (
        <>
            <NavBar />
            <MainContainer>
                {isMobile && (
                    <Paper elevation={0} square sx={{ position: 'sticky', top: 0, zIndex: 100, borderBottom: `1px solid ${theme.palette.divider}` }}>
                        <Tabs
                            value={tabValue}
                            onChange={(_, value) => setTabValue(value)}
                            variant="fullWidth"
                            aria-label={t('editor.sections')}
                        >
                            <Tab icon={<Code />} label={t('editor.code')} id="editor-tab-0" aria-controls="editor-panel-0" />
                            <Tab icon={<Description />} label={t('editor.task')} id="editor-tab-1" aria-controls="editor-panel-1" />
                            <Tab icon={<Terminal />} label={t('editor.output')} id="editor-tab-2" aria-controls="editor-panel-2" />
                        </Tabs>
                    </Paper>
                )}

                <LeftPane elevation={0} sx={{ display: show(1, 'block'), order: isMobile ? 2 : 0 }} {...panelProps(1)}>
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: 'primary.main', mb: 0.5 }}>
                        <Description sx={{ fontSize: 18 }} />
                        <Typography variant="overline" component="p" sx={{ lineHeight: 1.5 }}>
                            {t('editor.task')}
                        </Typography>
                    </Stack>
                    <Typography variant="h5" component="h1" sx={{ mb: 2, wordBreak: 'break-word' }}>
                        {problem.name}
                    </Typography>
                    <Typography variant="body1" paragraph sx={{ whiteSpace: 'pre-wrap' }}>
                        {problem.description}
                    </Typography>
                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: 'auto 1fr',
                            columnGap: 1.5,
                            rowGap: 0.75,
                            p: 1.5,
                            mb: 2,
                            borderRadius: '10px',
                            bgcolor: 'background.subtle',
                        }}
                    >
                        <Typography variant="body2" fontWeight={600} color="text.secondary">{t('editor.input')}:</Typography>
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{problem.input}</Typography>
                        <Typography variant="body2" fontWeight={600} color="text.secondary">{t('editor.output')}:</Typography>
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{problem.output}</Typography>
                    </Box>
                    <Divider sx={{ my: 2.5 }} />
                    <Stack direction="row" spacing={1} alignItems="center" mb={1.5}>
                        <Lightbulb fontSize="small" sx={{ color: 'warning.main' }} />
                        <Typography variant="subtitle2" component="h2">{t('editor.examples')}</Typography>
                    </Stack>
                    {(problem.examples || []).map((ex, index) => (
                        <Paper key={index} variant="outlined" sx={{ p: 1.5, mb: 1.5, backgroundColor: 'background.subtle' }}>
                            <Typography variant="body2" sx={monoSx}>
                                {`${t('editor.input')}: ${ex.input}\n${t('editor.output')}: ${ex.output}`}
                            </Typography>
                        </Paper>
                    ))}
                </LeftPane>

                <RightPane sx={{ display: show(0), order: 1 }} {...panelProps(0)}>
                    <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <FormControl size="small" variant="outlined">
                            <InputLabel id="language-select-label">{t('editor.language')}</InputLabel>
                            <Select
                                labelId="language-select-label"
                                value={language}
                                label={t('editor.language')}
                                onChange={handleLanguageChange}
                                sx={{ minWidth: 150 }}
                            >
                                {Object.entries(languageMap).map(([key, label]) => (
                                    <MenuItem key={key} value={key}>
                                        {label}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <Tooltip title={t('editor.resetCode')}>
                            <span>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    onClick={handleResetCode}
                                    aria-label={t('editor.resetCode')}
                                    sx={{ minWidth: 0, px: 1, height: 40 }}
                                >
                                    <RestartAlt fontSize="small" />
                                </Button>
                            </span>
                        </Tooltip>

                        {recording && (
                            <Tooltip title={t('editor.recordingHint')}>
                                <Chip
                                    icon={<FiberManualRecord fontSize="small" />}
                                    label={t('editor.recording')}
                                    color="error"
                                    variant="outlined"
                                    size="small"
                                />
                            </Tooltip>
                        )}
                        </Stack>

                        <Button
                            variant="contained"
                            color="success"
                            onClick={handleRunCode}
                            disabled={isRunning || !canRun}
                            startIcon={isRunning ? <CircularProgress size={20} color="inherit" /> : <PlayArrow />}
                            sx={{ px: 3, height: 40 }}
                        >
                            {isRunning ? `${t('editor.running')}...` : t('editor.runCode')}
                        </Button>
                    </Stack>

                    {!canRun && (
                        <Alert severity="info" sx={{ py: 0 }}>{t('editor.languageNotSupported')}</Alert>
                    )}

                    <Box sx={{ flex: 1, minHeight: 300, borderRadius: '12px', overflow: 'hidden', border: `1px solid ${theme.palette.divider}`, boxShadow: theme.shadows[1] }}>
                        <Editor
                            height="100%"
                            path={modelPath}
                            language={language}
                            defaultValue={savedCode ?? getStarterCode(language, problem)}
                            keepCurrentModel
                            theme={theme.palette.mode === 'dark' ? 'vs-dark' : 'light'}
                            onMount={handleEditorDidMount}
                            onChange={handleEditorChange}
                            loading={<CircularProgress />}
                            options={{
                                fontSize: 14,
                                minimap: { enabled: false },
                                automaticLayout: true,
                                scrollBeyondLastLine: false,
                                padding: { top: 10, bottom: 10 }
                            }}
                        />
                    </Box>
                </RightPane>

                {isMobile && (
                    <Box sx={{ display: show(2, 'block'), order: 3, p: 2, flex: 1, overflowY: 'auto' }} {...panelProps(2)}>
                        <Typography variant="h6" component="h2" mb={1.5}>{t('editor.executionResults')}</Typography>
                        <Paper variant="outlined" sx={{ p: 2, minHeight: 200 }} role="status" aria-live="polite">
                            <FormattedOutput results={testResults} status={outputStatus} hint={outputHint} isRunning={isRunning} t={t} />
                        </Paper>
                    </Box>
                )}
            </MainContainer>

            {!isMobile && (
                <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="md" fullWidth>
                    <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Terminal fontSize="small" color="primary" />
                        {t('editor.output')}
                    </DialogTitle>
                    <DialogContent dividers role="status" aria-live="polite">
                        <FormattedOutput results={testResults} status={outputStatus} hint={outputHint} isRunning={isRunning} t={t} />
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setDialogOpen(false)} autoFocus>
                            {t('close')}
                        </Button>
                    </DialogActions>
                </Dialog>
            )}
        </>
    );
};

export default CodeEditor;

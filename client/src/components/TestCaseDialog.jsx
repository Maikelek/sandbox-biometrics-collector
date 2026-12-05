import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress,
  Box,
  Typography,
  Alert,
  useTheme,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import api from '../api';
import Editor from '@monaco-editor/react';

const TestCaseDialog = ({ open, onClose, problemId }) => {
  const { t } = useTranslation();
  const theme = useTheme();

  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState(null);

  const validateContent = (text) => {
    let doc;
    try {
      doc = JSON.parse(text);
    } catch (e) {
      return t('admin.testCases.invalidJson', { error: e.message });
    }
    if (!doc || typeof doc !== 'object' || !Array.isArray(doc.tests)) {
      return t('admin.testCases.invalidShape');
    }
    const bad = doc.tests.findIndex(tc => !tc || typeof tc !== 'object' || !('input' in tc) || !('expected' in tc));
    if (bad !== -1) {
      return t('admin.testCases.invalidTest', { index: bad + 1 });
    }
    return null;
  };

  useEffect(() => {
    if (!open || !problemId) return;

    setLoading(true);
    setErrorMsg('');
    setSaveResult(null);
    api
      .get(`/admin/problem/testcase/${problemId}`)
      .then((res) => {
        setContent(res.data.content || '');
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error loading test case:', err);
        setContent('');
        setErrorMsg('admin.testCases.loadError');
        setLoading(false);
      });
  }, [open, problemId]);

  const handleSave = () => {
    const problem = validateContent(content);
    if (problem) {
      setSaveResult({ severity: 'error', message: problem });
      return;
    }

    setSaving(true);
    setSaveResult(null);
    api
      .put(`/admin/problem/testcase/${problemId}`, { content })
      .then(() => {
        setSaveResult({ severity: 'success', message: t('admin.testCases.saved') });
      })
      .catch((err) => {
        console.error('Error saving test case:', err);
        setSaveResult({ severity: 'error', message: err.response?.data?.error || t('server-error') });
      })
      .finally(() => setSaving(false));
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{t('admin.testCases.title')}</DialogTitle>
      <DialogContent dividers sx={{ height: '500px' }}>
        {loading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress />
          </Box>
        ) : errorMsg ? (
          <Typography color="error">{t(errorMsg)}</Typography>
        ) : (
          <Editor
            language="json"
            value={content}
            theme={theme.palette.mode === 'dark' ? 'vs-dark' : 'light'}
            onChange={(val) => { setContent(val || ''); setSaveResult(null); }}
            options={{
              fontSize: 14,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              lineNumbers: 'on',
            }}
            height="100%"
          />
        )}
      </DialogContent>
      {saveResult && (
        <Alert severity={saveResult.severity} sx={{ mx: 3, mt: 1 }} onClose={() => setSaveResult(null)}>
          {saveResult.message}
        </Alert>
      )}
      <DialogActions>
        <Button onClick={onClose}>{t('close')}</Button>
        <Button
          onClick={handleSave}
          variant="contained"
          color="primary"
          disabled={saving || loading || Boolean(errorMsg)}
        >
          {saving ? <CircularProgress size={20} /> : t('save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default TestCaseDialog;

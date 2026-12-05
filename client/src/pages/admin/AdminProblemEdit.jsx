import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Typography,
  Button,
  CircularProgress,
  Snackbar,
  Alert,
  Paper,
  Divider,
  Stack,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
  TextField,
  Chip,
  useTheme,
  Autocomplete,
  useMediaQuery,
  FormControlLabel,
  Switch,
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import Editor from '@monaco-editor/react';
import { ArrowBack } from '@mui/icons-material';
import AdminLayout from '../../components/AdminLayout';

const FormSection = ({ title, children }) => (
  <Box component="section" sx={{ mb: 4 }}>
    <Typography variant="h6" component="h2" sx={{ mb: 0.5 }}>
      {title}
    </Typography>
    <Divider sx={{ mb: 2.5 }} />
    {children}
  </Box>
);

const difficultyOptions = [
  { value: 'Easy', labelKey: 'problems.levels.easy', color: 'success' },
  { value: 'Medium', labelKey: 'problems.levels.medium', color: 'warning' },
  { value: 'Hard', labelKey: 'problems.levels.hard', color: 'error' },
];

const AdminProblemEdit = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));

  const { id: problemId } = useParams();
  const isEditMode = problemId && problemId !== 'add';

  const [problem, setProblem] = useState({
    id: '',
    name: '',
    problem: '',
    difficulty: '',
    description_slovak: '',
    description_english: '',
    input_slovak: '',
    input_english: '',
    output_slovak: '',
    output_english: '',
    example_input: '',
    example_output: '',
    starter_code_py: '',
    starter_code_java: '',
    starter_code_c: '',
    problem_tags: '',
    collects: true,
    isCalibration: false,
  });

  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [loadError, setLoadError] = useState('');
  const navigateTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(navigateTimerRef.current), []);
  const [tags, setTags] = useState([]);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const fetchTags = api.get(`/admin/tags`)
      .then(res => res.data || [])
      .catch(err => {
        console.error('Error fetching tags:', err);
        return [];
      });

    if (!isEditMode) {
      setLoading(false);
      fetchTags.then(setTags);
      return;
    }

    setLoading(true);
    Promise.all([
      api.get(`/admin/problem/${problemId}`),
      fetchTags
    ])
      .then(([problemRes, allTags]) => {
        const loaded = problemRes.data.problem || problemRes.data;
        const normalized = Object.fromEntries(
          Object.entries(loaded).map(([key, value]) => [key, value ?? ''])
        );
        setProblem((prev) => ({ ...prev, ...normalized }));
        setTags(allTags);
        setLoadError('');
      })
      .catch((err) => {
        console.error('Error fetching data:', err);
        setLoadError(err.response?.status === 404 ? 'admin.problems.notFound' : 'server-error');
      })
      .finally(() => setLoading(false));
  }, [isEditMode, problemId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setProblem((prev) => ({ ...prev, [name]: value }));
  };

  const handleEditorChange = (value, name) => {
    setProblem((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    const newErrors = {};

    if (!String(problem.name).trim()) newErrors.name = t('validation.required');
    if (!problem.problem.trim()) newErrors.problem = t('validation.required');
    else if (!isEditMode && !/^[a-z_][a-z0-9_]{0,49}$/.test(problem.problem.trim())) newErrors.problem = t('admin.problems.functionNameInvalid');
    if (!problem.difficulty) newErrors.difficulty = t('validation.required');
    if (!problem.description_slovak.trim()) newErrors.description_slovak = t('validation.required');
    if (!problem.description_english.trim()) newErrors.description_english = t('validation.required');

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (loadError || saving) return;
    if (!validate()) return;

    setSaving(true);
    setSaveError('');
    const method = isEditMode ? api.put : api.post;
    const url = isEditMode
      ? `/admin/problem/${problemId}`
      : `/admin/problems`;

    method(url, problem)
      .then(() => {
        setSnackbarOpen(true);
        navigateTimerRef.current = setTimeout(() => navigate('/admin/problems'), 1500);
      })
      .catch((err) => {
        console.error('Error saving problem:', err);
        const serverMessage = err.response?.data?.message;
        setSaveError(
          (isEditMode ? t('admin.problems.updateError') : t('admin.problems.createError')) +
          (serverMessage ? ` (${serverMessage})` : '')
        );
      })
      .finally(() => setSaving(false));
  };

  const selectedTags = problem.problem_tags
    ? problem.problem_tags.split(',').map((tag) => tag.trim()).filter(Boolean)
    : [];

  const renderMonacoEditor = (language, valueKey) => (
    <Box 
      sx={{ 
        width: isDesktop ? 'calc(33.333% - 16px)' : '100%', 
      }}
    >
      <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
        {language.toUpperCase()}
      </Typography>
      <Paper
        variant="outlined"
        sx={{ height: 200, overflow: 'hidden', borderRadius: '10px' }}
      >
        <Editor
          height="200px"
          defaultLanguage={language}
          value={problem[valueKey] || ''}
          onChange={(value) => handleEditorChange(value, valueKey)}
          theme={theme.palette.mode === 'dark' ? 'vs-dark' : 'light'}
          options={{ fontSize: 14, minimap: { enabled: false } }}
        />
      </Paper>
    </Box>
  );

  if (loading) {
    return (
      <AdminLayout>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout maxWidth={1000}>
        <Button
          variant="text"
          color="inherit"
          startIcon={<ArrowBack />}
          onClick={() => navigate('/admin/problems')}
          sx={{ mb: 2, color: 'text.secondary' }}
        >
          {t('problems')}
        </Button>
        <Paper 
          variant="outlined"
          sx={{ 
            p: { xs: 2.5, sm: 3, md: 4.5 },
            width: '100%', 
            boxShadow: (theme) => theme.shadows[1],
          }}
        >
          <Typography 
            variant="h4" 
            component="h1"
            sx={{ fontSize: { xs: '1.5rem', sm: '1.75rem' }, mb: 3 }}
          >
            {isEditMode ? t('admin.problems.editTitle') : t('admin.problems.addTitle')}
          </Typography>

          {loadError && (
            <Alert severity="error" sx={{ mb: 3 }}>{t(loadError)}</Alert>
          )}

          <FormSection title={t('admin.problems.basicInfo')}>
            <Stack spacing={2}>
              {isEditMode && (
                <TextField label={t('id')} value={problem.id} disabled fullWidth />
              )}
              <TextField
                label={t('admin.problems.name')}
                name="name"
                value={problem.name}
                onChange={handleChange}
                error={!!errors.name}
                helperText={errors.name}
                fullWidth
              />
              <TextField
                label={t('admin.problems.functionName')}
                name="problem"
                value={problem.problem}
                onChange={handleChange}
                error={!!errors.problem}
                helperText={errors.problem}
                fullWidth
                disabled={isEditMode}
              />
              <FormControl fullWidth error={!!errors.difficulty}>
                <InputLabel>{t('admin.problems.difficulty')}</InputLabel>
                <Select
                  name="difficulty"
                  value={problem.difficulty || ''}
                  onChange={handleChange}
                  label={t('admin.problems.difficulty')}
                  renderValue={(selected) => {
                    const option = difficultyOptions.find((d) => d.value === selected);
                    return option ? (
                      <Chip label={t(option.labelKey)} color={option.color} variant="outlined" />
                    ) : selected;
                  }}
                >
                  {difficultyOptions.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      <Chip label={t(opt.labelKey)} color={opt.color} size="small" sx={{ mr: 1 }} />
                      {t(opt.labelKey)}
                    </MenuItem>
                  ))}
                </Select>
                {errors.difficulty && (
                  <Typography variant="caption" color="error" sx={{ mt: 0.5, mx: 1.75 }}>
                    {errors.difficulty}
                  </Typography>
                )}
              </FormControl>
            </Stack>
          </FormSection>

          {[
            ['slovak', 'SK'],
            ['english', 'EN'],
          ].map(([lang, label]) => (
            <FormSection key={lang} title={label}>
              <Stack spacing={2}>
                <TextField
                  label={t('admin.problems.description')}
                  name={`description_${lang}`}
                  multiline
                  minRows={3}
                  value={problem[`description_${lang}`] || ''}
                  onChange={handleChange}
                  error={!!errors[`description_${lang}`]}
                  helperText={errors[`description_${lang}`]}
                  fullWidth
                />
                <TextField
                  label={t('admin.problems.input')}
                  name={`input_${lang}`}
                  multiline
                  minRows={2}
                  value={problem[`input_${lang}`] || ''}
                  onChange={handleChange}
                  fullWidth
                />
                <TextField
                  label={t('admin.problems.output')}
                  name={`output_${lang}`}
                  multiline
                  minRows={2}
                  value={problem[`output_${lang}`] || ''}
                  onChange={handleChange}
                  fullWidth
                />
              </Stack>
            </FormSection>
          ))}

          <FormSection title={t('admin.problems.examples')}>
            <Stack spacing={2}>
              <TextField
                label={t('admin.problems.exampleInput')}
                name="example_input"
                multiline
                minRows={2}
                value={problem.example_input || ''}
                onChange={handleChange}
                fullWidth
              />
              <TextField
                label={t('admin.problems.exampleOutput')}
                name="example_output"
                multiline
                minRows={2}
                value={problem.example_output || ''}
                onChange={handleChange}
                fullWidth
              />
            </Stack>
          </FormSection>

          <FormSection title={t('admin.problems.typingData')}>
            <Stack spacing={1}>
              <Box>
                <FormControlLabel
                  control={<Switch checked={Boolean(problem.collects)} onChange={(e) => setProblem((prev) => ({ ...prev, collects: e.target.checked }))} />}
                  label={t('admin.problems.collects')}
                />
                <Typography variant="body2" color="text.secondary" sx={{ ml: 6 }}>{t('admin.problems.collectsDesc')}</Typography>
              </Box>
              <Box>
                <FormControlLabel
                  control={<Switch checked={Boolean(problem.isCalibration)} onChange={(e) => setProblem((prev) => ({ ...prev, isCalibration: e.target.checked }))} />}
                  label={t('admin.problems.isCalibration')}
                />
                <Typography variant="body2" color="text.secondary" sx={{ ml: 6 }}>{t('admin.problems.isCalibrationDesc')}</Typography>
              </Box>
            </Stack>
          </FormSection>

          <FormSection title={t('admin.problems.starterCode')}>
            <Stack 
                spacing={3} 
                direction={isDesktop ? "row" : "column"} 
                useFlexGap 
                flexWrap="wrap"
                justifyContent="space-between"
            >
              {renderMonacoEditor('python', 'starter_code_py')}
              {renderMonacoEditor('java', 'starter_code_java')}
              {renderMonacoEditor('c', 'starter_code_c')}
            </Stack>
          </FormSection>

          <FormSection title={t('admin.problems.tags')}>
            <Autocomplete
              multiple
              options={tags.map((tag) => tag.name)}
              value={selectedTags}
              onChange={(event, newValue) => {
                setProblem((prev) => ({ ...prev, problem_tags: newValue.join(', ') }));
              }}
              renderTags={(value, getTagProps) =>
                value.map((option, index) => (
                  <Chip key={option} variant="outlined" label={option} {...getTagProps({ index })} />
                ))
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  variant="outlined"
                  label={t('admin.problems.tags')}
                  placeholder={t('admin.problems.selectTags')}
                />
              )}
            />
          </FormSection>

          <Stack
            direction={{ xs: 'column-reverse', sm: 'row' }}
            spacing={1.5}
            justifyContent="flex-end"
            sx={{ pt: 3, borderTop: 1, borderColor: 'divider' }}
          >
            <Button
              variant="outlined"
              size="large"
              sx={{ minWidth: 120 }}
              onClick={() => navigate('/admin/problems')}
              disabled={saving}
            >
              {t('cancel')}
            </Button>
            <Button
              variant="contained"
              size="large"
              sx={{ minWidth: 120 }}
              onClick={handleSave}
              disabled={saving || Boolean(loadError)}
            >
              {saving
                ? t('saving')
                : isEditMode
                ? t('save')
                : t('admin.problems.addButton')}
            </Button>
          </Stack>
        </Paper>

      <Snackbar
        open={Boolean(saveError)}
        autoHideDuration={8000}
        onClose={() => setSaveError('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSaveError('')} severity="error" sx={{ width: '100%' }}>
          {saveError}
        </Alert>
      </Snackbar>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity="success"
          sx={{ width: '100%' }}
          variant="filled"
        >
          {isEditMode
            ? t('admin.problems.updateSuccess')
            : t('admin.problems.createSuccess')}
        </Alert>
      </Snackbar>
    </AdminLayout>
  );
};

export default AdminProblemEdit;
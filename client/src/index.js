import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/inter';
import './i18n';
import { loader } from '@monaco-editor/react';
import App from './App';
import { UserProvider } from './context/UserContext';
import { ThemeProvider } from './context/ThemeContext';

loader.config({ paths: { vs: `${process.env.PUBLIC_URL}/monaco/vs` } });

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <UserProvider>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </UserProvider>
  </React.StrictMode>
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (import.meta.env.DEV) {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY } = import.meta.env;

  if (VITE_SUPABASE_URL.trim() && VITE_SUPABASE_PUBLISHABLE_KEY.trim()) {
    void import('./lib/supabase')
      .then(() => console.info('Supabase client initialized successfully.'))
      .catch(() =>
        console.error(
          'Supabase client initialization failed. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
        ),
      );
  } else {
    console.info(
      'Supabase client initialization check skipped. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
    );
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

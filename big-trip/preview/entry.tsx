import { createRoot } from 'react-dom/client';
import '../app/fonts.css';
import '../app/globals.css';
import { Opening } from '../src/modules/onboarding/Opening';

createRoot(document.getElementById('root')!).render(<Opening />);

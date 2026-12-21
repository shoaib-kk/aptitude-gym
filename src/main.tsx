import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadPhotoBank } from './games/emotion/faces';
import './styles.css';

void loadPhotoBank();
createRoot(document.getElementById('root')!).render(<App />);

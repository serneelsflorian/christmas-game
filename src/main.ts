import './style.css';
import { getToken } from './token.ts';

// F0: placeholder only. The token is parsed (for F6) but never shown.
const token = getToken();
document.documentElement.dataset.hasToken = token ? 'true' : 'false';

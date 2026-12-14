import { createRoot } from 'react-dom/client'
import './index.css' // <-- Dòng này chính là dây điện gọi bộ sơn màu!
import { installShopCdnRuntime } from './utils/cdnAsset'
import App from './App.jsx'

installShopCdnRuntime();

window.addEventListener('vite:preloadError', () => {
  try {
    if (!sessionStorage.getItem('shop_preload_reloaded')) {
      sessionStorage.setItem('shop_preload_reloaded', '1');
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

createRoot(document.getElementById('root')).render(
  <App />
)
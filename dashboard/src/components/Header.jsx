import { useTranslation } from 'react-i18next';

function Header() {
  const { t } = useTranslation();
  const openSettings = () => {
    chrome.runtime.openOptionsPage();
  };

  return (
    <header className="bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
        <div>
          <h1 className="text-xl font-semibold text-black flex items-center gap-2">
            <span>⏱️</span>
            Time Waste Tracker
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">{t('header.dashboard')}</p>
        </div>
        <div>
          <button 
            className="py-2 px-4 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium text-gray-700 transition-colors"
            onClick={openSettings} 
            title={t('header.settings')}
          >
            ⚙️ {t('header.settings')}
          </button>
        </div>
      </div>
    </header>
  );
}

export default Header;

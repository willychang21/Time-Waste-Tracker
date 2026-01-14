import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import logo from '../assets/logo.png';

function Sidebar({ currentPage, onPageChange }) {
  const { t } = useTranslation();
  const menuItems = [
    { id: 'dashboard', icon: '📊', label: t('sidebar.dashboard') },
    { id: 'analytics', icon: '📈', label: t('sidebar.analytics') },
    { id: 'settings', icon: '⚙️', label: t('sidebar.settings') }
  ];

  return (
    <aside style={{
      position: 'fixed',
      left: 0,
      top: 0,
      height: '100vh',
      width: '240px',
      backgroundColor: 'var(--bg-secondary)',
      borderRight: '1px solid rgba(0, 0, 0, 0.06)',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 50
    }}>
      {/* Logo - Clean, minimal */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        height: '64px',
        padding: '0 20px'
      }}>
        <div style={{
          width: '36px',
          height: '36px',
          borderRadius: '8px',
          backgroundColor: 'var(--bg-tertiary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '18px'
        }}>
          <img src={logo} alt="Logo" style={{ width: '28px', height: '28px' }} />
        </div>
        <div>
          <div className="type-headline" style={{ color: 'var(--text-primary)', fontSize: '15px' }}>
            {t('common.app_name')}
          </div>
        </div>
      </div>
      
      {/* Navigation */}
      <nav style={{ flex: 1, padding: '8px 12px' }}>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {menuItems.map(item => (
            <li key={item.id} style={{ marginBottom: '2px' }}>
              <button
                onClick={() => onPageChange(item.id)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  height: '40px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontSize: '14px',
                  fontWeight: currentPage === item.id ? 500 : 400,
                  backgroundColor: currentPage === item.id ? 'rgba(0, 0, 0, 0.06)' : 'transparent',
                  color: currentPage === item.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                  transition: 'all 150ms ease-out'
                }}
                onMouseEnter={(e) => {
                  if (currentPage !== item.id) {
                    e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.04)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (currentPage !== item.id) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                <span style={{ fontSize: '18px', width: '24px', textAlign: 'center' }}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      
      {/* Footer */}
      <div style={{
        padding: '16px 20px',
        borderTop: '1px solid rgba(0, 0, 0, 0.04)'
      }}>
        <span className="type-caption" style={{ color: 'var(--text-tertiary)' }}>
          {t('sidebar.version', { version: '1.0.0' })}
        </span>
      </div>
    </aside>
  );
}

export default Sidebar;

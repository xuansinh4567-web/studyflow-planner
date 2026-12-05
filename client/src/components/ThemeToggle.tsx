import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        toggleTheme({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      }}
      aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      title={isDark ? 'Chế độ sáng' : 'Chế độ tối'}
      className="sf-btn sf-theme-toggle relative w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center border cursor-pointer"
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-border)',
        color: 'var(--color-ink)',
        borderRadius: 'var(--radius-pill)',
      }}
    >
      <Sun
        className={`w-4 h-4 sf-theme-icon ${isDark ? 'sf-theme-icon-hidden' : 'sf-theme-icon-active'}`}
        style={{ color: 'var(--color-warning)' }}
      />
      <Moon
        className={`w-4 h-4 sf-theme-icon ${isDark ? 'sf-theme-icon-active' : 'sf-theme-icon-hidden'}`}
        style={{ color: 'var(--color-primary)' }}
      />
    </button>
  );
}

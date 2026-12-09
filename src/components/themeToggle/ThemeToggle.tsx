import { useTheme } from "../../context/useTheme";
import "./themeToggle.scss";

export default function ThemeToggle({ className = "" }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      className={`themeToggleBtn ${isDark ? "dark" : "light"} ${className}`}
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
      title={`Switch to ${isDark ? "light" : "dark"} mode`}
    >
      <span className="icon sun">â˜€ï¸</span>
      <span className="thumb" />
      <span className="icon moon">ðŸŒ™</span>
    </button>
  );
}

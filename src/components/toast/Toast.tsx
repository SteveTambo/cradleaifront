import { useToastStore } from "../../lib/toastStore";
import "./toast.scss";

function Toast() {
  const message = useToastStore((state) => state.message);
  const type = useToastStore((state) => state.type);
  const hideToast = useToastStore((state) => state.hideToast);

  if (!message) return null;

  return (
    <div className={`toast toast--${type}`} role="status">
      <span>{message}</span>
      <button type="button" className="toast__close" onClick={hideToast}>
        ×
      </button>
    </div>
  );
}

export default Toast;

import "./layout.scss";
import Navbar from "../../components/navbar/Navbar";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import AssistantWidget from "../../components/assistantWidget/AssistantWidget.jsx";

function Layout() {
  const location = useLocation();

  return (
    <div className="layout">
      <div className="navbar">
        <Navbar />
      </div>
      <div className="content">
        <div className="pageTransition" key={location.pathname}>
          <Outlet />
        </div>
      </div>
      <AssistantWidget />
    </div>
  );
}

function RequireAuth() {
  const { currentUser } = useContext(AuthContext);
  const location = useLocation();

  // Carries the page the user was actually trying to reach (e.g. a
  // specific listing from a shared/ad link) through the login redirect —
  // see Login.jsx, which reads this back via location.state.from to land
  // the user where they meant to go instead of always dropping them on
  // the homepage.
  if (!currentUser)
    return <Navigate to="/login" state={{ from: location }} replace />;
  else {
    return (
      <div className="layout">
        <div className="navbar">
          <Navbar />
        </div>
        <div className="content">
          <div className="pageTransition" key={location.pathname}>
            <Outlet />
          </div>
        </div>
        <AssistantWidget />
      </div>
    );
  }
}

export { Layout, RequireAuth };

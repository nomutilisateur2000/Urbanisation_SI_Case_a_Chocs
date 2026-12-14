
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  LogOut,
} from "lucide-react";

import { signOut } from "firebase/auth";
import { auth } from "../firebase";

import "./Sidebar.css";

function Sidebar() {
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await signOut(auth);
      navigate("/login");
    } catch (error) {
      console.error("Erreur lors de la déconnexion :", error);
    }
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <h2>Case à Chocs</h2>
        <span>Administration</span>
      </div>

      <nav className="sidebar-nav">
        <NavLink to="/" end className="nav-link">
          <LayoutDashboard size={20} />
          <span>Dashboard</span>
        </NavLink>

        <NavLink to="/events" className="nav-link">
          <CalendarDays size={20} />
          <span>Événements</span>
        </NavLink>
      </nav>

      <div className="sidebar-bottom">
        <button
          className="sidebar-logout"
          onClick={handleLogout}
          type="button"
        >
          <LogOut size={20} />
          <span>Se déconnecter</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;

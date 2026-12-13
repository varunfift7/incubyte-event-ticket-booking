import { Navigate, Outlet, useLocation } from "react-router-dom";

import Spinner from "../components/Spinner";
import StatusMessage from "../components/StatusMessage";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ role }) {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <Spinner label="Checking your session…" />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && user.role !== role) {
    return (
      <StatusMessage tone="error">
        Admin access is required to view this page.
      </StatusMessage>
    );
  }

  return <Outlet />;
}

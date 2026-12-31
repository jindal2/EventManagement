import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import StudentDashboard from "./pages/StudentDashboard";
import OrganizerDashboard from "./pages/OrganizerDashboard";
import EventDetailPage from "./pages/EventDetailPage";
import CreateEventPage from "./pages/CreateEventPage";
import ResetPassword from "./pages/ResetPassword";
import ThemeSwitcher from "./components/ThemeSwitcher";
import AmbientBackground from "./components/AmbientBackground";

function App() {
  return (
    <Router>
      <AmbientBackground />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/student" element={<StudentDashboard />} />
        <Route path="/organizer" element={<OrganizerDashboard />} />
        <Route path="/organizer/event/:id" element={<EventDetailPage />} />
        <Route path="/organizer/create-event" element={<CreateEventPage />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Routes>
      <ThemeSwitcher />
    </Router>
  );
}

export default App;

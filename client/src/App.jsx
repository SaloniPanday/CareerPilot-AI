import { BrowserRouter, Routes, Route } from "react-router-dom";
import InterviewResults from "./pages/InterviewResults";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import MockInterview from "./pages/MockInterview";
import InterviewQuestions from "./pages/InterviewQuestions";
import InterviewDetail from "./pages/InterviewDetail";
import LearningRoadmap from "./pages/LearningRoadmap";
import Profile from "./pages/Profile";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/mock-interview" element={<MockInterview />} />
        <Route path="/mock-interview/questions" element={<InterviewQuestions />} />
        <Route
          path="/mock-interview/results"
          element={<InterviewResults />}
        />
        <Route
          path="/interview-details/:id"
          element={<InterviewDetail />}
        />
        <Route
          path="/learning-roadmap"
          element={<LearningRoadmap />}
        />
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
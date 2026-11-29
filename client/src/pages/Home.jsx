import { Link } from "react-router-dom";

function Home() {
  return (
    <div className="min-h-screen bg-slate-100">
      <nav className="flex justify-between items-center p-6 bg-white shadow">
        <h1 className="text-2xl font-bold text-blue-600">
          AI Interview
        </h1>

        <div className="space-x-4">
          <Link
            to="/login"
            className="px-4 py-2 bg-blue-600 text-white rounded"
          >
            Login
          </Link>

          <Link
            to="/register"
            className="px-4 py-2 border rounded"
          >
            Register
          </Link>
        </div>
      </nav>

      <div className="flex flex-col items-center justify-center text-center mt-32 px-5">
        <h1 className="text-5xl font-bold mb-6">
          AI Mock Interview & Resume Analyzer
        </h1>

        <p className="text-gray-600 text-xl max-w-3xl">
          Practice interviews, analyze resumes, get AI feedback,
          and improve your chances of cracking technical interviews.
        </p>

        <Link
          to="/register"
          className="mt-8 px-6 py-3 bg-blue-600 text-white rounded-lg"
        >
          Get Started
        </Link>
      </div>
    </div>
  );
}

export default Home;
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import Index from "./pages/Index";
import GamePage from "./pages/GamePage";
import SessionSummaryPage from "./pages/SessionSummaryPage";
import NotFound from "./pages/NotFound";
import AuthPage from "./pages/AuthPage";
import { AuthProvider } from "./contexts/AuthContext";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import PageTransition from "./components/PageTransition";
import LandingPage from "./pages/LandingPage";

const queryClient = new QueryClient();

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/auth" element={<PageTransition><AuthPage /></PageTransition>} />
        {/* Landing page for guests */}
        <Route path="/" element={<PageTransition><LandingPage /></PageTransition>} />
        {/* Dashboard index for logged in users */}
        <Route path="/dashboard" element={<ProtectedRoute><PageTransition><Index /></PageTransition></ProtectedRoute>} />
        <Route path="/join/:code" element={<PageTransition><Index /></PageTransition>} />
        <Route path="/game" element={<ProtectedRoute><PageTransition><GamePage /></PageTransition></ProtectedRoute>} />
        <Route path="/session/:id/summary" element={<ProtectedRoute><PageTransition><SessionSummaryPage /></PageTransition></ProtectedRoute>} />
        <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AnimatedRoutes />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;

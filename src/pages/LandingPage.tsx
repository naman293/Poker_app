import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";

const LandingPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-[#110B19] text-white overflow-hidden relative selection:bg-[#9d25f4]/30" style={{ fontFamily: "'Inter', sans-serif" }}>
      
      {/* Clean 4K Robot Model Image Without Background */}
      <img 
        src="/robot-model.png" 
        alt="Lucky Poker 3D Robot" 
        className="absolute top-[8%] -right-[5%] lg:right-0 w-[80%] max-w-[800px] object-contain pointer-events-none z-0 mix-blend-screen opacity-100"
        style={{
          filter: "drop-shadow(0 0 40px rgba(179,68,255,0.15))"
        }}
      />
      
      {/* Background Lighting to match the original backdrop */}
      <div className="absolute top-1/4 right-0 w-[600px] h-[600px] bg-[#B344FF] opacity-10 blur-[150px] rounded-full pointer-events-none z-0" />

      {/* Outer wrapper to restrict max width like the design */}
      <div className="relative z-10 max-w-[1400px] mx-auto px-8 lg:px-16 min-h-screen flex flex-col pt-6">
        
        {/* Navbar Match */}
        <nav className="flex items-center justify-between w-full pb-8">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-[#B344FF] flex items-center justify-center text-xs shadow-[0_0_10px_rgba(179,68,255,0.8)]">
              <span className="font-bold tracking-tighter" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>L</span>
            </div>
            <span className="text-[15px] font-bold tracking-tight uppercase" style={{ fontFamily: "'Syncopate', sans-serif" }}>
              LUCKY POKER
            </span>
          </div>

          <div className="hidden md:flex items-center gap-12 text-[13px] font-medium text-white/70">
            <a href="#home" className="hover:text-white transition-colors">Home</a>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#about" className="hover:text-white transition-colors">About</a>
            
            {/* Fake Dark Mode Toggle */}
            <div className="flex items-center gap-2 ml-4">
              <span className="text-[10px] uppercase font-bold text-white/50 tracking-widest">Dark</span>
              <div className="w-8 h-4 rounded-full bg-[#B344FF] relative shadow-[0_0_10px_rgba(179,68,255,0.4)] cursor-pointer">
                <div className="absolute top-[2px] right-[2px] w-3 h-3 rounded-full bg-[#110B19]" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button 
              onClick={() => navigate('/auth')}
              className="text-[13px] font-medium text-white hover:text-[#B344FF] transition-colors"
            >
              Login
            </button>
            <button 
              onClick={() => navigate('/auth?mode=signup')}
              className="px-6 py-2 bg-[#B344FF] hover:bg-[#9E3AE0] text-white text-[13px] font-bold rounded-full transition-all shadow-[0_4px_15px_rgba(179,68,255,0.4)]"
            >
              Sign Up
            </button>
          </div>
        </nav>

        {/* Hero Content aligned exactly like design */}
        <main className="flex-1 flex flex-col justify-center mt-12 lg:mt-24 pb-32 max-w-[650px] relative z-20">
          
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
          >
            {/* Top pill */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#20103A] border border-[#3E216B]/50 mb-8">
              <span className="text-[#B344FF] text-xs">✦</span>
              <span className="text-[10px] font-bold text-[#B344FF] uppercase tracking-[0.2em] leading-none mt-[1px]">
                The New Era of Gaming
              </span>
            </div>
            
            {/* Headline matching screenshot */}
            <h1 className="text-[clamp(44px,5.5vw,72px)] leading-[1] font-bold mb-6 text-white uppercase" style={{ fontFamily: "'Syncopate', sans-serif" }}>
              Unleash
              <br />
              The
              <br />
              Mastery
            </h1>
            
            {/* Body */}
            <p className="text-[15px] md:text-[16px] text-white/50 mb-10 max-w-[500px] leading-[1.6]">
              Experience the pinnacle of digital poker. Powered by high-fidelity AI and blockchain security. Join the table where strategy meets the future.
            </p>
            
            {/* Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-4 mb-20">
              <button 
                onClick={() => navigate('/auth?mode=signup')}
                className="w-full sm:w-auto px-8 py-3.5 bg-[#AA23FF] hover:bg-[#911AE0] text-white text-[13px] font-bold uppercase tracking-wider rounded-lg transition-all shadow-[0_0_20px_rgba(170,35,255,0.4)]"
              >
                Enter Lobby
              </button>
              <button 
                onClick={() => navigate('/auth')}
                className="w-full sm:w-auto px-8 py-3.5 bg-transparent border border-white/20 hover:border-white/50 text-white text-[13px] font-bold uppercase tracking-wider rounded-lg transition-all"
              >
                Learn More
              </button>
            </div>

            {/* Stats Row */}
            <div className="flex items-start gap-12 sm:gap-16 border-b border-white/10 pb-8 relative">
              <div className="flex flex-col gap-1">
                <span className="text-[20px] font-bold" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>50K+</span>
                <span className="text-[9px] text-white/40 uppercase tracking-widest font-semibold">Active Players</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[20px] font-bold" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>$2.4M</span>
                <span className="text-[9px] text-white/40 uppercase tracking-widest font-semibold">Prize Pools</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[20px] font-bold" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>99.9%</span>
                <span className="text-[9px] text-white/40 uppercase tracking-widest font-semibold">Uptime</span>
              </div>
              
              {/* Fake progress bar from screenshot */}
              <div className="absolute right-0 bottom-[-2px] w-[50%] flex items-center gap-4">
                <div className="w-6 h-6 rounded-full bg-[#1A102D] border border-white/10 flex items-center justify-center shrink-0">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#AA23FF]" />
                </div>
                <div className="flex-1 space-y-2 lg:pl-4">
                  <span className="text-[9px] text-white/40 uppercase tracking-[0.1em] font-semibold block whitespace-nowrap">
                    Episode 04: The Masterclass
                  </span>
                  <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                    <div className="w-1/3 h-full bg-[#AA23FF] shadow-[0_0_10px_#AA23FF]" />
                  </div>
                </div>
              </div>

            </div>

          </motion.div>
        </main>
      </div>
    </div>
  );
};

export default LandingPage;

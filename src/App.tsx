import React, { useState, useEffect, useRef } from "react";
import { 
  Plus, Send, Image as ImageIcon, Video, Music, BookOpen, 
  Settings, User, LogOut, Menu, X, Sparkles, MessageSquare, 
  FileText, Camera, Zap, Shield, Crown, Terminal,
  Mic, Volume2, Download, History, Folder, TrendingUp, LayoutGrid,
  ChevronRight, ArrowRight, CheckCircle2, Globe, Github
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { 
  collection, doc, setDoc, getDoc, getDocs, addDoc, 
  query, where, orderBy, onSnapshot, serverTimestamp 
} from "firebase/firestore";
import { db, auth, signInWithGoogle } from "./lib/firebase";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// --- Utilities ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
type View = "landing" | "dashboard" | "chat" | "images" | "videos" | "music" | "docs" | "vision" | "pricing" | "settings";

interface Message {
  role: "user" | "assistant";
  content: string;
}

// --- Constants ---
const PLAN_LIMITS: Record<string, any> = {
  free: { images: 5, videos: 2, chat: 10, music: 0, docs: 2 },
  starter: { images: 20, videos: 5, chat: 100, music: 5, docs: 10 },
  plus: { images: 50, videos: 10, chat: 500, music: 15, docs: 50 },
  pro: { images: Infinity, videos: Infinity, chat: Infinity, music: Infinity, docs: Infinity }
};

// --- Components ---

const GlassCard = ({ children, className }: { children: React.ReactNode, className?: string }) => (
  <div className={cn("glass rounded-2xl p-6 transition-all duration-300 hover:border-white/20", className)}>
    {children}
  </div>
);

const PremiumBadge = () => (
  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-black text-[10px] font-bold tracking-widest uppercase">
    <Crown size={12} fill="black" />
    Pro
  </span>
);

const Button = ({ 
  children, 
  variant = "primary", 
  className, 
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" }) => {
  const variants = {
    primary: "bg-white text-black hover:bg-white/90 active:scale-95",
    secondary: "bg-white/10 text-white hover:bg-white/20 border border-white/10 active:scale-95",
    ghost: "bg-transparent text-white/70 hover:text-white hover:bg-white/5 active:scale-95"
  };
  
  return (
    <button 
      className={cn("px-4 py-2.5 rounded-xl font-medium transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none", variants[variant], className)}
      {...props}
    >
      {children}
    </button>
  );
};

// --- View: Pricing ---
const PricingView = () => {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  
  const plans = [
    {
      name: "Starter",
      price: billingCycle === "monthly" ? "9€" : "90€",
      features: ["Limited AI chat", "Basic image generation", "Limited homework help", "Limited doc analysis"],
      link: billingCycle === "monthly" ? "https://pay.sumup.com/b2c/QEZLY4B7" : "https://pay.sumup.com/b2c/QAX9LY65",
      icon: <Sparkles className="text-white/40" />
    },
    {
      name: "Plus",
      price: billingCycle === "monthly" ? "11€" : "110€",
      features: ["Faster AI responses", "Advanced image generation", "Image editing tools", "More doc uploads", "More AI chats"],
      link: billingCycle === "monthly" ? "https://pay.sumup.com/b2c/QESJP4E3" : "https://pay.sumup.com/b2c/QR56WE3P",
      recommended: true,
      icon: <Zap className="text-white" />
    },
    {
      name: "Pro",
      price: billingCycle === "monthly" ? "21.99€" : "210.99€",
      features: ["Unlimited AI chat", "Video generation", "Music generation", "HD exports", "Full project storage", "All premium tools"],
      link: billingCycle === "monthly" ? "https://pay.sumup.com/b2c/QXD7U8GF" : "https://pay.sumup.com/b2c/QM3NSXSU",
      icon: <Crown className="text-white" />
    }
  ];

  return (
    <div className="max-w-6xl mx-auto py-20 px-6 fade-in">
      <div className="text-center mb-16">
        <h2 className="text-4xl md:text-6xl font-bold mb-6 tracking-tight">Simple, Premium Pricing.</h2>
        <p className="text-white/60 text-lg mb-10">Choose the plan that powers your imagination.</p>
        
        <div className="inline-flex items-center p-1 bg-white/5 rounded-full border border-white/10 gap-2">
          <button 
            onClick={() => setBillingCycle("monthly")}
            className={cn("px-6 py-2 rounded-full text-sm font-medium transition-all", billingCycle === "monthly" ? "bg-white text-black" : "text-white/60 hover:text-white")}
          >
            Monthly
          </button>
          <button 
            onClick={() => setBillingCycle("yearly")}
            className={cn("px-6 py-2 rounded-full text-sm font-medium transition-all", billingCycle === "yearly" ? "bg-white text-black" : "text-white/60 hover:text-white")}
          >
            Yearly <span className="text-[10px] ml-1 opacity-60">Save 20%</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {plans.map((plan) => (
          <div 
            key={plan.name}
            className={cn(
              "relative flex flex-col p-8 rounded-3xl transition-all duration-500 hover:scale-[1.02]",
              plan.recommended ? "bg-white text-black border-none" : "glass border-white/10"
            )}
          >
            {plan.recommended && (
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-black text-white text-[10px] font-bold uppercase tracking-widest rounded-full">
                Recommended
              </div>
            )}
            
            <div className="flex justify-between items-start mb-8">
              <div>
                <h3 className="text-xl font-bold mb-1">{plan.name}</h3>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold">{plan.price}</span>
                  <span className={cn("text-xs opacity-60", plan.recommended ? "text-black" : "text-white")}>
                    /{billingCycle === "monthly" ? "mo" : "yr"}
                  </span>
                </div>
              </div>
              <div className={cn("p-2 rounded-xl", plan.recommended ? "bg-black/5" : "bg-white/5")}>
                {plan.icon}
              </div>
            </div>

            <div className="flex-1 space-y-4 mb-10">
              {plan.features.map((feature) => (
                <div key={feature} className="flex items-start gap-3">
                  <CheckCircle2 size={18} className={cn("mt-0.5", plan.recommended ? "text-black/40" : "text-white/20")} />
                  <span className="text-sm font-medium">{feature}</span>
                </div>
              ))}
            </div>

            <a 
              href={plan.link} 
              target="_blank" 
              rel="noopener noreferrer"
              className={cn(
                "block w-full py-4 rounded-2xl font-bold text-center transition-all",
                plan.recommended ? "bg-black text-white hover:bg-black/90" : "bg-white text-black hover:bg-white/90"
              )}
            >
              Get Started
            </a>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- View: Chat Interface ---
const ChatView = () => {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Welcome to NOVA. How can I assist your productivity today?" }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    
    const userMsg: Message = { role: "user", content: input };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...messages, userMsg].map(m => ({ role: m.role, content: m.content })) }),
      });

      if (!res.ok) throw new Error("Failed to send message");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistantMsg = "";
      
      setMessages(prev => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader!.read();
        if (done) break;
        const chunk = decoder.decode(value);
        assistantMsg += chunk;
        setMessages(prev => {
          const last = prev[prev.length - 1];
          return [...prev.slice(0, -1), { ...last, content: assistantMsg }];
        });
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoice = (text: string) => {
    const speak = new SpeechSynthesisUtterance(text);
    speak.rate = 1.1;
    window.speechSynthesis.speak(speak);
  };

  return (
    <div className="flex flex-col h-full fade-in">
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-8 p-6 pb-32">
        {messages.map((msg, idx) => (
          <div key={idx} className={cn("flex w-full group", msg.role === "user" ? "justify-end" : "justify-start")}>
            <div className={cn(
              "max-w-[85%] md:max-w-[70%] p-5 rounded-3xl relative",
              msg.role === "user" ? "bg-white text-black" : "glass border-white/5"
            )}>
              <div className="prose prose-invert max-w-none text-sm md:text-base leading-relaxed">
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>
              {msg.role === "assistant" && (
                <button 
                  onClick={() => handleVoice(msg.content)}
                  className="absolute bottom-2 -right-10 opacity-0 group-hover:opacity-100 p-2 hover:bg-white/10 rounded-full transition-all"
                >
                  <Volume2 size={16} />
                </button>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="glass p-5 rounded-3xl animate-pulse">
              <div className="flex gap-1.5">
                <div className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce" />
                <div className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce [animation-delay:0.2s]" />
                <div className="w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce [animation-delay:0.4s]" />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black via-black to-transparent pointer-events-none">
        <div className="max-w-4xl mx-auto pointer-events-auto">
          <div className="relative group">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), handleSend())}
              placeholder="Ask NOVA anything..."
              className="w-full bg-white/5 border border-white/10 focus:border-white/30 rounded-2xl p-4 pr-16 focus:outline-none resize-none min-h-[60px] max-h-48 transition-all glass backdrop-blur-3xl"
              rows={1}
            />
            <button 
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="absolute right-3 bottom-3 p-3 bg-white text-black rounded-xl hover:bg-white/90 disabled:opacity-50 transition-all"
            >
              <Send size={18} />
            </button>
          </div>
          <p className="text-[10px] text-white/30 mt-3 text-center uppercase tracking-widest">
            Ultra-speed AI processing enabled
          </p>
        </div>
      </div>
    </div>
  );
};

// --- View: Dash View ---
const DashboardMain = ({ setView }: { setView: (v: View) => void }) => {
  const tools = [
    { title: "Chat AI", desc: " llama3-70b instant reasoning", icon: <MessageSquare size={24} />, view: "chat" as View },
    { title: "Image Studio", desc: "SDXL High definition generation", icon: <ImageIcon size={24} />, view: "images" as View },
    { title: "Cinema Engine", desc: "Generate realistic AI video", icon: <Video size={24} />, view: "videos" as View },
    { title: "Sound Forge", desc: "Transform prompts to music", icon: <Music size={24} />, view: "music" as View },
    { title: "Doc Analyzer", desc: "Analyze PDF and complex data", icon: <FileText size={24} />, view: "docs" as View },
    { title: "Vision Helper", desc: "Solve problems from images", icon: <Camera size={24} />, view: "vision" as View },
  ];

  return (
    <div className="max-w-6xl mx-auto p-8 fade-in">
      <header className="mb-12">
        <h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight">System Ready.</h1>
        <p className="text-white/50 text-lg">Select a core operative to begin.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {tools.map((tool) => (
          <button 
            key={tool.title}
            onClick={() => setView(tool.view)}
            className="text-left group"
          >
            <GlassCard className="h-full flex flex-col justify-between group-hover:scale-[1.02] active:scale-[0.98]">
              <div className="p-3 bg-white/5 w-fit rounded-xl mb-6 group-hover:bg-white group-hover:text-black transition-all">
                {tool.icon}
              </div>
              <div>
                <h3 className="text-xl font-bold mb-2 flex items-center gap-2">
                  {tool.title} <ArrowRight size={16} className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all" />
                </h3>
                <p className="text-white/40 text-sm leading-relaxed">{tool.desc}</p>
              </div>
            </GlassCard>
          </button>
        ))}
      </div>

      <section className="mt-16 grid grid-cols-1 lg:grid-cols-3 gap-8">
        <GlassCard className="lg:col-span-2">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-lg font-bold flex items-center gap-2"><TrendingUp size={18} /> Global Activity</h3>
            <span className="text-[10px] text-white/30 uppercase tracking-widest">Real-time stats</span>
          </div>
          <div className="h-48 flex items-end gap-2">
            {[40, 70, 45, 90, 65, 80, 55, 95, 75, 85, 60, 100].map((h, i) => (
              <div key={i} className="flex-1 bg-white/5 rounded-t-sm relative group overflow-hidden">
                <div 
                  className="absolute bottom-0 left-0 right-0 bg-white/20 transition-all duration-1000 group-hover:bg-white" 
                  style={{ height: `${h}%` }}
                />
              </div>
            ))}
          </div>
        </GlassCard>
        
        <GlassCard>
           <h3 className="text-lg font-bold mb-6 flex items-center gap-2"><Crown size={18} /> Plan Status</h3>
           <div className="p-6 bg-white/5 rounded-2xl border border-white/5 mb-6">
             <p className="text-xs text-white/40 uppercase tracking-widest mb-2">Current Tier</p>
             <p className="text-2xl font-bold mb-4">Silver / Guest</p>
             <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
               <div className="bg-white h-full w-1/3" />
             </div>
             <p className="text-[10px] text-white/30 mt-2">3 of 10 free generations used</p>
           </div>
           <Button variant="primary" className="w-full" onClick={() => setView("pricing")}>Upgrade Now</Button>
        </GlassCard>
      </section>
    </div>
  );
};

// --- View: Generation (General) ---
const GenerationView = ({ type, userProfile, setView }: { type: "images" | "videos" | "music" | "docs" | "vision", userProfile: any, setView: (v: View) => void }) => {
  const [prompt, setPrompt] = useState("");
  const [output, setOutput] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const configs: Record<string, { title: string, icon: React.ReactNode, api: string, hasUpload?: boolean, limitKey: string }> = {
    images: { title: "Image Studio", icon: <ImageIcon />, api: "/api/image/generate", limitKey: "images" },
    videos: { title: "Cinema Engine", icon: <Video />, api: "/api/video/generate", limitKey: "videos" },
    music: { title: "Sound Forge", icon: <Music />, api: "/api/music/generate", limitKey: "music" },
    docs: { title: "Doc Analyzer", icon: <FileText />, api: "/api/analyze/doc", hasUpload: true, limitKey: "docs" },
    vision: { title: "Vision Helper", icon: <Camera />, api: "/api/analyze/vision", hasUpload: true, limitKey: "vision" }
  };

  const current = configs[type];

  const handleGenerate = async () => {
    if (!prompt && !file) return;
    setError(null);

    // Quota Check
    if (userProfile) {
      const plan = userProfile.plan || 'free';
      const usage = userProfile.usage?.[current.limitKey] || 0;
      const limit = PLAN_LIMITS[plan]?.[current.limitKey] ?? 0;

      if (usage >= limit) {
        setError(`Limit reached for ${current.title}. Upgrade to NOVA Pro for unlimited access.`);
        return;
      }
    }

    setIsLoading(true);
    setOutput(null);

    try {
      let body: any;
      let headers: any = { "Content-Type": "application/json" };

      if (current.hasUpload && file) {
        body = new FormData();
        body.append(type === "docs" ? "doc" : "image", file);
        body.append("prompt", prompt);
        headers = {}; 
      } else {
        body = JSON.stringify({ prompt });
      }

      const res = await fetch(current.api, {
        method: "POST",
        headers,
        body
      });

      const data = await res.json();
      if (data.error) throw new Error(data.error);
      
      setOutput(data.output || data.result);

      // Increment Usage
      if (userProfile?.uid) {
        const userRef = doc(db, "users", userProfile.uid);
        const newUsage = { ...userProfile.usage, [current.limitKey]: (userProfile.usage?.[current.limitKey] || 0) + 1 };
        await setDoc(userRef, { usage: newUsage, updatedAt: serverTimestamp() }, { merge: true });
      }

    } catch (err: any) {
      setError(err.message || "An error occurred during generation.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-12 fade-in">
      <div className="flex items-center gap-4 mb-12">
        <div className="p-3 bg-white text-black rounded-2xl">{current.icon}</div>
        <h2 className="text-3xl font-bold">{current.title}</h2>
      </div>

      <GlassCard className="mb-12">
        <div className="space-y-6">
          {current.hasUpload && (
            <div 
              className={cn(
                "border-2 border-dashed border-white/10 rounded-2xl p-10 flex flex-col items-center justify-center transition-all hover:border-white/30 cursor-pointer",
                file ? "bg-white/5 border-white/40" : "bg-transparent"
              )}
              onClick={() => document.getElementById("file-upload")?.click()}
            >
              <input 
                id="file-upload" 
                type="file" 
                className="hidden" 
                onChange={(e) => setFile(e.target.files?.[0] || null)} 
              />
              {file ? (
                <div className="text-center">
                  <CheckCircle2 className="mx-auto mb-2 text-white" />
                  <p className="text-sm font-bold">{file.name}</p>
                  <p className="text-xs text-white/40 mt-1">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              ) : (
                <>
                  <Plus className="mb-4 text-white/40" />
                  <p className="text-sm font-bold">Select File</p>
                  <p className="text-xs text-white/30 mt-2">Upload any image or document for processing</p>
                </>
              )}
            </div>
          )}
          
          <div>
            <label className="text-[10px] text-white/40 uppercase tracking-widest mb-2 block font-bold">Prompt Operative</label>
            <textarea 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe what you want to create..."
              className="w-full bg-white/5 border border-white/10 focus:border-white/30 rounded-2xl p-4 focus:outline-none resize-none h-32 transition-all"
            />
          </div>

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex flex-col gap-4">
              <p className="text-sm text-red-500 font-medium">{error}</p>
              {error.includes("Limit reached") && (
                <Button variant="primary" className="w-fit py-2" onClick={() => setView("pricing")}>
                  View Plans
                </Button>
              )}
            </div>
          )}

          <Button 
            variant="primary" 
            className="w-full h-14 text-lg font-bold" 
            onClick={handleGenerate}
            disabled={isLoading}
          >
            {isLoading ? "Processing Strategy..." : "Execute Generation"}
          </Button>
        </div>
      </GlassCard>

      <AnimatePresence>
        {output && (
          <motion.div 
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
          >
            <GlassCard>
              <div className="flex justify-between items-center mb-6">
                <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Generated Output</p>
                <div className="flex gap-2">
                  <Button variant="secondary" className="py-2 px-3 self-end" onClick={() => {
                    const link = document.createElement('a');
                    link.href = output;
                    link.download = `nova-${type}-${Date.now()}`;
                    link.click();
                  }}><Download size={16} /></Button>
                </div>
              </div>
              <div className="rounded-xl overflow-hidden bg-black/40 border border-white/5">
                {type === "images" && <img src={output} alt="Generated" className="w-full h-auto" referrerPolicy="no-referrer" />}
                {type === "videos" && <video src={output} controls className="w-full h-auto" />}
                {type === "music" && <audio src={output} controls className="w-full p-4" />}
                {(type === "docs" || type === "vision") && (
                  <div className="p-8 prose prose-invert max-w-none">
                    <ReactMarkdown>{output}</ReactMarkdown>
                  </div>
                )}
              </div>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// --- View: Landing ---
const LandingPage = ({ onStart }: { onStart: () => void }) => {
  return (
    <div className="min-h-screen bg-black overflow-hidden selection:bg-white selection:text-black">
      {/* Background elements */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-white/5 blur-[120px] rounded-full animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-white/5 blur-[120px] rounded-full animate-pulse [animation-delay:2s]" />
      </div>

      <nav className="fixed top-0 left-0 right-0 z-50 p-6 flex justify-between items-center glass-dark">
        <div className="flex items-center gap-2 font-bold text-2xl tracking-tighter italic">
          <Terminal size={24} /> NOVA
        </div>
        <div className="hidden md:flex gap-10 text-sm font-medium text-white/60">
          <button className="hover:text-white transition-colors">OS Features</button>
          <button className="hover:text-white transition-colors">Architecture</button>
          <button className="hover:text-white transition-colors">Pricing</button>
        </div>
        <Button onClick={onStart}>Launch Terminal</Button>
      </nav>

      <main className="relative z-10 pt-40 px-6 pb-20">
        <div className="max-w-6xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-32"
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold tracking-[0.2em] uppercase mb-10">
              <Sparkles size={14} className="text-white" /> AI OPERATING SYSTEM v.2.0
            </div>
            <h1 className="text-6xl md:text-[120px] font-bold leading-[0.9] tracking-tighter mb-10">
              The Architecture <br /> of Future <span className="text-white/20">Thought.</span>
            </h1>
            <p className="text-xl md:text-2xl text-white/50 max-w-2xl mx-auto mb-16 leading-relaxed">
              Experience the next evolution of human-machine synergy. All-in-one AI platform designed for elite creators.
            </p>
            <div className="flex flex-col md:flex-row gap-6 justify-center items-center">
              <button 
                onClick={onStart}
                className="group relative px-10 py-5 bg-white text-black font-bold text-lg rounded-2xl overflow-hidden hover:scale-105 active:scale-95 transition-all"
              >
                <div className="absolute inset-0 bg-black/5 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                <span className="relative z-10 flex items-center gap-2 italic">
                  Initialize NOVA OS <ArrowRight size={20} />
                </span>
              </button>
              <button className="px-10 py-5 glass hover:bg-white/10 text-white font-bold text-lg rounded-2xl transition-all">
                View Documentation
              </button>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-40">
             <GlassCard className="flex flex-col gap-10">
               <div>
                <MessageSquare size={32} strokeWidth={1.5} className="mb-6" />
                <h3 className="text-2xl font-bold mb-4 italic">Neural Chat</h3>
                <p className="text-white/40 leading-relaxed">Real-time reasoning powered by llama3, optimized for logic, coding, and creative strategy.</p>
               </div>
               <div className="pt-8 border-t border-white/5 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/30">
                 <Zap size={14} /> Ultra Fast Processing
               </div>
             </GlassCard>
             <GlassCard className="flex flex-col gap-10">
               <div>
                <ImageIcon size={32} strokeWidth={1.5} className="mb-6" />
                <h3 className="text-2xl font-bold mb-4 italic">Visual Engine</h3>
                <p className="text-white/40 leading-relaxed">Studio-grade image and video generation. Text to immersive reality in seconds.</p>
               </div>
               <div className="pt-8 border-t border-white/5 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/30">
                 <Crown size={14} /> 4K Rendering Support
               </div>
             </GlassCard>
             <GlassCard className="flex flex-col gap-10">
               <div>
                <Shield size={32} strokeWidth={1.5} className="mb-6" />
                <h3 className="text-2xl font-bold mb-4 italic">Core Projects</h3>
                <p className="text-white/40 leading-relaxed">Integrated document analysis and project organization for high-stakes workflows.</p>
               </div>
               <div className="pt-8 border-t border-white/5 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/30">
                 <LayoutGrid size={14} /> Persistent Intelligence
               </div>
             </GlassCard>
          </div>

          {/* Pricing Preview */}
          <PricingView />

          <footer className="mt-40 pt-20 border-t border-white/5 grid grid-cols-1 md:grid-cols-4 gap-12 text-white/30 text-sm">
            <div className="md:col-span-2">
               <div className="flex items-center gap-2 font-bold text-white text-xl tracking-tighter italic mb-6">
                <Terminal size={20} /> NOVA
              </div>
              <p className="max-w-xs leading-relaxed">
                The definitive AI operating system for the next generation of digital pioneers.
              </p>
            </div>
            <div className="space-y-4">
              <p className="text-white font-bold uppercase text-[10px] tracking-widest">Platform</p>
              <p className="hover:text-white cursor-pointer transition-colors">Neural OS</p>
              <p className="hover:text-white cursor-pointer transition-colors">Project Hub</p>
              <p className="hover:text-white cursor-pointer transition-colors">Enterprise</p>
            </div>
            <div className="space-y-4">
               <p className="text-white font-bold uppercase text-[10px] tracking-widest">Connect</p>
               <div className="flex gap-4">
                 <Github size={20} />
                 <TrendingUp size={20} />
                 <Globe size={20} />
               </div>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
};

// --- Root Component ---
export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [view, setView] = useState<View>("landing");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [chats, setChats] = useState<any[]>([]);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const userDoc = await getDoc(doc(db, "users", u.uid));
          if (!userDoc.exists()) {
            const initialProfile = {
              uid: u.uid,
              email: u.email,
              displayName: u.displayName,
              plan: 'free',
              usage: { chat: 0, image: 0, video: 0, music: 0 },
              updatedAt: serverTimestamp()
            };
            await setDoc(doc(db, "users", u.uid), initialProfile);
            setUserProfile(initialProfile);
          } else {
            setUserProfile(userDoc.data());
          }
          // Sync User Profile
          onSnapshot(doc(db, "users", u.uid), (doc) => {
            if (doc.exists()) setUserProfile(doc.data());
          });

          setView("dashboard");
          
          const q = query(collection(db, "chats"), where("userId", "==", u.uid), orderBy("updatedAt", "desc"));
          onSnapshot(q, (snapshot) => {
            setChats(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
          });

        } catch (err) {
          console.error("Profile Error:", err);
        }
      } else {
        setView("landing");
        setUserProfile(null);
        setChats([]);
      }
    });
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error(err);
    }
  };

  const navItems = [
    { id: "dashboard", label: "Overview", icon: <LayoutGrid size={20} /> },
    { id: "chat", label: "Neural Chat", icon: <MessageSquare size={20} /> },
    { id: "images", label: "Image Studio", icon: <ImageIcon size={20} /> },
    { id: "videos", label: "Cinema Engine", icon: <Video size={20} /> },
    { id: "music", label: "Sound Forge", icon: <Music size={20} /> },
    { id: "docs", label: "Doc Analyzer", icon: <FileText size={20} /> },
    { id: "vision", label: "Vision Helper", icon: <Camera size={20} /> },
    { id: "pricing", label: "Subscription", icon: <Crown size={20} /> },
    { id: "settings", label: "System Config", icon: <Settings size={20} /> },
  ];

  if (view === "landing") return <LandingPage onStart={() => user ? setView("dashboard") : handleLogin()} />;

  return (
    <div className="flex h-screen bg-black overflow-hidden font-sans">
      {/* Mobile Menu Toggle */}
      <button 
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        className="fixed top-6 right-6 z-[60] p-3 glass rounded-2xl md:hidden"
      >
        {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ width: isSidebarOpen ? 280 : 0, opacity: isSidebarOpen ? 1 : 0 }}
        className={cn(
          "h-full glass-dark border-r border-white/5 flex flex-col z-50 overflow-hidden",
          !isSidebarOpen && "md:w-0"
        )}
      >
        <div className="p-8 flex items-center justify-between mb-8">
           <div className="flex items-center gap-2 font-bold text-xl tracking-tighter italic">
            <Terminal size={20} /> NOVA
          </div>
        </div>

        <nav className="flex-1 px-4 space-y-2 overflow-y-auto custom-scrollbar">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id as View)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all duration-300 font-medium group",
                view === item.id 
                  ? "bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.1)]" 
                  : "text-white/40 hover:text-white hover:bg-white/5"
              )}
            >
              <span className={cn("transition-transform duration-300", view === item.id ? "scale-110" : "group-hover:scale-110")}>
                {item.icon}
              </span>
              <span className="text-sm">{item.label}</span>
              {item.id === "pricing" && <span className="ml-auto text-[8px] bg-white/10 px-1.5 py-0.5 rounded-full uppercase tracking-widest">Offers</span>}
            </button>
          ))}
        </nav>

        <div className="p-6 mt-auto">
          <div className="glass p-4 rounded-3xl flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center overflow-hidden">
              {user?.photoURL ? <img src={user.photoURL} alt="User" /> : <User size={20} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate">{user?.displayName || "Agent operative"}</p>
              <p className="text-[10px] text-white/30 truncate uppercase tracking-widest">{user?.email}</p>
            </div>
            <button 
              onClick={() => auth.signOut()}
              className="p-2 text-white/40 hover:text-white hover:bg-white/5 rounded-xl transition-all"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 relative overflow-hidden flex flex-col">
        {/* Top Header */}
        <header className="p-8 flex justify-between items-center border-b border-white/5 glass-dark z-40">
          <div className="flex items-center gap-4">
            {!isSidebarOpen && (
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 glass rounded-xl hover:bg-white/10 transition-all"
              >
                <Menu size={18} />
              </button>
            )}
            <h2 className="text-sm font-bold uppercase tracking-[0.2em] italic text-white/40">
              {view === "dashboard" ? "Systems Overview" : navItems.find(n => n.id === view)?.label}
            </h2>
          </div>
          <div className="flex items-center gap-4">
             <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[10px] font-bold uppercase tracking-widest text-white/40">
               <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" /> Live System Status
             </div>
             <PremiumBadge />
          </div>
        </header>

        {/* Dynamic Content */}
        <div className="flex-1 overflow-y-auto relative z-10 custom-scrollbar">
          <AnimatePresence mode="wait">
            {view === "dashboard" && <DashboardMain key="dash" setView={setView} />}
            {view === "chat" && <ChatView key="chat" />}
            {["images", "videos", "music", "docs", "vision"].includes(view) && (
              <GenerationView key={view} type={view as any} userProfile={userProfile} setView={setView} />
            )}
            {view === "pricing" && <PricingView key="pricing" />}
            {view === "settings" && (
              <div className="max-w-4xl mx-auto p-12 fade-in">
                 <h2 className="text-3xl font-bold mb-12">System Configurations</h2>
                 <div className="space-y-6">
                    <GlassCard>
                       <h3 className="text-lg font-bold mb-6 italic">Interface Settings</h3>
                       <div className="space-y-4">
                          <div className="flex justify-between items-center py-4 border-b border-white/5">
                            <div>
                               <p className="font-bold">Futuristic Animations</p>
                               <p className="text-xs text-white/40">Enable custom framer-motion transitions</p>
                            </div>
                            <div className="w-12 h-6 bg-white rounded-full p-1 cursor-pointer">
                               <div className="w-4 h-4 bg-black rounded-full ml-auto" />
                            </div>
                          </div>
                          <div className="flex justify-between items-center py-4 border-b border-white/5">
                            <div>
                               <p className="font-bold">Monochrome High-Contrast</p>
                               <p className="text-xs text-white/40">Optimize UI for extreme black/white depth</p>
                            </div>
                            <div className="w-12 h-6 bg-white/10 rounded-full p-1 cursor-pointer">
                               <div className="w-4 h-4 bg-white/40 rounded-full" />
                            </div>
                          </div>
                       </div>
                    </GlassCard>
                    <GlassCard>
                       <h3 className="text-lg font-bold mb-6 italic">AI Operative Config</h3>
                       <div className="space-y-4">
                          <div>
                            <label className="text-[10px] text-white/40 uppercase tracking-widest mb-2 block font-bold">Inference Speed</label>
                            <select className="w-full bg-white/5 border border-white/10 rounded-xl p-3 focus:outline-none focus:border-white/30 text-sm">
                              <option>Ultra ( llama3-70b )</option>
                              <option>Balanced ( gemini-3-flash )</option>
                              <option>Developer ( Groq Default )</option>
                            </select>
                          </div>
                       </div>
                    </GlassCard>
                 </div>
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* Global Abstract BG Overlay */}
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-white/5 filter blur-[100px] rounded-full animate-pulse" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-white/5 filter blur-[100px] rounded-full animate-pulse [animation-delay:3s]" />
        </div>
      </main>
    </div>
  );
}

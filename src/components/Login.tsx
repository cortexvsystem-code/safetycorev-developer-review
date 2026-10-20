import React, { useState } from 'react';
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth, isFirebaseConfigured } from "../lib/firebase";
import { Card, Button, Label, Badge } from "./UI";
import { Shield, AlertCircle, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) return;

    setError(null);
    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      console.error("Login error:", err);
      // More user friendly error mapping
      let msg = "Failed to sign in. Please check your credentials.";
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        msg = "Invalid email or password.";
      } else if (err.code === 'auth/invalid-email') {
        msg = "Invalid email format.";
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4 font-sans">
        <Card className="max-w-md w-full p-8 space-y-6 text-center">
          <div className="flex justify-center">
             <div className="w-12 h-12 bg-slate-900 rounded flex items-center justify-center">
                <Shield className="text-white w-7 h-7" />
             </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">SafetyCoreV Google Foundation V1.1</h1>
            <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">Firebase Configuration Pending</p>
          </div>
          <div className="p-4 bg-amber-50 border border-amber-100 rounded-sm text-left">
             <div className="flex items-center gap-2 mb-2">
                <AlertCircle size={16} className="text-amber-600" />
                <span className="text-xs font-bold text-amber-900 uppercase">Action Required</span>
             </div>
             <p className="text-[11px] text-amber-800 leading-relaxed">
                The application is waiting for environment variables. Please provide the required VITE_FIREBASE_* keys in the platform settings to enable identity governance.
             </p>
          </div>
          <div className="flex flex-col gap-2 pt-4">
             <div className="flex justify-between text-[10px] uppercase font-bold text-slate-400">
                <span>Firebase Client</span>
                <span className="text-amber-500">PENDING</span>
             </div>
             <div className="h-1 bg-slate-100 rounded-full w-full" />
          </div>
          <p className="text-[10px] text-slate-400 italic">
            Foundational systems remain locked until identity bridge is established.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-4 font-sans">
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full"
      >
        <Card className="p-8 space-y-6 shadow-sm">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="w-14 h-14 bg-slate-900 rounded flex items-center justify-center shadow-lg shadow-slate-200">
              <Shield className="text-white w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">SafetyCoreV Google Foundation V1.1</h1>
              <p className="text-sm text-slate-500 font-medium">FMCSA Safety Consulting Operating System</p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
               <Badge variant="success" className="text-[8px] px-2 py-1">FB_CLIENT_READY</Badge>
               <Badge variant="neutral" className="text-[8px] px-2 py-1">EMAIL_AUTH</Badge>
               <Badge variant="info" className="text-[8px] px-2 py-1">PHASE_3A_9</Badge>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Identity / Work Email</Label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="review-1spphn1@example.invalid"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-sm focus:outline-none focus:ring-1 focus:ring-slate-400 placeholder:text-slate-300 transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <Label htmlFor="password">Security Key / Password</Label>
              </div>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded text-sm focus:outline-none focus:ring-1 focus:ring-slate-400 placeholder:text-slate-300 transition-all"
              />
            </div>

            {error && (
              <motion.div 
                initial={{ opacity: 0, x: -10 }} 
                animate={{ opacity: 1, x: 0 }}
                className="p-3 bg-red-50 border border-red-100 rounded-sm text-[11px] text-red-700 flex items-start gap-2.5"
              >
                 <AlertCircle size={14} className="mt-0.5 shrink-0" />
                 <span className="font-medium leading-relaxed">{error}</span>
              </motion.div>
            )}

            <Button 
              type="submit" 
              className="w-full h-11 gap-2.5 font-bold tracking-tight" 
              disabled={loading}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify Identity & Enter Platform"}
            </Button>
          </form>

          <div className="pt-6 border-t border-slate-100 space-y-3">
             <p className="text-[10px] text-slate-400 leading-relaxed text-center italic">
                First platform user must be created manually in Firebase Console for this phase. Public signup is disabled until role/bootstrap governance is built.
             </p>
             <div className="flex justify-between items-center text-[9px] font-mono text-slate-300 uppercase tracking-tighter">
                <span>Firestore: Vault Locked</span>
                <span>Mode: Auth Shell Shell</span>
             </div>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}

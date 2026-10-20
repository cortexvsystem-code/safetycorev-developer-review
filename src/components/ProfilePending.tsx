import React from 'react';
import { Card, Button, Label, Badge } from './UI';
import { Shield, Database, Lock, CheckCircle2, AlertTriangle, LogOut } from 'lucide-react';
import { auth } from '../lib/firebase';
import { signOut } from 'firebase/auth';

interface ProfilePendingProps {
  email: string | null;
  uid: string | null;
  status: 'PENDING' | 'ERROR' | 'MISSING';
}

export function ProfilePending({ email, uid, status }: ProfilePendingProps) {
  const handleLogout = () => {
    if (auth) signOut(auth);
  };

  const maskedUid = uid ? `${uid.substring(0, 4)}••••${uid.substring(uid.length - 4)}` : 'UNKNOWN';

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-6 font-sans">
      <Card className="max-w-2xl w-full p-0 overflow-hidden shadow-xl border-t-4 border-indigo-600">
        <div className="grid grid-cols-12">
          {/* Left Panel - Info */}
          <div className="col-span-12 md:col-span-12 p-8 space-y-6">
            <div className="flex items-center justify-between">
               <div className="w-12 h-12 bg-slate-900 rounded flex items-center justify-center">
                  <Shield className="text-white w-7 h-7" />
               </div>
               <Badge variant="warning" className="uppercase tracking-tighter px-3">Identity Governance: Stage 2</Badge>
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Master Admin Profile Not Found</h1>
              <p className="text-sm text-slate-500">Firebase Auth verified your identity, but no platform profile exists in Firestore.</p>
            </div>

            <div className="grid grid-cols-2 gap-4 py-4">
               <div className="p-3 bg-slate-50 border border-slate-100 rounded-sm">
                  <Label className="block mb-1">Authenticated Email</Label>
                  <p className="text-[11px] font-bold text-slate-900 truncate">{email || 'Unknown'}</p>
               </div>
               <div className="p-3 bg-slate-50 border border-slate-100 rounded-sm">
                  <Label className="block mb-1">Firebase UID (Masked)</Label>
                  <p className="text-[11px] font-mono text-slate-500">{maskedUid}</p>
               </div>
            </div>

            <section className="space-y-3">
               <Label className="block border-b border-slate-100 pb-1">Setup Checklist for Step 3A-10</Label>
               <div className="space-y-2.5">
                  <CheckItem 
                    label="Firebase Auth verified" 
                    checked={true} 
                    desc="Identity confirmed via Email/Password provider." 
                  />
                  <CheckItem 
                    label="Firestore User Document" 
                    checked={status === 'ERROR'} 
                    desc={`Required path: platformUsers/${uid || '{uid}'}`} 
                    error={status === 'MISSING'}
                  />
                  <CheckItem 
                    label="Platform Role Assigned" 
                    checked={false} 
                    desc="Required role: PLATFORM_OWNER or MASTER_ADMIN" 
                  />
                  <CheckItem 
                    label="Security Rules Deployment" 
                    checked={false} 
                    desc="Rules must allow read for path based on auth.uid." 
                  />
               </div>
            </section>

            <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-sm space-y-2">
               <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs uppercase tracking-tight">
                  <AlertTriangle size={14} className="text-indigo-600" />
                  Next Implementation Step
               </div>
               <p className="text-[11px] text-indigo-700 leading-relaxed">
                  To complete this phase, manually create the <strong>platformUsers</strong> collection in the Firebase Console and add a document with your UID as the ID. Include fields: <strong>role: "PLATFORM_OWNER"</strong> and <strong>accountStatus: "ACTIVE"</strong>.
               </p>
            </div>

            <div className="flex gap-3 pt-4">
               <Button onClick={() => window.location.reload()} className="flex-1 gap-2">
                  <Database size={16} /> Re-scan for Profile
               </Button>
               <Button variant="outline" onClick={handleLogout} className="flex-1 gap-2 group hover:border-red-200 hover:text-red-600">
                  <LogOut size={16} className="group-hover:text-red-500" /> Terminate Session
               </Button>
            </div>

            <p className="text-[10px] text-slate-400 italic text-center pt-2">
               Warning: Frontend is not the security boundary. Platform access requires deep Firestore governance.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function CheckItem({ label, checked, desc, error }: { label: string; checked: boolean; desc: string; error?: boolean }) {
  return (
    <div className="flex gap-3 items-start">
      <div className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
        checked ? 'bg-emerald-500 border-emerald-500' : error ? 'bg-red-50 border-red-200' : 'bg-slate-100 border-slate-200'
      }`}>
        {checked && <CheckCircle2 size={10} className="text-white" />}
        {error && <Lock size={10} className="text-red-400" />}
      </div>
      <div className="min-w-0">
        <p className={`text-[11px] font-bold leading-tight ${checked ? 'text-slate-900' : 'text-slate-400'}`}>{label}</p>
        <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{desc}</p>
      </div>
    </div>
  );
}

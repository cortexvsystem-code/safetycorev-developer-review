import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

type State = { error: Error | null };

export class AppErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('SafetyCoreV runtime error:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#f8fafc',padding:24,fontFamily:'Inter,system-ui,sans-serif'}}>
        <div style={{width:'min(760px,100%)',background:'#fff',border:'1px solid #fecaca',borderRadius:12,padding:24,boxShadow:'0 18px 50px rgba(15,23,42,.12)'}}>
          <div style={{display:'flex',gap:12,alignItems:'flex-start'}}>
            <div style={{width:42,height:42,borderRadius:9,display:'grid',placeItems:'center',background:'#fef2f2',color:'#b91c1c'}}><AlertTriangle size={22}/></div>
            <div style={{flex:1}}>
              <div style={{fontSize:11,fontWeight:800,letterSpacing:'.1em',color:'#991b1b'}}>SAFETYCOREV RUNTIME PROTECTION</div>
              <h1 style={{fontSize:22,margin:'4px 0 6px',color:'#172033'}}>The application hit a runtime error</h1>
              <p style={{fontSize:13,color:'#64748b',lineHeight:1.5,margin:'0 0 12px'}}>The app did not silently fail to a white screen. The first runtime error is shown below so it can be corrected.</p>
              <pre style={{whiteSpace:'pre-wrap',wordBreak:'break-word',fontSize:12,lineHeight:1.5,background:'#0f172a',color:'#e2e8f0',borderRadius:8,padding:12,maxHeight:220,overflow:'auto'}}>{this.state.error.message}</pre>
              <button onClick={()=>window.location.reload()} style={{marginTop:12,height:34,padding:'0 13px',display:'inline-flex',alignItems:'center',gap:7,border:'1px solid #cbd5e1',borderRadius:7,background:'#fff',fontWeight:700,fontSize:12,cursor:'pointer'}}><RefreshCw size={14}/> Reload application</button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}

import React, { useEffect, useMemo, useState } from "react";
import FinanceModules from "./FinanceModules.jsx";
import ReferralModule from "./ReferralModule.jsx";
import BetaModule from "./BetaModule.jsx";\nimport Vision2030Module from "./Vision2030Module.jsx";
import { createClient } from "@supabase/supabase-js";
import { BarChart3, BriefcaseBusiness, Building2, CircleDollarSign, Download, Eye, EyeOff, FileUp, LayoutDashboard, LogOut, Plus, Settings, Target, Trash2, Pencil, RefreshCw, ShieldCheck, Wallet, PiggyBank, Gift, MessageSquare } from "lucide-react";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

const TYPES = [
  { id: "stock", label: "Stocks", icon: BriefcaseBusiness, fields: [["name","Stock / company"],["market","Market"],["currency","Currency"],["quantity","Shares / units","number"],["average_cost","Average cost","number"],["market_value","Current value","number"]] },
  { id: "unit_trust", label: "Unit trusts", icon: Building2, fields: [["name","Fund name"],["provider","Provider"],["currency","Currency"],["units","Units","number"],["value","Current value","number"]] },
  { id: "fixed_income", label: "Fixed income & cash", icon: CircleDollarSign, fields: [["name","Account / instrument"],["category","Type"],["currency","Currency"],["amount","Amount","number"],["rate","Annual rate (%)","number"],["maturity","Maturity date","date"]] },
  { id: "income", label: "Income log", icon: BarChart3, fields: [["source","Income source"],["category","Category"],["currency","Currency"],["amount","Amount","number"],["date","Date","date"],["notes","Notes"]] },
  { id: "target", label: "Targets & plan", icon: Target, fields: [["name","Target / holding"],["market","Market"],["currency","Currency"],["target_amount","Target amount","number"],["deadline","Target date","date"],["notes","Notes"]] }
];
const MARKETS = ["NSE","USE","RSE","DSE","Global"];
const CURRENCIES = ["KES","USD","EUR","GBP","TZS","UGX","RWF"];
const blank = (type) => Object.fromEntries((TYPES.find(t=>t.id===type)?.fields || []).map(([k])=>[k,""]));
const money = (n,c="KES") => `${c} ${Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2})}`;

export default function App() {
  const [session,setSession] = useState(null);
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [authMode,setAuthMode] = useState("signin");
  const [records,setRecords] = useState([]);
  const [tab,setTab] = useState("dashboard");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [privacy,setPrivacy] = useState(false);
  const [modal,setModal] = useState(null);
  const [form,setForm] = useState({});
  const [editing,setEditing] = useState(null);
  const [baseCurrency,setBaseCurrency] = useState("KES");
  const [fx,setFx] = useState({KES:1,USD:130,EUR:140,GBP:165,TZS:0.05,UGX:0.035,RWF:0.10});

  useEffect(()=>{
    if (!supabase) return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{ if(session) loadRecords(); },[session]);
  async function loadRecords(){
    if(!supabase || !session) return;
    setBusy(true);
    const {data,error}=await supabase.from("portfolio_records").select("*").order("created_at",{ascending:false});
    if(error) setNotice(error.message); else setRecords(data||[]);
    setBusy(false);
  }
  async function authenticate(e){
    e.preventDefault(); if(!supabase){setNotice("Add your Supabase project URL and key to enable accounts.");return;}
    setBusy(true);
    const result=authMode==="signup"
      ? await supabase.auth.signUp({email,password})
      : await supabase.auth.signInWithPassword({email,password});
    if(result.error) setNotice(result.error.message);
    else setNotice(authMode==="signup" ? "Account request submitted. Check your email if confirmation is enabled." : "Signed in.");
    setBusy(false);
  }
  async function signOut(){await supabase?.auth.signOut();setSession(null);setRecords([]);}
  function openAdd(type){setEditing(null);setForm(blank(type));setModal(type);}
  function openEdit(rec){setEditing(rec.id);setForm({...blank(rec.record_type),...rec.data});setModal(rec.record_type);}
  async function saveRecord(e){
    e.preventDefault(); if(!session || !supabase) return;
    setBusy(true);
    const payload={user_id:session.user.id,record_type:modal,data:form,updated_at:new Date().toISOString()};
    const result=editing
      ? await supabase.from("portfolio_records").update(payload).eq("id",editing)
      : await supabase.from("portfolio_records").insert(payload);
    if(result.error) setNotice(result.error.message);
    else {setNotice("Saved.");setModal(null);await loadRecords();}
    setBusy(false);
  }
  async function deleteRecord(id){
    if(!confirm("Delete this record permanently?")) return;
    const {error}=await supabase.from("portfolio_records").delete().eq("id",id);
    if(error) setNotice(error.message); else {setNotice("Record deleted.");loadRecords();}
  }
  function exportBackup(){
    const blob=new Blob([JSON.stringify({app:"Bahati Ventures Capital & Strategy",version:1,exportedAt:new Date().toISOString(),records:records.map(r=>({record_type:r.record_type,data:r.data}))},null,2)],{type:"application/json"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="bahati-ventures-backup.json";a.click();URL.revokeObjectURL(a.href);
  }
  async function importBackup(e){
    const file=e.target.files?.[0]; if(!file || !session || !supabase)return;
    try{
      const parsed=JSON.parse(await file.text());
      if(!Array.isArray(parsed.records)) throw new Error("This file is not a Bahati Ventures backup.");
      const rows=parsed.records.filter(r=>TYPES.some(t=>t.id===r.record_type)).map(r=>({user_id:session.user.id,record_type:r.record_type,data:r.data||{}}));
      if(rows.length){const {error}=await supabase.from("portfolio_records").insert(rows);if(error)throw error;}
      setNotice(`Imported ${rows.length} records.`);loadRecords();
    }catch(err){setNotice(err.message||"Import failed.");}
    e.target.value="";
  }
  const visibleRecords=records.filter(r=>r.record_type===tab);
  const countByType=Object.fromEntries(TYPES.map(t=>[t.id,records.filter(r=>r.record_type===t.id).length]));
  const totalByCurrency=useMemo(()=>{
    const totals={};
    records.forEach(r=>{
      const d=r.data||{}; const c=d.currency||"KES";
      const v=r.record_type==="stock"?d.market_value:r.record_type==="unit_trust"?d.value:r.record_type==="fixed_income"?d.amount:null;
      if(v!==null && v!=="" && Number.isFinite(Number(v))) totals[c]=(totals[c]||0)+Number(v);
    });
    return totals;
  },[records]);
  const convertedTotal=Object.entries(totalByCurrency).reduce((sum,[c,v])=>sum+v*(Number(fx[c])||0)/(Number(fx[baseCurrency])||1),0);
  const nav=[["dashboard","Dashboard",LayoutDashboard],...TYPES.map(t=>[t.id,t.label,t.icon]),["bank_accounts","Bank Accounts",Wallet],["sinking_funds","Sinking Funds",PiggyBank],["referrals","Refer & Earn",Gift],["beta","Feedback & Support",MessageSquare],["admin","Beta Admin",ShieldCheck],["vision2030","Vision 2030",Target],["settings","Settings",Settings]];
  if(!supabase || !session) return <div className="auth-shell"><div className="auth-brand"><img src="/bahati-monogram.svg" alt="Bahati BV" /><div><span>BAHATI GROUP</span><strong>BAHATI VENTURES</strong><small>CAPITAL & STRATEGY</small></div></div><p className="auth-tagline">ANCHOR. SCALE. BUILD.</p><h1>Capital & Strategy</h1><p className="muted">A clearer view of your investments, savings and financial goals.</p>{!supabase?<div className="setup-card"><ShieldCheck/><h2>One-time cloud setup needed</h2><p>Connect a Supabase project to activate secure sign-in and cloud-saved records. Follow the setup guide in README.md after uploading this project.</p><ol><li>Create a free Supabase project.</li><li>Run <code>supabase/schema.sql</code> in its SQL Editor.</li><li>Add the project URL and public anon key to Vercel environment variables.</li></ol></div>:<form className="auth-card" onSubmit={authenticate}><h2>{authMode==="signin"?"Welcome back":"Create your account"}</h2><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" minLength="6" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={busy}>{busy?"Please wait…":authMode==="signin"?"Sign in":"Create account"}</button><button type="button" className="link-btn" onClick={()=>setAuthMode(authMode==="signin"?"signup":"signin")}>{authMode==="signin"?"Need an account? Sign up":"Already registered? Sign in"}</button></form>}{notice&&<p className="notice">{notice}</p>}<p className="tiny">No sample holdings or balances are preloaded.</p></div>;

  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><img className="sidebar-logo" src="/bahati-monogram.svg" alt="Bahati BV" /><div className="brand-copy"><b>BAHATI GROUP</b><span>BAHATI VENTURES</span><small>CAPITAL & STRATEGY</small></div></div><nav>{nav.map(([id,label,Icon])=><button key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}><Icon size={18}/>{label}</button>)}</nav><div className="side-bottom"><button onClick={()=>setPrivacy(!privacy)}>{privacy?<EyeOff size={17}/>:<Eye size={17}/>} {privacy?"Show values":"Hide values"}</button><button onClick={signOut}><LogOut size={17}/> Sign out</button></div></aside>
    <main className="main"><header><div><p className="eyebrow">BAHATI VENTURES · CAPITAL & STRATEGY</p><h1>{nav.find(n=>n[0]===tab)?.[1]||"Dashboard"}</h1></div><div className="header-actions"><span className="user-email">{session.user.email}</span><button className="icon-btn" onClick={loadRecords} title="Refresh"><RefreshCw size={18}/></button></div></header>
      {notice&&<div className="notice" onClick={()=>setNotice("")}>{notice} <span>×</span></div>}
      {tab==="dashboard"? <><section className="welcome"><div><p className="eyebrow light">YOUR FINANCIAL OVERVIEW</p><h2>Build with discipline.<br/>Grow with purpose.</h2><p>Track investments, income and targets in one place.</p></div><div className="welcome-symbol"><img src="/bahati-monogram.svg" alt="" /></div></section>
        <div className="metric-grid"><div className="metric"><span>Tracked portfolio value</span><strong>{privacy?"••••••":money(convertedTotal,baseCurrency)}</strong><small>Converted using your editable FX assumptions</small></div><div className="metric"><span>Total records</span><strong>{records.length}</strong><small>Across all sections</small></div><div className="metric"><span>Markets covered</span><strong>{new Set(records.map(r=>r.data?.market).filter(Boolean)).size}</strong><small>Markets with records</small></div></div>
        <section className="panel"><div className="panel-head"><div><h3>Portfolio sections</h3><p className="muted">Your records appear here as you add them.</p></div></div><div className="section-grid">{TYPES.map(t=><button className="section-tile" key={t.id} onClick={()=>setTab(t.id)}><t.icon/><b>{t.label}</b><strong>{countByType[t.id]||0}</strong><span>records</span></button>)}</div></section>
        <section className="panel"><div className="panel-head"><h3>Currency balances</h3><span className="muted">Asset entries only</span></div>{Object.keys(totalByCurrency).length===0?<p className="empty">No investment balances yet. Add your first record when ready.</p>:<div className="currency-list">{Object.entries(totalByCurrency).map(([c,v])=><div key={c}><b>{c}</b><span>{privacy?"••••••":money(v,c)}</span></div>)}</div>}</section>
      </>:tab==="bank_accounts" || tab==="sinking_funds"?<FinanceModules supabase={supabase} session={session} privacy={privacy} setNotice={setNotice} activeTab={tab}/>:tab==="referrals"?<ReferralModule supabase={supabase} session={session} setNotice={setNotice}/>:tab==="beta" || tab==="admin"?<BetaModule supabase={supabase} session={session} setNotice={setNotice}/>:tab==="vision2030"?<Vision2030Module supabase={supabase} session={session} privacy={privacy} setNotice={setNotice}/>:tab==="settings"?<><section className="panel"><h3>Preferences</h3><label className="field-inline">Base currency<select value={baseCurrency} onChange={e=>setBaseCurrency(e.target.value)}>{CURRENCIES.map(c=><option key={c}>{c}</option>)}</select></label><p className="muted">Enter your own indicative exchange rates. These are assumptions for display only, not live market rates.</p><div className="fx-grid">{CURRENCIES.map(c=><label key={c}>{c} per 1 {baseCurrency}<input type="number" step="any" value={fx[c]} onChange={e=>setFx({...fx,[c]:e.target.value})}/></label>)}</div></section><section className="panel"><h3>Backup & restore</h3><p className="muted">Download a copy of your records or import a previous Bahati Ventures JSON backup.</p><div className="toolbar"><button className="secondary" onClick={exportBackup}><Download size={17}/> Export backup</button><label className="secondary upload"><FileUp size={17}/> Import backup<input type="file" accept="application/json,.json" onChange={importBackup}/></label></div></section></>
      :<section className="panel"><div className="panel-head"><div><h3>{TYPES.find(t=>t.id===tab)?.label}</h3><p className="muted">Add, edit or remove your records.</p></div><button className="primary compact" onClick={()=>openAdd(tab)}><Plus size={17}/> Add record</button></div>{busy?<p className="empty">Loading…</p>:visibleRecords.length===0?<div className="empty">No records yet. Use “Add record” to enter your first item.</div>:<div className="records">{visibleRecords.map(rec=><RecordRow key={rec.id} rec={rec} privacy={privacy} onEdit={()=>openEdit(rec)} onDelete={()=>deleteRecord(rec.id)}/>)}</div>}</section>}
      <footer><strong>BAHATI GROUP</strong><span> · Bahati Ventures Capital & Strategy · Private portfolio workspace</span></footer>
    </main>
    {modal&&<div className="modal-backdrop" onClick={()=>setModal(null)}><form className="modal" onClick={e=>e.stopPropagation()} onSubmit={saveRecord}><div className="panel-head"><h2>{editing?"Edit":"Add"} {TYPES.find(t=>t.id===modal)?.label} record</h2><button type="button" className="close" onClick={()=>setModal(null)}>×</button></div>{TYPES.find(t=>t.id===modal).fields.map(([key,label,type])=><label key={key}>{label}{key==="market"?<select value={form[key]||""} onChange={e=>setForm({...form,[key]:e.target.value})}><option value="">Select market</option>{MARKETS.map(x=><option key={x}>{x}</option>)}</select>:key==="currency"?<select value={form[key]||"KES"} onChange={e=>setForm({...form,[key]:e.target.value})}>{CURRENCIES.map(x=><option key={x}>{x}</option>)}</select>:<input type={type==="number"?"number":type==="date"?"date":"text"} step={type==="number"?"any":undefined} value={form[key]||""} onChange={e=>setForm({...form,[key]:e.target.value})}/>}</label>)}<button className="primary" disabled={busy}>{busy?"Saving…":"Save record"}</button></form></div>}
  </div>;
}

function RecordRow({rec,privacy,onEdit,onDelete}){
  const d=rec.data||{}; const title=d.name||d.source||d.provider||"Untitled record";
  const value=d.market_value??d.value??d.amount??d.target_amount;
  return <div className="record-row"><div className="record-main"><b>{title}</b><span>{[d.market,d.provider,d.category,d.date].filter(Boolean).join(" · ")||rec.record_type.replace("_"," ")}</span></div><strong>{value!==undefined&&value!==""?(privacy?"••••••":money(value,d.currency||"KES")):"—"}</strong><div className="record-actions"><button title="Edit" onClick={onEdit}><Pencil size={16}/></button><button title="Delete" onClick={onDelete}><Trash2 size={16}/></button></div></div>;
}

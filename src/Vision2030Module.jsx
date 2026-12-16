import React, { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, RefreshCw, Target, Wallet, TrendingUp, BriefcaseBusiness, Download } from "lucide-react";

const DEFAULTS = {
  cashTarget: 150000, nseTarget: 50000, deadline: "2027-06-30",
  salary: 15000, salaryCash: 5000, salaryNse: 2000,
  startingCash: 0, startingNse: 25616.55, lendingCapital: 50000,
  lendingNsePct: 10, lendingMmfPct: 20, lendingBusinessPct: 70,
  nseReserve: 0
};
const today = () => new Date().toISOString().slice(0,10);
const fmt = n => "KES " + Number(n||0).toLocaleString("en-KE",{minimumFractionDigits:0,maximumFractionDigits:2});
const pct = n => (Number(n||0)).toFixed(1) + "%";

export default function Vision2030Module({supabase,session,privacy,setNotice}) {
  const [settings,setSettings]=useState(DEFAULTS);
  const [entries,setEntries]=useState([]);
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [showSettings,setShowSettings]=useState(false);
  const [form,setForm]=useState({kind:"cash_deposit",amount:"",bucket:"Etica MMF",date:today(),notes:""});
  const [error,setError]=useState("");
  const [tab,setTab]=useState("overview");

  async function load(){
    if(!supabase||!session)return;
    setLoading(true);
    const {data,error}=await supabase.from("vision2030_records").select("*").order("created_at",{ascending:false});
    if(error){setError(error.message);setLoading(false);return;}
    const rows=data||[];
    const cfg=rows.find(r=>r.record_type==="settings");
    if(cfg?.data)setSettings({...DEFAULTS,...cfg.data});
    setEntries(rows.filter(r=>r.record_type==="entry"));
    setLoading(false);
  }
  useEffect(()=>{load();},[session?.user?.id]);

  async function saveSettings(){
    setSaving(true);
    const {data,error}=await supabase.from("vision2030_records").select("id").eq("record_type","settings").maybeSingle();
    if(error){setError(error.message);setSaving(false);return;}
    const payload={user_id:session.user.id,record_type:"settings",data:settings,updated_at:new Date().toISOString()};
    const result=data?.id
      ? await supabase.from("vision2030_records").update(payload).eq("id",data.id)
      : await supabase.from("vision2030_records").insert(payload);
    if(result.error)setError(result.error.message);else setNotice("Vision 2030 plan settings saved.");
    setSaving(false);
  }
  async function addEntry(e){
    e.preventDefault();
    const amount=Number(form.amount);
    if(!Number.isFinite(amount)||amount<=0){setError("Enter an amount greater than zero.");return;}
    setSaving(true);
    const {error}=await supabase.from("vision2030_records").insert({user_id:session.user.id,record_type:"entry",data:{...form,amount},updated_at:new Date().toISOString()});
    if(error)setError(error.message);else{setForm({...form,amount:"",notes:""});await load();setNotice("Record saved.");}
    setSaving(false);
  }
  async function deleteEntry(id){
    if(!confirm("Delete this record?"))return;
    const {error}=await supabase.from("vision2030_records").delete().eq("id",id);
    if(error)setError(error.message);else await load();
  }
  function change(key,value){setSettings(s=>({...s,[key]:value}));}
  const totals=useMemo(()=>{
    let cash=Number(settings.startingCash||0),nse=Number(settings.startingNse||0),interest=0,biz=Number(settings.lendingCapital||0),broker=Number(settings.nseReserve||0);
    entries.slice().sort((a,b)=>String(a.data?.date||"").localeCompare(String(b.data?.date||""))).forEach(r=>{
      const d=r.data||{},v=Number(d.amount||0);
      if(d.kind==="cash_deposit")cash+=v;
      if(d.kind==="cash_withdrawal")cash-=v;
      if(d.kind==="nse_contribution")nse+=v;
      if(d.kind==="nse_snapshot")nse=v;
      if(d.kind==="lending_interest"){
        interest+=v;
        cash+=v*Number(settings.lendingMmfPct||0)/100;
        nse+=v*Number(settings.lendingNsePct||0)/100;
        biz+=v*Number(settings.lendingBusinessPct||0)/100;
      }
      if(d.kind==="business_capital_adjustment")biz+=v;
      if(d.kind==="broker_reserve")broker+=v;
    });
    return {cash:Math.max(0,cash),nse:Math.max(0,nse),interest,biz,broker,total:Math.max(0,cash)+Math.max(0,nse)};
  },[entries,settings]);
  const cashPct=Math.min(100,totals.cash/Math.max(1,Number(settings.cashTarget))*100);
  const nsePct=Math.min(100,totals.nse/Math.max(1,Number(settings.nseTarget))*100);
  const totalTarget=Number(settings.cashTarget)+Number(settings.nseTarget);
  const overallPct=Math.min(100,totals.total/Math.max(1,totalTarget)*100);
  const cashGap=Math.max(0,Number(settings.cashTarget)-totals.cash);
  const nseGap=Math.max(0,Number(settings.nseTarget)-totals.nse);
  const months=Math.max(1,Math.ceil((new Date(settings.deadline+"T00:00:00")-new Date())/(30.4375*86400000)));
  const cashMonthly=Number(settings.salaryCash||0),nseMonthly=Number(settings.salaryNse||0);
  const cashMonthlyWithLending=cashMonthly, nseMonthlyWithLending=nseMonthly;
  const cashMonths=cashMonthly>0?Math.ceil(cashGap/cashMonthly):null;
  const nseMonths=nseMonthly>0?Math.ceil(nseGap/nseMonthly):null;
  const baseMonths=Math.max(cashMonths??Infinity,nseMonths??Infinity);
  const cashOnTime=cashMonthly*months>=cashGap;
  const nseOnTime=nseMonthly*months>=nseGap;
  const fmtPrivacy=n=>privacy?"••••••":fmt(n);
  const kinds=[
    ["cash_deposit","Cash/MMF deposit"],["cash_withdrawal","Cash/MMF withdrawal"],
    ["nse_contribution","NSE contribution"],["nse_snapshot","Update NSE market value"],
    ["lending_interest","Record net lending interest"],["business_capital_adjustment","Lending capital adjustment"],
    ["broker_reserve","Broker cash reserve"]
  ];
  const labels=Object.fromEntries(kinds);
  const exportCsv=()=>{
    const rows=[["Date","Type","Amount","Account / bucket","Notes"],...entries.map(r=>[r.data.date,labels[r.data.kind]||r.data.kind,r.data.amount,r.data.bucket,r.data.notes])];
    const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\n");
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="bahati-vision2030-records.csv";a.click();URL.revokeObjectURL(a.href);
  };
  const Input=({label,k,step="1"})=><label className="v2030-field">{label}<input type="number" step={step} value={settings[k]} onChange={e=>change(k,e.target.value)}/></label>;
  return <div className="v2030">
    <section className="v2030-hero"><div><p className="eyebrow light">BAHATI VENTURES · VISION 2030</p><h2>Build your KES 200,000 foundation.</h2><p>Cash-rich savings and NSE ownership, tracked separately.</p></div><div className="v2030-hero-total">{fmtPrivacy(totals.total)}<small>Current combined target assets</small></div></section>
    {error&&<div className="notice" onClick={()=>setError("")}>{error} ×</div>}
    <div className="v2030-tabs"><button className={tab==="overview"?"selected":""} onClick={()=>setTab("overview")}>Overview</button><button className={tab==="records"?"selected":""} onClick={()=>setTab("records")}>Records</button><button className={tab==="plan"?"selected":""} onClick={()=>setTab("plan")}>Plan & assumptions</button></div>
    {tab==="overview"&&<>
      <div className="v2030-goals">
        <article className="v2030-goal"><div className="v2030-goal-head"><span><Wallet size={17}/> Cash-rich target</span><b>{pct(cashPct)}</b></div><strong>{fmtPrivacy(totals.cash)}</strong><small>of {fmt(settings.cashTarget)} · {fmtPrivacy(cashGap)} remaining</small><div className="v2030-track"><i style={{width:cashPct+"%"}}/></div><div className="v2030-goal-foot"><span>{fmt(settings.cashTarget)} target</span><b>{(totals.cash/Math.max(1,Number(settings.cashTarget))).toFixed(2)}×</b></div></article>
        <article className="v2030-goal"><div className="v2030-goal-head"><span><TrendingUp size={17}/> NSE portfolio target</span><b>{pct(nsePct)}</b></div><strong>{fmtPrivacy(totals.nse)}</strong><small>of {fmt(settings.nseTarget)} · {fmtPrivacy(nseGap)} remaining</small><div className="v2030-track blue"><i style={{width:nsePct+"%"}}/></div><div className="v2030-goal-foot"><span>{fmt(settings.nseTarget)} target</span><b>{(totals.nse/Math.max(1,Number(settings.nseTarget))).toFixed(2)}×</b></div></article>
      </div>
      <section className="panel"><div className="panel-head"><div><h3>Combined progress</h3><p className="muted">Cash + NSE market value. Lending principal is excluded.</p></div><b className="v2030-percent">{pct(overallPct)}</b></div><div className="v2030-track large"><i style={{width:overallPct+"%"}}/></div><div className="v2030-goal-foot"><span>{fmtPrivacy(totals.total)} accumulated</span><b>{fmt(totalTarget)} target</b></div></section>
      <div className="v2030-stats"><div><span>Cash target units</span><b>{(totals.cash/Math.max(1,Number(settings.cashTarget))).toFixed(2)} / 1.00</b></div><div><span>NSE target units</span><b>{(totals.nse/Math.max(1,Number(settings.nseTarget))).toFixed(2)} / 1.00</b></div><div><span>Lending capital (excluded)</span><b>{fmtPrivacy(totals.biz)}</b></div><div><span>Broker cash reserve (excluded from NSE value)</span><b>{fmtPrivacy(totals.broker)}</b></div></div>
      <section className="panel"><div className="panel-head"><div><h3>Time-to-target estimate</h3><p className="muted">Salary contributions only; excludes variable lending interest, dividends and market movements.</p></div></div><div className="v2030-estimates"><div><small>Cash-rich at {fmt(cashMonthly)}/month</small><strong>{cashMonths===null?"Not estimated":cashMonths+" months"}</strong><span>{cashOnTime?"On pace for deadline":"Beyond selected deadline"}</span></div><div><small>NSE at {fmt(nseMonthly)}/month</small><strong>{nseMonths===null?"Not estimated":nseMonths+" months"}</strong><span>{nseOnTime?"On pace for deadline":"Beyond selected deadline"}</span></div><div><small>Both goals complete</small><strong>{Number.isFinite(baseMonths)?baseMonths+" months":"Not estimated"}</strong><span>Simple contribution-only estimate</span></div></div></section>
      <section className="panel"><div className="panel-head"><div><h3>Record a transaction</h3><p className="muted">Record actual money movements. Loan principal repayments are not income.</p></div></div><form className="v2030-form" onSubmit={addEntry}><label>Record type<select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}>{kinds.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label><label>Amount (KES)<input type="number" min="0.01" step="0.01" required value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></label><label>Account / destination<input value={form.bucket} onChange={e=>setForm({...form,bucket:e.target.value})} placeholder="Etica MMF, NSE, etc."/></label><label>Date<input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label><label className="v2030-wide">Notes<input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Optional details"/></label><button className="primary" disabled={saving}><Plus size={16}/> Save record</button></form></section>
    </>}
    {tab==="records"&&<section className="panel"><div className="panel-head"><div><h3>Transaction history</h3><p className="muted">{entries.length} records · Edit by deleting an incorrect entry and adding the corrected one.</p></div><button className="secondary" onClick={exportCsv}><Download size={16}/> Export CSV</button></div>{loading?<p className="empty">Loading…</p>:entries.length===0?<p className="empty">No records yet. Start by entering your actual balances and monthly transactions.</p>:<div className="v2030-records">{entries.map(r=><div className="v2030-record" key={r.id}><div><b>{labels[r.data.kind]||r.data.kind}</b><small>{r.data.date} · {r.data.bucket||"Unspecified"}</small>{r.data.notes&&<small>{r.data.notes}</small>}</div><strong>{fmtPrivacy(r.data.amount)}</strong><button className="record-icon danger" onClick={()=>deleteEntry(r.id)} title="Delete"><Trash2 size={15}/></button></div>)}</div>}</section>}
    {tab==="plan"&&<><section className="panel"><div className="panel-head"><div><h3>Targets & starting assumptions</h3><p className="muted">Change these whenever your real balances or plan changes.</p></div><button className="primary compact" onClick={saveSettings} disabled={saving}>{saving?"Saving…":"Save assumptions"}</button></div><div className="v2030-settings-grid"><Input label="Cash/MMF target (KES)" k="cashTarget"/><Input label="NSE target (KES)" k="nseTarget"/><label className="v2030-field">Target date<input type="date" value={settings.deadline} onChange={e=>change("deadline",e.target.value)}/></label><Input label="Monthly take-home salary (KES)" k="salary"/><Input label="Monthly salary cash/MMF saving (KES)" k="salaryCash"/><Input label="Monthly salary NSE contribution (KES)" k="salaryNse"/><Input label="Starting cash/MMF (KES)" k="startingCash"/><Input label="Starting NSE market value (KES)" k="startingNse" step="0.01"/><Input label="Lending business principal (KES, excluded)" k="lendingCapital"/><Input label="NSE reserve (KES, not yet invested)" k="nseReserve"/></div></section><section className="panel"><div className="panel-head"><div><h3>Variable lending income rule</h3><p className="muted">Applied to realised net interest only, after expenses and provisions; returned principal is excluded.</p></div></div><div className="v2030-settings-grid"><Input label="NSE allocation (%)" k="lendingNsePct"/><Input label="Separate MMF allocation (%)" k="lendingMmfPct"/><Input label="Retain in lending business (%)" k="lendingBusinessPct"/></div><p className="v2030-rule">Current split: {settings.lendingNsePct}% / {settings.lendingMmfPct}% / {settings.lendingBusinessPct}% · total should equal 100%.</p></section><section className="panel"><h3>Planning guardrails</h3><ul className="v2030-guardrails"><li>Only the 10% NSE and 20% MMF allocations from actual net lending interest enter your personal targets.</li><li>The 70% retained in the lending business is tracked separately and excluded from cash-rich and NSE goals.</li><li>Loan principal repayments are not interest income.</li><li>Update NSE using its current market value, not purchase cost. Uninvested broker cash is shown separately.</li><li>Dividends are recorded as income and counted only when reinvested or transferred into a target asset.</li><li>Do not force stock purchases to meet a calendar deadline.</li></ul></section></>}
    <div className="v2030-footnote">Record-keeping and planning tool only. No live market prices or trades. Estimates exclude investment returns, taxes, fees and irregular expenses unless recorded.</div>
  </div>;
}

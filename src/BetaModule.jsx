import React, { useEffect, useState } from "react";
import { MessageSquare, Users, ShieldCheck, RefreshCw, Send } from "lucide-react";

export default function BetaModule({ supabase, session, setNotice }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [testers, setTesters] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [category, setCategory] = useState("bug");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  async function loadData() {
    if (!session?.user?.id) return;
    setLoading(true);
    const adminResult = await supabase.from("beta_admins").select("user_id").eq("user_id", session.user.id).maybeSingle();
    const admin = !!adminResult.data;
    setIsAdmin(admin);
    const [testerResult, feedbackResult] = await Promise.all([
      supabase.from("beta_testers").select("user_id,email,joined_at,tester_status").order("joined_at", { ascending: false }),
      supabase.from("beta_feedback").select("id,user_id,category,subject,message,status,admin_note,created_at").order("created_at", { ascending: false })
    ]);
    if (testerResult.error || feedbackResult.error || adminResult.error) {
      setNotice(adminResult.error?.message || testerResult.error?.message || feedbackResult.error?.message || "Could not load beta information.");
    } else {
      setTesters(testerResult.data || []);
      setFeedback(feedbackResult.data || []);
    }
    setLoading(false);
  }

  useEffect(() => { loadData(); }, [session?.user?.id]);

  async function submitFeedback(event) {
    event.preventDefault();
    if (subject.trim().length < 3 || message.trim().length < 10) {
      setNotice("Add a subject and a message of at least 10 characters.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("beta_feedback").insert({
      user_id: session.user.id, category, subject: subject.trim(), message: message.trim()
    });
    if (error) setNotice(error.message);
    else {
      setNotice("Thank you. Your feedback has been submitted.");
      setSubject(""); setMessage(""); setCategory("bug");
      await loadData();
    }
    setSaving(false);
  }

  async function updateStatus(item, status) {
    const { error } = await supabase.from("beta_feedback").update({ status, updated_at: new Date().toISOString() }).eq("id", item.id);
    if (error) setNotice(error.message);
    else { setNotice("Feedback status updated."); await loadData(); }
  }

  if (loading) return <section className="panel"><p className="empty">Loading beta workspace…</p></section>;

  return <div className="beta-workspace">
    <section className="panel">
      <div className="panel-head"><div><h3><MessageSquare size={18}/> Feedback & Support</h3><p className="muted">Report a problem, ask a question or suggest an improvement.</p></div><button className="secondary" onClick={loadData}><RefreshCw size={15}/> Refresh</button></div>
      <form className="beta-feedback-form" onSubmit={submitFeedback}>
        <label>Feedback type<select value={category} onChange={e => setCategory(e.target.value)}><option value="bug">Report a bug</option><option value="idea">Suggest an improvement</option><option value="question">Ask a question</option><option value="other">Other</option></select></label>
        <label>Subject<input value={subject} onChange={e => setSubject(e.target.value)} maxLength={120} required placeholder="Briefly describe the issue or idea"/></label>
        <label>Details<textarea value={message} onChange={e => setMessage(e.target.value)} minLength={10} maxLength={3000} rows={4} required placeholder="Tell us what happened or what would make the app better."/></label>
        <button className="primary" disabled={saving}><Send size={16}/>{saving ? "Submitting…" : "Submit feedback"}</button>
      </form>
      <div className="finance-history"><h4>{isAdmin ? "All tester feedback" : "My feedback"}</h4>
        {feedback.length === 0 ? <p className="muted">No feedback submitted yet.</p> : feedback.map(item => <article className="beta-feedback-item" key={item.id}>
          <div className="beta-feedback-top"><b>{item.subject}</b><span>{item.category.replace("_"," ")} · {new Date(item.created_at).toLocaleDateString()}</span></div>
          {isAdmin && <small className="muted">{testers.find(t => t.user_id === item.user_id)?.email || "Tester"}</small>}
          <p>{item.message}</p>
          <div className="beta-feedback-actions"><span className={"beta-status status-" + item.status}>{item.status.replace("_"," ")}</span>
            {isAdmin && <select aria-label="Feedback status" value={item.status} onChange={e => updateStatus(item, e.target.value)}><option value="open">Open</option><option value="in_review">In review</option><option value="resolved">Resolved</option></select>}
          </div>
        </article>)}
      </div>
    </section>
    {isAdmin && <section className="panel">
      <div className="panel-head"><div><h3><Users size={18}/> Beta Tester Management</h3><p className="muted">Registered accounts are added automatically to this private beta list.</p></div><strong className="beta-total">{testers.length} testers</strong></div>
      <div className="beta-admin-note"><ShieldCheck size={17}/> Administrator view · private tester information</div>
      {testers.length === 0 ? <p className="empty">No testers registered yet.</p> : <div className="beta-tester-list">{testers.map((tester,index) => <div className="beta-tester-row" key={tester.user_id}>
        <div><b>{index + 1}. {tester.email}</b><span>Joined {new Date(tester.joined_at).toLocaleDateString()}</span></div>
        <span className="beta-status status-active">{tester.tester_status}</span>
      </div>)}</div>}
      <p className="muted">Referral activity remains in Refer & Earn. This page lists registered testers and their feedback.</p>
    </section>}
  </div>;
}

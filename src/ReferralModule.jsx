import React, { useEffect, useState } from "react";
import { Gift, Copy, Share2, Users, RefreshCw } from "lucide-react";

export default function ReferralModule({ supabase, session, setNotice }) {
  const [profile, setProfile] = useState(null);
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [claimMessage, setClaimMessage] = useState("");

  const referralUrl = profile?.referral_code
    ? `${window.location.origin}/?ref=${encodeURIComponent(profile.referral_code)}`
    : "";

  const invitationText = "You're invited to the private beta of Bahati Ventures Capital & Strategy, part of Bahati Group.\n\nTrack your investments, bank accounts and savings goals in one place.\n\nJoin me using my personal invitation link:\n" + referralUrl + "\n\nAnchor. Scale. Build.";

  async function loadReferralData() {
    if (!session?.user?.id) return;
    setLoading(true);
    const [profileResult, referralResult] = await Promise.all([
      supabase.from("referral_profiles").select("referral_code, points_balance").eq("user_id", session.user.id).maybeSingle(),
      supabase.from("referrals").select("id, status, points_awarded, created_at").eq("referrer_user_id", session.user.id).order("created_at", { ascending: false })
    ]);
    if (profileResult.error || referralResult.error) {
      setNotice(profileResult.error?.message || referralResult.error?.message || "Could not load referral details.");
    } else {
      setProfile(profileResult.data);
      setReferrals(referralResult.data || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadReferralData();
  }, [session?.user?.id]);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("ref");
    if (!session?.user?.id || !code) return;
    let active = true;
    (async () => {
      const { data, error } = await supabase.rpc("claim_referral", { p_code: code });
      if (!active) return;
      const messages = {
        claimed: "Referral linked successfully. It will remain pending until your first qualifying entry.",
        already_referred: "A referral has already been linked to this account.",
        self_referral: "You cannot use your own referral link.",
        invalid_code: "That referral link is not valid.",
        email_not_verified: "Verify your email before claiming this referral.",
        not_authenticated: "Please sign in to claim this referral."
      };
      setClaimMessage(error ? error.message : (messages[data] || "Referral status: " + data));
      if (!error && data === "claimed") window.history.replaceState({}, "", window.location.pathname);
    })();
    return () => { active = false; };
  }, [session?.user?.id]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setNotice("Referral link copied.");
    } catch {
      setNotice("Copy was blocked by the browser. You can select and copy the referral link below.");
    }
  }

  async function copyInvitation() {
    try {
      await navigator.clipboard.writeText(invitationText);
      setNotice("Branded invitation copied. You can paste it into WhatsApp or another message.");
    } catch {
      setNotice("Copy was blocked by the browser. Copy the invitation text manually.");
    }
  }

  if (loading) return <section className="panel"><p className="empty">Loading referral details…</p></section>;

  return <section className="panel referral-panel">
    <div className="panel-head">
      <div><h3><Gift size={18}/> Refer & Earn — Private Beta</h3><p className="muted">Invite people to test Bahati Ventures Capital & Strategy.</p></div>
      <button className="secondary" onClick={loadReferralData}><RefreshCw size={15}/> Refresh</button>
    </div>
    {!profile ? <p className="empty">Your referral profile is being prepared. Refresh this page in a moment.</p> : <>
      <div className="referral-points">
        <div><span>Available beta points</span><strong>{profile.points_balance || 0}</strong></div>
        <div><span>Invites linked</span><strong>{referrals.length}</strong></div>
        <div><span>Qualified referrals</span><strong>{referrals.filter(item => item.status === "qualified").length}</strong></div>
      </div>
      <div className="referral-brand-card">
        <div className="referral-brand-top"><span>BAHATI GROUP</span><b>PRIVATE BETA INVITATION</b></div>
        <div className="referral-brand-name">BAHATI VENTURES</div>
        <div className="referral-brand-sub">CAPITAL & STRATEGY</div>
        <div className="referral-brand-rule"/>
        <p>Track investments. Organise savings. Build with purpose.</p>
        <strong>ANCHOR. SCALE. BUILD.</strong>
        <small>YOUR INVITATION CODE · {profile.referral_code}</small>
      </div>
      <div className="referral-share">
        <label>Your unique referral link</label>
        <input readOnly value={referralUrl}/>
        <div className="toolbar">
          <button className="primary" onClick={copyLink}><Copy size={16}/> Copy link</button>
          <button className="secondary" onClick={copyInvitation}><Copy size={16}/> Copy invitation</button>
          <button className="secondary" onClick={() => window.open("https://wa.me/?text=" + encodeURIComponent(invitationText), "_blank", "noopener,noreferrer")}><Share2 size={16}/> Share on WhatsApp</button>
        </div>
      </div>
      <div className="referral-rules">
        <h4><Users size={16}/> How beta points work</h4>
        <ul>
          <li>Invite someone using your unique link.</li>
          <li>They create an account and verify their email.</li>
          <li>They make their first qualifying entry (an investment record, bank account or sinking fund).</li>
          <li>You receive 100 beta points once that entry is saved.</li>
        </ul>
        <p className="muted">Beta points are not cash and have no guaranteed cash value. Redemption rules, if any, will be announced before launch. Self-referrals and duplicate accounts are not eligible.</p>
      </div>
      {claimMessage && <div className="notice">{claimMessage}</div>}
      <div className="finance-history">
        <h4>Referral activity</h4>
        {referrals.length === 0 ? <p className="muted">No referrals yet. Share your link to invite your first tester.</p> : referrals.map(item => <div className="history-row" key={item.id}><span>{new Date(item.created_at).toLocaleDateString()} · {item.status}</span><b>{item.points_awarded ? "+" + item.points_awarded + " points" : "Pending"}</b></div>)}
      </div>
    </>}
  </section>;
}

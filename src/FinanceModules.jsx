import React, { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, ArrowDownToLine, ArrowUpFromLine, Wallet, PiggyBank, RefreshCw } from "lucide-react";

const CURRENCIES = ["KES", "USD", "EUR", "GBP", "TZS", "UGX", "RWF"];
const today = () => new Date().toISOString().slice(0, 10);
const money = (value, currency = "KES") => `${currency} ${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function FinanceModules({ supabase, session, privacy, setNotice, activeTab }) {
  const [accounts, setAccounts] = useState([]);
  const [bankTransactions, setBankTransactions] = useState([]);
  const [funds, setFunds] = useState([]);
  const [fundTransactions, setFundTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [accountForm, setAccountForm] = useState(null);
  const [fundForm, setFundForm] = useState(null);
  const [transactionForm, setTransactionForm] = useState(null);
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    if (!supabase || !session) return;
    setLoading(true);
    const results = await Promise.all([
      supabase.from("bank_accounts").select("*").order("created_at", { ascending: false }),
      supabase.from("bank_transactions").select("*").order("transaction_date", { ascending: false }),
      supabase.from("sinking_funds").select("*").order("created_at", { ascending: false }),
      supabase.from("sinking_fund_transactions").select("*").order("transaction_date", { ascending: false })
    ]);
    const error = results.find(result => result.error)?.error;
    if (error) setNotice(error.message);
    else {
      setAccounts(results[0].data || []);
      setBankTransactions(results[1].data || []);
      setFunds(results[2].data || []);
      setFundTransactions(results[3].data || []);
    }
    setLoading(false);
  }

  useEffect(() => { loadAll(); }, [session?.user?.id]);

  const accountBalances = useMemo(() => {
    const totals = {};
    accounts.forEach(account => { totals[account.id] = Number(account.opening_balance || 0); });
    bankTransactions.forEach(tx => {
      if (!(tx.account_id in totals)) return;
      const amount = Number(tx.amount || 0);
      if (tx.transaction_type === "deposit") totals[tx.account_id] += amount;
      else if (tx.transaction_type === "withdrawal") totals[tx.account_id] -= amount;
      else totals[tx.account_id] += amount;
    });
    return totals;
  }, [accounts, bankTransactions]);

  const fundBalances = useMemo(() => {
    const totals = {};
    funds.forEach(fund => { totals[fund.id] = 0; });
    fundTransactions.forEach(tx => {
      if (!(tx.fund_id in totals)) return;
      const amount = Number(tx.amount || 0);
      totals[tx.fund_id] += tx.transaction_type === "withdrawal" ? -amount : amount;
    });
    return totals;
  }, [funds, fundTransactions]);

  async function saveAccount(event) {
    event.preventDefault();
    setSaving(true);
    const payload = { user_id: session.user.id, institution: accountForm.institution.trim(), account_name: accountForm.account_name.trim(), currency: accountForm.currency, opening_balance: Number(accountForm.opening_balance || 0), notes: accountForm.notes || "" };
    const result = accountForm.id
      ? await supabase.from("bank_accounts").update(payload).eq("id", accountForm.id)
      : await supabase.from("bank_accounts").insert(payload);
    if (result.error) setNotice(result.error.message);
    else { setNotice("Bank account saved."); setAccountForm(null); await loadAll(); }
    setSaving(false);
  }

  async function saveFund(event) {
    event.preventDefault();
    setSaving(true);
    const payload = { user_id: session.user.id, name: fundForm.name.trim(), purpose: fundForm.purpose || "", currency: fundForm.currency, target_amount: Number(fundForm.target_amount), target_date: fundForm.target_date || null };
    const result = fundForm.id
      ? await supabase.from("sinking_funds").update(payload).eq("id", fundForm.id)
      : await supabase.from("sinking_funds").insert(payload);
    if (result.error) setNotice(result.error.message);
    else { setNotice("Sinking fund saved."); setFundForm(null); await loadAll(); }
    setSaving(false);
  }

  async function saveTransaction(event) {
    event.preventDefault();
    setSaving(true);
    const isBank = transactionForm.module === "bank";
    const amount = Number(transactionForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setNotice("Enter an amount greater than zero.");
      setSaving(false);
      return;
    }
    if (transactionForm.transaction_type === "withdrawal") {
      const available = isBank
        ? (accountBalances[transactionForm.parentId] || 0)
        : (fundBalances[transactionForm.parentId] || 0);
      if (amount > available) {
        setNotice(`Insufficient recorded balance. Available: ${money(available)}.`);
        setSaving(false);
        return;
      }
    }
    const payload = isBank
      ? { user_id: session.user.id, account_id: transactionForm.parentId, transaction_type: transactionForm.transaction_type, amount, transaction_date: transactionForm.date, description: transactionForm.description || "" }
      : { user_id: session.user.id, fund_id: transactionForm.parentId, transaction_type: transactionForm.transaction_type, amount, transaction_date: transactionForm.date, description: transactionForm.description || "" };
    const result = await supabase.from(isBank ? "bank_transactions" : "sinking_fund_transactions").insert(payload);
    if (result.error) setNotice(result.error.message);
    else { setNotice(isBank ? "Bank transaction saved." : "Sinking fund activity saved."); setTransactionForm(null); await loadAll(); }
    setSaving(false);
  }

  async function removeRow(table, id, label) {
    if (!window.confirm(`Delete this ${label}? Related transaction history may also be removed if the database is configured to cascade.`)) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) setNotice(error.message);
    else { setNotice(`${label} deleted.`); await loadAll(); }
  }

  const hidden = value => privacy ? "••••••" : value;

  return <div className="finance-modules">
    {activeTab === "bank_accounts" && <section className="panel">
      <div className="panel-head">
        <div><h3><Wallet size={18} /> Bank accounts</h3><p className="muted">Track balances and manually record deposits, withdrawals and adjustments.</p></div>
        <button className="primary compact" onClick={() => setAccountForm({ institution: "", account_name: "", currency: "KES", opening_balance: "0", notes: "" })}><Plus size={16}/> Add account</button>
      </div>
      {loading ? <p className="empty">Loading accounts…</p> : accounts.length === 0 ? <p className="empty">No bank accounts yet. Add an account to begin tracking your cash balances.</p> :
        <div className="finance-list">{accounts.map(account => <div className="finance-card" key={account.id}>
          <div className="finance-card-top"><div><b>{account.account_name}</b><span>{[account.institution, account.currency].filter(Boolean).join(" · ")}</span></div><strong>{hidden(money(accountBalances[account.id], account.currency))}</strong></div>
          {account.notes && <p className="muted">{account.notes}</p>}
          <div className="finance-actions">
            <button className="secondary" onClick={() => setTransactionForm({ module: "bank", parentId: account.id, transaction_type: "deposit", amount: "", date: today(), description: "" })}><ArrowDownToLine size={15}/> Deposit</button>
            <button className="secondary" onClick={() => setTransactionForm({ module: "bank", parentId: account.id, transaction_type: "withdrawal", amount: "", date: today(), description: "" })}><ArrowUpFromLine size={15}/> Withdraw</button>
            <button className="secondary" onClick={() => setTransactionForm({ module: "bank", parentId: account.id, transaction_type: "adjustment", amount: "", date: today(), description: "" })}>Adjust</button>
            <button className="record-icon" title="Edit account" onClick={() => setAccountForm({ ...account })}><Pencil size={15}/></button>
            <button className="record-icon danger" title="Delete account" onClick={() => removeRow("bank_accounts", account.id, "account")}><Trash2 size={15}/></button>
          </div>
        </div>)}</div>}
      {accounts.length > 0 && <div className="finance-history"><h4>Recent bank activity</h4>{bankTransactions.slice(0, 8).map(tx => {
        const account = accounts.find(item => item.id === tx.account_id);
        return <div className="history-row" key={tx.id}><span>{tx.transaction_date} · {account?.account_name || "Account"}</span><b>{tx.transaction_type === "withdrawal" ? "−" : "+"}{hidden(money(tx.amount, account?.currency || "KES"))}</b></div>;
      })}{bankTransactions.length === 0 && <p className="muted">Transactions you enter will appear here.</p>}</div>}
    </section>}

    {activeTab === "sinking_funds" && <section className="panel">
      <div className="panel-head">
        <div><h3><PiggyBank size={18}/> Sinking funds</h3><p className="muted">Set aside money for planned expenses and monitor progress.</p></div>
        <button className="primary compact" onClick={() => setFundForm({ name: "", purpose: "", currency: "KES", target_amount: "", target_date: "" })}><Plus size={16}/> Add fund</button>
      </div>
      {loading ? <p className="empty">Loading funds…</p> : funds.length === 0 ? <p className="empty">No sinking funds yet. Create a goal such as rent, school fees, repairs or an emergency reserve.</p> :
        <div className="finance-list">{funds.map(fund => {
          const balance = fundBalances[fund.id] || 0;
          const target = Number(fund.target_amount || 0);
          const progress = target > 0 ? Math.max(0, Math.min(100, balance / target * 100)) : 0;
          return <div className="finance-card" key={fund.id}>
            <div className="finance-card-top"><div><b>{fund.name}</b><span>{fund.purpose || "Savings goal"}{fund.target_date ? ` · Target ${fund.target_date}` : ""}</span></div><strong>{hidden(money(balance, fund.currency))}</strong></div>
            <div className="fund-progress"><div style={{ width: `${progress}%` }}/></div>
            <div className="fund-meta"><span>{hidden(money(balance, fund.currency))} of {hidden(money(target, fund.currency))}</span><b>{progress.toFixed(0)}%</b></div>
            <div className="finance-actions">
              <button className="secondary" onClick={() => setTransactionForm({ module: "fund", parentId: fund.id, transaction_type: "contribution", amount: "", date: today(), description: "" })}><ArrowDownToLine size={15}/> Contribute</button>
              <button className="secondary" onClick={() => setTransactionForm({ module: "fund", parentId: fund.id, transaction_type: "withdrawal", amount: "", date: today(), description: "" })}><ArrowUpFromLine size={15}/> Withdraw</button>
              <button className="record-icon" title="Edit fund" onClick={() => setFundForm({ ...fund, target_amount: String(fund.target_amount) })}><Pencil size={15}/></button>
              <button className="record-icon danger" title="Delete fund" onClick={() => removeRow("sinking_funds", fund.id, "sinking fund")}><Trash2 size={15}/></button>
            </div>
          </div>;
        })}</div>}
      {funds.length > 0 && <div className="finance-history"><h4>Recent fund activity</h4>{fundTransactions.slice(0, 8).map(tx => {
        const fund = funds.find(item => item.id === tx.fund_id);
        return <div className="history-row" key={tx.id}><span>{tx.transaction_date} · {fund?.name || "Sinking fund"} · {tx.transaction_type}</span><b>{tx.transaction_type === "withdrawal" ? "−" : "+"}{hidden(money(tx.amount, fund?.currency || "KES"))}</b></div>;
      })}{fundTransactions.length === 0 && <p className="muted">Contributions and withdrawals will appear here.</p>}</div>}
    </section>}

    <div className="finance-refresh"><button className="secondary" onClick={loadAll}><RefreshCw size={15}/> Refresh balances</button><span className="muted">Balances are calculated from the opening balance and your recorded activity.</span></div>

    {accountForm && <div className="modal-backdrop" onClick={() => setAccountForm(null)}><form className="modal" onClick={e => e.stopPropagation()} onSubmit={saveAccount}>
      <div className="panel-head"><h2>{accountForm.id ? "Edit" : "Add"} bank account</h2><button type="button" className="close" onClick={() => setAccountForm(null)}>×</button></div>
      <label>Bank or institution<input required value={accountForm.institution || ""} onChange={e => setAccountForm({ ...accountForm, institution: e.target.value })}/></label>
      <label>Account name<input required value={accountForm.account_name || ""} onChange={e => setAccountForm({ ...accountForm, account_name: e.target.value })}/></label>
      <label>Currency<select value={accountForm.currency || "KES"} onChange={e => setAccountForm({ ...accountForm, currency: e.target.value })}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Opening balance<input type="number" min="0" step="any" required value={accountForm.opening_balance ?? "0"} onChange={e => setAccountForm({ ...accountForm, opening_balance: e.target.value })}/></label>
      <label>Notes (optional)<input value={accountForm.notes || ""} onChange={e => setAccountForm({ ...accountForm, notes: e.target.value })}/></label>
      <button className="primary" disabled={saving}>{saving ? "Saving…" : "Save account"}</button>
    </form></div>}

    {fundForm && <div className="modal-backdrop" onClick={() => setFundForm(null)}><form className="modal" onClick={e => e.stopPropagation()} onSubmit={saveFund}>
      <div className="panel-head"><h2>{fundForm.id ? "Edit" : "Create"} sinking fund</h2><button type="button" className="close" onClick={() => setFundForm(null)}>×</button></div>
      <label>Fund name<input required value={fundForm.name || ""} onChange={e => setFundForm({ ...fundForm, name: e.target.value })}/></label>
      <label>Purpose<input value={fundForm.purpose || ""} onChange={e => setFundForm({ ...fundForm, purpose: e.target.value })}/></label>
      <label>Currency<select value={fundForm.currency || "KES"} onChange={e => setFundForm({ ...fundForm, currency: e.target.value })}>{CURRENCIES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Target amount<input type="number" min="0.01" step="any" required value={fundForm.target_amount || ""} onChange={e => setFundForm({ ...fundForm, target_amount: e.target.value })}/></label>
      <label>Target date (optional)<input type="date" value={fundForm.target_date || ""} onChange={e => setFundForm({ ...fundForm, target_date: e.target.value })}/></label>
      <button className="primary" disabled={saving}>{saving ? "Saving…" : "Save sinking fund"}</button>
    </form></div>}

    {transactionForm && <div className="modal-backdrop" onClick={() => setTransactionForm(null)}><form className="modal" onClick={e => e.stopPropagation()} onSubmit={saveTransaction}>
      <div className="panel-head"><h2>{transactionForm.module === "bank" ? "Record bank activity" : "Record fund activity"}</h2><button type="button" className="close" onClick={() => setTransactionForm(null)}>×</button></div>
      <label>Activity type<select value={transactionForm.transaction_type} onChange={e => setTransactionForm({ ...transactionForm, transaction_type: e.target.value })}>{(transactionForm.module === "bank" ? ["deposit", "withdrawal", "adjustment"] : ["contribution", "withdrawal"]).map(type => <option key={type} value={type}>{type[0].toUpperCase() + type.slice(1)}</option>)}</select></label>
      <label>Amount<input type="number" min="0.01" step="any" required value={transactionForm.amount} onChange={e => setTransactionForm({ ...transactionForm, amount: e.target.value })}/></label>
      <label>Date<input type="date" required value={transactionForm.date} onChange={e => setTransactionForm({ ...transactionForm, date: e.target.value })}/></label>
      <label>Description (optional)<input value={transactionForm.description} onChange={e => setTransactionForm({ ...transactionForm, description: e.target.value })}/></label>
      <button className="primary" disabled={saving}>{saving ? "Saving…" : "Save activity"}</button>
    </form></div>}
  </div>;
}

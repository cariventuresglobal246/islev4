/* eslint-disable react/prop-types */
import { useMemo } from 'react';
import {
  Bell, ChevronRight, CircleDollarSign, Droplets, Lightbulb,
  ReceiptText, ShieldCheck, ShoppingBasket, Sparkles, TrendingUp,
} from 'lucide-react';
import './ChatBarBills.css';

const money = (value) => new Intl.NumberFormat('en-BB', {
  style: 'currency',
  currency: 'BBD',
  minimumFractionDigits: 2,
}).format(Number(value) || 0);

const ChatBarBills = ({ bills = [], reminders = false, financialSummary = null, loading = false, error = '', onPrompt, onAddBill }) => {
  const total = useMemo(
    () => bills.reduce((sum, bill) => sum + Number(bill?.amount || 0), 0),
    [bills]
  );

  const tools = [
    [Droplets, 'Water saver', 'Review my water bill and ask questions before suggesting ways to save water.'],
    [Lightbulb, 'Energy coach', 'Help me lower my energy bill. Ask about my appliances, household and routines.'],
    [ShoppingBasket, 'Grocery planner', 'Create a Barbados grocery plan. Ask about my household, diet and weekly budget.'],
    [ShieldCheck, 'Credit health', 'Explain how paying bills late may affect my credit and future ability to borrow.'],
    [ReceiptText, 'Tax-aware spending', 'Help identify expenses that may be deductible or refundable in Barbados and what I should verify with the BRA.'],
    [TrendingUp, 'Side hustle helper', 'Help me choose a Caribbean side hustle based on my skills, time and startup budget.'],
  ];

  return (
    <aside className="bills-chatbar" aria-label="Bills Agent tools">
      <div className="bills-chatbar-hero">
        <span className="bills-chatbar-mark"><Sparkles size={20} /></span>
        <div>
          <span>BILLS AGENT</span>
          <h2>Your money tools</h2>
          <p>Local guidance for bills, savings and earning.</p>
        </div>
      </div>

      <div className="bills-chatbar-summary">
        <div>
          <span>Monthly bills</span>
          <strong>{money(total)}</strong>
          <small>{bills.length} upcoming payment{bills.length === 1 ? '' : 's'}</small>
        </div>
        <span className={reminders ? 'reminder-on' : 'reminder-off'}>
          <Bell size={14} /> {reminders ? 'Reminders on' : 'Reminders off'}
        </span>
        {financialSummary && <div className="bills-chatbar-cashflow"><span>Income <b>{money(financialSummary.monthlyIncome)}</b></span><span>Calculated savings <b>{money(financialSummary.calculatedSavings)}</b></span><span>Goals <b>{financialSummary.goals?.length || 0}</b></span></div>}
        {loading && <small>Syncing dashboard…</small>}
        {error && <small className="bills-chatbar-error">{error}</small>}
      </div>

      <div className="bills-chatbar-tools">
        {tools.map(([Icon, label, prompt]) => (
          <button type="button" key={label} onClick={() => onPrompt(prompt)}>
            <span><Icon size={18} /></span>
            <strong>{label}</strong>
            <ChevronRight size={17} />
          </button>
        ))}
      </div>

      <button
        type="button"
        className="bills-chatbar-primary"
        onClick={() => onPrompt('Review my monthly bills and help me build a realistic Barbados budget. Ask one question at a time.')}
      >
        <CircleDollarSign size={18} /> Chat about my budget
      </button>
      <button type="button" className="bills-chatbar-secondary" onClick={onAddBill}>
        Add another bill
      </button>
    </aside>
  );
};

export default ChatBarBills;

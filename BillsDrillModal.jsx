import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  ArrowLeft, Bell, Camera, CheckCircle2, ChevronRight, Download, FileText, Gauge,
  LoaderCircle, ReceiptText, ShoppingBasket, Sparkles, Upload, X, Zap,
} from 'lucide-react';
import { getLiveAccessToken, refreshAccessToken } from './authToken';
import BillsQuickChat from './BillsQuickChat';
import { inferContributionType } from './billsCalculations';
import './BillsDrillModal.css';
import './BillsOcrViewer.css';

const API_BASE = (import.meta.env.VITE_API_URL || '').trim();
const utilityLabels = { water: 'Water', electricity: 'Electricity', gas: 'Gas', 'grocery-bill': 'Grocery' };
const emptyUtility = { provider: '', amount: '', usage: '', usageUnit: '', dueDate: '', previousAmount: '', householdSize: '', daysAtHome: '', notes: '', reminder: true, ocrToJson: null };
const emptyAppliance = {
  applianceName: '', watts: '', flowRate: '', gasRate: '', quantity: '',
  usersCount: '',
  hoursPerDay: '', minutesPerUse: '', usesPerDay: '', daysPerWeek: '',
  unitRate: '', currentBill: '',
};
const emptyGrocery = { weeklyBudget: '', householdSize: '', shopsPerWeek: '', diet: '', biggestExpense: '', goal: '' };
const emptyGroceryItem = { itemName: '', category: '', quantity: '', unitPrice: '', taxTreatment: 'verify', taxNote: '' };
const utilityChatFields = [
  { field: 'householdSize', label: 'How many people use this utility?', placeholder: 'For example, 3' },
  { field: 'daysAtHome', label: 'How many days per week is someone usually home?', placeholder: '0 to 7' },
  { field: 'notes', label: 'What changed since the previous bill?', placeholder: 'Visitors, a leak, hotter weather…' },
];
const groceryChatFields = [
  { field: 'shopsPerWeek', label: 'How many grocery trips do you make in a typical week?', placeholder: 'For example, 2' },
  { field: 'diet', label: 'Are there household or dietary needs to account for?', placeholder: 'Children, vegetarian, low sodium…' },
  { field: 'biggestExpense', label: 'Which grocery category usually costs the most?', placeholder: 'Meat, produce, household supplies…' },
];
const utilityDetailChatFields = [
  { field: 'provider', label: 'Which company issued this bill?', placeholder: 'Provider name' },
  { field: 'amount', label: 'What is the current bill amount in BBD?', placeholder: 'For example, 145.50' },
  { field: 'usage', label: 'What usage amount is shown on the bill?', placeholder: 'Enter the usage figure' },
  { field: 'usageUnit', label: 'Which unit is used for that usage?', placeholder: 'kWh, m³, gallons…' },
  { field: 'dueDate', label: 'When is this bill due?', placeholder: 'YYYY-MM-DD' },
  { field: 'previousAmount', label: 'What was the previous bill amount?', placeholder: 'Enter BBD or say unknown' },
];
const groceryBaselineChatFields = [
  { field: 'weeklyBudget', label: 'What weekly grocery budget would feel realistic in BBD?', placeholder: 'For example, 250' },
  { field: 'householdSize', label: 'How many people does this grocery budget need to feed?', placeholder: 'For example, 3' },
];
const groceryItemChatFields = [
  { field: 'itemName', label: 'Which grocery item are you recording?', placeholder: 'Rice, milk, cleaning supplies…' },
  { field: 'category', label: 'Which category best describes it?', placeholder: 'Food, household, business supplies…' },
  { field: 'quantity', label: 'How many did you purchase?', placeholder: 'For example, 2' },
  { field: 'unitPrice', label: 'What was the price per item in BBD?', placeholder: 'For example, 8.95' },
  { field: 'taxNote', label: 'Was this personal or connected to earning business income?', placeholder: 'Briefly explain its purpose' },
];

const Field = ({ label, children }) => <label className="drill-field"><span>{label}</span>{children}</label>;
const Input = (props) => <input {...props} />;

export default function BillsDrillModal({ drill, bills = [], linkedBill = null, onClose, onSaveBill, onSaveAnalysis }) {
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState('manual');
  const [utility, setUtility] = useState(emptyUtility);
  const [appliance, setAppliance] = useState(emptyAppliance);
  const [grocery, setGrocery] = useState(emptyGrocery);
  const [groceryItem, setGroceryItem] = useState(emptyGroceryItem);
  const [ocrState, setOcrState] = useState({ loading: false, fileName: '', error: '', confidence: null, reportText: '' });
  const [ocrChatKey, setOcrChatKey] = useState('');

  useEffect(() => {
    setStep(1);
    setMode('manual');
    setUtility(emptyUtility);
    setAppliance(emptyAppliance);
    setGrocery(emptyGrocery);
    setGroceryItem(emptyGroceryItem);
    setOcrState({ loading: false, fileName: '', error: '', confidence: null, reportText: '' });
    setOcrChatKey('');
  }, [drill]);

  const isUtility = ['water', 'electricity', 'gas', 'grocery-bill'].includes(drill);
  const isGroceryBill = drill === 'grocery-bill';
  const isAppliance = drill === 'appliance';
  const isGroceryItem = drill === 'grocery-item';
  const contributionType = useMemo(() => inferContributionType(linkedBill), [linkedBill]);
  const title = isGroceryBill ? 'Add Grocery Bill' : isGroceryItem ? 'Add grocery item contribution' : isUtility ? `${utilityLabels[drill]} bill drill` : isAppliance ? 'Appliance cost drill' : 'Grocery budget drill';

  const comparisonBill = useMemo(
    () => linkedBill || bills.find((bill) => String(bill.name || '').toLowerCase().includes('electric')),
    [bills, linkedBill]
  );

  useEffect(() => {
    if (isAppliance && comparisonBill?.amount) {
      setAppliance((current) => ({
        ...current,
        currentBill: current.currentBill || String(comparisonBill.amount),
        unitRate: comparisonBill?.ocrRate?.value == null ? current.unitRate : String(comparisonBill.ocrRate.value),
      }));
    }
  }, [comparisonBill, isAppliance]);

  const applianceResult = useMemo(() => {
    const quantity = Number(appliance.quantity) || 0;
    const usersCount = Math.max(1, Number(appliance.usersCount) || 1);
    const days = Number(appliance.daysPerWeek) || 0;
    const rate = Number(appliance.unitRate) || 0;
    let dailyUsage = 0;
    let monthlyUsage = 0;
    let monthlyCost = 0;
    let usageUnit = 'kWh';
    let summary = '';

    if (contributionType === 'water') {
      dailyUsage = (Number(appliance.flowRate) || 0)
        * (Number(appliance.minutesPerUse) || 0)
        * (Number(appliance.usesPerDay) || 0)
        * quantity
        * usersCount;
      monthlyUsage = dailyUsage * (days / 7) * 30.4375;
      monthlyCost = (monthlyUsage / 1000) * rate;
      usageUnit = 'L';
      summary = `${Number(appliance.flowRate) || 0} L/min · ${appliance.minutesPerUse || 0} min/use · ${appliance.usesPerDay || 0} uses/day`;
    } else if (contributionType === 'gas') {
      dailyUsage = (Number(appliance.gasRate) || 0)
        * (Number(appliance.hoursPerDay) || 0)
        * quantity
        * usersCount;
      monthlyUsage = dailyUsage * (days / 7) * 30.4375;
      monthlyCost = monthlyUsage * rate;
      usageUnit = 'kg';
      summary = `${Number(appliance.gasRate) || 0} kg/hr · ${appliance.hoursPerDay || 0} hr/day · ${quantity} unit${quantity === 1 ? '' : 's'}`;
    } else {
      dailyUsage = ((Number(appliance.watts) || 0) * quantity * usersCount * (Number(appliance.hoursPerDay) || 0)) / 1000;
      monthlyUsage = dailyUsage * (days / 7) * 30.4375;
      monthlyCost = monthlyUsage * rate;
      summary = `${Number(appliance.watts) || 0} W · ${appliance.hoursPerDay || 0} hr/day · ${quantity} unit${quantity === 1 ? '' : 's'}`;
    }
    const bill = Number(appliance.currentBill) || 0;
    return {
      dailyUsage, monthlyUsage, usageUnit, monthlyCost, summary,
      dailyKwh: contributionType === 'electricity' ? dailyUsage : 0,
      monthlyKwh: contributionType === 'electricity' ? monthlyUsage : 0,
      contribution: bill > 0 ? (monthlyCost / bill) * 100 : 0,
    };
  }, [appliance, contributionType]);

  const uploadForOcr = async (file) => {
    if (!file) return;
    setOcrState({ loading: true, fileName: file.name, error: '', confidence: null, reportText: '' });
    try {
      let token = await getLiveAccessToken();
      if (!token) throw new Error('Please sign in again before using OCR.');
      const form = new FormData();
      form.append('file', file);
      form.append('kind', isAppliance ? 'appliance' : isGroceryBill ? 'grocery' : 'utility');
      const send = (activeToken) => axios.post(`${API_BASE}/api/bills/ocr`, form, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      let response;
      try {
        response = await send(token);
      } catch (requestError) {
        if (![401, 403].includes(requestError?.response?.status)) throw requestError;
        token = await refreshAccessToken();
        if (!token) throw requestError;
        response = await send(token);
      }
      const { data } = response;
      const extracted = data?.data || {};
      const confidenceLabel = extracted.confidence == null ? 'Not supplied' : `${Math.round(Number(extracted.confidence) * 100)}%`;
      const allFieldsText = (Array.isArray(extracted.allFields) ? extracted.allFields : [])
        .map((field) => `${field?.label || 'Field'}: ${field?.value || ''}`)
        .filter(Boolean);
      const lineItemsText = (Array.isArray(extracted.lineItems) ? extracted.lineItems : [])
        .map((item) => {
          const details = [
            item?.quantity == null ? '' : `Qty ${item.quantity}${item.unit ? ` ${item.unit}` : ''}`,
            item?.rate == null ? '' : `Rate ${item.rate}`,
            item?.amount == null ? '' : `Amount ${item.amount}`,
          ].filter(Boolean).join(' · ');
          return `${item?.description || 'Charge'}${details ? ` — ${details}` : ''}`;
        });
      const meterReadingsText = (Array.isArray(extracted.meterReadings) ? extracted.meterReadings : [])
        .map((reading) => `${reading?.label || 'Reading'}: ${reading?.reading || ''}${reading?.unit ? ` ${reading.unit}` : ''}${reading?.date ? ` (${reading.date})` : ''}`);
      const reportText = isAppliance
        ? [
            'ISLE BILLS AGENT — APPLIANCE OCR REPORT',
            '==========================================',
            `Source file: ${file.name}`,
            `Scanned: ${new Date().toLocaleString('en-BB')}`,
            `OCR confidence: ${confidenceLabel}`,
            '',
            'APPLIANCE INFORMATION',
            '---------------------',
            `Appliance: ${extracted.applianceName || 'Not detected'}`,
            `Brand: ${extracted.brand || 'Not detected'}`,
            `Model: ${extracted.model || 'Not detected'}`,
            `Serial number: ${extracted.serialNumber || 'Not detected'}`,
            `Wattage: ${extracted.watts == null ? 'Not detected' : `${extracted.watts} W`}`,
            `Voltage: ${extracted.volts == null ? 'Not detected' : `${extracted.volts} V`}`,
            `Current: ${extracted.amps == null ? 'Not detected' : `${extracted.amps} A`}`,
            `Frequency: ${extracted.frequencyHz == null ? 'Not detected' : `${extracted.frequencyHz} Hz`}`,
            `Annual energy: ${extracted.annualKwh == null ? 'Not detected' : `${extracted.annualKwh} kWh`}`,
            `Capacity: ${extracted.capacity || 'Not detected'}`,
            `Manufacturer: ${extracted.manufacturer || 'Not detected'}`,
            `Country of origin: ${extracted.countryOfOrigin || 'Not detected'}`,
            '',
            'ALL DETECTED FIELDS',
            '-------------------',
            ...(allFieldsText.length ? allFieldsText : ['No additional fields detected']),
            '',
            'WARNINGS AND CERTIFICATIONS',
            '---------------------------',
            ...([...(extracted.warnings || []), ...(extracted.certifications || [])].length
              ? [...(extracted.warnings || []), ...(extracted.certifications || [])]
              : ['None detected']),
            '',
            'FULL LABEL TRANSCRIPTION',
            '------------------------',
            extracted.fullText || 'No full transcription returned',
            '',
            'Please review and correct the extracted values before saving.',
          ].join('\n')
        : [
            'ISLE BILLS AGENT — UTILITY BILL OCR REPORT',
            '===========================================',
            `Source file: ${file.name}`,
            `Scanned: ${new Date().toLocaleString('en-BB')}`,
            `OCR confidence: ${confidenceLabel}`,
            '',
            'BILL INFORMATION',
            '----------------',
            `Utility type: ${extracted.utilityType || utilityLabels[drill] || 'Not detected'}`,
            `Provider: ${extracted.provider || 'Not detected'}`,
            `Customer name: ${extracted.customerName || 'Not detected'}`,
            `Service address: ${extracted.serviceAddress || 'Not detected'}`,
            `Mailing address: ${extracted.mailingAddress || 'Not detected'}`,
            `Account number: ${extracted.accountNumber || 'Not detected'}`,
            `Invoice number: ${extracted.invoiceNumber || 'Not detected'}`,
            `Meter number: ${extracted.meterNumber || 'Not detected'}`,
            `Rate class: ${extracted.rateClass || 'Not detected'}`,
            `Billing period: ${extracted.billingStart || 'Not detected'} to ${extracted.billingEnd || 'Not detected'}`,
            `Issue date: ${extracted.issueDate || 'Not detected'}`,
            `Due date: ${extracted.dueDate || 'Not detected'}`,
            `Amount: ${extracted.amount == null ? 'Not detected' : `${extracted.amount} ${extracted.currency || ''}`.trim()}`,
            `Usage: ${extracted.usage == null ? 'Not detected' : `${extracted.usage} ${extracted.usageUnit || ''}`.trim()}`,
            `Previous balance: ${extracted.previousBalance ?? 'Not detected'}`,
            `Payments received: ${extracted.paymentsReceived ?? 'Not detected'}`,
            `Current charges: ${extracted.currentCharges ?? 'Not detected'}`,
            `Taxes: ${extracted.taxes ?? 'Not detected'}`,
            `Adjustments: ${extracted.adjustments ?? 'Not detected'}`,
            `Previous meter reading: ${extracted.previousMeterReading ?? 'Not detected'}`,
            `Current meter reading: ${extracted.currentMeterReading ?? 'Not detected'}`,
            '',
            'CHARGES AND LINE ITEMS',
            '----------------------',
            ...(lineItemsText.length ? lineItemsText : ['No line items detected']),
            '',
            'METER READINGS',
            '--------------',
            ...(meterReadingsText.length ? meterReadingsText : ['No additional meter readings detected']),
            '',
            'PAYMENT INFORMATION',
            '-------------------',
            `Methods: ${(extracted.paymentMethods || []).join(', ') || 'Not detected'}`,
            `Instructions: ${extracted.paymentInstructions || 'Not detected'}`,
            '',
            'PROVIDER CONTACTS',
            '-----------------',
            ...((extracted.providerContacts || []).length ? extracted.providerContacts : ['Not detected']),
            '',
            'NOTICES',
            '-------',
            ...((extracted.notices || []).length ? extracted.notices : ['None detected']),
            '',
            'ALL DETECTED FIELDS',
            '-------------------',
            ...(allFieldsText.length ? allFieldsText : ['No additional fields detected']),
            '',
            'FULL BILL TRANSCRIPTION',
            '-----------------------',
            extracted.fullText || 'No full transcription returned',
            '',
            'UNREADABLE AREAS',
            '----------------',
            ...((extracted.unreadableAreas || []).length ? extracted.unreadableAreas : ['None reported']),
            '',
            'Please review and correct the extracted values before saving.',
          ].join('\n');
      if (isAppliance) {
        setAppliance((current) => ({
          ...current,
          applianceName: extracted.applianceName || extracted.model || current.applianceName,
          watts: extracted.watts ?? current.watts,
        }));
      } else {
        setUtility((current) => ({
          ...current,
          provider: extracted.provider || current.provider,
          amount: extracted.amount ?? current.amount,
          usage: extracted.usage ?? current.usage,
          usageUnit: extracted.usageUnit === 'unknown' ? current.usageUnit : extracted.usageUnit || current.usageUnit,
          dueDate: extracted.dueDate || current.dueDate,
          ocrToJson: extracted,
        }));
      }
      setOcrState({ loading: false, fileName: file.name, error: '', confidence: extracted.confidence ?? null, reportText });
      setMode('manual');
      setOcrChatKey(`${file.name}-${Date.now()}`);
    } catch (error) {
      setOcrState({ loading: false, fileName: file.name, error: error?.response?.data?.error || error.message || 'OCR failed.', confidence: null, reportText: '' });
    }
  };

  const downloadOcrReport = () => {
    if (!ocrState.reportText) return;
    const blob = new Blob([ocrState.reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const sourceName = String(ocrState.fileName || 'ocr-report').replace(/\.[^.]+$/, '').replace(/[^a-z0-9_-]+/gi, '-');
    link.href = url;
    link.download = `${sourceName}-ocr.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const saveUtility = async () => {
    const amount = Number(utility.amount);
    const previous = Number(utility.previousAmount);
    const bill = {
      id: crypto.randomUUID?.() || String(Date.now()),
      name: utilityLabels[drill],
      provider: utility.provider || 'Local provider',
      amount,
      due: utility.dueDate || 'Not set',
      icon: drill === 'water' ? 'water' : drill === 'electricity' ? 'energy' : drill === 'gas' ? 'gas' : 'grocery',
      color: drill === 'water' ? 'blue' : drill === 'electricity' ? 'gold' : drill === 'gas' ? 'coral' : 'green',
      usage: Number(utility.usage) || null,
      usageUnit: utility.usageUnit || null,
      previousAmount: previous || null,
      householdSize: Number(utility.householdSize) || 1,
      reminderEnabled: utility.reminder,
      source: ocrState.fileName ? 'ocr-reviewed' : 'manual',
      ocrToJson: utility.ocrToJson,
      recordedAt: new Date().toISOString(),
    };
    const savedBill = await onSaveBill?.(bill);
    if (!savedBill) throw new Error('The bill could not be saved.');
    if (isGroceryBill) {
      const lineItems = Array.isArray(utility.ocrToJson?.lineItems) ? utility.ocrToJson.lineItems : [];
      const contributions = lineItems.map((item) => {
        const quantity = Math.max(0.001, Number(item?.quantity) || 1);
        const lineTotal = Number(item?.amount ?? item?.total ?? item?.lineTotal);
        const detectedRate = Number(item?.rate ?? item?.unitPrice ?? item?.unit_price);
        const unitPrice = Number.isFinite(detectedRate) && detectedRate >= 0
          ? detectedRate
          : Number.isFinite(lineTotal) && lineTotal >= 0
            ? lineTotal / quantity
            : NaN;
        const itemName = String(item?.description || item?.itemName || item?.name || '').trim();
        if (!itemName || !Number.isFinite(unitPrice)) return null;
        return {
          type: 'grocery_item', utilityType: 'grocery', billId: savedBill.id, billName: savedBill.name,
          inputs: {
            itemName,
            category: String(item?.category || '').trim(),
            quantity,
            unitPrice,
            taxTreatment: 'verify',
            taxNote: 'Imported from receipt OCR; verify any tax treatment with the BRA.',
          },
          createdAt: new Date().toISOString(),
        };
      }).filter(Boolean);
      await Promise.all(contributions.map((analysis) => onSaveAnalysis?.(analysis)));
    }
    if (!isGroceryBill) {
      onSaveAnalysis?.({ type: drill, billId: bill.id, answers: utility, createdAt: new Date().toISOString() });
    }
  };

  const finish = async () => {
    try {
      if (isUtility) await saveUtility();
      else if (isAppliance) await onSaveAnalysis?.({ type: 'appliance', utilityType: contributionType, billId: linkedBill?.id || null, billName: linkedBill?.name || null, inputs: appliance, result: applianceResult, createdAt: new Date().toISOString() });
      else if (isGroceryItem) await onSaveAnalysis?.({ type: 'grocery_item', utilityType: 'grocery', billId: linkedBill?.id || null, billName: linkedBill?.name || null, inputs: groceryItem, createdAt: new Date().toISOString() });
      else await onSaveAnalysis?.({ type: 'groceries', inputs: grocery, createdAt: new Date().toISOString() });
      onClose();
    } catch (error) {
      setOcrState((current) => ({ ...current, error: error?.message || 'Unable to save this bill.' }));
    }
  };

  const utilityDelta = Number(utility.amount) - Number(utility.previousAmount);
  const advice = drill === 'water'
    ? ['Check toilets and taps for silent leaks.', 'Track high-use days and shorten showers by two minutes.', 'Run full laundry loads and reuse safe rinse water outdoors.']
    : drill === 'gas'
      ? ['Match the burner size to the pot.', 'Cook with lids on and batch meals where practical.', 'Check regulators and hoses safely if usage rises unexpectedly.']
      : ['Switch off standby loads at the plug.', 'Track air-conditioning, water heating and refrigeration separately.', 'Move flexible appliance use away from long daily run times.'];

  return (
    <div className="drill-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="drill-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <div>
            <span className="drill-kicker"><Sparkles size={14} /> {isGroceryBill ? 'BILL ENTRY' : 'AI GUIDED DRILL'}</span>
            <h2>{title}</h2>
            <p>{isGroceryBill ? 'Manual entry or OCR upload' : `Step ${step} of 3`}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close"><X /></button>
        </header>
        <div className="drill-progress"><i style={{ width: isGroceryBill ? '100%' : `${step * 33.34}%` }} /></div>

        {isUtility && step === 1 && (
          <div className="drill-body">
            <h3>{isGroceryBill ? 'Bring in your latest grocery receipt' : 'Bring in your latest bill'}</h3>
            <p>{isGroceryBill ? 'Upload the receipt for OCR or enter the grocery purchase details yourself.' : 'Upload it for OCR or enter the numbers yourself. You can review every extracted value.'}</p>
            <div className="mode-switch">
              <button className={mode === 'manual' ? 'active' : ''} onClick={() => setMode('manual')}><ReceiptText /> Manual</button>
              <button className={mode === 'ocr' ? 'active' : ''} onClick={() => setMode('ocr')}><Camera /> OCR upload</button>
            </div>
            {mode === 'ocr' ? (
              <label className="ocr-drop">
                {ocrState.loading ? <LoaderCircle className="spin" /> : <Upload />}
                <strong>{ocrState.loading ? 'Reading bill…' : 'Choose bill image or PDF'}</strong>
                <span>JPG, PNG, WEBP, HEIC or PDF · up to 10MB</span>
                <input type="file" accept="image/*,application/pdf" onChange={(e) => uploadForOcr(e.target.files?.[0])} />
              </label>
            ) : isGroceryBill ? (
              <div className="drill-grid">
                <Field label="Grocery store"><Input value={utility.provider} onChange={(e) => setUtility({ ...utility, provider: e.target.value })} placeholder="Store or supermarket" /></Field>
                <Field label="Receipt total (BBD)"><Input type="number" min="0" step="0.01" value={utility.amount} onChange={(e) => setUtility({ ...utility, amount: e.target.value })} /></Field>
                <Field label="Purchase date"><Input type="date" value={utility.dueDate} onChange={(e) => setUtility({ ...utility, dueDate: e.target.value })} /></Field>
                <Field label="People in household"><Input type="number" min="1" step="1" value={utility.householdSize} onChange={(e) => setUtility({ ...utility, householdSize: e.target.value })} /></Field>
                <Field label="Shopping notes"><textarea value={utility.notes} onChange={(e) => setUtility({ ...utility, notes: e.target.value })} placeholder="Weekly shop, household supplies, business-related items…" /></Field>
                <label className="drill-check"><input type="checkbox" checked={utility.reminder} onChange={(e) => setUtility({ ...utility, reminder: e.target.checked })} /><Bell /> Keep this purchase in bill reminders</label>
              </div>
            ) : (
              <BillsQuickChat context={`${utilityLabels[drill]} bill details`} fields={utilityDetailChatFields} values={utility} ocr={utility.ocrToJson} onAnswer={(field, answer) => setUtility((current) => ({ ...current, [field]: answer }))} title="Bill details with Isle" />
            )}
            {ocrState.fileName && !ocrState.loading && <div className={ocrState.error ? 'ocr-status error' : 'ocr-status'}>{ocrState.error || `Read ${ocrState.fileName}. Please confirm the extracted values.`}</div>}
            {ocrChatKey && <BillsQuickChat context={`${utilityLabels[drill] || 'Bill'} OCR follow-up`} fields={isGroceryBill ? groceryChatFields : utilityChatFields} values={isGroceryBill ? grocery : utility} ocr={utility.ocrToJson} autoStartKey={ocrChatKey} onAnswer={(field, answer) => isGroceryBill ? setGrocery((current) => ({ ...current, [field]: answer })) : setUtility((current) => ({ ...current, [field]: answer }))} title="OCR follow-up with Isle" />}
            {ocrState.reportText && (
              <section className="ocr-text-viewer">
                <div className="ocr-text-viewer-header">
                  <div><FileText size={18} /><span><strong>OCR text report</strong><small>{ocrState.fileName}</small></span></div>
                  <button type="button" onClick={downloadOcrReport}><Download size={16} /> Download TXT</button>
                </div>
                <pre>{ocrState.reportText}</pre>
              </section>
            )}
          </div>
        )}

        {isUtility && !isGroceryBill && step === 2 && (
          <div className="drill-body">
            <h3>A few questions before advice</h3>
            <p>These answers help explain the expense instead of only reacting to the total.</p>
            <BillsQuickChat context={`${utilityLabels[drill]} household usage review`} fields={utilityChatFields} values={utility} ocr={utility.ocrToJson} onAnswer={(field, answer) => setUtility((current) => ({ ...current, [field]: answer }))} />
            {false && <div className="question-card">
              <Field label="How many people use this utility?"><Input type="number" min="1" value={utility.householdSize} onChange={(e) => setUtility({ ...utility, householdSize: e.target.value })} /></Field>
              <Field label="How many days per week is someone usually home?"><Input type="number" min="0" max="7" value={utility.daysAtHome} onChange={(e) => setUtility({ ...utility, daysAtHome: e.target.value })} /></Field>
              <Field label="What changed since the previous bill?"><textarea value={utility.notes} onChange={(e) => setUtility({ ...utility, notes: e.target.value })} placeholder="Visitors, leaks, new appliance, hotter weather…" /></Field>
              <label className="drill-check"><input type="checkbox" checked={utility.reminder} onChange={(e) => setUtility({ ...utility, reminder: e.target.checked })} /><Bell /> Set a payment reminder for this bill</label>
            </div>}
          </div>
        )}

        {isUtility && !isGroceryBill && step === 3 && (
          <div className="drill-body">
            <div className="result-hero"><CheckCircle2 /><div><span>Estimated bill movement</span><strong>{Number.isFinite(utilityDelta) && utility.previousAmount ? `${utilityDelta >= 0 ? '+' : '-'}$${Math.abs(utilityDelta).toFixed(2)} BBD` : 'Add a previous bill to compare'}</strong></div></div>
            <h3>Practical next moves</h3>
            <div className="advice-list">{advice.map((item) => <div key={item}><Sparkles /> <span>{item}</span></div>)}</div>
            <p className="drill-note">Advice is educational. A sudden unexplained increase may require the utility provider or a qualified technician.</p>
          </div>
        )}

        {isAppliance && step === 1 && (
          <div className="drill-body">
            <h3>{contributionType === 'water' ? 'Add a water fixture or appliance' : contributionType === 'gas' ? 'Add a gas appliance' : 'Scan the appliance rating label'}</h3>
            <p>{contributionType === 'water'
              ? `Enter the fixture's flow rate so Isle can estimate its contribution to your ${linkedBill?.name || 'water'} bill.`
              : contributionType === 'gas'
                ? `Enter the appliance fuel-consumption rate from its label or manual for your ${linkedBill?.name || 'gas'} bill.`
                : `OCR can read wattage from the appliance label${linkedBill?.name ? ` and link it to your ${linkedBill.name} bill` : ''}.`}</p>
            <label className="ocr-drop">
              {ocrState.loading ? <LoaderCircle className="spin" /> : <Camera />}
              <strong>{ocrState.loading ? 'Reading label…' : 'Photograph or upload the label'}</strong>
              <span>You can enter or correct the values below</span>
              <input type="file" accept="image/*,application/pdf" onChange={(e) => uploadForOcr(e.target.files?.[0])} />
            </label>
            {ocrState.error && <div className="ocr-status error">{ocrState.error}</div>}
            {ocrState.reportText && (
              <section className="ocr-text-viewer">
                <div className="ocr-text-viewer-header">
                  <div><FileText size={18} /><span><strong>OCR text report</strong><small>{ocrState.fileName}</small></span></div>
                  <button type="button" onClick={downloadOcrReport}><Download size={16} /> Download TXT</button>
                </div>
                <pre>{ocrState.reportText}</pre>
              </section>
            )}
            {ocrChatKey && <BillsQuickChat context={`${contributionType} appliance OCR follow-up`} fields={[{ field: 'quantity', label: 'How many of these appliances are used?', placeholder: 'For example, 1' }, ...(contributionType === 'water' ? [{ field: 'minutesPerUse', label: 'About how many minutes is it used each time?' }, { field: 'usesPerDay', label: 'How many times is it used per day?' }] : [{ field: 'hoursPerDay', label: 'About how many hours is it used per day?' }]), { field: 'daysPerWeek', label: 'How many days per week is it used?' }]} values={appliance} ocr={{ applianceName: appliance.applianceName, watts: appliance.watts }} autoStartKey={ocrChatKey} onAnswer={(field, answer) => setAppliance((current) => ({ ...current, [field]: answer }))} title="OCR follow-up with Isle" />}
            <BillsQuickChat context={`${contributionType} appliance details`} fields={[{ field: 'applianceName', label: contributionType === 'water' ? 'Which fixture or appliance are we reviewing?' : 'Which appliance are we reviewing?', placeholder: contributionType === 'water' ? 'Shower, tap or washing machine' : 'Appliance name' }, { field: 'usersCount', label: 'How many people use it?', placeholder: 'For example, 2' }, contributionType === 'water' ? { field: 'flowRate', label: 'What is its flow rate in litres per minute?', placeholder: 'For example, 8' } : contributionType === 'gas' ? { field: 'gasRate', label: 'What gas consumption rate is shown in kg per hour?', placeholder: 'For example, 0.25' } : { field: 'watts', label: 'What wattage is shown on the label?', placeholder: 'For example, 900' }]} values={appliance} ocr={{ applianceName: appliance.applianceName, watts: appliance.watts }} onAnswer={(field, answer) => setAppliance((current) => ({ ...current, [field]: answer }))} title="Appliance details with Isle" />
          </div>
        )}

        {isAppliance && step === 2 && (
          <div className="drill-body">
            <h3>How do you use it?</h3>
            <BillsQuickChat context={`${contributionType} appliance usage`} fields={[{ field: 'quantity', label: 'How many of these do you use?', placeholder: 'For example, 1' }, ...(contributionType === 'water' ? [{ field: 'minutesPerUse', label: 'About how many minutes is it used each time?', placeholder: 'For example, 8' }, { field: 'usesPerDay', label: 'How many times per day is it used?', placeholder: 'For example, 2' }] : [{ field: 'hoursPerDay', label: 'About how many hours is it used per day?', placeholder: 'For example, 3' }]), { field: 'daysPerWeek', label: 'How many days each week is it used?', placeholder: '0 to 7' }]} values={appliance} onAnswer={(field, answer) => setAppliance((current) => ({ ...current, [field]: answer }))} />
            {false && <div className="question-card drill-grid">
              <Field label="How many?"><Input type="number" min="1" value={appliance.quantity} onChange={(e) => setAppliance({ ...appliance, quantity: e.target.value })} /></Field>
              {contributionType === 'water' ? <>
                <Field label="Minutes per use, per user"><Input type="number" min="0" step="0.5" value={appliance.minutesPerUse} onChange={(e) => setAppliance({ ...appliance, minutesPerUse: e.target.value })} /></Field>
                <Field label="Uses per day, per user"><Input type="number" min="0" step="0.5" value={appliance.usesPerDay} onChange={(e) => setAppliance({ ...appliance, usesPerDay: e.target.value })} /></Field>
              </> : (
                <Field label="Hours per day, per user"><Input type="number" min="0" step="0.25" value={appliance.hoursPerDay} onChange={(e) => setAppliance({ ...appliance, hoursPerDay: e.target.value })} /></Field>
              )}
              <Field label="Days used per week"><Input type="number" min="0" max="7" value={appliance.daysPerWeek} onChange={(e) => setAppliance({ ...appliance, daysPerWeek: e.target.value })} /></Field>
              <Field label={`${contributionType === 'water' ? 'Water rate' : contributionType === 'gas' ? 'Gas rate' : 'Electricity rate'} from bill OCR (${comparisonBill?.ocrRate?.currency || 'BBD'}/${comparisonBill?.ocrRate?.unit || (contributionType === 'water' ? 'm³' : contributionType === 'gas' ? 'kg' : 'kWh')})`}>
                <Input type="number" min="0" step="0.000001" value={appliance.unitRate} readOnly placeholder="Rate not detected in OCR" title={comparisonBill?.ocrRate?.source || 'No OCR rate was detected on this bill'} />
                {comparisonBill?.ocrRate?.unitsPerCurrency != null && <small style={{ fontSize: 10, lineHeight: 1.4, color: 'var(--theme-text-muted, #718078)', fontWeight: 600 }}>OCR calculation: {comparisonBill.ocrRate.unitsPerCurrency} {comparisonBill.ocrRate.unit} per {comparisonBill.ocrRate.currency} from total usage ÷ usage cost.</small>}
              </Field>
              <Field label={`${linkedBill?.name || `Latest ${contributionType}`} bill (BBD)`}><Input type="number" min="0" value={appliance.currentBill} onChange={(e) => setAppliance({ ...appliance, currentBill: e.target.value })} /></Field>
            </div>}
          </div>
        )}

        {isAppliance && step === 3 && (
          <div className="drill-body">
            <div className="metric-grid">
              <div><Gauge /><span>Daily use</span><strong>{applianceResult.dailyUsage.toFixed(contributionType === 'electricity' ? 3 : 1)} {applianceResult.usageUnit}</strong></div>
              <div><Zap /><span>Monthly use</span><strong>{applianceResult.monthlyUsage.toFixed(1)} {applianceResult.usageUnit}</strong></div>
              <div><ReceiptText /><span>Monthly cost</span><strong>${applianceResult.monthlyCost.toFixed(2)}</strong></div>
            </div>
            <div className="contribution-card"><span>Estimated contribution to {linkedBill?.name ? `${linkedBill.name} bill` : 'latest electricity bill'}</span><strong>{applianceResult.contribution.toFixed(1)}%</strong><i><b style={{ width: `${Math.min(100, applianceResult.contribution)}%` }} /></i></div>
            <p className="drill-note">{contributionType === 'water'
              ? 'Estimate: flow rate × minutes per use × uses per day × usage days. Your provider may also apply fixed charges and tiered rates.'
              : contributionType === 'gas'
                ? 'Estimate: kg per hour × quantity × daily hours × usage days. Actual consumption varies by flame setting and appliance efficiency.'
                : 'Estimate: watts × quantity × daily hours × usage days. Actual bills also include tariffs, fuel adjustments, taxes and other equipment.'}</p>
          </div>
        )}

        {drill === 'groceries' && (
          <div className="drill-body">
            {step === 1 && <><h3>Set your grocery baseline</h3><BillsQuickChat context="grocery budget baseline" fields={groceryBaselineChatFields} values={grocery} onAnswer={(field, answer) => setGrocery((current) => ({ ...current, [field]: answer }))} /></>}
            {step === 2 && <><h3>Where does the money go?</h3><BillsQuickChat context="grocery budget review" fields={groceryChatFields} values={grocery} onAnswer={(field, answer) => setGrocery((current) => ({ ...current, [field]: answer }))} /></>}
            {step === 3 && <><div className="result-hero"><ShoppingBasket /><div><span>Daily food allowance</span><strong>${((Number(grocery.weeklyBudget) || 0) / 7).toFixed(2)} BBD</strong></div></div><div className="advice-list"><div><Sparkles /><span>Plan meals before shopping and group ingredients across meals.</span></div><div><Sparkles /><span>Compare unit prices and choose local seasonal produce.</span></div><div><Sparkles /><span>Track top-up trips; frequent small visits often increase the weekly total.</span></div></div></>}
          </div>
        )}

        {isGroceryItem && (
          <div className="drill-body">
            <h3>Record one grocery item</h3>
            <p>Grocery contributions use item details only. Tax labels are educational flags and must be verified with the Barbados Revenue Authority or a tax professional.</p>
            <BillsQuickChat context="grocery item contribution and possible business purpose" fields={groceryItemChatFields} values={groceryItem} onAnswer={(field, answer) => setGroceryItem((current) => ({ ...current, [field]: answer }))} title="Grocery item with Isle" />
            {false && <div className="drill-grid">
              <Field label="Grocery item"><Input value={groceryItem.itemName} onChange={(e) => setGroceryItem({ ...groceryItem, itemName: e.target.value })} placeholder="Rice, milk, cleaning supplies…" /></Field>
              <Field label="Category"><Input value={groceryItem.category} onChange={(e) => setGroceryItem({ ...groceryItem, category: e.target.value })} placeholder="Food, household, business supplies…" /></Field>
              <Field label="Quantity"><Input type="number" min="0.001" step="0.001" value={groceryItem.quantity} onChange={(e) => setGroceryItem({ ...groceryItem, quantity: e.target.value })} /></Field>
              <Field label="Unit price (BBD)"><Input type="number" min="0" step="0.01" value={groceryItem.unitPrice} onChange={(e) => setGroceryItem({ ...groceryItem, unitPrice: e.target.value })} /></Field>
              <Field label="Potential tax treatment">
                <select value={groceryItem.taxTreatment} onChange={(e) => setGroceryItem({ ...groceryItem, taxTreatment: e.target.value })}>
                  <option value="verify">Needs verification</option>
                  <option value="potentially_deductible">Potentially deductible</option>
                  <option value="potentially_refundable">Potentially refundable</option>
                  <option value="neither">Neither / personal expense</option>
                </select>
              </Field>
              <Field label="Tax note or business purpose"><Input value={groceryItem.taxNote} onChange={(e) => setGroceryItem({ ...groceryItem, taxNote: e.target.value })} placeholder="Why this may qualify; keep the receipt" /></Field>
            </div>}
          </div>
        )}

        <footer>
          <button type="button" className="drill-secondary" onClick={() => step === 1 ? onClose() : setStep(step - 1)}>{step > 1 && <ArrowLeft />} {step === 1 ? 'Cancel' : 'Back'}</button>
          <button
            type="button"
            className="drill-primary"
            onClick={() => (isGroceryBill || isGroceryItem) ? finish() : step < 3 ? setStep(step + 1) : finish()}
            disabled={(isUtility && step === 1 && !utility.amount) || (isGroceryItem && (!groceryItem.itemName || !groceryItem.unitPrice)) || (isAppliance && step === 1 && (
              !appliance.applianceName
              || (contributionType === 'water' ? !appliance.flowRate : contributionType === 'gas' ? !appliance.gasRate : !appliance.watts)
            ))}
          >
            {isGroceryBill ? <>Save bill <CheckCircle2 /></> : isGroceryItem ? <>Save item <CheckCircle2 /></> : step < 3 ? <>Continue <ChevronRight /></> : <>Save drill <CheckCircle2 /></>}
          </button>
        </footer>
      </section>
    </div>
  );
}

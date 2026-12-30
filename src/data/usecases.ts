// name|data type|effort (Q quick win, S strategic bet)|sensitivity (H/L)|how it works|measure
const raw: Record<string, string> = {
healthcare: `Patient message triage|Text|Q|H|Sort by urgency; staff confirm|Missed urgent messages
Ambient scribing|Audio|S|H|Visit audio to draft note|Edit time per note
Prior authorization packets|Text|S|H|Gather evidence against payer criteria|First-pass approval rate
Medical image worklist priority|Vision|S|H|Flag likely urgent scans first|Time to read urgent cases
Literature screening|Text|Q|L|Rank abstracts for a review question|Relevant papers missed`,
finance: `Alert summaries|Text|Q|H|Collect case facts into a draft|Minutes per case
Transaction fraud scoring|Predictive|S|H|Score each payment in real time|Fraud caught at fixed false alarms
KYC document checks|Vision|Q|H|Extract ID fields and flag mismatches|Manual rework rate
Cash-flow forecasting|Predictive|Q|H|Predict balances from history|Forecast error
Complaint call review|Audio|S|H|Transcribe and tag complaint themes|Complaints missed`,
legal: `NDA first pass|Text|Q|H|Compare clauses with standard positions|Missed deviations
Regulatory change watch|Text|Q|L|Summarize updates and route to owners|Time to assign
E-discovery ranking|Predictive|S|H|Learn from reviewer labels|Recall of relevant files
Obligation tracking|Text|S|H|Extract duties and due dates|Missed deadlines
Matter intake|Text|Q|H|Classify requests and gather facts|Routing accuracy`,
retail: `Product descriptions|Text|Q|L|Draft from catalog attributes|Factual error rate
Review theme mining|Text|Q|L|Group complaints by product|Return rate
Demand forecasting|Predictive|S|L|Predict sales per item and store|Stockouts and waste
Visual search|Vision|S|L|Match a photo to catalog items|Search conversion
Voice order status|Audio|Q|H|Verify caller then read status|Calls resolved`,
manufacturing: `Manual and SOP search|Text|Q|L|Answer with page citations|Time to find a fix
Visual defect inspection|Vision|S|L|Cameras flag suspect parts|Escaped defects
Predictive maintenance|Predictive|S|L|Sensor trends warn of failure|Unplanned downtime
Route optimization|Predictive|S|L|Plan stops within constraints|Cost per delivery
Supplier risk digest|Text|Q|L|Summarize news and scorecards|Late warnings`,
realestate: `Lease abstraction|Text|Q|H|Extract terms with page references|Field accuracy
Site photo progress|Vision|S|L|Compare photos with the plan|Delay found early
Valuation support|Predictive|S|L|Estimate a range from comparables|Valuation error
Tenant request triage|Text|Q|H|Classify and dispatch work orders|Time to assign
RFI drafting|Text|Q|L|Draft from drawings and specs|Turnaround time`,
software: `Pull request review aid|Text|Q|H|Comment on risky changes|Accepted comments
Test generation|Text|Q|H|Propose tests and run them|Bugs caught
Legacy refactoring|Text|S|H|Change in small tested steps|Rollback rate
Incident triage|Predictive|S|H|Correlate alerts and deploys|Time to recover
Churn prediction|Predictive|S|H|Score accounts from usage|Retention lift`,
media: `Content localization|Text|Q|L|Draft, then native review|Edit distance
Sentiment monitoring|Text|Q|L|Tag topics and tone|Tagging precision
Asset tagging|Vision|Q|L|Label images for reuse|Search success
Ad budget optimization|Predictive|S|L|Shift spend within set limits|Incremental conversions
Podcast repurposing|Audio|Q|L|Transcript to clips and summaries|Editing hours`,
support: `Agent reply suggestions|Text|Q|H|Draft from help articles|Handle time
Ticket routing|Predictive|Q|H|Predict queue and priority|Transfers per ticket
Self-service assistant|Text|S|H|Answer with sources and hand off|Resolved without repeat
Call quality review|Audio|S|H|Check calls against a checklist|Coverage of calls`,
hr: `Policy question bot|Text|Q|L|Answer from current handbook|Escalation accuracy
Job description drafts|Text|Q|L|Draft from role facts|Revision rounds
Interview note summaries|Audio|S|H|Summarize with consent; humans decide|Note completeness
Attrition analysis|Predictive|S|H|Find team-level patterns, not individuals|Retention`,
sales: `Call recap and CRM update|Audio|Q|H|Draft fields for rep approval|CRM completeness
Account research brief|Text|Q|L|Cite public sources|Prep time
Lead scoring|Predictive|S|H|Rank from past outcomes|Conversion of top tier
Proposal drafting|Text|S|H|Reuse approved answers|Turnaround time`,
procurement: `Invoice matching|Vision|Q|H|Read invoices and match orders|Exception rate
Spend classification|Predictive|Q|H|Categorize purchase lines|Unclassified spend
Quote comparison|Text|Q|H|Align terms side by side|Cycle time
Supplier contract monitoring|Text|S|H|Track renewals and obligations|Missed renewals`,
government: `Casework file summaries|Text|Q|H|Order facts, flag missing items|Rework rate
Permit letter drafts|Text|Q|H|Draft from the decision record|Officer edit time
Records classification|Text|Q|L|Sort by retention schedule|Mislabeled records
Flood map reading|Vision|S|L|Extract values from scans|Fields verified
Complaint theme mining|Text|Q|H|Group by service area|Themes missed`,
energy: `Outage status drafting|Text|Q|L|Compile from field reports|Time to first update
Work order routing|Predictive|Q|L|Sort by urgency and skill|Wrong-crew starts
Drone line inspection|Vision|S|L|Flag risky spans first|Missed defects
Load forecast support|Predictive|Q|H|Predict demand by feeder|Forecast error
Field procedure search|Text|Q|H|Answer with section citations|Time to find a step`,
hospitality: `Reservation email triage|Text|Q|H|Sort and draft replies|Repeat contacts
Review theme mining|Text|Q|L|Group complaints by topic|Themes missed
Itinerary drafts|Text|Q|L|Build from confirmed bookings|Edit time
Voice concierge notes|Audio|S|H|Transcribe with consent, summarize|Consent capture rate
Demand-based room pricing|Predictive|S|L|Set rates within floors and caps|Revenue per occupied room`,
logistics: `Delivery note capture|Vision|Q|H|Read proof-of-delivery scans|Line accuracy
Exception email digest|Text|Q|H|Summarize delays and claims|Cycle time
Carrier quote comparison|Text|Q|H|Align rates and exclusions|Award turnaround
Late-lane prediction|Predictive|S|L|Score lanes from tracking data|On-time misses
Detention hour mining|Text|S|H|Extract waits from email threads|Billed detention recovered`,
};
export const areas: Record<string, string> = { healthcare: 'Healthcare', finance: 'Finance', legal: 'Legal', retail: 'Retail', manufacturing: 'Manufacturing', realestate: 'Real estate', software: 'Software', media: 'Media', support: 'Customer support', hr: 'HR', sales: 'Sales', procurement: 'Procurement', government: 'Government', energy: 'Energy & utilities', hospitality: 'Hospitality', logistics: 'Logistics' };
export const useCases = Object.entries(raw).flatMap(([area, block]) =>
  block.split('\n').map((line) => {
    const [name = '', type = '', effort = '', sens = '', how = '', measure = ''] = line.split('|');
    return { area, name, type, effort: effort === 'Q' ? 'Quick win' : 'Strategic bet', sens: sens === 'H' ? 'Sensitive data' : 'Lower sensitivity', how, measure };
  }));
export type UseCase = (typeof useCases)[number];

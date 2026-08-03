// Hardcoded synthetic mock data for the Plan Document Analyzer prototype.
// Every name, ID, email, and phone number here is obviously fake — no real
// client, carrier, or plan data may be added.
import type { PlanDocument, PlanField } from "./types";

// STUB: replace with the signed-in user once auth is added in a later stage.
export const CURRENT_USER = {
  name: "Jordan Avery",
  initials: "JA",
  role: "Relationship Manager",
};

// Full field set covering every Salesforce mapping from the PRD §6.2.
// Used for any "ready" / "needs-review" document so the Review screen feels
// real regardless of which document the RM opens.
const DEMO_FIELDS: PlanField[] = [
  // ── Plan Identity ─────────────────────────────────────────────────────────
  { label: "Document Provider", salesforceField: "document_provider_c", category: "Plan Identity", value: "Sample Document Provider, Inc.", confidence: "medium", confidenceReason: "Provider name read from document boilerplate/footer rather than a labeled field; formatting varies across providers." },
  { label: "Document Type", salesforceField: "document_type_c", category: "Plan Identity", value: "Volume Submitter — 401(k) Profit Sharing", confidence: "high" },
  { label: "Plan Effective Date", salesforceField: "plan_effective_date_c", category: "Plan Identity", value: "January 1, 2018", confidence: "high" },
  { label: "Plan's Restated Effective Date", salesforceField: "plan_s_restated_effective_date__c", category: "Plan Identity", value: "January 1, 2024", confidence: "high" },
  { label: "Plan Year End", salesforceField: "plan_year_end_c", category: "Plan Identity", value: "December 31", confidence: "high" },
  { label: "Plan Sponsor EIN", salesforceField: "plan_sponsor_ein__c", category: "Plan Identity", value: "55-0100100", confidence: "high" },
  { label: "IRS Plan Number", salesforceField: "irs_plan_number_c", category: "Plan Identity", value: "001", confidence: "high" },
  { label: "Business Entity", salesforceField: "business_entity_c", category: "Plan Identity", value: "C-Corporation", confidence: "medium", confidenceReason: "Entity type inferred from tax-election language, not an explicit 'entity type' field." },
  { label: "Employer Taxable Year", salesforceField: "employer_taxable_year_c", category: "Plan Identity", value: "Calendar Year", confidence: "high" },

  // ── Eligibility ───────────────────────────────────────────────────────────
  { label: "Eligibility Requirements — 401(k)", salesforceField: "eligibility_requirements_401k_c", category: "Eligibility", value: "Age 21, 3 months of service", confidence: "high" },
  { label: "Eligibility Requirements — Match", salesforceField: "eligibility_requirements_match_c", category: "Eligibility", value: "Age 21, 1 year of service", confidence: "high" },
  { label: "Eligibility Requirements — Nonelective", salesforceField: "eligibility_requirements_nonelective_c", category: "Eligibility", value: "Age 21, 1 year of service", confidence: "medium", confidenceReason: "Nonelective eligibility often mirrors the match terms; confirm it isn't stated separately elsewhere." },
  { label: "Eligibility Computation Period", salesforceField: "eligibility_computation_period_c", category: "Eligibility", value: "Plan year, shifting to anniversary year if needed", confidence: "low", confidenceReason: "Document uses conditional 'shifting' language; the switch from plan year to anniversary year is described in prose, not a definitive election, so the value was inferred.", sourceExcerpt: "...the Eligibility Computation Period shall be the 12-consecutive-month period beginning on the Employee's date of hire, and subsequent Plan Years thereafter..." },
  { label: "Plan Entry Date", salesforceField: "plan_entry_date_c", category: "Eligibility", value: "Quarterly (Jan 1, Apr 1, Jul 1, Oct 1)", confidence: "high" },
  { label: "Year of Service", salesforceField: "year_of_service__c", category: "Eligibility", value: "1,000 hours", confidence: "high" },
  { label: "Excluded Employees", salesforceField: "excluded_employees_c", category: "Eligibility", value: "Union employees, non-resident aliens, leased employees", confidence: "medium", confidenceReason: "Exclusion list compiled from multiple clauses; some categories are defined by cross-reference." },

  // ── Contributions ─────────────────────────────────────────────────────────
  { label: "Match Formula", salesforceField: "match_formula_c", category: "Contributions", value: "100% of first 3% deferred, 50% of next 2%", confidence: "high" },
  { label: "Match Formula — Discretionary?", salesforceField: "match_formula_discretionary_match_c", category: "Contributions", value: "No", confidence: "high" },
  { label: "Match Payment Frequency", salesforceField: "match_payment_frequency_c", category: "Contributions", value: "Per pay period", confidence: "high" },
  { label: "Calculation Period for Match", salesforceField: "calculation_period_for_match_c", category: "Contributions", value: "Per pay period", confidence: "medium", confidenceReason: "Stated indirectly via the match payment frequency; period vs. frequency are sometimes conflated in the source." },
  { label: "Year-End Match True Up", salesforceField: "year_end_match_true_up_c", category: "Contributions", value: "Yes — annual true-up performed by Q1", confidence: "medium", confidenceReason: "True-up presence inferred from a discretionary clause; the Q1 timing is an assumption based on typical practice." },
  { label: "Match on Catch-Up", salesforceField: "match_on_catch_up__c", category: "Contributions", value: "No", confidence: "high" },
  { label: "Allocation Conditions — Match", salesforceField: "allocation_conditions_match_c", category: "Contributions", value: "None — match allocated each pay period", confidence: "medium", confidenceReason: "'No conditions' inferred from silence in the match section rather than an explicit statement." },
  { label: "Allocation Conditions Exceptions — Match", salesforceField: "allocation_conditions_exceptions_match_c", category: "Contributions", value: "N/A", confidence: "low", confidenceReason: "Derived from a 'notwithstanding the foregoing' override clause that negates an earlier condition — easy to misread. Verify against the cited excerpt.", sourceExcerpt: "...notwithstanding the foregoing, no allocation conditions shall apply to Matching Contributions described in Section 4.2..." },
  { label: "Profit Sharing (Nonelective) Formula", salesforceField: "profit_sharing_nonelective_formula_c", category: "Contributions", value: "Discretionary, pro-rata by compensation", confidence: "high" },
  { label: "Allocation Conditions — Nonelective", salesforceField: "allocation_conditions_nonelective_c", category: "Contributions", value: "1,000 hours of service AND last day of plan year", confidence: "high" },
  { label: "Allocation Conditions Exceptions — PS", salesforceField: "allocation_conditions_exceptions_ps__c", category: "Contributions", value: "Death, disability, retirement waive last-day rule", confidence: "medium", confidenceReason: "Exceptions summarized from a list of qualifying events; wording varies and some events may be conditional." },
  { label: "Auto Enroll", salesforceField: "auto_enroll_C", category: "Contributions", value: "Yes — Eligible Automatic Contribution Arrangement (EACA)", confidence: "high" },
  { label: "Auto Enroll Starting %", salesforceField: "auto_enroll_starting__c", category: "Contributions", value: "4%", confidence: "medium", confidenceReason: "Initial deferral percentage appears in a narrative sentence, not a labeled field. Verify against the cited excerpt.", sourceExcerpt: "...the initial automatic deferral percentage shall be four percent (4%) of compensation, withheld from the first payroll period beginning after the participant's automatic enrollment effective date..." },
  { label: "Auto Increase %", salesforceField: "auto_increase_c", category: "Contributions", value: "1% annually", confidence: "high" },
  { label: "Auto Increase Maximum %", salesforceField: "auto_enroll_maximum_c", category: "Contributions", value: "10%", confidence: "high" },
  { label: "Safe Harbor", salesforceField: "safe_harbor__c", category: "Contributions", value: "Yes — Enhanced Match (100% of first 4%)", confidence: "high" },
  { label: "Employer Contribution Types", salesforceField: "employer_contribution_types_c", category: "Contributions", value: "Match, Safe Harbor Match, Discretionary Profit Sharing", confidence: "high" },
  { label: "Employee Contribution Types", salesforceField: "employee_contribution_types_c", category: "Contributions", value: "Pre-tax, Roth, Catch-up, Roth Catch-up", confidence: "high" },
  { label: "Contribution Types", salesforceField: "contribution_types_c", category: "Contributions", value: "401(k) elective deferrals, employer match, employer nonelective", confidence: "high" },
  { label: "Roth Offered", salesforceField: "roth_offered_c", category: "Contributions", value: "Yes", confidence: "high" },
  { label: "Catch-Up", salesforceField: "catch_up__c", category: "Contributions", value: "Permitted at age 50+; super catch-up at 60–63 per SECURE 2.0", confidence: "medium", confidenceReason: "SECURE 2.0 super catch-up (ages 60–63) inferred from a general catch-up provision; the plan may not have adopted it yet." },
  { label: "Deferral Limits", salesforceField: "deferral_limits_c", category: "Contributions", value: "Up to 100% of compensation, capped at IRC §402(g) limit", confidence: "high" },
  { label: "Deferral Changes", salesforceField: "deferral_changes__c", category: "Contributions", value: "Permitted any payroll period; minimum 1 change per quarter required by recordkeeper", confidence: "medium", confidenceReason: "Change frequency is partly governed by recordkeeper practice, not solely the plan document." },
  { label: "Rollovers Permitted", salesforceField: "rollovers_permitted_c", category: "Contributions", value: "Yes — pre-tax, Roth, after-tax permitted from eligible plans", confidence: "high" },

  // ── Vesting ───────────────────────────────────────────────────────────────
  { label: "Vesting Schedule", salesforceField: "vesting_schedule_c", category: "Vesting", value: "6-year graded", confidence: "high" },
  { label: "Vesting — Match", salesforceField: "vesting_match__c", category: "Vesting", value: "6-year graded (0/20/40/60/80/100)", confidence: "low", confidenceReason: "Schedule is stated by cross-reference to another article (§7.3) rather than inline, so the 0/20/40/60/80/100 breakdown was assembled from a secondary section.", sourceExcerpt: "...employer Matching Contributions shall vest pursuant to the schedule set forth in Article VII, Section 7.3, which provides for graduated vesting over six (6) Years of Service..." },
  { label: "Vesting — Nonelective", salesforceField: "vesting_nonelective_c", category: "Vesting", value: "6-year graded (0/20/40/60/80/100)", confidence: "medium", confidenceReason: "Assumed to match the graded match schedule; confirm the nonelective source isn't a separate schedule." },
  { label: "Forfeiture Allocation Method", salesforceField: "forfeiture_allocation_method_c", category: "Vesting", value: "Used to reduce employer contributions; remainder reallocated", confidence: "medium", confidenceReason: "Both methods (reduce contributions vs. reallocate) are referenced; the primary one was chosen from ordering in the text." },

  // ── Compensation ──────────────────────────────────────────────────────────
  { label: "Participating (Pre-entry) Comp", salesforceField: "participating_pre_entry_comp_c", category: "Compensation", value: "Excluded — only post-entry compensation counted", confidence: "high" },
  { label: "Definition of Total Comp", salesforceField: "definition_of_total_comp_c", category: "Compensation", value: "W-2 wages plus elective deferrals (§3401(a) safe harbor)", confidence: "high" },
  { label: "Excluded Comp", salesforceField: "excluded_comp__c", category: "Compensation", value: "Bonuses, commissions, fringe benefits, severance", confidence: "medium", confidenceReason: "Excluded pay types drawn from a definitional list; some items may be plan-specific carve-outs." },

  // ── Testing & Compliance ──────────────────────────────────────────────────
  { label: "ADP/ACP Testing Method", salesforceField: "adp_acp_testing_method__c", category: "Testing & Compliance", value: "Safe harbor — testing not required", confidence: "high" },

  // ── Distributions ─────────────────────────────────────────────────────────
  { label: "Normal Retirement Age", salesforceField: "normal_retirement_age_c", category: "Distributions", value: "Age 65", confidence: "high" },
  { label: "Early Retirement Age", salesforceField: "early_retirement_age__c", category: "Distributions", value: "Age 55 with 10 years of service", confidence: "medium", confidenceReason: "Stated as an age + service combination; many plans omit early retirement, so its presence was inferred." },
  { label: "Forms of Distribution", salesforceField: "forms_of_distribution__c", category: "Distributions", value: "Lump sum, partial withdrawals, installments, direct rollover", confidence: "high" },
  { label: "Force Out Distribution", salesforceField: "force_out_distribution_c", category: "Distributions", value: "Balances under $7,000 cashed out; under $1,000 paid directly", confidence: "medium", confidenceReason: "Cash-out thresholds ($7,000 / medium,000) reflect current statutory defaults; verify the document hasn't set lower limits." },
  { label: "In-Service Withdrawal", salesforceField: "in_service_withdrawal_c", category: "Distributions", value: "Permitted at age 59½", confidence: "high" },
  { label: "In-Plan Roth Conversions", salesforceField: "in_plan_roth_conversions_c", category: "Distributions", value: "Permitted on vested balances", confidence: "medium", confidenceReason: "Permitted status inferred from a general Roth provision; in-plan conversion may be governed by a separate amendment." },
  { label: "Loans", salesforceField: "loans_c", category: "Distributions", value: "Permitted — up to 50% of vested balance, max $50,000", confidence: "high" },

  // ── Recordkeeping ─────────────────────────────────────────────────────────
  { label: "QDIA", salesforceField: "qdia_c", category: "Recordkeeping", value: "Sample Target Date Series 2050", confidence: "medium", confidenceReason: "QDIA fund name taken from an investment exhibit that may lag the current lineup." },
  { label: "Default Fund", salesforceField: "default_fund_c", category: "Recordkeeping", value: "Sample Target Date Fund (age-appropriate)", confidence: "medium", confidenceReason: "Default fund described generically ('age-appropriate'); the specific fund/share class isn't named in the source." },
  { label: "Record Keeper Participant Website", salesforceField: "record_keeper_website__c", category: "Recordkeeping", value: "https://participants.example-recordkeeper.test", confidence: "high" },
  { label: "Record Keeper Participant Phone #", salesforceField: "record_keeper_phone__c", category: "Recordkeeping", value: "555-0100", confidence: "high" },
];

// Some documents share the demo field set so the Review screen has data to
// render no matter which "ready" document is opened.
const fieldsForReady = (clientName: string): PlanField[] =>
  DEMO_FIELDS.map((f) => ({ ...f, value: f.value.replace(/Sample/g, `${clientName} Sample`) }));

export const MOCK_DOCUMENTS: PlanDocument[] = [
  { id: "doc_001", fileName: "Acme Corp 401(k) Plan.pdf", clientName: "Acme Corp", fileType: "pdf", fileSizeMb: 4.2, uploadedAt: "2026-05-12T14:21:00Z", uploadedBy: "Jordan Avery", status: "ready", fields: DEMO_FIELDS },
  { id: "doc_002", fileName: "Sample Plan A.docx", clientName: "Sample Holdings A", fileType: "docx", fileSizeMb: 1.8, uploadedAt: "2026-05-11T09:05:00Z", uploadedBy: "Jordan Avery", status: "ready", fields: fieldsForReady("Sample Holdings A") },
  { id: "doc_003", fileName: "Client_001 Restated Plan.pdf", clientName: "Client_001", fileType: "pdf", fileSizeMb: 12.6, uploadedAt: "2026-05-10T16:48:00Z", uploadedBy: "Jordan Avery", status: "ready", fields: fieldsForReady("Client_001") },
  { id: "doc_004", fileName: "Northwind Industries 401k.pdf", clientName: "Northwind Industries", fileType: "pdf", fileSizeMb: 8.1, uploadedAt: "2026-05-09T11:33:00Z", uploadedBy: "Pat Morgan", status: "ready", fields: fieldsForReady("Northwind") },
  { id: "doc_005", fileName: "Contoso Plan Document.docx", clientName: "Contoso LLC", fileType: "docx", fileSizeMb: 2.4, uploadedAt: "2026-05-08T15:12:00Z", uploadedBy: "Jordan Avery", status: "processing" },
  { id: "doc_006", fileName: "Fabrikam Adoption Agreement.pdf", clientName: "Fabrikam Inc.", fileType: "pdf", fileSizeMb: 6.7, uploadedAt: "2026-05-07T10:02:00Z", uploadedBy: "Pat Morgan", status: "ready", fields: fieldsForReady("Fabrikam") },
  { id: "doc_007", fileName: "Test Client 401k.pdf", clientName: "Test Client Co.", fileType: "pdf", fileSizeMb: 49.8, uploadedAt: "2026-05-06T08:44:00Z", uploadedBy: "Jordan Avery", status: "ready", fields: fieldsForReady("Test Client") },
  { id: "doc_008", fileName: "Sample Plan B.docx", clientName: "Sample Holdings B", fileType: "docx", fileSizeMb: 0.9, uploadedAt: "2026-05-05T13:27:00Z", uploadedBy: "Riley Chen", status: "ready", fields: fieldsForReady("Sample Holdings B") },
  { id: "doc_009", fileName: "Globex Retirement Plan.pdf", clientName: "Globex Corporation", fileType: "pdf", fileSizeMb: 5.5, uploadedAt: "2026-05-04T17:10:00Z", uploadedBy: "Jordan Avery", status: "ready", fields: fieldsForReady("Globex") },
  { id: "doc_010", fileName: "Initech 401(k) Adoption.pdf", clientName: "Initech", fileType: "pdf", fileSizeMb: 3.3, uploadedAt: "2026-05-03T12:00:00Z", uploadedBy: "Riley Chen", status: "ready", fields: fieldsForReady("Initech") },
  { id: "doc_011", fileName: "Sample Plan C.docx", clientName: "Sample Holdings C", fileType: "docx", fileSizeMb: 2.1, uploadedAt: "2026-05-02T09:55:00Z", uploadedBy: "Pat Morgan", status: "ready", fields: fieldsForReady("Sample Holdings C") },
  { id: "doc_012", fileName: "Client_002 Plan Document.pdf", clientName: "Client_002", fileType: "pdf", fileSizeMb: 7.4, uploadedAt: "2026-05-01T14:18:00Z", uploadedBy: "Jordan Avery", status: "processing" },
];

// Lookup helper: returns the document if found, otherwise synthesizes a "new
// upload" document (so just-uploaded doc IDs from the dropzone resolve).
// STUB: real upload would persist the document and AI extraction would run.
export function getMockDocument(id: string): PlanDocument | null {
  const found = MOCK_DOCUMENTS.find((d) => d.id === id);
  if (found) return found;
  if (id.startsWith("doc_new_")) {
    return {
      id,
      fileName: "New Plan Document.pdf",
      clientName: "Sample Client",
      fileType: "pdf",
      fileSizeMb: 3.6,
      uploadedAt: new Date().toISOString(),
      uploadedBy: CURRENT_USER.name,
      status: "ready",
      fields: fieldsForReady("Sample Client"),
    };
  }
  return null;
}

// Canonical plan-design field schema (PRD §6.2) that the AI extraction engine
// must populate — label, Salesforce field name, and category, with no values.
// Derived from DEMO_FIELDS so the extraction target and the seed data can never
// drift apart.
export const PLAN_FIELD_SCHEMA = DEMO_FIELDS.map((f) => ({
  label: f.label,
  salesforceField: f.salesforceField,
  category: f.category,
}));

// Ordered category list used by the Review screen for grouping + jump nav.
export const FIELD_CATEGORY_ORDER = [
  "Plan Identity",
  "Eligibility",
  "Contributions",
  "Vesting",
  "Compensation",
  "Testing & Compliance",
  "Distributions",
  "Recordkeeping",
] as const;

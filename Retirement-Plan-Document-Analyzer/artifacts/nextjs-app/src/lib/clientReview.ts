// Pure helpers that translate the structured PlanField list into the
// plain-English sections shown on the client-facing one-pager.
// Keeps the document generator deterministic and testable.
import type { PlanDocument, PlanField } from "./types";

function getValue(fields: PlanField[], salesforceField: string, fallback = "—") {
  const f = fields.find((x) => x.salesforceField === salesforceField);
  return f?.value?.trim() || fallback;
}

// Renders "1% annually (max 10%)" when both present; falls back gracefully
// when one or both are missing instead of showing "— (max —)".
function combineRange(value: string, max: string, missing = "—") {
  const hasValue = value && value !== missing;
  const hasMax = max && max !== missing;
  if (hasValue && hasMax) return `${value} (max ${max})`;
  if (hasValue) return value;
  if (hasMax) return `Up to ${max}`;
  return missing;
}

export interface ClientReviewSection {
  id: string;
  icon: string;
  title: string;
  intro: string;
  rows: { label: string; value: string }[];
}

export function buildClientReviewSections(doc: PlanDocument): ClientReviewSection[] {
  const f = doc.fields ?? [];

  return [
    {
      id: "highlights",
      icon: "auto_awesome",
      title: "Plan Highlights",
      intro:
        "A snapshot of your retirement plan, prepared by your OneDigital advisory team.",
      rows: [
        { label: "Plan Type", value: getValue(f, "document_type_c") },
        { label: "Effective Date", value: getValue(f, "plan_effective_date_c") },
        {
          label: "Last Restated",
          value: getValue(f, "plan_s_restated_effective_date__c"),
        },
        { label: "Plan Year End", value: getValue(f, "plan_year_end_c") },
        { label: "IRS Plan Number", value: getValue(f, "irs_plan_number_c") },
      ],
    },
    {
      id: "eligibility",
      icon: "person_check",
      title: "Who Can Join",
      intro:
        "Most full-time employees become eligible to participate after meeting the requirements below.",
      rows: [
        {
          label: "401(k) Eligibility",
          value: getValue(f, "eligibility_requirements_401k_c"),
        },
        {
          label: "Employer Match Eligibility",
          value: getValue(f, "eligibility_requirements_match_c"),
        },
        { label: "Plan Entry Dates", value: getValue(f, "plan_entry_date_c") },
        {
          label: "Excluded Employees",
          value: getValue(f, "excluded_employees_c"),
        },
      ],
    },
    {
      id: "contributions",
      icon: "savings",
      title: "Saving for Retirement",
      intro:
        "Your plan offers several ways to save, plus an employer match to help your savings grow faster.",
      rows: [
        { label: "Employer Match", value: getValue(f, "match_formula_c") },
        {
          label: "Match Frequency",
          value: getValue(f, "match_payment_frequency_c"),
        },
        { label: "Year-End True-Up", value: getValue(f, "year_end_match_true_up_c") },
        {
          label: "Profit Sharing",
          value: getValue(f, "profit_sharing_nonelective_formula_c"),
        },
        {
          label: "Auto Enrollment",
          value: getValue(f, "auto_enroll_C"),
        },
        {
          label: "Auto Enroll Starting %",
          value: getValue(f, "auto_enroll_starting__c"),
        },
        {
          label: "Annual Auto Increase",
          value: combineRange(
            getValue(f, "auto_increase_c"),
            getValue(f, "auto_enroll_maximum_c"),
          ),
        },
        { label: "Roth Contributions", value: getValue(f, "roth_offered_c") },
        { label: "Catch-Up Contributions", value: getValue(f, "catch_up__c") },
        { label: "Rollovers Accepted", value: getValue(f, "rollovers_permitted_c") },
      ],
    },
    {
      id: "vesting",
      icon: "schedule",
      title: "Earning Your Match",
      intro:
        "Your own contributions are always 100% yours. Employer contributions vest on the schedule below.",
      rows: [
        {
          label: "Employer Match Vesting",
          value: getValue(f, "vesting_match__c"),
        },
        {
          label: "Profit Sharing Vesting",
          value: getValue(f, "vesting_nonelective_c"),
        },
      ],
    },
    {
      id: "distributions",
      icon: "logout",
      title: "Accessing Your Money",
      intro:
        "Here's when and how you can access your account during and after employment.",
      rows: [
        {
          label: "Normal Retirement Age",
          value: getValue(f, "normal_retirement_age_c"),
        },
        {
          label: "Early Retirement Age",
          value: getValue(f, "early_retirement_age__c"),
        },
        {
          label: "In-Service Withdrawals",
          value: getValue(f, "in_service_withdrawal_c"),
        },
        { label: "Plan Loans", value: getValue(f, "loans_c") },
        {
          label: "Distribution Options",
          value: getValue(f, "forms_of_distribution__c"),
        },
      ],
    },
    {
      id: "resources",
      icon: "support_agent",
      title: "Your Resources",
      intro:
        "Reach out to your recordkeeper or your OneDigital team with any questions.",
      rows: [
        {
          label: "Default Investment",
          value: getValue(f, "qdia_c"),
        },
        {
          label: "Recordkeeper Website",
          value: getValue(f, "record_keeper_website__c"),
        },
        {
          label: "Recordkeeper Phone",
          value: getValue(f, "record_keeper_phone__c"),
        },
      ],
    },
  ];
}

export function buildDefaultEmail(doc: PlanDocument) {
  return {
    subject: `Your ${doc.clientName} 401(k) Plan Highlights`,
    body: [
      `Hi team,`,
      ``,
      `Attached is a one-page summary of your ${doc.clientName} 401(k) retirement plan. It covers eligibility, contribution and match details, vesting, and how to access your account.`,
      ``,
      `Please review and let me know if you have any questions — happy to walk through anything in detail.`,
      ``,
      `Best,`,
      `Jordan Avery`,
      `OneDigital Relationship Manager`,
    ].join("\n"),
  };
}

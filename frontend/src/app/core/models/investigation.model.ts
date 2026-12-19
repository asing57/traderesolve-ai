import { Evidence, Priority, ResolutionStatus, Severity, Trade } from './trade.model';

export type AgentKey = 'surveillance' | 'root_cause' | 'risk' | 'resolution' | 'executive';

export interface AgentRun {
  sequence: number;
  agent_key: AgentKey;
  agent_name: string;
  status: string;
  input_summary: string;
  output_summary: string;
  output: Record<string, any>;
  duration_ms: number;
}

export interface InvestigationSummary {
  id: number;
  created_at: string;
  status: string;
  provider: string;
  simulated: boolean;
  trades_scanned: number;
  exceptions_count: number;
  total_duration_ms: number;
}

export interface InvestigationDetail extends InvestigationSummary {
  agent_runs: AgentRun[];
  executive_output: ExecutiveOutput;
}

export interface Hypothesis { statement: string; likelihood: string; status: string }

export interface Finding {
  investigation_id: number;
  trade_id: string;
  surveillance: { trade_id: string; exception_type: string; description: string; evidence: Evidence[] };
  root_cause: {
    suspected_root_cause: string;
    confirmed_facts: string[];
    hypotheses: Hypothesis[];
    missing_information: string[];
    investigation_findings: string;
  };
  risk: {
    risk_score: number;
    priority: Priority;
    severity: Severity;
    breakdown: { exception_type: number; trade_value: number; urgency: number };
    minutes_to_cutoff: number;
    exposure_usd: number;
    estimated_penalty_usd: number;
    business_impact: string;
    operational_impact: string;
    escalation: string;
  };
  resolution: {
    recommended_resolution: string;
    steps: string[];
    responsible_team: string;
    required_validation: string[];
    escalation_path: string[];
    human_approval_required: boolean;
    automated_execution: boolean;
  };
}

export interface ExecutiveOutput {
  headline: string;
  executive_summary: string;
  total_trades: number;
  total_exceptions: number;
  total_exposure_usd: number;
  by_priority: Partial<Record<string, number>>;
  by_type: Record<string, number>;
  critical_risks: { trade_id: string; security: string; exception_type: string; counterparty: string; exposure_usd: number; risk_score: number; priority: Priority }[];
  root_cause_themes: { theme: string; count: number }[];
  recommended_actions: string[];
  audit_trail: { agent: string; status: string; duration_ms: number; output_summary: string }[];
  simulated: boolean;
  notice: string;
}

export interface Resolution {
  id: number;
  trade_id: string;
  investigation_id: number;
  recommended_action: string;
  responsible_team: string;
  risk_score: number;
  priority: Priority;
  status: ResolutionStatus;
  created_at: string;
  decided_by: string | null;
  decided_at: string | null;
  comment: string | null;
}

export interface AuditEvent {
  id: number;
  ts: string;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string;
  detail: string;
}

export interface TradeDetail {
  trade: Trade;
  finding: Finding | null;
  resolutions: Resolution[];
  audit: AuditEvent[];
}

export interface ReportPriority {
  trade_id: string;
  security: string;
  counterparty: string;
  exception_type: string;
  priority: Priority;
  severity: Severity;
  risk_score: number;
  exposure_usd: number;
  suspected_root_cause: string;
  confirmed_facts: string[];
  missing_information: string[];
  recommended_resolution: string;
  responsible_team: string;
  evidence: Evidence[];
  resolution_status: ResolutionStatus | null;
  decided_by: string | null;
  comment: string | null;
}

export interface Report {
  investigation_id: number;
  generated_at: string;
  provider: string;
  simulated: boolean;
  executive: ExecutiveOutput;
  resolution_status: Record<string, number>;
  priorities: ReportPriority[];
  trades: Trade[];
  audit_trail: { ts: string; actor: string; action: string; detail: string }[];
}

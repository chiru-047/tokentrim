import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { CostAnalysisResult, WorkloadLineInput } from "@/lib/cost-engine";

export interface StoredReportRecord {
  id: string;
  publicSlug: string;
  workload: WorkloadLineInput[];
  results: CostAnalysisResult;
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  monthlySavings: number;
  annualSavings: number;
  createdAt: string;
}

export interface CreateReportInput {
  publicSlug: string;
  workload: WorkloadLineInput[];
  results: CostAnalysisResult;
}

export interface CreateLeadInput {
  reportId: string;
  email: string;
  companyName?: string | null;
  role?: string | null;
  monthlySpendBand?: string | null;
  alertOnly: boolean;
}

export interface StoredLeadRecord {
  id: string;
  reportId: string;
  createdAt: string;
}

export type RepositoryResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: "storage_not_configured" | "not_found" | "storage_error";
      message: string;
    };

export interface ReportsRepository {
  isConfigured(): boolean;
  createReport(
    input: CreateReportInput,
  ): Promise<RepositoryResult<StoredReportRecord>>;
  getReportBySlug(
    slug: string,
  ): Promise<RepositoryResult<StoredReportRecord>>;
  createLead(
    input: CreateLeadInput,
  ): Promise<RepositoryResult<StoredLeadRecord>>;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

class SupabaseReportsRepository implements ReportsRepository {
  isConfigured(): boolean {
    return Boolean(
      process.env.SUPABASE_URL?.trim() &&
        process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
    );
  }

  async createReport(
    input: CreateReportInput,
  ): Promise<RepositoryResult<StoredReportRecord>> {
    const client = getSupabaseAdminClient();
    if (!client) {
      return {
        ok: false,
        code: "storage_not_configured",
        message:
          "Report persistence is not configured yet (missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY). Your deterministic results remain available on this page.",
      };
    }

    const { headline } = input.results;
    const { data, error } = await client
      .from("reports")
      .insert({
        public_slug: input.publicSlug,
        workload_json: input.workload,
        results_json: input.results,
        current_monthly_spend: headline.currentMonthlySpend,
        optimized_monthly_spend: headline.optimizedMonthlySpend,
        monthly_savings: headline.totalMonthlySavings,
        annual_savings: headline.annualSavings,
      })
      .select(
        "id, public_slug, workload_json, results_json, current_monthly_spend, optimized_monthly_spend, monthly_savings, annual_savings, created_at",
      )
      .single();

    if (error || !data) {
      return {
        ok: false,
        code: "storage_error",
        message: "Failed to save report to database. Please try again shortly.",
      };
    }

    return {
      ok: true,
      data: {
        id: data.id as string,
        publicSlug: data.public_slug as string,
        workload: data.workload_json as WorkloadLineInput[],
        results: data.results_json as CostAnalysisResult,
        currentMonthlySpend: Number(data.current_monthly_spend),
        optimizedMonthlySpend: Number(data.optimized_monthly_spend),
        monthlySavings: Number(data.monthly_savings),
        annualSavings: Number(data.annual_savings),
        createdAt: data.created_at as string,
      },
    };
  }

  async getReportBySlug(
    slug: string,
  ): Promise<RepositoryResult<StoredReportRecord>> {
    const client = getSupabaseAdminClient();
    if (!client) {
      return {
        ok: false,
        code: "storage_not_configured",
        message:
          "Report storage is not configured yet (missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY).",
      };
    }

    // Explicitly select only non-PII report fields; never join or return lead PII.
    const { data, error } = await client
      .from("reports")
      .select(
        "id, public_slug, workload_json, results_json, current_monthly_spend, optimized_monthly_spend, monthly_savings, annual_savings, created_at",
      )
      .eq("public_slug", slug)
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        code: "storage_error",
        message: "Failed to load report from database.",
      };
    }

    if (!data) {
      return {
        ok: false,
        code: "not_found",
        message: `Report "${slug}" was not found.`,
      };
    }

    return {
      ok: true,
      data: {
        id: data.id as string,
        publicSlug: data.public_slug as string,
        workload: data.workload_json as WorkloadLineInput[],
        results: data.results_json as CostAnalysisResult,
        currentMonthlySpend: Number(data.current_monthly_spend),
        optimizedMonthlySpend: Number(data.optimized_monthly_spend),
        monthlySavings: Number(data.monthly_savings),
        annualSavings: Number(data.annual_savings),
        createdAt: data.created_at as string,
      },
    };
  }

  async createLead(
    input: CreateLeadInput,
  ): Promise<RepositoryResult<StoredLeadRecord>> {
    const client = getSupabaseAdminClient();
    if (!client) {
      return {
        ok: false,
        code: "storage_not_configured",
        message:
          "Lead storage is not configured yet (missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY).",
      };
    }

    const { data, error } = await client
      .from("leads")
      .insert({
        report_id: input.reportId,
        email: input.email,
        company_name: input.companyName ?? null,
        role: input.role ?? null,
        monthly_spend_band: input.monthlySpendBand ?? null,
        alert_only: input.alertOnly,
      })
      .select("id, report_id, created_at")
      .single();

    if (error || !data) {
      return {
        ok: false,
        code: "storage_error",
        message: "Failed to save request to database. Please try again shortly.",
      };
    }

    return {
      ok: true,
      data: {
        id: data.id as string,
        reportId: data.report_id as string,
        createdAt: data.created_at as string,
      },
    };
  }
}

const defaultRepository: ReportsRepository = new SupabaseReportsRepository();
let activeRepository: ReportsRepository = defaultRepository;

export function getReportsRepository(): ReportsRepository {
  return activeRepository;
}

export function setReportsRepositoryForTests(
  repo: ReportsRepository | null,
): void {
  activeRepository = repo ?? defaultRepository;
}

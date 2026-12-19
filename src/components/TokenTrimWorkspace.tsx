"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  calculateWorkloadCost,
  type CostAnalysisResult,
} from "@/lib/cost-engine";
import {
  type WorkloadFormLine,
  createDefaultWorkloadLine,
} from "@/lib/workloads/presets";
import { PlainEnglishIntake } from "./PlainEnglishIntake";
import { ResultsDashboard } from "./ResultsDashboard";
import { WorkloadForm } from "./WorkloadForm";

const STORAGE_KEYS = {
  lines: "tokentrim:workload-lines:v1",
  intakeDraft: "tokentrim:intake-draft:v1",
  aiDisabled: "tokentrim:ai-disabled:v1",
} as const;

interface PersistedWorkspaceState {
  lines: WorkloadFormLine[];
  intakeDraft: string;
  aiDisabled: boolean;
}

const DEFAULT_SERVER_STATE: PersistedWorkspaceState = {
  lines: [createDefaultWorkloadLine(1)],
  intakeDraft: "",
  aiDisabled: false,
};

const listeners = new Set<() => void>();
let cachedClientState: PersistedWorkspaceState | null = null;

function readInitialClientState(): PersistedWorkspaceState {
  if (typeof window === "undefined") return DEFAULT_SERVER_STATE;
  let lines = DEFAULT_SERVER_STATE.lines;
  let intakeDraft = DEFAULT_SERVER_STATE.intakeDraft;
  let aiDisabled = DEFAULT_SERVER_STATE.aiDisabled;

  try {
    const savedLines = window.localStorage.getItem(STORAGE_KEYS.lines);
    if (savedLines) {
      const parsed = JSON.parse(savedLines) as WorkloadFormLine[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        lines = parsed;
      }
    }
    const savedDraft = window.localStorage.getItem(STORAGE_KEYS.intakeDraft);
    if (typeof savedDraft === "string") {
      intakeDraft = savedDraft;
    }
    const savedAiDisabled = window.localStorage.getItem(
      STORAGE_KEYS.aiDisabled,
    );
    if (savedAiDisabled === "true") {
      aiDisabled = true;
    }
  } catch {
    // Ignore malformed localStorage entries cleanly
  }

  return { lines, intakeDraft, aiDisabled };
}

function getClientSnapshot(): PersistedWorkspaceState {
  if (cachedClientState === null) {
    cachedClientState = readInitialClientState();
  }
  return cachedClientState;
}

function getServerSnapshot(): PersistedWorkspaceState {
  return DEFAULT_SERVER_STATE;
}

function subscribeWorkspace(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function updateWorkspaceState(
  updater: (prev: PersistedWorkspaceState) => PersistedWorkspaceState,
) {
  const next = updater(getClientSnapshot());
  cachedClientState = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.lines,
        JSON.stringify(next.lines),
      );
      window.localStorage.setItem(STORAGE_KEYS.intakeDraft, next.intakeDraft);
      window.localStorage.setItem(
        STORAGE_KEYS.aiDisabled,
        String(next.aiDisabled),
      );
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

export function TokenTrimWorkspace() {
  const state = useSyncExternalStore(
    subscribeWorkspace,
    getClientSnapshot,
    getServerSnapshot,
  );
  const [analysisResult, setAnalysisResult] =
    useState<CostAnalysisResult | null>(null);
  const [calculatedLines, setCalculatedLines] = useState<WorkloadFormLine[]>([]);

  const manualSectionRef = useRef<HTMLElement | null>(null);

  function handleCalculate(targetLines: WorkloadFormLine[]) {
    try {
      setAnalysisResult(calculateWorkloadCost(targetLines));
      setCalculatedLines(targetLines);
    } catch {
      setAnalysisResult(null);
      setCalculatedLines([]);
    }
  }

  function handleConfirmExtractedLines(extractedLines: WorkloadFormLine[]) {
    updateWorkspaceState((prev) => ({ ...prev, lines: extractedLines }));
    handleCalculate(extractedLines);
    manualSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  function handleJumpToManualForm() {
    manualSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    manualSectionRef.current?.focus();
  }

  return (
    <div className="space-y-8">
      <PlainEnglishIntake
        draft={state.intakeDraft}
        onDraftChange={(intakeDraft) =>
          updateWorkspaceState((prev) => ({ ...prev, intakeDraft }))
        }
        aiDisabled={state.aiDisabled}
        onToggleAiDisabled={(aiDisabled) =>
          updateWorkspaceState((prev) => ({ ...prev, aiDisabled }))
        }
        onConfirmExtractedLines={handleConfirmExtractedLines}
        onJumpToManualForm={handleJumpToManualForm}
      />

      <WorkloadForm
        lines={state.lines}
        onChangeLines={(lines) =>
          updateWorkspaceState((prev) => ({ ...prev, lines }))
        }
        onCalculate={handleCalculate}
        sectionRef={manualSectionRef}
      />

      {analysisResult && (
        <ResultsDashboard
          result={analysisResult}
          lines={calculatedLines.length > 0 ? calculatedLines : state.lines}
          onRecalculate={handleJumpToManualForm}
        />
      )}
    </div>
  );
}

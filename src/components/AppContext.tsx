"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type {
  BackupCandidate,
  DailyRuleCoverage,
  DomainSnapshot,
  GeneratedConflict,
  GeneratedRosterEntry,
} from "@/lib/engine/types";

export interface BootstrapData extends DomainSnapshot {
  compOffBalances: Record<string, number>;
}

export interface RosterHeader {
  id: string;
  year: number;
  month: number;
  status: "DRAFT" | "PUBLISHED";
  autoAssignBackups: boolean;
  generatedAt: string;
  publishedAt: string | null;
}

export interface RosterPayload {
  roster: RosterHeader | null;
  entries: GeneratedRosterEntry[];
  conflicts: GeneratedConflict[];
  coverageMatrix: DailyRuleCoverage[];
  backupHints: Record<string, BackupCandidate[]>;
}

interface AppContextValue {
  year: number;
  month: number;
  setYearMonth: (y: number, m: number) => void;
  selectedEmployeeId: string;
  setSelectedEmployeeId: (id: string) => void;
  bootstrap: BootstrapData | null;
  rosterData: RosterPayload | null;
  loading: boolean;
  busyAction: string | null;
  toast: { type: "success" | "error" | "info"; text: string } | null;
  showToast: (type: "success" | "error" | "info", text: string) => void;
  refreshAll: () => Promise<void>;
  generateRoster: (autoAssignBackups: boolean) => Promise<void>;
  publishRoster: (force?: boolean) => Promise<{ ok: boolean; error?: string; hardErrorCount?: number }>;
  assignBackup: (
    ruleId: string,
    date: string,
    backupEmployeeId: string
  ) => Promise<void>;
  assignBackupMulti: (
    ruleIds: string[],
    date: string,
    backupEmployeeId: string
  ) => Promise<void>;
  removeBackup: (
    ruleId: string,
    date: string,
    backupEmployeeId: string
  ) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(12);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("emp-003");
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [rosterData, setRosterData] = useState<RosterPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const showToast = useCallback(
    (type: "success" | "error" | "info", text: string) => {
      setToast({ type, text });
      setTimeout(() => {
        setToast((cur) => (cur?.text === text ? null : cur));
      }, 4500);
    },
    []
  );

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bootRes, rosRes] = await Promise.all([
        fetch("/api/bootstrap", { cache: "no-store" }),
        fetch(`/api/rosters?year=${year}&month=${month}`, {
          cache: "no-store",
        }),
      ]);
      if (bootRes.ok) {
        const bData = (await bootRes.json()) as BootstrapData;
        setBootstrap(bData);
        if (
          bData.employees.length > 0 &&
          !bData.employees.some((e) => e.id === selectedEmployeeId)
        ) {
          setSelectedEmployeeId(bData.employees[0].id);
        }
      }
      if (rosRes.ok) {
        const rData = (await rosRes.json()) as RosterPayload;
        setRosterData(rData);
      }
    } catch (err) {
      console.error(err);
      showToast("error", "Failed to load roster data");
    } finally {
      setLoading(false);
    }
  }, [year, month, selectedEmployeeId, showToast]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const setYearMonth = (y: number, m: number) => {
    setYear(y);
    setMonth(m);
  };

  const generateRoster = async (autoAssignBackups: boolean) => {
    setBusyAction(
      autoAssignBackups
        ? "Auto-solving monthly roster..."
        : "Generating strict roster (without backups)..."
    );
    try {
      const res = await fetch("/api/rosters/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, month, autoAssignBackups }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Generation failed");
      }
      await refreshAll();
      showToast(
        "success",
        autoAssignBackups
          ? "Monthly roster solved with backup coverage."
          : "Strict roster generated — uncovered gaps are highlighted below."
      );
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Generate failed");
    } finally {
      setBusyAction(null);
    }
  };

  const publishRoster = async (force = false) => {
    if (!rosterData?.roster) return { ok: false, error: "No roster loaded" };
    setBusyAction("Publishing roster...");
    try {
      const res = await fetch(`/api/rosters/${rosterData.roster.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force }),
      });
      const data = (await res.json()) as {
        error?: string;
        hardErrorCount?: number;
      };
      if (!res.ok) {
        return {
          ok: false,
          error: data.error,
          hardErrorCount: data.hardErrorCount,
        };
      }
      await refreshAll();
      showToast("success", "Roster published successfully.");
      return { ok: true };
    } finally {
      setBusyAction(null);
    }
  };

  const assignBackup = async (
    ruleId: string,
    date: string,
    backupEmployeeId: string
  ) => {
    await assignBackupMulti([ruleId], date, backupEmployeeId);
  };

  const assignBackupMulti = async (
    ruleIds: string[],
    date: string,
    backupEmployeeId: string
  ) => {
    if (!rosterData?.roster) return;
    setBusyAction("Assigning backup cover...");
    try {
      for (const ruleId of ruleIds) {
        const res = await fetch(`/api/rosters/${rosterData.roster.id}/entries`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "ASSIGN_BACKUP",
            backupEmployeeId,
            brandProcessRuleId: ruleId,
            date,
          }),
        });
        if (!res.ok) {
          const err = (await res.json()) as { error?: string };
          throw new Error(err.error ?? "Backup assignment failed");
        }
      }
      await refreshAll();
      showToast("success", `Assigned backup coverage on ${date}.`);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to assign backup"
      );
    } finally {
      setBusyAction(null);
    }
  };

  const removeBackup = async (
    ruleId: string,
    date: string,
    backupEmployeeId: string
  ) => {
    if (!rosterData?.roster) return;
    setBusyAction("Removing backup cover...");
    try {
      const res = await fetch(`/api/rosters/${rosterData.roster.id}/entries`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "REMOVE_BACKUP",
          backupEmployeeId,
          brandProcessRuleId: ruleId,
          date,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Failed to remove backup");
      }
      await refreshAll();
      showToast("info", `Removed backup coverage on ${date}.`);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to remove backup"
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <AppContext.Provider
      value={{
        year,
        month,
        setYearMonth,
        selectedEmployeeId,
        setSelectedEmployeeId,
        bootstrap,
        rosterData,
        loading,
        busyAction,
        toast,
        showToast,
        refreshAll,
        generateRoster,
        publishRoster,
        assignBackup,
        assignBackupMulti,
        removeBackup,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

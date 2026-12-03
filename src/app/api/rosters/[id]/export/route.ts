import { NextRequest, NextResponse } from "next/server";
import { entryKey, validateRoster } from "@/lib/engine";
import { getMonthDates } from "@/lib/engine/calendar";
import { prisma } from "@/lib/prisma";
import { loadDomainSnapshot, loadRosterEntriesFromDb } from "@/lib/snapshot";

function csvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const view = req.nextUrl.searchParams.get("view") ?? "company";

  const roster = await prisma.roster.findUnique({ where: { id } });
  if (!roster) {
    return NextResponse.json({ error: "Roster not found" }, { status: 404 });
  }

  const [snapshot, entries] = await Promise.all([
    loadDomainSnapshot(),
    loadRosterEntriesFromDb(roster.id),
  ]);

  const monthDates = getMonthDates(roster.year, roster.month);
  const podMap = new Map(snapshot.pods.map((p) => [p.id, p]));
  const entryMap = new Map(entries.map((e) => [entryKey(e.employeeId, e.date), e]));

  let lines: string[] = [];

  if (view === "brand") {
    const { coverageMatrix } = validateRoster(
      roster.year,
      roster.month,
      snapshot,
      entries
    );
    lines.push(
      ["Date", "Brand", "Process", "Operating", "Required", "Actual", "Backups", "Status"]
        .map(csvCell)
        .join(",")
    );
    for (const cov of coverageMatrix) {
      lines.push(
        [
          cov.date,
          cov.brandName,
          cov.processCode,
          cov.operating ? "YES" : "NO",
          cov.minRequired,
          cov.actualCount,
          cov.backupCount,
          cov.status,
        ]
          .map(csvCell)
          .join(",")
      );
    }
  } else {
    lines.push(
      ["Employee Code", "Name", "Pod", "Role", "Shift", ...monthDates]
        .map(csvCell)
        .join(",")
    );
    for (const emp of snapshot.employees) {
      const podName = podMap.get(emp.podId)?.name ?? "";
      const cells = monthDates.map((d) => {
        const entry = entryMap.get(entryKey(emp.id, d));
        if (!entry) return "";
        if (entry.dayStatus === "WORKING" || entry.dayStatus === "BACKUP_COVER") {
          const brands = Array.from(
            new Set(entry.assignments.map((a) => `${a.brandCode}:${a.processCode}${a.isBackup ? "(BK)" : ""}`))
          ).join(" | ");
          return brands || "AVAILABLE";
        }
        return entry.dayStatus;
      });
      lines.push(
        [
          emp.employeeCode,
          emp.name,
          podName,
          emp.roleType,
          emp.defaultShift,
          ...cells,
        ]
          .map(csvCell)
          .join(",")
      );
    }
  }

  const csvBody = "\uFEFF" + lines.join("\r\n");
  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="roster-${roster.year}-${String(roster.month).padStart(2, "0")}-${view}.csv"`,
    },
  });
}

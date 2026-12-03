import { NextRequest, NextResponse } from "next/server";
import {
  entryKey,
  recommendBackupsForRuleDate,
  validateRoster,
  type GeneratedConflict,
} from "@/lib/engine";
import { getMonthDates } from "@/lib/engine/calendar";
import { prisma } from "@/lib/prisma";
import { loadDomainSnapshot, loadRosterEntriesFromDb } from "@/lib/snapshot";

function buildDeterministicExplanation(
  conflicts: GeneratedConflict[],
  backupHints: string[]
): string {
  const errors = conflicts.filter((c) => c.severity === "ERROR");
  const warnings = conflicts.filter((c) => c.severity === "WARNING");

  if (errors.length === 0 && warnings.length === 0) {
    return "All hard operational coverage constraints and soft preferences are satisfied for this month. The roster is ready to publish.";
  }

  const byCode = new Map<string, number>();
  for (const c of errors) {
    byCode.set(c.code, (byCode.get(c.code) ?? 0) + 1);
  }

  const lines: string[] = [];
  lines.push(
    `Deterministic Conflict Summary: ${errors.length} hard error(s) and ${warnings.length} soft warning(s) detected.`
  );
  lines.push("");
  lines.push("Breakdown by constraint type:");
  for (const [code, count] of byCode.entries()) {
    lines.push(`- ${code}: ${count} occurrence(s)`);
  }

  const topErrors = errors.slice(0, 5);
  if (topErrors.length > 0) {
    lines.push("");
    lines.push("Top priority gaps requiring action:");
    for (const err of topErrors) {
      lines.push(`• [${err.date}] ${err.message} (${err.rootCause})`);
    }
  }

  if (backupHints.length > 0) {
    lines.push("");
    lines.push("Recommended backup actions:");
    for (const hint of backupHints.slice(0, 5)) {
      lines.push(`• ${hint}`);
    }
  }

  return lines.join("\n");
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const roster = await prisma.roster.findUnique({ where: { id } });
    if (!roster) {
      return NextResponse.json({ error: "Roster not found" }, { status: 404 });
    }

    const [snapshot, entries] = await Promise.all([
      loadDomainSnapshot(),
      loadRosterEntriesFromDb(roster.id),
    ]);

    const { conflicts, coverageMatrix } = validateRoster(
      roster.year,
      roster.month,
      snapshot,
      entries
    );

    const monthDates = getMonthDates(roster.year, roster.month);
    const entryMap = new Map(entries.map((e) => [entryKey(e.employeeId, e.date), e]));
    const brandMap = new Map(snapshot.brands.map((b) => [b.id, b]));
    const processMap = new Map(snapshot.processes.map((p) => [p.id, p]));
    const ruleMap = new Map(snapshot.rules.map((r) => [r.id, r]));

    const backupHints: string[] = [];
    for (const cov of coverageMatrix) {
      if (cov.status === "UNCOVERED" || cov.status === "UNDERSTAFFED") {
        const rule = ruleMap.get(cov.brandProcessRuleId);
        const brand = brandMap.get(cov.brandId);
        const proc = processMap.get(cov.processId);
        if (rule && brand && proc) {
          const top = recommendBackupsForRuleDate({
            rule,
            brand,
            process: proc,
            dateStr: cov.date,
            snapshot,
            entryMap,
            monthDates,
          })[0];
          if (top) {
            backupHints.push(
              `${cov.date} ${brand.name} (${proc.code}): assign ${top.employeeName} (${top.roleType}, score ${top.score})`
            );
          }
        }
      }
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const openAiKey = process.env.OPENAI_API_KEY;

    if (geminiKey) {
      try {
        const prompt = `You are an operations scheduling advisor. Summarize these roster conflicts concisely in 4-6 bullet points and suggest concrete prioritization:\n\nConflicts:\n${JSON.stringify(
          conflicts.slice(0, 20),
          null,
          2
        )}\n\nTop Backup Options:\n${backupHints.slice(0, 10).join("\n")}`;
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
            }),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return NextResponse.json({ mode: "gemini", explanation: text });
          }
        }
      } catch {
        // Fall back gracefully
      }
    } else if (openAiKey) {
      try {
        const prompt = `Summarize these roster conflicts concisely in 4-6 bullet points and suggest concrete prioritization:\n${JSON.stringify(
          conflicts.slice(0, 20)
        )}\nBackups:\n${backupHints.slice(0, 10).join("\n")}`;
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const text = data.choices?.[0]?.message?.content;
          if (text) {
            return NextResponse.json({ mode: "openai", explanation: text });
          }
        }
      } catch {
        // Fall back gracefully
      }
    }

    return NextResponse.json({
      mode: "deterministic",
      explanation: buildDeterministicExplanation(conflicts, backupHints),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Explanation failed" },
      { status: 400 }
    );
  }
}

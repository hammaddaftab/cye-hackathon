"use client";

import React, { useMemo } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  formatDegreeTier,
  type CandidateReviewItem,
  type EvaluatedWorkModeRequirement,
  type EvaluatedLocationRequirement,
} from "@/lib/evaluation";
import { EvidentiaryDot } from "./EvidentiaryDot";
import {
  getEvidentiaryDotType,
  getStatusTextColor,
} from "../../utils/evidentiaryStyles";
import {
  groupSkillsByEvidenceQuote,
} from "../../utils/evidenceGrouping";

export interface EvidenceDrawerProps {
  item: CandidateReviewItem;
  onClose: () => void;
}

export function EvidenceDrawer({ item, onClose }: EvidenceDrawerProps) {
  const { candidate, evaluations } = item;

  const expItem = evaluations.find((e) => e.category === "experience");
  const minYears = expItem?.label ? parseInt(expItem.label, 10) || 0 : 0;
  const verifiedYears = item.verifiedYearsExperience;
  const isExpConfirmed = expItem ? expItem.status === "confirmed" : true;

  // Strictly technical/domain skills
  const skillItems = evaluations.filter((e) => e.category === "skill");
  const compItem = evaluations.find((e) => e.category === "compensation");
  const noticeItem = evaluations.find((e) => e.category === "notice_period");
  const eduItem = evaluations.find((e) => e.category === "education");
  const workModeItem = evaluations.find(
    (e): e is EvaluatedWorkModeRequirement => e.category === "work_mode"
  );
  const locationItem = evaluations.find(
    (e): e is EvaluatedLocationRequirement => e.category === "location"
  );

  // Group skills that share the exact same demonstrated evidence quote
  const skillGroups = useMemo(
    () => groupSkillsByEvidenceQuote(skillItems),
    [skillItems]
  );

  return (
    <div className="mt-4 p-4 rounded-2xl bg-surface-container-low space-y-4 border-0">
      {/* Header */}
      <div className="flex items-center justify-between pb-1 border-b border-outline-variant/40">
        <span className="text-[11px] font-bold text-on-surface uppercase tracking-wider">
          Layer 2 • Categorical Ground Truth
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          aria-label="Close evidence panel"
          className="rounded-full h-7 px-2.5 text-xs text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
        >
          <X className="h-3.5 w-3.5 mr-1" />
          <span>Close</span>
        </Button>
      </div>

      {/* Section 1: Experience */}
      {expItem && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            experience
          </p>
          <div className="bg-surface rounded-xl p-3 shadow-2xs space-y-2 border-0">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-on-surface">Total verified years</span>
              <span className="inline-flex items-center gap-2">
                <EvidentiaryDot type={isExpConfirmed ? "confirmed" : "gap"} />
                <span className={isExpConfirmed ? "text-on-surface font-semibold" : "text-amber-700 dark:text-amber-300 font-semibold"}>
                  {verifiedYears} stated · needs {minYears}+
                </span>
              </span>
            </div>

            {candidate.work_history.entries.length > 0 && (
              <div className="text-xs text-on-surface-variant pt-1 border-t border-outline-variant/30 space-y-1.5">
                <div className="flex items-center justify-between font-medium text-on-surface text-[12px]">
                  <span>Work history breakdown:</span>
                  <span className="text-[11px] text-on-surface-variant font-normal">
                    {candidate.work_history.entries.filter((r) => r.employment_type?.value === "full_time").length} of {candidate.work_history.entries.length} full-time
                  </span>
                </div>
                {candidate.work_history.entries.map((role) => {
                  const isFullTime = role.employment_type?.value === "full_time";
                  const empTypeLabel = (role.employment_type?.value || "full_time").replace("_", " ");
                  return (
                    <div key={role.entry_id} className="flex justify-between items-center text-[12px] gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        <span className="truncate">
                          {role.title} at {role.employer}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-mono uppercase tracking-wider shrink-0 ${
                            isFullTime
                              ? "bg-surface-container-high text-on-surface-variant"
                              : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
                          }`}
                        >
                          {empTypeLabel}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] shrink-0 text-on-surface-variant">
                        {role.start_date} – {role.is_current ? "Present" : role.end_date || "N/A"}
                      </span>
                    </div>
                  );
                })}
                {candidate.work_history.entries.some((r) => r.employment_type?.value !== "full_time") && (
                  <p className="text-[10px] text-on-surface-variant/80 italic pt-0.5">
                    Non-full-time roles (e.g. contract or internship) are excluded from the verified full-time requirement total.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section 2: Skills (Required) */}
      {skillItems.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            skills (required)
          </p>
          <div className="bg-surface rounded-xl p-3 shadow-2xs divide-y divide-outline-variant/30 border-0">
            {skillGroups.map((group) => {
            if (group.skills.length > 1) {
              return (
                <div key={group.id} className="py-2.5 first:pt-0.5 last:pb-0.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {group.skills.map((skill) => {
                        const isConfirmed = skill.status === "confirmed";
                        const isAmbiguous = skill.status === "ambiguous";
                        const isNotStated = skill.status === "not_stated";

                        return (
                          <span
                            key={skill.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container text-xs font-semibold text-on-surface"
                          >
                            <EvidentiaryDot type={getEvidentiaryDotType(skill.status)} />
                            <span>{skill.label}</span>
                            <span className="text-[11px] font-normal text-on-surface-variant">
                              {isConfirmed && "(confirmed)"}
                              {isAmbiguous && "(claimed, not shown)"}
                              {isNotStated && "(not stated)"}
                              {skill.status === "contradicted" && "(contradicted)"}
                            </span>
                          </span>
                        );
                      })}
                    </div>

                    <span className="text-[10px] font-mono font-semibold text-on-surface-variant/80 uppercase tracking-wider px-2 py-0.5 rounded bg-surface-container-low border border-outline-variant/40">
                      Shared source line
                    </span>
                  </div>

                  {group.evidenceSpan && (
                    <div className="text-xs text-on-surface-variant pl-3 border-l-2 border-primary/60 italic bg-surface-container-low/50 py-1.5 rounded-r">
                      &ldquo;{group.evidenceSpan}&rdquo;
                    </div>
                  )}
                </div>
              );
            }

            const skill = group.skills[0];
            const isConfirmed = skill.status === "confirmed";
            const isAmbiguous = skill.status === "ambiguous";
            const isNotStated = skill.status === "not_stated";

            return (
              <div key={group.id} className="py-2.5 first:pt-0.5 last:pb-0.5 space-y-1.5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-on-surface">{skill.label}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs">
                    {isConfirmed && (
                      <>
                        <EvidentiaryDot type="confirmed" />
                        <span className="font-semibold text-on-surface">confirmed</span>
                      </>
                    )}
                    {isAmbiguous && (
                      <>
                        <EvidentiaryDot type="gap" />
                        <span className="font-semibold text-amber-700 dark:text-amber-300">
                          claimed, not shown
                        </span>
                      </>
                    )}
                    {isNotStated && (
                      <>
                        <EvidentiaryDot type="not_stated" />
                        <span className="text-on-surface-variant">not stated</span>
                      </>
                    )}
                    {skill.status === "contradicted" && (
                      <>
                        <EvidentiaryDot type="contradicted" />
                        <span className="font-semibold text-rose-700 dark:text-rose-400">contradicted</span>
                      </>
                    )}
                  </span>
                </div>

                {group.evidenceSpan && (
                  <div className="text-xs text-on-surface-variant pl-3 border-l-2 border-primary/60 italic bg-surface-container-low/50 py-1 rounded-r">
                    &ldquo;{group.evidenceSpan}&rdquo;
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Section 3: Compensation */}
      {compItem && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            compensation
          </p>
          <div className="bg-surface rounded-xl p-3 shadow-2xs space-y-2 border-0">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-on-surface">{compItem.label}</span>
              <span className="inline-flex items-center gap-2">
                <EvidentiaryDot type={getEvidentiaryDotType(compItem.status)} />
                <span className={getStatusTextColor(compItem.status)}>
                  {compItem.reasoning}
                </span>
              </span>
            </div>

            {candidate.logistics.salary_expectation.raw && (
              <div className="text-xs text-on-surface-variant pt-1 border-t border-outline-variant/30 space-y-1">
                <div className="text-on-surface-variant text-[11px] italic">
                  Raw document text: &ldquo;{candidate.logistics.salary_expectation.raw}&rdquo;
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section 4: Notice Period */}
      {noticeItem && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            notice period
          </p>
          <div className="bg-surface rounded-xl p-3 shadow-2xs space-y-2 border-0">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-on-surface">{noticeItem.label}</span>
              <span className="inline-flex items-center gap-2">
                <EvidentiaryDot type={getEvidentiaryDotType(noticeItem.status)} />
                <span className={getStatusTextColor(noticeItem.status)}>
                  {noticeItem.reasoning}
                </span>
              </span>
            </div>

            {candidate.logistics.notice_period.raw && (
              <div className="text-xs text-on-surface-variant pt-1 border-t border-outline-variant/30">
                <div className="text-on-surface-variant text-[11px] italic">
                  Raw document text: &ldquo;{candidate.logistics.notice_period.raw}&rdquo;
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section 5: Education Tier */}
      {eduItem && (eduItem.evidence_span || candidate.education.entries.length > 0) && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            education
          </p>
          <div className="bg-surface rounded-xl p-3 shadow-2xs space-y-2 border-0">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-on-surface">Highest Degree Tier</span>
              <span className="inline-flex items-center gap-2">
                <EvidentiaryDot type={getEvidentiaryDotType(eduItem.status)} />
                <span className={getStatusTextColor(eduItem.status)}>
                  {(candidate.education.entries[0]?.degree_level.normalized
                    ? formatDegreeTier(candidate.education.entries[0].degree_level.normalized)
                    : null) || eduItem.label}
                </span>
              </span>
            </div>

            {eduItem.evidence_span && (
              <div className="text-xs text-on-surface-variant pt-1 border-t border-outline-variant/30 space-y-1">
                <div className="text-on-surface-variant text-[11px] italic">
                  Raw document text: &ldquo;{eduItem.evidence_span}&rdquo;
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section 6: Work Mode */}
      {workModeItem && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            work mode
          </p>
          <div className="bg-surface rounded-xl p-3 shadow-2xs space-y-2 border-0">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-on-surface">{workModeItem.label}</span>
              <span className="inline-flex items-center gap-2">
                <EvidentiaryDot type={getEvidentiaryDotType(workModeItem.status)} />
                <span className={getStatusTextColor(workModeItem.status)}>
                  {workModeItem.reasoning}
                </span>
              </span>
            </div>

            {workModeItem.evidence_span && (
              <div className="text-xs text-on-surface-variant pt-1 border-t border-outline-variant/30 space-y-1">
                <div className="text-on-surface-variant text-[11px] italic">
                  Evidence: &ldquo;{workModeItem.evidence_span}&rdquo;
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section 7: Location */}
      {locationItem && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            location
          </p>
          <div className="bg-surface rounded-xl p-3 shadow-2xs space-y-2 border-0">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-on-surface">{locationItem.label}</span>
              <span className="inline-flex items-center gap-2">
                <EvidentiaryDot type={getEvidentiaryDotType(locationItem.status)} />
                <span className={getStatusTextColor(locationItem.status)}>
                  {locationItem.reasoning}
                </span>
              </span>
            </div>

            {(locationItem.evidence_span || candidate.identity.location.raw) && (
              <div className="text-xs text-on-surface-variant pt-1 border-t border-outline-variant/30 space-y-1">
                <div className="text-on-surface-variant text-[11px] italic">
                  Candidate location: &ldquo;{locationItem.evidence_span || candidate.identity.location.raw}&rdquo;
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

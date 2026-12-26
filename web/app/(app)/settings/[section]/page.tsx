"use client";

import { use } from "react";
import { notFound } from "next/navigation";
import { Invites, Members, Roles } from "@/components/settings/People";
import { AttendanceSection, AuditSection, IntegrationsSection, KpiSection, LabelsSection, ResourcesSection, ShiftsSection, WorkspaceSection } from "@/components/settings/Ops";
import { WebhooksSection } from "@/components/settings/Webhooks";
import { ApiKeysSection } from "@/components/settings/ApiKeys";
import { ModulesSettings } from "@/components/settings/ModulesSettings";
import { BackupsSettings } from "@/components/settings/BackupsSettings";
import { GitSyncSettings } from "@/components/settings/GitSyncSettings";
import { HolidayWorkweekSettings } from "@/components/settings/HolidayWorkweekSettings";
import { AppearanceSettings } from "@/components/settings/AppearanceSettings";
import { tr } from "@/lib/i18n";

const SECTIONS: Record<string, { title: string; el: () => React.ReactNode }> = {
  members: { get title() { return tr().sectionTitle.members; }, el: () => <Members /> },
  invites: { get title() { return tr().sectionTitle.invites; }, el: () => <Invites /> },
  roles: { get title() { return tr().sectionTitle.roles; }, el: () => <Roles /> },
  workspace: { get title() { return tr().sectionTitle.workspace; }, el: () => <WorkspaceSection /> },
  modules: { get title() { return tr().sectionTitle.modules; }, el: () => <ModulesSettings /> },
  resources: { get title() { return tr().sectionTitle.resources; }, el: () => <ResourcesSection /> },
  labels: { get title() { return tr().sectionTitle.labels; }, el: () => <LabelsSection /> },
  attendance: { get title() { return tr().sectionTitle.attendance; }, el: () => <AttendanceSection /> },
  shifts: { get title() { return tr().sectionTitle.shifts; }, el: () => <ShiftsSection /> },
  holidays: { get title() { return tr().sectionTitle.holidays; }, el: () => <HolidayWorkweekSettings /> },
  kpi: { title: "KPI", el: () => <KpiSection /> },
  integrations: { get title() { return tr().sectionTitle.integrations; }, el: () => <IntegrationsSection /> },
  "git-sync": { get title() { return tr().sectionTitle["git-sync"]; }, el: () => <GitSyncSettings /> },
  webhooks: { get title() { return tr().sectionTitle.webhooks; }, el: () => <WebhooksSection /> },
  ai: { get title() { return tr().sectionTitle.ai; }, el: () => <ApiKeysSection /> },
  backups: { get title() { return tr().sectionTitle.backups; }, el: () => <BackupsSettings /> },
  appearance: { get title() { return tr().sectionTitle.appearance; }, el: () => <AppearanceSettings /> },
  audit: { get title() { return tr().sectionTitle.audit; }, el: () => <AuditSection /> },
};

export default function SettingsSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = use(params);
  const s = SECTIONS[section];
  if (!s) notFound();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-semibold">{s.title}</h1>
      {s.el()}
    </div>
  );
}

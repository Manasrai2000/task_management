import { CompanyMembershipItem } from '@/types/api';

export type OrgTier = 'company' | 'head' | 'manager' | 'member';

export interface OrgNode {
  id: string;
  tier: OrgTier;
  title: string;
  subtitle: string | null;
  email?: string;
  roleLabel: string;
  status: 'ACTIVE' | 'INACTIVE';
  membership?: CompanyMembershipItem;
  directReportCount: number;
  totalSubtreeCount: number;
  children: OrgNode[];
}

export function buildOrgMindMapTree(params: {
  companyId: string;
  companyName: string;
  members: CompanyMembershipItem[];
  includeInactive?: boolean;
}): OrgNode {
  const filtered = params.includeInactive
    ? params.members
    : params.members.filter((m) => m.status === 'ACTIVE');

  const byId = new Map<string, CompanyMembershipItem>();
  for (const m of filtered) {
    byId.set(m.id, m);
  }

  const childrenMap = new Map<string, CompanyMembershipItem[]>();
  const admins: CompanyMembershipItem[] = [];
  const rootEmployees: CompanyMembershipItem[] = [];

  for (const m of filtered) {
    if (m.role === 'COMPANY_ADMIN' && !m.managerMembershipId) {
      admins.push(m);
      continue;
    }

    if (m.managerMembershipId && byId.has(m.managerMembershipId) && m.managerMembershipId !== m.id) {
      const list = childrenMap.get(m.managerMembershipId) ?? [];
      list.push(m);
      childrenMap.set(m.managerMembershipId, list);
    } else {
      rootEmployees.push(m);
    }
  }

  const visited = new Set<string>();

  function buildMemberNode(member: CompanyMembershipItem): OrgNode {
    if (visited.has(member.id)) {
      return {
        id: member.id,
        tier: 'member',
        title: member.user.fullName,
        subtitle: member.designation,
        email: member.user.email,
        roleLabel: member.role === 'COMPANY_ADMIN' ? 'Company Head' : 'Team Member',
        status: member.status,
        membership: member,
        directReportCount: 0,
        totalSubtreeCount: 0,
        children: [],
      };
    }
    visited.add(member.id);

    const rawChildren = (childrenMap.get(member.id) ?? []).sort((a, b) =>
      a.user.fullName.localeCompare(b.user.fullName),
    );
    const children = rawChildren.map(buildMemberNode);
    const totalSubtreeCount = children.reduce(
      (sum, child) => sum + 1 + child.totalSubtreeCount,
      0,
    );

    const tier: OrgTier =
      member.role === 'COMPANY_ADMIN'
        ? 'head'
        : children.length > 0
          ? 'manager'
          : 'member';

    const roleLabel =
      member.role === 'COMPANY_ADMIN'
        ? 'Company Head'
        : children.length > 0
          ? 'Team Manager'
          : 'Team Member';

    return {
      id: member.id,
      tier,
      title: member.user.fullName,
      subtitle: member.designation,
      email: member.user.email,
      roleLabel,
      status: member.status,
      membership: member,
      directReportCount: children.length,
      totalSubtreeCount,
      children,
    };
  }

  // Sort admins alphabetically, attach unassigned rootEmployees either under a single admin
  // or cleanly alongside if multiple admins share fallback responsibility.
  const sortedAdmins = [...admins].sort((a, b) =>
    a.user.fullName.localeCompare(b.user.fullName),
  );
  const sortedRootEmployees = [...rootEmployees].sort((a, b) =>
    a.user.fullName.localeCompare(b.user.fullName),
  );

  const adminNodes = sortedAdmins.map(buildMemberNode);
  const fallbackEmployeeNodes = sortedRootEmployees.map(buildMemberNode);

  // If there is exactly one Company Admin, attach default-fallback employees directly under that head
  // so the reporting hierarchy reads naturally in one vertical/horizontal flow.
  if (adminNodes.length === 1 && fallbackEmployeeNodes.length > 0) {
    adminNodes[0].children = [...adminNodes[0].children, ...fallbackEmployeeNodes];
    adminNodes[0].directReportCount = adminNodes[0].children.length;
    adminNodes[0].totalSubtreeCount = adminNodes[0].children.reduce(
      (sum, c) => sum + 1 + c.totalSubtreeCount,
      0,
    );
    return {
      id: `company-${params.companyId}`,
      tier: 'company',
      title: params.companyName,
      subtitle: `${filtered.length} active member${filtered.length === 1 ? '' : 's'}`,
      roleLabel: 'Organization',
      status: 'ACTIVE',
      directReportCount: adminNodes.length,
      totalSubtreeCount: filtered.length,
      children: adminNodes,
    };
  }

  // If multiple Company Admins (or zero admins), show admins and fallback-to-admin branch cleanly
  const topChildren: OrgNode[] = [...adminNodes];
  if (fallbackEmployeeNodes.length > 0) {
    if (adminNodes.length > 1) {
      topChildren.push({
        id: `fallback-${params.companyId}`,
        tier: 'manager',
        title: 'Admin-Managed Pool',
        subtitle: 'Default fallback to Company Admins',
        roleLabel: 'Shared Head Queue',
        status: 'ACTIVE',
        directReportCount: fallbackEmployeeNodes.length,
        totalSubtreeCount: fallbackEmployeeNodes.reduce(
          (sum, c) => sum + 1 + c.totalSubtreeCount,
          0,
        ),
        children: fallbackEmployeeNodes,
      });
    } else {
      topChildren.push(...fallbackEmployeeNodes);
    }
  }

  return {
    id: `company-${params.companyId}`,
    tier: 'company',
    title: params.companyName,
    subtitle: `${filtered.length} member${filtered.length === 1 ? '' : 's'}`,
    roleLabel: 'Organization',
    status: 'ACTIVE',
    directReportCount: topChildren.length,
    totalSubtreeCount: filtered.length,
    children: topChildren,
  };
}

export function collectMatchingNodeIds(node: OrgNode, query: string): Set<string> {
  const q = query.trim().toLowerCase();
  const matches = new Set<string>();
  if (!q) return matches;

  function dfs(curr: OrgNode): boolean {
    const selfHit =
      curr.title.toLowerCase().includes(q) ||
      (curr.subtitle?.toLowerCase().includes(q) ?? false) ||
      (curr.email?.toLowerCase().includes(q) ?? false) ||
      curr.roleLabel.toLowerCase().includes(q);

    let childHit = false;
    for (const child of curr.children) {
      if (dfs(child)) childHit = true;
    }

    if (selfHit || childHit) {
      matches.add(curr.id);
      return true;
    }
    return false;
  }

  dfs(node);
  return matches;
}

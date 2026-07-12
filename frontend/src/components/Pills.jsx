const ASSET_STATUS_STYLE = {
  'Operational': 'pill-teal',
  'Issue Reported': 'pill-amber',
  'Under Inspection': 'pill-blue',
  'Under Maintenance': 'pill-amber',
  'Out of Service': 'pill-danger',
  'Retired': 'pill-muted'
};

const ISSUE_STATUS_STYLE = {
  'Reported': 'pill-amber',
  'Assigned': 'pill-blue',
  'Inspection Started': 'pill-blue',
  'Maintenance In Progress': 'pill-amber',
  'Waiting for Parts': 'pill-muted',
  'Resolved': 'pill-teal',
  'Closed': 'pill-muted',
  'Reopened': 'pill-danger'
};

const PRIORITY_STYLE = {
  'Low': 'pill-muted',
  'Medium': 'pill-blue',
  'High': 'pill-amber',
  'Critical': 'pill-danger'
};

export function StatusPill({ status, type = 'asset' }) {
  const cls = (type === 'asset' ? ASSET_STATUS_STYLE[status] : ISSUE_STATUS_STYLE[status]) || 'pill-muted';
  return (
    <span className={`pill ${cls}`}>
      <span className="pill-dot" />
      {status}
    </span>
  );
}

export function PriorityPill({ priority }) {
  const cls = PRIORITY_STYLE[priority] || 'pill-muted';
  const extra = priority === 'Critical' ? 'tag-priority-critical' : '';
  return (
    <span className={`pill ${cls} ${extra}`}>
      <span className="pill-dot" />
      {priority}
    </span>
  );
}

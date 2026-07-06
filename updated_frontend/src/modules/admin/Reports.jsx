import { useCallback, useMemo, useState } from 'react';
import { Activity, BarChart3, CalendarSearch, Database, Download, RefreshCw } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { reportsApi } from '../../api/api';
import useApiResource from '../../shared/useApiResource';
import { Button, EmptyState, Notice, PageHeader, Panel } from '../../shared/ui';
import { downloadAdminReportSectionPdf } from '../../shared/pdfUtils';

const COLORS = ['#165c3a', '#2f9f6b', '#d9a441', '#d66b4c', '#5577aa', '#8c6ac8'];
const titleize = (value) => String(value).replaceAll('__', ' ').replaceAll('_', ' ').replace(/\b\w/g, (char) => char.toUpperCase());

const renderValue = (value) => {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'number') return value.toLocaleString('en-IN');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return `${value.length} record${value.length === 1 ? '' : 's'}`;
  if (typeof value === 'object') return Object.entries(value).map(([key, item]) => `${titleize(key)}: ${renderValue(item)}`).join(' · ');
  return String(value);
};

const scalarEntries = (values = {}) => Object.entries(values).filter(([, value]) => !Array.isArray(value) && !(typeof value === 'object' && value !== null));
const numericEntries = (values = {}) => scalarEntries(values).filter(([, value]) => typeof value === 'number' || (value !== null && value !== '' && !Number.isNaN(Number(value)))).map(([key, value]) => ({ name: titleize(key), value: Number(value) || 0 }));
const numericColumns = (rows = []) => Array.from(rows.reduce((keys, row) => {
  Object.entries(row || {}).forEach(([key, value]) => {
    if (!Array.isArray(value) && (typeof value === 'number' || (value !== null && value !== '' && !Number.isNaN(Number(value))))) keys.add(key);
  });
  return keys;
}, new Set())).filter((key) => key !== 'id');
const rowLabel = (row, index = 0) => row?.name || row?.fertilizer_name || row?.waste_type || row?.provider_email || row?.email || row?.month || `Record ${index + 1}`;

const statusLabel = (value) => {
  const status = String(value || '').replaceAll('_', ' ').trim();
  return status ? status.replace(/\b\w/g, (char) => char.toUpperCase()) : '-';
};

const workerTaskStatus = (row = {}) => {
  const activeTasks = Array.isArray(row.active_tasks) ? row.active_tasks : [];
  if (activeTasks.some((task) => String(task.status).toLowerCase() === 'in_progress')) return 'In Progress';
  if (activeTasks.some((task) => String(task.status).toLowerCase() === 'assigned')) return 'Assigned';
  if (Number(row.active_tasks_count ?? row.active_task_count ?? activeTasks.length ?? 0) > 0) return 'Active';
  if (Number(row.completed_tasks_count ?? row.completed_task_count ?? 0) > 0) return 'Completed';
  return 'Available';
};

const workerCurrentTask = (row = {}) => {
  const activeTasks = Array.isArray(row.active_tasks) ? row.active_tasks : [];
  if (!activeTasks.length) return Number(row.completed_tasks_count ?? row.completed_task_count ?? 0) > 0 ? 'No active task' : 'No task assigned';
  return activeTasks.slice(0, 2).map((task) => {
    const id = task.task_id || task.id || '-';
    const provider = task.provider_name || task.provider || task.provider_email || 'Provider';
    return `Task #${id} - ${statusLabel(task.status)} - ${provider}`;
  }).join('; ');
};

const isWorkerAssignmentReport = (title, rows = []) => {
  const normalized = String(title || '').toLowerCase();
  return (normalized.includes('worker') && normalized.includes('assignment'))
    || rows.some((row) => row && ('active_tasks_count' in row || 'active_task_count' in row || 'completed_tasks_count' in row || 'completed_task_count' in row || 'active_tasks' in row));
};

const workerAssignmentColumns = [
  ['id', 'ID'],
  ['name', 'Name'],
  ['email', 'Email'],
  ['sub_role', 'Role'],
  ['phone', 'Phone'],
  ['current_status', 'Current Status'],
  ['active_task_count', 'Active'],
  ['completed_task_count', 'Completed'],
  ['current_task', 'Current Task'],
];

const workerAssignmentValue = (column, row) => {
  if (column === 'current_status') return workerTaskStatus(row);
  if (column === 'current_task') return workerCurrentTask(row);
  if (column === 'sub_role') return statusLabel(row.sub_role || row.role);
  if (column === 'active_task_count') return row.active_tasks_count ?? row.active_task_count ?? (Array.isArray(row.active_tasks) ? row.active_tasks.length : 0);
  if (column === 'completed_task_count') return row.completed_tasks_count ?? row.completed_task_count ?? 0;
  return row?.[column];
};

/** Filter any value (object/array/primitive) by date range using a date string field */
const DATE_FIELDS = ['created_at', 'date', 'paid_at', 'updated_at', 'pickup_date', 'order_date'];

function extractDate(row) {
  for (const field of DATE_FIELDS) {
    if (row?.[field]) return new Date(row[field]);
  }
  return null;
}

function filterByDate(value, from, to) {
  if (!from && !to) return value;
  const fromDate = from ? new Date(from) : null;
  const toDate = to ? new Date(to + 'T23:59:59') : null;

  const inRange = (row) => {
    const d = extractDate(row);
    if (!d) return true; // no date field → keep
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };

  if (Array.isArray(value)) return value.filter(inRange);
  if (typeof value === 'object' && value !== null) {
    const result = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = Array.isArray(v) ? v.filter(inRange) : v;
    }
    return result;
  }
  return value;
}

function NestedValue({ value }) {
  if (!Array.isArray(value)) return <span className="break-words">{renderValue(value)}</span>;
  if (!value.length) return <span className="text-slate-300">None</span>;
  return (
    <div className="grid min-w-[250px] gap-2">
      {value.slice(0, 4).map((item, index) => (
        <div key={item?.id || item?.task_id || index} className="rounded-lg border border-ink/[0.06] bg-cream/70 p-2.5">
          {typeof item === 'object' && item !== null ? (
            <>
              <p className="text-xs font-extrabold text-ink">{rowLabel(item, index)}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {Object.entries(item).filter(([key]) => !['id', 'name', 'email', 'waste_type'].includes(key)).slice(0, 4).map(([key, detail]) => (
                  <span key={key} className="rounded-full bg-white px-2 py-1 text-[10px] font-bold text-slate-500">{titleize(key)}: {renderValue(detail)}</span>
                ))}
              </div>
            </>
          ) : <span className="text-xs">{renderValue(item)}</span>}
        </div>
      ))}
      {value.length > 4 && <span className="text-[10px] font-bold text-leaf">+{value.length - 4} more records</span>}
    </div>
  );
}

function ChartShell({ title, subtitle, children }) {
  return (
    <Panel className="min-w-0 overflow-hidden p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint/35 text-forest"><Activity size={17} /></span>
        <div><h3 className="font-display text-lg font-bold">{title}</h3>{subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}</div>
      </div>
      <div className="h-72 min-w-0 w-full">{children}</div>
    </Panel>
  );
}

function SummaryCards({ title, values }) {
  const entries = scalarEntries(values);
  return (
    <Panel className="min-w-0 p-5">
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest text-mint"><Database size={17} /></span>
        <div><h2 className="font-display text-lg font-bold">{titleize(title)}</h2><p className="text-xs text-slate-400">Live totals from Django</p></div>
      </div>
      <div className={`grid gap-3 ${entries.length > 2 ? 'sm:grid-cols-2' : ''}`}>
        {entries.map(([key, value]) => (
          <div key={key} className="min-w-0 rounded-xl border border-ink/[0.05] bg-gradient-to-br from-cream to-white p-4">
            <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-slate-400">{titleize(key)}</p>
            <p className="mt-2 break-words font-display text-2xl font-bold text-forest">{renderValue(value)}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function ValueBarChart({ title, values }) {
  const data = numericEntries(values);
  if (!data.length) return null;
  return (
    <ChartShell title={`${titleize(title)} chart`} subtitle="Numeric values compared visually">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 50 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#dfe7df" />
          <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-18} textAnchor="end" height={70} />
          <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} minPointSize={4}>
            {data.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartShell>
  );
}

function ArrayChart({ title, rows }) {
  const columns = numericColumns(rows).slice(0, 3);
  if (!rows.length || !columns.length) return null;
  const data = rows.slice(0, 8).map((row, index) => ({ name: rowLabel(row, index), ...columns.reduce((result, column) => ({ ...result, [titleize(column)]: Number(row[column]) || 0 }), {}) }));
  return (
    <ChartShell title={`${titleize(title)} breakdown`} subtitle={`Showing up to ${Math.min(rows.length, 8)} records`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 55 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#dfe7df" />
          <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={75} />
          <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
          <Tooltip /><Legend />
          {columns.map((column, index) => <Bar key={column} dataKey={titleize(column)} fill={COLORS[index % COLORS.length]} radius={[5, 5, 0, 0]} minPointSize={4} />)}
        </BarChart>
      </ResponsiveContainer>
    </ChartShell>
  );
}

function DistributionChart({ title, rows }) {
  const field = ['status', 'role', 'sub_role', 'delivery_status'].find((key) => rows.some((row) => row?.[key]));
  if (!field) return null;
  const counts = rows.reduce((result, row) => ({ ...result, [row?.[field] || 'Unknown']: (result[row?.[field] || 'Unknown'] || 0) + 1 }), {});
  const data = Object.entries(counts).map(([name, value]) => ({ name: titleize(name), value }));
  return (
    <ChartShell title={`${titleize(title)} distribution`} subtitle={`Grouped by ${titleize(field)}`}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={3}>
            {data.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}
          </Pie>
          <Tooltip /><Legend />
        </PieChart>
      </ResponsiveContainer>
    </ChartShell>
  );
}

function ReportTable({ title, rows }) {
  const workerReport = isWorkerAssignmentReport(title, rows);
  const columns = workerReport
    ? workerAssignmentColumns
    : Array.from(rows.reduce((set, row) => { Object.keys(row || {}).forEach((key) => set.add(key)); return set; }, new Set())).map((column) => [column, titleize(column)]);
  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold">{titleize(title)}</h2>
        <span className="rounded-full bg-mint/40 px-3 py-1 text-xs font-extrabold text-forest">{rows.length} record(s)</span>
      </div>
      {rows.length ? (
        <Panel className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-cream">
              <tr>{columns.map(([column, label]) => <th key={column} className="whitespace-nowrap p-4 text-xs uppercase tracking-[0.1em] text-slate-500">{label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row?.id || index} className="border-t border-ink/[0.06] transition hover:bg-mint/10">
                  {columns.map(([column]) => (
                    <td key={column} className="max-w-[360px] p-4 align-top font-semibold text-slate-600">
                      <NestedValue value={workerReport ? workerAssignmentValue(column, row) : row?.[column]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : (
        <Panel><EmptyState icon={BarChart3} title={`No ${titleize(title).toLowerCase()} records`} description="No records match the selected date range." /></Panel>
      )}
    </div>
  );
}

function ReportSectionShell({ title, onDownload, children }) {
  return (
    <section className="min-w-0 rounded-[1.75rem] border border-white/70 bg-white/35 p-3 shadow-sm sm:p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-leaf">Monthly report</p>
          <h2 className="font-display text-xl font-bold text-ink">{titleize(title)}</h2>
        </div>
        <Button variant="secondary" onClick={onDownload}>
          <Download size={15} />Download this report
        </Button>
      </div>
      {children}
    </section>
  );
}

function ObjectReport({ title, value, onDownload }) {
  const summary = Object.fromEntries(scalarEntries(value));
  const nestedArrays = Object.entries(value).filter(([, item]) => Array.isArray(item));
  return (
    <ReportSectionShell title={title} onDownload={onDownload}>
      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <SummaryCards title={title} values={summary} />
        <ValueBarChart title={title} values={summary} />
      </div>
      {nestedArrays.map(([key, rows]) => (
        <div key={key} className="mt-5"><ReportTable title={`${title} ${key}`} rows={rows} /></div>
      ))}
    </ReportSectionShell>
  );
}

function ArrayReport({ title, rows, onDownload }) {
  return (
    <ReportSectionShell title={title} onDownload={onDownload}>
      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <ArrayChart title={title} rows={rows} />
        <DistributionChart title={title} rows={rows} />
      </div>
      <div className="mt-5"><ReportTable title={title} rows={rows} /></div>
    </ReportSectionShell>
  );
}

// ─── Main Reports component ────────────────────────────────────────────────
export default function Reports() {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const loader = useCallback(() => reportsApi.admin(dateFrom, dateTo), [dateFrom, dateTo]);
  const { data = {}, loading, error, reload } = useApiResource(loader, {});

  // Apply date filtering on the raw data
  const filteredData = useMemo(() => {
    if (!dateFrom && !dateTo) return data;
    const result = {};
    for (const [key, value] of Object.entries(data || {})) {
      result[key] = filterByDate(value, dateFrom, dateTo);
    }
    return result;
  }, [data, dateFrom, dateTo]);

  const entries = Object.entries(filteredData || {});
  const hasFilter = dateFrom || dateTo;

  return (
    <>
      <PageHeader
        eyebrow="Admin analytics"
        title="System reports"
        description="View and download system-wide reports. Filter by date range and export as PDF."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={reload}><RefreshCw size={16} />Refresh</Button>
          </div>
        }
      />

      {/* ── Date filter bar ── */}
      <div className="mb-6 flex flex-wrap items-end gap-4 rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm backdrop-blur">
        <CalendarSearch size={20} className="text-forest mt-0.5 shrink-0" />
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-[0.1em] text-slate-400">From date</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-leaf focus:ring-4 focus:ring-mint/25"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-[0.1em] text-slate-400">To date</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              min={dateFrom || undefined}
              className="rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-leaf focus:ring-4 focus:ring-mint/25"
            />
          </label>
          {hasFilter && (
            <button
              onClick={() => { setDateFrom(''); setDateTo(''); }}
              className="rounded-lg border border-ink/10 bg-white px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-red-50 hover:text-red-600 transition"
            >
              Clear filter
            </button>
          )}
        </div>
        {hasFilter && (
          <span className="ml-auto rounded-full bg-mint/40 px-3 py-1 text-xs font-extrabold text-forest">
            Showing: {dateFrom || '...'} → {dateTo || '...'}
          </span>
        )}
      </div>

      {error && <div className="mb-4"><Notice tone="warning">{error}</Notice></div>}

      {loading ? (
        <Panel className="p-5">Loading report...</Panel>
      ) : entries.length ? (
        <div className="grid min-w-0 gap-7">
          {entries.map(([key, value]) =>
            Array.isArray(value)
              ? <ArrayReport key={key} title={key} rows={value} onDownload={() => downloadAdminReportSectionPdf(key, value, dateFrom, dateTo)} />
              : typeof value === 'object' && value !== null
                ? <ObjectReport key={key} title={key} value={value} onDownload={() => downloadAdminReportSectionPdf(key, value, dateFrom, dateTo)} />
                : <ObjectReport key={key} title="Summary" value={{ [key]: value }} onDownload={() => downloadAdminReportSectionPdf(key, { [key]: value }, dateFrom, dateTo)} />
          )}
        </div>
      ) : (
        <Panel>
          <EmptyState
            icon={BarChart3}
            title={hasFilter ? 'No records in this date range' : 'No report data'}
            description={hasFilter ? 'Try a wider date range or clear the filter.' : 'Django returned an empty report response.'}
          />
        </Panel>
      )}
    </>
  );
}

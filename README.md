# Fabric Pipeline Schedule Calendar

A pipeline schedule monitoring solution built natively in Microsoft Fabric. Extracts schedule configurations via the Fabric REST API, expands them into concrete run times, and renders an interactive calendar in Power BI using a custom React visual.

---

## Prerequisites

| Component | Name | Purpose |
|-----------|------|---------|
| Workspace | Your Fabric workspace | Hosts all items |
| Warehouse | `wh_pipeline_ops` | Metadata registration table |
| Lakehouse | `lh_pipeline_ops` | Expanded calendar Delta table |
| Notebook | `nb_pipeline_ops` | Extracts and expands schedules |

---

## 1. Warehouse — Metadata Table

`wh_pipeline_ops.dbo.pipeline_estimated_durations`

Only pipelines registered in this table appear in the calendar. `domain` and `sub_domain` provide business context for filtering.

```sql
CREATE TABLE dbo.pipeline_estimated_durations (
    pipeline_id       VARCHAR(100),   -- Fabric item ID
    pipeline_name     VARCHAR(200),   -- Display name
    domain            VARCHAR(100),   -- Business domain
    sub_domain        VARCHAR(100),   -- Sub-domain
    estimated_minutes INT             -- Expected run duration
);
```

---

## 2. Lakehouse — Calendar Table

`lh_pipeline_ops.pipeline_schedule_calendar`

Each row is a single scheduled run instance.

| Column | Type | Source |
|--------|------|--------|
| pipeline_id | STRING | Metadata table |
| pipeline_name | STRING | Metadata table |
| domain | STRING | Metadata table |
| sub_domain | STRING | Metadata table |
| schedule_id | STRING | REST API |
| frequency | STRING | REST API (Cron / Daily / Weekly / Monthly) |
| start_time_utc | TIMESTAMP | Expanded from schedule, converted to UTC |
| estimated_minutes | INT | Metadata table |
| end_time_utc | TIMESTAMP | Calculated (start + estimated_minutes) |
| source_timezone | STRING | REST API (Windows timezone ID) |
| run_status | STRING | Defaults to Scheduled |
| schedule_end_date | DATE | REST API (schedule expiry) |

---

## 3. Notebook

The notebook reads the metadata table, calls the Fabric REST API for each pipeline's schedule, expands the schedule configurations into concrete UTC timestamps, and writes to the Lakehouse.

```
GET /v1/workspaces/{workspaceId}/items/{itemId}/jobs/Pipeline/schedules
```

Authentication uses `sempy.fabric.FabricRestClient()` inside Fabric notebooks — no tokens needed.

Schedule types: Cron, Daily, Weekly, Monthly (including DayOfMonth and DayOfWeek sub-types).

Timezone conversion uses a Windows-to-IANA mapping with `ZoneInfo` for DST handling.

```python
ws_id = "your-workspace-id"
lookback_days = 7
lookforward_days = 90
```

---

## 4. Power BI Custom Visual

### Use the pre-built visual

A ready-to-use `.pbiviz` file is in `dist/`.

1. Download the `.pbiviz` file from `dist/`
2. In Power BI → Visualizations → `...` → Import a visual from a file
3. Drag the visual onto the canvas
4. Map all 12 columns from the `pipeline_schedule_calendar` table
5. Turn off the default title: Format → General → Title → Off

### Build from source

Only needed if you want to modify the visual.

```bash
npm install -g powerbi-visuals-tools
npm install
pbiviz --install-cert    # first time only
pbiviz package           # outputs to dist/
```

### Features

- Day view — Gantt-style lanes grouped by frequency
- Week view — vertical time grid with overlap detection
- Month view — grid with clickable dates, drill-down to day
- Bidirectional filters for Frequency, Domain, Sub-domain, Pipeline (with search)
- Timezone conversion (11 zones)
- Expiring schedule alerts (30-day warning)
- Status colors: green (success), red (failed), amber (overrun), gray (scheduled)
- Frequency colors: purple (cron), cyan (daily), slate (weekly), brown (monthly)
- Current time indicator on day view
- Click any event for full details
- Dynamic stats scoped to visible date range

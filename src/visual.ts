import powerbi from "powerbi-visuals-api";
import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import DataView = powerbi.DataView;

import * as React from "react";
import { createRoot, Root } from "react-dom/client";
import { PipelineCalendar, PipelineEvent } from "./calendarComponent";

import "./../style/visual.less";

export class Visual implements IVisual {
    private target: HTMLElement;
    private reactRoot: HTMLElement;
    private root: Root;

    constructor(options: VisualConstructorOptions) {
        this.target = options.element;
        this.reactRoot = document.createElement("div");
        this.reactRoot.className = "pipeline-calendar-root";
        this.target.appendChild(this.reactRoot);
        this.root = createRoot(this.reactRoot);
    }

    public update(options: VisualUpdateOptions) {
        const dataView: DataView = options.dataViews && options.dataViews[0];

        if (!dataView || !dataView.table || !dataView.table.rows) {
            this.root.render(
                React.createElement("div", {
                    style: {
                        display: "flex", alignItems: "center", justifyContent: "center",
                        height: "100%", color: "#888", fontSize: 14,
                        fontFamily: "'Segoe UI', sans-serif"
                    }
                }, "Drag fields into the data wells to build the calendar")
            );
            return;
        }

        const table = dataView.table;
        const columns = table.columns;

        const colIndex: { [key: string]: number } = {};
        columns.forEach((col, idx) => {
            for (const role of Object.keys(col.roles || {})) {
                colIndex[role] = idx;
            }
        });

        const events: PipelineEvent[] = [];
        for (const row of table.rows) {
            const startTime = row[colIndex["start_time_utc"]];
            const endTime = row[colIndex["end_time_utc"]];
            if (!startTime) continue;

            const endDateRaw = row[colIndex["schedule_end_date"]];

            events.push({
                pipeline_id: String(row[colIndex["pipeline_id"]] || ""),
                pipeline_name: String(row[colIndex["pipeline_name"]] || ""),
                domain: String(row[colIndex["domain"]] || ""),
                sub_domain: String(row[colIndex["sub_domain"]] || ""),
                schedule_id: String(row[colIndex["schedule_id"]] || ""),
                frequency: String(row[colIndex["frequency"]] || ""),
                start_time_utc: startTime instanceof Date
                    ? startTime.toISOString()
                    : new Date(String(startTime)).toISOString(),
                estimated_minutes: Number(row[colIndex["estimated_minutes"]] || 0),
                end_time_utc: endTime instanceof Date
                    ? endTime.toISOString()
                    : new Date(String(endTime)).toISOString(),
                source_timezone: String(row[colIndex["source_timezone"]] || "UTC"),
                run_status: String(row[colIndex["run_status"]] || "Scheduled"),
                schedule_end_date: endDateRaw
                    ? (endDateRaw instanceof Date
                        ? endDateRaw.toISOString()
                        : String(endDateRaw))
                    : null,
            });
        }

        const width = options.viewport.width;
        const height = options.viewport.height;

        this.root.render(
            React.createElement(PipelineCalendar, { data: events, width, height })
        );
    }

    public destroy(): void {
        if (this.root) {
            this.root.unmount();
        }
    }
}

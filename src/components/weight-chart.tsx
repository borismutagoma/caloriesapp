"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { kgToLbs } from "@/lib/nutrition-utils";
import type { WeightChartPoint, WeightUnit } from "@/lib/types";

interface WeightChartProps {
  data: WeightChartPoint[];
  goalWeightKg: number;
  unit?: WeightUnit;
}

interface DisplayPoint {
  date: string;
  label: string;
  displayWeight: number;
  displayAvg: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: DisplayPoint;
  }>;
  goalDisplay: number;
  unit: WeightUnit;
}

function WeightTooltip({
  active,
  payload,
  goalDisplay,
  unit,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const deltaGoal = goalDisplay > 0 ? point.displayWeight - goalDisplay : null;

  return (
    <div className="rounded-2xl bg-[#111214] px-3.5 py-2.5 text-xs text-white shadow-xl tabular-nums">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="font-bold text-white">{point.label}</span>
        <span className="rounded-full bg-[#F97316] px-2 py-0.5 text-[10px] font-bold text-white">
          {point.displayWeight.toFixed(1)} {unit}
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-white/65">7-Day Avg</span>
          <span className="font-semibold text-white">
            {point.displayAvg.toFixed(1)} {unit}
          </span>
        </div>
        {deltaGoal !== null && (
          <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-1">
            <span className="text-white/65">vs Goal</span>
            <span className="font-bold text-[#60A5FA]">
              {deltaGoal >= 0 ? "+" : ""}
              {deltaGoal.toFixed(1)} {unit}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function WeightChart({
  data,
  goalWeightKg,
  unit = "kg",
}: WeightChartProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const toUnit = (kg: number) => (unit === "lbs" ? kgToLbs(kg) : kg);
  const goalDisplay = goalWeightKg > 0 ? toUnit(goalWeightKg) : 0;

  if (!mounted) {
    return (
      <div className="h-[220px] w-full animate-pulse rounded-2xl bg-[#F3F3F4]" />
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex h-[220px] w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#D7D8D9] bg-[#FAFAFB] px-6 text-center">
        <p className="text-sm font-bold text-[#111214]">No weigh-ins yet</p>
        <p className="mt-1 text-xs text-[#676C75]">
          Log today&apos;s weight below to start your smooth Pulse Orange curve
          &amp; 7-day average
          {goalDisplay > 0 ? ` against your ${goalDisplay.toFixed(1)} ${unit} goal` : ""}.
        </p>
      </div>
    );
  }

  const displayData: DisplayPoint[] = data.map((d) => ({
    date: d.date,
    label: d.label,
    displayWeight: toUnit(d.weightKg),
    displayAvg: toUnit(d.movingAvg7d),
  }));

  const allValues = [
    ...displayData.map((d) => d.displayWeight),
    ...displayData.map((d) => d.displayAvg),
    ...(goalDisplay > 0 ? [goalDisplay] : []),
  ];
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const pad = unit === "lbs" ? 1.5 : 0.6;
  const yMin = Math.floor((minVal - pad) * 2) / 2;
  const yMax = Math.ceil((maxVal + pad) * 2) / 2;

  return (
    <div className="h-[220px] w-full tabular-nums">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={displayData}
          margin={{ top: 14, right: 10, left: -16, bottom: 4 }}
        >
          <defs>
            <linearGradient id="sandowOrangeFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F97316" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#F97316" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke="#E6E7EA"
            strokeDasharray="3 3"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#676C75"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
            dy={6}
          />
          <YAxis
            domain={[yMin, yMax]}
            stroke="#676C75"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val: number) => `${val.toFixed(1)}`}
          />
          <Tooltip
            content={<WeightTooltip goalDisplay={goalDisplay} unit={unit} />}
            cursor={{ stroke: "#F97316", strokeWidth: 1.5 }}
          />
          {goalDisplay > 0 && (
            <ReferenceLine
              y={goalDisplay}
              stroke="#2563EB"
              strokeDasharray="5 4"
              strokeWidth={1.6}
              label={{
                value: `Goal ${goalDisplay.toFixed(1)} ${unit}`,
                position: "insideTopRight",
                fill: "#2563EB",
                fontSize: 11,
                fontWeight: 700,
              }}
            />
          )}
          {/* Pulse Orange smooth area curve matching Figma 29:1569 */}
          <Area
            type="monotone"
            dataKey="displayWeight"
            name="Daily Weigh-in"
            stroke="#F97316"
            strokeWidth={2.5}
            fill="url(#sandowOrangeFill)"
            dot={{
              r: 3.5,
              fill: "#F97316",
              stroke: "#FFFFFF",
              strokeWidth: 2,
            }}
            activeDot={{
              r: 6,
              fill: "#F97316",
              stroke: "#FFFFFF",
              strokeWidth: 2.5,
            }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="displayAvg"
            name="7-Day Avg"
            stroke="#111214"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

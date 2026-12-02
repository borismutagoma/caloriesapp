"use client";

import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { WeightChartPoint } from "@/lib/types";

interface WeightChartProps {
  data: WeightChartPoint[];
  goalWeightKg: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: WeightChartPoint;
  }>;
  goalWeightKg: number;
}

function WeightTooltip({ active, payload, goalWeightKg }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const deltaGoal = point.weightKg - goalWeightKg;

  return (
    <div className="rounded-xl border border-[#27272A] bg-[#18181B]/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur-sm tabular-nums">
      <p className="mb-1.5 font-semibold text-[#FAFAFA]">{point.label}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#A1A1AA]">
            <span className="size-2 rounded-full bg-[#FAFAFA]" />
            Daily
          </span>
          <span className="font-semibold text-[#FAFAFA]">
            {point.weightKg.toFixed(1)} kg
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#A1A1AA]">
            <span className="h-0.5 w-2.5 rounded-full bg-[#8B5CF6]" />
            7-Day Avg
          </span>
          <span className="font-semibold text-[#8B5CF6]">
            {point.movingAvg7d.toFixed(2)} kg
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-[#27272A] pt-1">
          <span className="text-[#A1A1AA]">vs Goal</span>
          <span className="font-semibold text-[#10B981]">
            {deltaGoal >= 0 ? "+" : ""}
            {deltaGoal.toFixed(1)} kg
          </span>
        </div>
      </div>
    </div>
  );
}

export function WeightChart({ data, goalWeightKg }: WeightChartProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const allValues = [
    ...data.map((d) => d.weightKg),
    ...data.map((d) => d.movingAvg7d),
    goalWeightKg,
  ];
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const yMin = Math.floor((minVal - 0.6) * 2) / 2;
  const yMax = Math.ceil((maxVal + 0.6) * 2) / 2;

  if (!mounted) {
    return (
      <div className="h-[240px] w-full animate-pulse rounded-xl bg-[#09090B]/60" />
    );
  }

  return (
    <div className="h-[240px] w-full tabular-nums">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 14, right: 10, left: -16, bottom: 4 }}
        >
          <CartesianGrid
            stroke="#27272A"
            strokeDasharray="3 3"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#A1A1AA"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
            dy={6}
          />
          <YAxis
            domain={[yMin, yMax]}
            stroke="#A1A1AA"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(val: number) => `${val.toFixed(1)}`}
          />
          <Tooltip
            content={<WeightTooltip goalWeightKg={goalWeightKg} />}
            cursor={{ stroke: "#27272A", strokeWidth: 1 }}
          />
          <ReferenceLine
            y={goalWeightKg}
            stroke="#10B981"
            strokeDasharray="5 4"
            strokeWidth={1.5}
            label={{
              value: `Goal ${goalWeightKg.toFixed(1)} kg`,
              position: "insideTopRight",
              fill: "#10B981",
              fontSize: 11,
              fontWeight: 600,
            }}
          />
          {/* Daily weigh-ins */}
          <Line
            type="monotone"
            dataKey="weightKg"
            name="Daily Weigh-in"
            stroke="#A1A1AA"
            strokeOpacity={0.55}
            strokeWidth={1.5}
            dot={{
              r: 3,
              fill: "#FAFAFA",
              stroke: "#09090B",
              strokeWidth: 1.5,
            }}
            activeDot={{
              r: 5,
              fill: "#FAFAFA",
              stroke: "#10B981",
              strokeWidth: 2,
            }}
            isAnimationActive={false}
          />
          {/* 7-day moving average */}
          <Line
            type="monotone"
            dataKey="movingAvg7d"
            name="7-Day Avg"
            stroke="#8B5CF6"
            strokeWidth={2.75}
            dot={false}
            activeDot={{
              r: 5,
              fill: "#8B5CF6",
              stroke: "#09090B",
              strokeWidth: 2,
            }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

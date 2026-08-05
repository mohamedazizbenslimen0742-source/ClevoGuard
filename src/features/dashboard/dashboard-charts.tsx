"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { SeverityDatum, TrendDatum } from "@/domain/types";

const tooltipStyle = {
  border: "1px solid #e2e8f0",
  borderRadius: "10px",
  boxShadow: "0 10px 30px rgba(15, 23, 42, 0.1)",
  fontSize: "12px",
};

export function SeverityDistributionChart({
  data: severityDistribution,
}: {
  data: SeverityDatum[];
}) {
  // Le libellé accessible est construit à partir des données réelles : il ne
  // peut donc pas diverger de ce que le graphique représente.
  const summary = severityDistribution
    .map((entry) => `${entry.value} ${entry.name.toLocaleLowerCase("fr")}`)
    .join(", ");

  return (
    <div
      aria-label={`Distribution des vulnérabilités : ${summary}`}
      className="h-64 w-full"
      data-testid="severity-distribution"
      role="img"
    >
      <PieChart responsive style={{ height: "100%", width: "100%" }}>
        <Pie
          cx="42%"
          cy="50%"
          data={severityDistribution}
          dataKey="value"
          innerRadius={58}
          nameKey="name"
          outerRadius={88}
          paddingAngle={3}
          stroke="none"
        >
          {severityDistribution.map((entry) => (
            <Cell fill={entry.color} key={entry.name} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(value) => [`${String(value)} vulnérabilités`, "Volume"]}
        />
        <Legend
          align="right"
          iconType="circle"
          layout="vertical"
          verticalAlign="middle"
        />
      </PieChart>
    </div>
  );
}

export function VulnerabilityTrendChart({
  data: vulnerabilityTrend,
}: {
  data: TrendDatum[];
}) {
  return (
    <div
      aria-label="Évolution des vulnérabilités ouvertes et corrigées de mars à août 2026"
      className="h-64 w-full"
      data-testid="vulnerability-trend"
      role="img"
    >
      <AreaChart
        data={vulnerabilityTrend}
        margin={{ bottom: 0, left: -22, right: 8, top: 8 }}
        responsive
        style={{ height: "100%", width: "100%" }}
      >
        <defs>
          <linearGradient id="openGradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="fixedGradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="5%" stopColor="#059669" stopOpacity={0.16} />
            <stop offset="95%" stopColor="#059669" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid
          stroke="#e2e8f0"
          strokeDasharray="3 3"
          vertical={false}
        />
        <XAxis
          axisLine={false}
          dataKey="month"
          fontSize={12}
          stroke="#64748b"
          tickLine={false}
        />
        <YAxis
          axisLine={false}
          fontSize={12}
          stroke="#64748b"
          tickLine={false}
        />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend iconType="circle" />
        <Area
          dataKey="ouvertes"
          fill="url(#openGradient)"
          name="Ouvertes"
          stroke="#2563eb"
          strokeWidth={2.5}
          type="monotone"
        />
        <Area
          dataKey="corrigees"
          fill="url(#fixedGradient)"
          name="Corrigées"
          stroke="#059669"
          strokeWidth={2.5}
          type="monotone"
        />
      </AreaChart>
    </div>
  );
}

import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { formatCategory } from '../utils/formatters';

const RISK_COLORS = {
  High: '#DC2626',
  Medium: '#D97706',
  Low: '#0D9488',
};

export default function RiskChart({ findings = [], categoryBreakdown = [] }) {
  const riskData = [
    { name: 'High', value: findings.filter((f) => f.riskLevel === 'high').length },
    { name: 'Medium', value: findings.filter((f) => f.riskLevel === 'medium').length },
    { name: 'Low', value: findings.filter((f) => f.riskLevel === 'low').length },
  ].filter((d) => d.value > 0);

  const catData = categoryBreakdown.map((c) => ({
    name: formatCategory(c.category),
    amount: c.amount,
  }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-sm font-semibold text-navy-900">Risk Distribution</h3>
        {riskData.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-400">No findings to chart.</p>
        ) : (
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={riskData} dataKey="value" nameKey="name" outerRadius={80} label>
                  {riskData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={RISK_COLORS[entry.name]}
                      aria-label={`${entry.name} risk: ${entry.value ?? entry.count ?? ''} findings`}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-sm font-semibold text-navy-900">Category-Wise Bill Breakdown (INR)</h3>
        {catData.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-400">No category data.</p>
        ) : (
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={catData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="amount" fill="#1E3A8A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

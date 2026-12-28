import React from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

const FONT_FAMILY = "Inter, -apple-system, BlinkMacSystemFont, sans-serif";

const baseLegend = {
  position: "bottom",
  labels: {
    boxWidth: 12,
    boxHeight: 12,
    usePointStyle: true,
    pointStyle: "circle",
    padding: 14,
    font: { family: FONT_FAMILY, size: 12, weight: "500" },
    color: "#334155",
  },
};

const baseTooltip = {
  backgroundColor: "#0b2545",
  titleFont: { family: FONT_FAMILY, size: 12.5, weight: "600" },
  bodyFont: { family: FONT_FAMILY, size: 12 },
  padding: 10,
  cornerRadius: 8,
};

export function ItiStackedBarChart({ data = [] }) {
  const chartData = {
    labels: data.map((d) => d.short_name),
    datasets: [
      {
        label: "SC Beneficiaries",
        data: data.map((d) => d.sc_count),
        backgroundColor: "#1d70b8",
        borderRadius: 6,
        barThickness: 28,
      },
      {
        label: "ST Beneficiaries",
        data: data.map((d) => d.st_count),
        backgroundColor: "#63b3ed",
        borderRadius: 6,
        barThickness: 28,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: baseLegend, tooltip: baseTooltip },
    scales: {
      x: {
        stacked: true,
        grid: { display: false },
        ticks: { color: "#475569", font: { family: FONT_FAMILY, size: 12, weight: "500" } },
      },
      y: {
        stacked: true,
        beginAtZero: true,
        ticks: { precision: 0, color: "#64748b", font: { family: FONT_FAMILY, size: 11 } },
        grid: { color: "#e8eef5" },
      },
    },
  };

  return <Bar data={chartData} options={options} />;
}

export function CategoryDoughnutChart({ data = [] }) {
  const palette = {
    SC: "#1d70b8",
    ST: "#6d28d9",
  };
  const chartData = {
    labels: data.map((d) => `${d.label} Category`),
    datasets: [
      {
        data: data.map((d) => d.count),
        backgroundColor: data.map((d) => palette[d.label] || "#55a9ec"),
        borderWidth: 3,
        borderColor: "#ffffff",
        hoverOffset: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "66%",
    plugins: { legend: baseLegend, tooltip: baseTooltip },
  };

  return <Doughnut data={chartData} options={options} />;
}

export function StatusDoughnutChart({ data = [] }) {
  const colors = {
    Disbursed: "#15803d",
    Approved: "#0284c7",
    Active: "#1d4ed8",
    "Pending Verification": "#d97706",
    Completed: "#0f766e",
    Inactive: "#dc2626",
  };
  const chartData = {
    labels: data.map((d) => d.label),
    datasets: [
      {
        data: data.map((d) => d.count),
        backgroundColor: data.map((d) => colors[d.label] || "#64748b"),
        borderWidth: 2,
        borderColor: "#ffffff",
        hoverOffset: 6,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "58%",
    plugins: { legend: baseLegend, tooltip: baseTooltip },
  };

  return <Doughnut data={chartData} options={options} />;
}

export function CourseBarChart({ data = [] }) {
  const chartData = {
    labels: data.map((d) => d.course),
    datasets: [
      {
        label: "SC",
        data: data.map((d) => d.sc_count),
        backgroundColor: "#0b2545",
        borderRadius: 5,
      },
      {
        label: "ST",
        data: data.map((d) => d.st_count),
        backgroundColor: "#3898ec",
        borderRadius: 5,
      },
    ],
  };

  const options = {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: baseLegend, tooltip: baseTooltip },
    scales: {
      x: {
        stacked: true,
        beginAtZero: true,
        ticks: { precision: 0, color: "#64748b", font: { family: FONT_FAMILY, size: 11 } },
        grid: { color: "#e8eef5" },
      },
      y: {
        stacked: true,
        grid: { display: false },
        ticks: { color: "#334155", font: { family: FONT_FAMILY, size: 11.5, weight: "500" } },
      },
    },
  };

  return <Bar data={chartData} options={options} />;
}

export function YearTrendChart({ data = [] }) {
  const chartData = {
    labels: data.map((d) => d.academic_year),
    datasets: [
      {
        label: "Total Beneficiaries",
        data: data.map((d) => d.total),
        borderColor: "#1d70b8",
        backgroundColor: "rgba(29, 112, 184, 0.14)",
        tension: 0.35,
        fill: true,
        pointRadius: 5,
        pointBackgroundColor: "#0b2545",
        pointBorderColor: "#ffffff",
        pointBorderWidth: 2,
      },
      {
        label: "SC",
        data: data.map((d) => d.sc_count),
        borderColor: "#0f766e",
        backgroundColor: "transparent",
        borderDash: [5, 4],
        tension: 0.35,
        pointRadius: 4,
      },
      {
        label: "ST",
        data: data.map((d) => d.st_count),
        borderColor: "#6d28d9",
        backgroundColor: "transparent",
        borderDash: [5, 4],
        tension: 0.35,
        pointRadius: 4,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: baseLegend, tooltip: baseTooltip },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: "#475569", font: { family: FONT_FAMILY, size: 12, weight: "500" } },
      },
      y: {
        beginAtZero: true,
        ticks: { precision: 0, color: "#64748b", font: { family: FONT_FAMILY, size: 11 } },
        grid: { color: "#e8eef5" },
      },
    },
  };

  return <Line data={chartData} options={options} />;
}

export function GenderBarChart({ data = [] }) {
  const colors = {
    Female: "#2589d8",
    Male: "#0b2545",
    Other: "#6d28d9",
  };
  const chartData = {
    labels: data.map((d) => d.label),
    datasets: [
      {
        label: "Students",
        data: data.map((d) => d.count),
        backgroundColor: data.map((d) => colors[d.label] || "#55a9ec"),
        borderRadius: 8,
        barThickness: 38,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: baseTooltip },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: "#334155", font: { family: FONT_FAMILY, size: 12, weight: "600" } },
      },
      y: {
        beginAtZero: true,
        ticks: { precision: 0, color: "#64748b", font: { family: FONT_FAMILY, size: 11 } },
        grid: { color: "#e8eef5" },
      },
    },
  };

  return <Bar data={chartData} options={options} />;
}

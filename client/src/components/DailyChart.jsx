import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatRupiah } from "../helpers/rupiah";
import { formatDate } from "../helpers/date";

// Angka sumbu Y dibuat pendek: 1.500.000 -> 1,5jt
function formatShort(value) {
    if (value >= 1000000) return `${(value / 1000000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}jt`;
    if (value >= 1000) return `${Math.round(value / 1000)}rb`;
    return value;
}

// Isi tooltip saat titik grafik disentuh / diarahkan
function ChartTooltip({ active, payload }) {
    if (!active || !payload?.length) {
        return null;
    }

    const day = payload[0].payload;

    return (
        <div className="rounded-xl border border-stone-200 bg-white px-3.5 py-3 text-sm shadow-lg dark:border-stone-700 dark:bg-stone-900">
            <p className="mb-2 font-semibold text-stone-900 dark:text-stone-50">{formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}</p>
            <div className="space-y-1">
                <p className="flex items-center justify-between gap-6 text-stone-600 dark:text-stone-300">
                    <span className="flex items-center gap-2"><span className="h-0.5 w-4 rounded bg-[var(--chart-penjualan)]" />Penjualan</span>
                    <span className="font-semibold tabular-nums text-stone-900 dark:text-stone-50">{formatRupiah(day.penjualan)}</span>
                </p>
                <p className="flex items-center justify-between gap-6 text-stone-600 dark:text-stone-300">
                    <span className="flex items-center gap-2"><span className="h-0 w-4 border-t-2 border-dashed border-[var(--chart-pengeluaran)]" />Pengeluaran</span>
                    <span className="font-semibold tabular-nums text-stone-900 dark:text-stone-50">{formatRupiah(day.pengeluaran)}</span>
                </p>
                <p className="mt-1 flex items-center justify-between gap-6 border-t border-stone-100 pt-1.5 text-stone-600 dark:border-stone-800 dark:text-stone-300">
                    <span>Untung</span>
                    <span className="font-bold tabular-nums text-stone-900 dark:text-stone-50">{formatRupiah(day.untung)}</span>
                </p>
            </div>
        </div>
    );
}

export default function DailyChart({ days }) {
    const data = days.map((day) => ({
        ...day,
        day: Number(day.date.slice(8, 10)),
        pengeluaran: day.modal + day.operasional
    }));

    return (
        <>
            {/* Legenda */}
            <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-stone-600 dark:text-stone-300">
                <span className="flex items-center gap-2"><span className="h-0.5 w-5 rounded bg-[var(--chart-penjualan)]" />Penjualan</span>
                <span className="flex items-center gap-2"><span className="h-0 w-5 border-t-2 border-dashed border-[var(--chart-pengeluaran)]" />Pengeluaran (modal + operasional)</span>
            </div>

            <div className="h-64 w-full" role="img" aria-label="Grafik penjualan dan pengeluaran per hari bulan ini">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
                        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                        <XAxis
                            dataKey="day"
                            tickLine={false}
                            axisLine={false}
                            tick={{ fill: "var(--chart-text)", fontSize: 12 }}
                            interval="preserveStartEnd"
                            minTickGap={16}
                        />
                        <YAxis
                            tickLine={false}
                            axisLine={false}
                            tick={{ fill: "var(--chart-text)", fontSize: 12 }}
                            tickFormatter={formatShort}
                            width={48}
                        />
                        <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--chart-text)", strokeWidth: 1, strokeDasharray: "3 3" }} />
                        <Line
                            type="monotone"
                            dataKey="penjualan"
                            stroke="var(--chart-penjualan)"
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--chart-surface, #fff)" }}
                        />
                        <Line
                            type="monotone"
                            dataKey="pengeluaran"
                            stroke="var(--chart-pengeluaran)"
                            strokeWidth={2}
                            strokeDasharray="6 4"
                            dot={false}
                            activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--chart-surface, #fff)" }}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </>
    );
}

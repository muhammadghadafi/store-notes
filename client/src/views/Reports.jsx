import { useEffect, useRef, useState } from "react";
import { FileSpreadsheet, FileText, RotateCcw, ShoppingBasket, TrendingUp, Wallet, Zap } from "lucide-react";
import api from "../helpers/api";
import { showNotification } from "../helpers/notification";
import { formatRupiah } from "../helpers/rupiah";
import { formatDate, getThisMonth, getToday } from "../helpers/date";
import SummaryCard from "../components/SummaryCard";
import DailyChart from "../components/DailyChart";
import Loading from "../components/Loading";
import Button from "../components/Button";

export default function Reports() {
    const [month, setMonth] = useState(getThisMonth());
    const [days, setDays] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [exportLoading, setExportLoading] = useState("");
    const lastRequest = useRef(0);

    async function fetchDaily() {
        // Nomor urut permintaan: bulan diganti sebelum data datang -> jawaban yang lama diabaikan
        const requestNumber = ++lastRequest.current;

        try {
            setLoading(true);
            setError("");
            const { data } = await api.get("/reports/daily", { params: { month } });

            if (requestNumber !== lastRequest.current) {
                return;
            }

            // Hari yang belum lewat tidak ditampilkan
            setDays(data.days.filter((day) => day.date <= getToday()));
        } catch {
            if (requestNumber === lastRequest.current) {
                setError("Gagal memuat laporan");
            }
        } finally {
            if (requestNumber === lastRequest.current) {
                setLoading(false);
            }
        }
    }

    useEffect(() => {
        if (month) {
            fetchDaily();
        }
    }, [month]);

    // Download file laporan (Excel / PDF)
    async function handleExport(format) {
        try {
            setExportLoading(format);
            const { data } = await api.get("/reports/export", {
                params: { month, format },
                responseType: "blob"
            });

            const url = URL.createObjectURL(data);
            const link = document.createElement("a");
            link.href = url;
            link.download = `laporan-${month}.${format === "excel" ? "xlsx" : "pdf"}`;
            link.click();
            URL.revokeObjectURL(url);
        } catch {
            showNotification("Gagal mengunduh laporan");
        } finally {
            setExportLoading("");
        }
    }

    // Total sebulan dari rekap harian
    const total = days.reduce((result, day) => {
        return {
            penjualan: result.penjualan + day.penjualan,
            modal: result.modal + day.modal,
            operasional: result.operasional + day.operasional,
            untung: result.untung + day.untung
        };
    }, { penjualan: 0, modal: 0, operasional: 0, untung: 0 });

    // Tabel hanya menampilkan hari yang ada transaksinya, terbaru di atas
    const activeDays = days.filter((day) => day.penjualan || day.modal || day.operasional).reverse();

    return (
        <>
            <section className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-stone-900 md:text-3xl dark:text-stone-50">Laporan</h1>
                    <p className="text-sm text-stone-500 dark:text-stone-400">Rekap modal dan untung per bulan</p>
                </div>
                <div className="sm:w-52">
                    <label htmlFor="month" className="label">Bulan</label>
                    <input id="month" type="month" className="input" value={month} max={getThisMonth()} onChange={(e) => setMonth(e.target.value)} />
                </div>
            </section>

            {!month ? (
                <div className="card p-10 text-center text-stone-500 dark:text-stone-400">Pilih bulan dulu untuk melihat laporan.</div>
            ) : loading ? (
                <Loading />
            ) : error ? (
                <div className="card p-10 text-center">
                    <p className="font-semibold text-stone-900 dark:text-stone-50">{error}</p>
                    <p className="mb-5 mt-1 text-sm text-stone-500 dark:text-stone-400">Cek koneksi internet, lalu coba lagi.</p>
                    <Button type="button" variant="secondary" buttonName="Coba lagi" icon={RotateCcw} onClick={fetchDaily} />
                </div>
            ) : (
                <>
                    <section className="mb-5 grid gap-3 sm:grid-cols-2">
                        <SummaryCard title="Penjualan" value={total.penjualan} icon={TrendingUp} tone="daun" />
                        <SummaryCard title="Modal belanja" value={total.modal} icon={ShoppingBasket} tone="kunyit" />
                        <SummaryCard title="Operasional" value={total.operasional} icon={Zap} tone="tanah" />
                        <SummaryCard title={total.untung >= 0 ? "Untung" : "Rugi"} value={total.untung} icon={Wallet} tone="daun" />
                    </section>

                    <section className="mb-5 flex flex-col gap-3 sm:flex-row">
                        <Button type="button" variant="secondary" buttonName="Download Excel" icon={FileSpreadsheet} loading={exportLoading === "excel"} disabled={Boolean(exportLoading)} onClick={() => handleExport("excel")} />
                        <Button type="button" variant="secondary" buttonName="Download PDF" icon={FileText} loading={exportLoading === "pdf"} disabled={Boolean(exportLoading)} onClick={() => handleExport("pdf")} />
                    </section>

                    <section className="card mb-5 p-4 md:p-6">
                        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-50">Penjualan dan pengeluaran per hari</h2>
                        <p className="mb-4 text-sm text-stone-500 dark:text-stone-400">{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</p>
                        <DailyChart days={days} />
                    </section>

                    <section className="card overflow-hidden">
                        <h2 className="px-4 pt-4 text-lg font-bold text-stone-900 md:px-6 md:pt-6 dark:text-stone-50">Rekap harian</h2>

                        {activeDays.length === 0 ? (
                            <p className="p-8 text-center text-stone-500 dark:text-stone-400">Belum ada transaksi di bulan ini.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="mt-3 w-full min-w-[560px] text-sm">
                                    <thead>
                                        <tr className="border-b border-stone-200 text-left text-stone-500 dark:border-stone-800 dark:text-stone-400">
                                            <th className="px-4 py-3 font-semibold md:px-6">Tanggal</th>
                                            <th className="px-4 py-3 text-right font-semibold">Penjualan</th>
                                            <th className="px-4 py-3 text-right font-semibold">Modal</th>
                                            <th className="px-4 py-3 text-right font-semibold">Operasional</th>
                                            <th className="px-4 py-3 text-right font-semibold md:px-6">Untung</th>
                                        </tr>
                                    </thead>
                                    <tbody className="tabular-nums">
                                        {activeDays.map((day) => (
                                            <tr key={day.date} className="border-b border-stone-100 last:border-0 dark:border-stone-800/70">
                                                <td className="px-4 py-3 font-medium text-stone-800 md:px-6 dark:text-stone-200">{formatDate(day.date, { weekday: "short", day: "numeric", month: "short" })}</td>
                                                <td className="px-4 py-3 text-right text-stone-700 dark:text-stone-300">{formatRupiah(day.penjualan)}</td>
                                                <td className="px-4 py-3 text-right text-stone-700 dark:text-stone-300">{formatRupiah(day.modal)}</td>
                                                <td className="px-4 py-3 text-right text-stone-700 dark:text-stone-300">{formatRupiah(day.operasional)}</td>
                                                <td className={`px-4 py-3 text-right font-semibold md:px-6 ${day.untung < 0 ? "text-red-700 dark:text-red-400" : "text-stone-900 dark:text-stone-50"}`}>{formatRupiah(day.untung)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            )}
        </>
    );
}

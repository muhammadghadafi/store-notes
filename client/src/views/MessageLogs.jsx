import { useEffect, useState } from "react";
import { RefreshCw, RotateCcw } from "lucide-react";
import api from "../helpers/api";
import Loading from "../components/Loading";
import Button from "../components/Button";

const statusInfo = {
    success: { label: "Berhasil", className: "bg-daun-50 text-daun-700 dark:bg-daun-950 dark:text-daun-300" },
    failed: { label: "Gagal", className: "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300" },
    ignored: { label: "Diabaikan", className: "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300" }
};

export default function MessageLogs() {
    const [messageLogs, setMessageLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    async function fetchMessageLogs() {
        try {
            setLoading(true);
            setError("");
            const { data } = await api.get("/message-logs");
            setMessageLogs(data.messageLogs);
        } catch {
            setError("Gagal memuat log chat");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchMessageLogs();
    }, []);

    return (
        <>
            <section className="mb-5 flex items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-stone-900 md:text-3xl dark:text-stone-50">Log chat bot</h1>
                    <p className="text-sm text-stone-500 dark:text-stone-400">50 pesan terakhir yang masuk ke bot</p>
                </div>
                <Button type="button" variant="secondary" buttonName="Muat ulang" icon={RefreshCw} loading={loading} onClick={fetchMessageLogs} className="shrink-0 max-sm:px-3 max-sm:text-sm" />
            </section>

            {loading ? (
                <Loading />
            ) : error ? (
                <div className="card p-10 text-center">
                    <p className="font-semibold text-stone-900 dark:text-stone-50">{error}</p>
                    <p className="mb-5 mt-1 text-sm text-stone-500 dark:text-stone-400">Cek koneksi internet, lalu coba lagi.</p>
                    <Button type="button" variant="secondary" buttonName="Coba lagi" icon={RotateCcw} onClick={fetchMessageLogs} />
                </div>
            ) : messageLogs.length === 0 ? (
                <div className="card p-10 text-center text-stone-500 dark:text-stone-400">Belum ada pesan masuk.</div>
            ) : (
                <div className="space-y-3">
                    {messageLogs.map((messageLog) => {
                        const status = statusInfo[messageLog.status] || statusInfo.ignored;
                        // Pesan dari Telegram disimpan dengan awalan "[Telegram] "
                        const message = messageLog.message.replace(/^\[Telegram\] /, "");

                        return (
                            <article key={messageLog.id} className="card p-4">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-stone-900 dark:text-stone-50">{messageLog.User?.name || "Nomor tidak terdaftar"}</p>
                                        <p className="text-xs text-stone-500 dark:text-stone-400">
                                            Telegram · +{messageLog.phoneNumber} · {new Date(messageLog.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                                        </p>
                                    </div>
                                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
                                </div>

                                {/* Pesan masuk dan balasan bot */}
                                <p className="mb-2 w-fit max-w-[90%] whitespace-pre-line break-words rounded-2xl rounded-tl-sm bg-stone-100 px-3.5 py-2.5 text-sm text-stone-800 dark:bg-stone-800 dark:text-stone-100">
                                    {message}
                                </p>
                                {messageLog.reply && (
                                    <p className="ml-auto w-fit max-w-[90%] whitespace-pre-line break-words rounded-2xl rounded-tr-sm bg-daun-50 px-3.5 py-2.5 text-sm text-stone-800 dark:bg-daun-950 dark:text-stone-100">
                                        {messageLog.reply}
                                    </p>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}
        </>
    );
}

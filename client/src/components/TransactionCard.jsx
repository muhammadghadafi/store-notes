import { Link } from "react-router";
import { Globe, Pencil, Send, ShoppingBasket, Trash2, TrendingUp, Zap } from "lucide-react";
import { formatRupiah } from "../helpers/rupiah";
import { formatDate } from "../helpers/date";

export const typeInfo = {
    penjualan: { label: "Penjualan", icon: TrendingUp, badge: "bg-daun-50 text-daun-700 dark:bg-daun-950 dark:text-daun-300" },
    modal: { label: "Modal", icon: ShoppingBasket, badge: "bg-kunyit-50 text-kunyit-700 dark:bg-kunyit-900/40 dark:text-kunyit-300" },
    operasional: { label: "Operasional", icon: Zap, badge: "bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300" }
};

export default function TransactionCard({ transaction, handleDelete, showActions = true }) {
    const info = typeInfo[transaction.type] || typeInfo.penjualan;
    const isIncome = transaction.type === "penjualan";
    const items = transaction.TransactionItems || [];

    return (
        <>
            <article className="card p-4">
                <div className="flex items-start gap-3">
                    <div className={`grid size-11 shrink-0 place-items-center rounded-xl ${info.badge}`}>
                        <info.icon className="size-5" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="truncate font-semibold text-stone-900 dark:text-stone-50">{transaction.note || info.label}</p>
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-500 dark:text-stone-400">
                                    <span>{formatDate(transaction.date)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${info.badge}`}>{info.label}</span>
                                    <span className="inline-flex items-center gap-1 text-xs">
                                        {transaction.source === "telegram" && <><Send className="size-3.5" aria-hidden="true" /> Telegram</>}
                                        {transaction.source === "web" && <><Globe className="size-3.5" aria-hidden="true" /> Web</>}
                                    </span>
                                </p>
                            </div>
                            <p className={`shrink-0 text-right text-lg font-bold tabular-nums ${isIncome ? "text-daun-700 dark:text-daun-400" : "text-stone-800 dark:text-stone-100"}`}>
                                {isIncome ? "+" : "−"}{formatRupiah(transaction.total)}
                            </p>
                        </div>

                        {/* Rincian barang (modal / operasional) */}
                        {items.length > 0 && (
                            <ul className="mt-3 space-y-1 rounded-xl bg-stone-50 p-3 text-sm dark:bg-stone-800/60">
                                {items.map((item) => (
                                    <li key={item.id} className="flex justify-between gap-3">
                                        <span className="min-w-0 truncate text-stone-600 dark:text-stone-300">
                                            {item.name}
                                            {item.quantity ? <span className="text-stone-400"> · {item.quantity} {item.unit || ""}</span> : null}
                                        </span>
                                        <span className="shrink-0 font-medium tabular-nums text-stone-700 dark:text-stone-200">{formatRupiah(item.price)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}

                        {showActions && (
                            <div className="mt-3 flex justify-end gap-2">
                                <Link
                                    to={`/transactions/${transaction.id}/edit`}
                                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-stone-600 transition hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                                >
                                    <Pencil className="size-4" aria-hidden="true" /> Ubah
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(transaction)}
                                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                                >
                                    <Trash2 className="size-4" aria-hidden="true" /> Hapus
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </article>
        </>
    );
}

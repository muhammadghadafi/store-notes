import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import Button from "./Button";
import RupiahInput from "./RupiahInput";
import { typeInfo } from "./TransactionCard";
import { formatRupiah } from "../helpers/rupiah";
import { getToday } from "../helpers/date";

const emptyItem = { name: "", quantity: "", unit: "", price: "" };

export default function TransactionForm({ formName, handleSubmit, transaction, loading }) {
    const [form, setForm] = useState({
        date: getToday(),
        type: "penjualan",
        total: "",
        note: "",
        items: [{ ...emptyItem }]
    });

    // Mengubah nilai form berdasarkan input
    function handleForm(value, fieldName) {
        setForm((oldValue) => {
            return {
                ...oldValue,
                [fieldName]: value
            };
        });
    }

    // Mengubah satu kolom di satu barang
    function handleItem(index, value, fieldName) {
        setForm((oldValue) => {
            const items = oldValue.items.map((item, itemIndex) => itemIndex === index ? { ...item, [fieldName]: value } : item);

            return { ...oldValue, items };
        });
    }

    function handleAddItem() {
        setForm((oldValue) => ({ ...oldValue, items: [...oldValue.items, { ...emptyItem }] }));
    }

    function handleRemoveItem(index) {
        setForm((oldValue) => ({ ...oldValue, items: oldValue.items.filter((item, itemIndex) => itemIndex !== index) }));
    }

    useEffect(() => {
        if (transaction) {
            const items = transaction.TransactionItems || [];

            setForm({
                date: transaction.date || getToday(),
                type: transaction.type || "penjualan",
                total: transaction.total || "",
                note: transaction.note || "",
                items: items.length > 0
                    ? items.map((item) => ({ name: item.name || "", quantity: item.quantity ?? "", unit: item.unit || "", price: item.price || "" }))
                    : [{ ...emptyItem }]
            });
        }
    }, [transaction]);

    const isSale = form.type === "penjualan";
    const itemsTotal = form.items.reduce((sum, item) => sum + (Number(item.price) || 0), 0);

    // Merapikan isi form jadi body yang dikirim ke server
    function handleSave(e) {
        const body = { date: form.date, type: form.type, note: form.note.trim() };

        if (isSale) {
            body.total = form.total;
        } else {
            body.items = form.items
                .filter((item) => item.name.trim() || item.price)
                .map((item) => ({
                    name: item.name.trim(),
                    quantity: item.quantity === "" ? null : Number(item.quantity),
                    unit: item.unit.trim() || null,
                    price: item.price
                }));
        }

        handleSubmit(e, body);
    }

    return (
        <>
            <form onSubmit={handleSave} className="space-y-5">
                {/* Jenis catatan */}
                <fieldset>
                    <legend className="label">Jenis catatan</legend>
                    <div className="grid grid-cols-3 gap-2">
                        {Object.entries(typeInfo).map(([type, info]) => (
                            <button
                                key={type}
                                type="button"
                                onClick={() => handleForm(type, "type")}
                                aria-pressed={form.type === type}
                                className={`flex flex-col items-center gap-1.5 rounded-xl border-2 px-2 py-3 text-sm font-semibold transition ${form.type === type
                                    ? "border-daun-600 bg-daun-50 text-daun-800 dark:border-daun-400 dark:bg-daun-950 dark:text-daun-200"
                                    : "border-stone-200 bg-white text-stone-600 hover:border-stone-300 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"}`}
                            >
                                <info.icon className="size-5" aria-hidden="true" />
                                {info.label}
                            </button>
                        ))}
                    </div>
                    <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
                        {isSale && "Total uang masuk dari jualan hari itu."}
                        {form.type === "modal" && "Belanja barang dagangan untuk dijual lagi."}
                        {form.type === "operasional" && "Biaya lain: listrik, air, plastik, transport, dll."}
                    </p>
                </fieldset>

                <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                        <label htmlFor="date" className="label">Tanggal</label>
                        <input
                            id="date"
                            type="date"
                            required
                            max={getToday()}
                            value={form.date}
                            onChange={(e) => handleForm(e.target.value, "date")}
                            className="input"
                        />
                    </div>

                    {isSale && (
                        <div>
                            <label htmlFor="total" className="label">Total penjualan</label>
                            <RupiahInput id="total" required value={form.total} onChange={(value) => handleForm(value, "total")} />
                        </div>
                    )}
                </div>

                {/* Daftar barang (modal / operasional) */}
                {!isSale && (
                    <div>
                        <p className="label">Daftar barang</p>
                        <div className="space-y-3">
                            {form.items.map((item, index) => (
                                <div key={index} className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 dark:border-stone-700 dark:bg-stone-800/40">
                                    <div className="flex items-center gap-2">
                                        <label htmlFor={`item-name-${index}`} className="sr-only">Nama barang {index + 1}</label>
                                        <input
                                            id={`item-name-${index}`}
                                            type="text"
                                            required
                                            maxLength={255}
                                            placeholder="Nama barang, misal: Beras"
                                            value={item.name}
                                            onChange={(e) => handleItem(index, e.target.value, "name")}
                                            className="input"
                                        />
                                        {form.items.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveItem(index)}
                                                aria-label={`Hapus barang ${index + 1}`}
                                                className="grid size-12 shrink-0 place-items-center rounded-xl text-stone-500 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                                            >
                                                <Trash2 className="size-5" aria-hidden="true" />
                                            </button>
                                        )}
                                    </div>
                                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_2fr]">
                                        <div>
                                            <label htmlFor={`item-quantity-${index}`} className="sr-only">Jumlah</label>
                                            <input
                                                id={`item-quantity-${index}`}
                                                type="number"
                                                min="0"
                                                step="any"
                                                inputMode="decimal"
                                                placeholder="Jumlah"
                                                value={item.quantity}
                                                onChange={(e) => handleItem(index, e.target.value, "quantity")}
                                                className="input"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor={`item-unit-${index}`} className="sr-only">Satuan</label>
                                            <input
                                                id={`item-unit-${index}`}
                                                type="text"
                                                maxLength={255}
                                                placeholder="Satuan (kg, dus)"
                                                value={item.unit}
                                                onChange={(e) => handleItem(index, e.target.value, "unit")}
                                                className="input"
                                            />
                                        </div>
                                        <div className="col-span-2 sm:col-span-1">
                                            <label htmlFor={`item-price-${index}`} className="sr-only">Harga total barang</label>
                                            <RupiahInput
                                                id={`item-price-${index}`}
                                                required
                                                placeholder="Harga total"
                                                value={item.price}
                                                onChange={(value) => handleItem(index, value, "price")}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={handleAddItem}
                            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-daun-700 transition hover:bg-daun-50 dark:text-daun-300 dark:hover:bg-daun-950"
                        >
                            <Plus className="size-4" aria-hidden="true" /> Tambah barang
                        </button>

                        <div className="mt-3 flex items-center justify-between rounded-xl bg-kunyit-50 px-4 py-3 dark:bg-kunyit-900/30">
                            <span className="text-sm font-semibold text-kunyit-800 dark:text-kunyit-200">Total (otomatis)</span>
                            <span className="text-lg font-bold tabular-nums text-kunyit-900 dark:text-kunyit-100">{formatRupiah(itemsTotal)}</span>
                        </div>
                    </div>
                )}

                <div>
                    <label htmlFor="note" className="label">Catatan <span className="font-normal text-stone-400">(opsional)</span></label>
                    <input
                        id="note"
                        type="text"
                        maxLength={200}
                        placeholder={isSale ? "Misal: Jualan hari ini" : "Misal: Belanja stok di pasar"}
                        value={form.note}
                        onChange={(e) => handleForm(e.target.value, "note")}
                        className="input"
                    />
                </div>

                <Button buttonName={formName} loading={loading} className="w-full sm:w-auto" />
            </form>
        </>
    );
}

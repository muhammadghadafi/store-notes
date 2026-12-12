// Kolom angka yang otomatis diberi titik ribuan (850000 -> 850.000)
// value & onChange memakai angka biasa (number), atau "" kalau kosong
export default function RupiahInput({ id, value, onChange, placeholder = "0", required = false, className = "" }) {
    const displayValue = value === "" || value === null || value === undefined ? "" : Number(value).toLocaleString("id-ID");

    return (
        <>
            <div className={`relative ${className}`}>
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base font-semibold text-stone-400">Rp</span>
                <input
                    id={id}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    required={required}
                    placeholder={placeholder}
                    value={displayValue}
                    onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 12);
                        onChange(digits === "" ? "" : Number(digits));
                    }}
                    className="input pl-12 font-semibold tabular-nums"
                />
            </div>
        </>
    );
}

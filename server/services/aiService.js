const { Type } = require('@google/genai')
const ai = require('../utils/gemini')

// Bentuk jawaban yang wajib diikuti Gemini
const responseSchema = {
    type: Type.OBJECT,
    properties: {
        intent: {
            type: Type.STRING,
            enum: ['catat', 'campur', 'laporan', 'laporan_pdf', 'batal', 'tanya', 'bantuan']
        },
        type: {
            type: Type.STRING,
            enum: ['penjualan', 'modal', 'operasional']
        },
        total: { type: Type.INTEGER },
        date: { type: Type.STRING },
        note: { type: Type.STRING },
        transcript: { type: Type.STRING },
        items: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    name: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                    price: { type: Type.INTEGER }
                },
                required: ['name', 'price']
            }
        }
    },
    required: ['intent', 'type', 'total', 'date', 'note', 'items']
}

// Aturan untuk Gemini, dipakai untuk chat teks dan voice note
const createPrompt = (today, input) => {
    return `Kamu membaca chat Telegram pemilik warung sembako. Hari ini tanggal ${today}.

Tentukan intent:
- "catat": mencatat uang masuk saja, atau uang keluar saja.
- "campur": satu chat mencatat uang masuk DAN uang keluar sekaligus (contoh: "jualan 850rb terus beli beras 600rb").
- "laporan": minta laporan, rekap, atau untung.
- "laporan_pdf": minta laporan dalam bentuk file, PDF, atau dokumen.
- "batal": membatalkan catatan terakhir.
- "tanya": pertanyaan tentang catatan (sudah dicatat belum, jualan/belanja berapa, beli apa saja, kapan) atau obrolan biasa (salam, terima kasih, basa-basi).
- "bantuan": bertanya cara pakai bot, atau chat yang sama sekali tidak bisa dipahami.

Kalau intent "catat", tentukan type:
- "penjualan": uang masuk dari hasil jualan. Isi total saja, items kosong.
- "modal": belanja barang dagangan untuk dijual lagi.
- "operasional": biaya lain yang tidak dijual lagi (listrik, air, plastik, transport, sewa, gaji).

Aturan:
- "rb"/"ribu" = 1000, "jt"/"juta" = 1000000, "k" = 1000. Contoh "600rb" = 600000, "1,5jt" = 1500000.
- Untuk modal dan operasional, isi items. price adalah harga total barang itu (bukan harga satuan).
- total = jumlah semua uang di chat.
- date format YYYY-MM-DD. "kemarin" = sehari sebelum hari ini. Kalau tidak disebut, pakai hari ini.
- note: ringkasan singkat chat dalam bahasa Indonesia.
- Kalau intent bukan "catat", isi type "penjualan", total 0, dan items kosong.

${input}`
}

// Mengubah chat bebas dari ibu menjadi data transaksi
const parseMessage = async (message, today) => {
    const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: createPrompt(today, `Chat: """${message}"""`),
        config: {
            responseMimeType: 'application/json',
            responseSchema
        }
    })

    return JSON.parse(response.text)
}

// Sama seperti parseMessage, tapi chat dikirim sebagai voice note (audio)
const parseVoiceNote = async (audio, mimeType, today) => {
    const prompt = createPrompt(today, 'Chat dikirim sebagai voice note (audio terlampir). Dengarkan, tulis ucapannya apa adanya di transcript, lalu isi data lainnya.')

    const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [{
            role: 'user',
            parts: [
                { text: prompt },
                { inlineData: { mimeType: mimeType.split(';')[0], data: audio.toString('base64') } }
            ]
        }],
        config: {
            responseMimeType: 'application/json',
            responseSchema
        }
    })

    return JSON.parse(response.text)
}

// Menjawab pertanyaan / obrolan ibu berdasarkan catatan transaksi (bukan mengarang)
// transactions: teks ringkas catatan 31 hari terakhir, hasil formatTransactions di botService
const answerQuestion = async (question, transactions, today, userName) => {
    const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Kamu asisten bot pencatatan warung sembako. Kamu sedang ngobrol dengan ${userName}. Hari ini tanggal ${today}.

Catatan transaksi 31 hari terakhir (satu baris satu catatan):
${transactions || '(belum ada catatan)'}

Aturan menjawab:
- Jawab hanya berdasarkan catatan di atas. Jangan mengarang angka, barang, atau tanggal.
- Kalau yang ditanya tidak ada di catatan, bilang belum ada catatannya dan sarankan dicatat (contoh: "beli kecap 10 botol 50rb").
- Untung = penjualan - modal - operasional.
- Bahasa Indonesia santai dan sopan seperti ngobrol di chat, singkat (maksimal 5 baris).
- Tulis uang seperti Rp850.000. Sebut tanggal dengan nama hari (contoh: Kamis, 10 Des).
- Teks biasa saja, tanpa simbol format seperti * atau _ atau #.
- Kalau hanya salam atau terima kasih, balas singkat dengan ramah.
- Langsung jawab intinya. Jangan membuka dengan sapaan ("Halo", "Hai") dan jangan memanggil dengan sebutan lain seperti Bos atau Kak, kecuali chatnya memang salam.

Chat dari ${userName}: """${question}"""`
    })

    return response.text.trim()
}

module.exports = { parseMessage, parseVoiceNote, answerQuestion }

const axios = require('axios')

const getApiUrl = () => `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`

// Kirim request ke Telegram. Koneksi putus sesaat (tidak ada jawaban dari Telegram) → coba sekali lagi
const postToTelegram = async (method, body) => {
    try {
        return await axios.post(`${getApiUrl()}/${method}`, body)
    } catch (err) {
        if (err.response) {
            throw err
        }

        return await axios.post(`${getApiUrl()}/${method}`, body)
    }
}

// Kirim pesan teks. Format *tebal* dan _miring_ memakai Markdown Telegram
const sendMessage = async (chatId, text) => {
    const body = {
        chat_id: chatId,
        text,
        parse_mode: 'Markdown',
        reply_markup: { remove_keyboard: true }
    }

    try {
        await postToTelegram('sendMessage', body)
    } catch (err) {
        // Teks berisi simbol yang bikin format rusak (misalnya _ atau * di catatan) → kirim ulang tanpa format
        if (err.response?.data?.description?.includes("can't parse entities")) {
            delete body.parse_mode
            return await postToTelegram('sendMessage', body)
        }

        throw err
    }
}

// Kirim file (misalnya laporan PDF) dengan keterangan di bawahnya
const sendDocument = async (chatId, buffer, fileName, caption) => {
    const form = new FormData()
    form.append('chat_id', String(chatId))
    form.append('caption', caption)
    form.append('document', new Blob([buffer], { type: 'application/pdf' }), fileName)

    await postToTelegram('sendDocument', form)
}

// Minta user menekan tombol "Bagikan nomor HP" untuk menghubungkan akun
const sendContactRequest = async (chatId, text) => {
    await postToTelegram('sendMessage', {
        chat_id: chatId,
        text,
        reply_markup: {
            keyboard: [[{ text: '📱 Bagikan nomor HP', request_contact: true }]],
            resize_keyboard: true,
            one_time_keyboard: true
        }
    })
}

// Unduh file yang dikirim ke bot (misalnya voice note)
const downloadFile = async (fileId) => {
    const { data } = await axios.get(`${getApiUrl()}/getFile`, { params: { file_id: fileId } })
    const file = data.result

    if (file.file_size > 10 * 1024 * 1024) {
        throw new Error('File is too large')
    }

    const response = await axios.get(`https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${file.file_path}`, {
        responseType: 'arraybuffer'
    })

    return { buffer: Buffer.from(response.data), mimeType: 'audio/ogg' }
}

// Daftarkan alamat webhook ke Telegram (dipanggil saat server start)
const setWebhook = async (url) => {
    await axios.post(`${getApiUrl()}/setWebhook`, {
        url,
        secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
        allowed_updates: ['message']
    })
}

module.exports = { sendMessage, sendDocument, sendContactRequest, downloadFile, setWebhook }

const { GoogleGenAI } = require('@google/genai')

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
        // Server Google sibuk (503) atau error sementara → tunggu 2 detik lalu coba sekali lagi
        retryOptions: {
            attempts: 2,
            initialDelay: 2
        }
    }
})

module.exports = ai

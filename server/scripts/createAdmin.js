require('dotenv').config()

const { User, sequelize } = require('../models')

// Membuat akun Admin pertama (dijalankan sekali dari terminal, bukan lewat API)
// Contoh: npm run createAdmin -- "Nama Admin" admin@email.com passwordKuat 6281234567890
const createAdmin = async () => {
    const [name, email, password, phoneNumber] = process.argv.slice(2)

    try {
        if (!name || !email || !password || !phoneNumber) {
            console.log('Cara pakai: npm run createAdmin -- "Nama Admin" email password 628xxxxxxxxxx')
            process.exitCode = 1
            return
        }

        // Password di-hash otomatis oleh hook beforeCreate di model User
        const user = await User.create({ name, email, password, phoneNumber, role: 'Admin' })

        console.log(`Admin dibuat: ${user.name} (${user.email}), id ${user.id}`)
    } catch (err) {
        const messages = err.errors?.map((el) => el.message).join(', ')
        console.log('Gagal membuat admin:', messages || err.message)
        process.exitCode = 1
    } finally {
        await sequelize.close()
    }
}

createAdmin()

import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { sequelize } from '../config/data.js'
import { Doctor, PatientProfile, Specialty, User } from '../models/index.js'

const demoData = [
  {
    key: 'DEMO_ADMIN',
    role: 'admin',
    fullName: 'Doctorly Demo Admin',
  },
  {
    key: 'DEMO_DOCTOR',
    role: 'doctor',
    fullName: 'Doctorly Demo Doctor',
  },
  {
    key: 'DEMO_PATIENT',
    role: 'user',
    fullName: 'Doctorly Demo Patient',
  },
]

const readAccount = ({ key, role, fullName }) => {
  const email = process.env[`${key}_EMAIL`]?.trim().toLowerCase()
  const password = process.env[`${key}_PASSWORD`]
  if (!email || !password) {
    throw new Error(`${key}_EMAIL and ${key}_PASSWORD must be set outside source control`)
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`${key}_EMAIL is not a valid email address`)
  }
  if (password.length < 8) {
    throw new Error(`${key}_PASSWORD must contain at least 8 characters`)
  }
  return { email, password, role, fullName }
}

const accounts = demoData.map(readAccount)
const specialtyName = 'Nội tổng quát (Demo)'
const apply = process.argv.includes('--apply')

await sequelize.authenticate()

try {
  await sequelize.transaction(async (transaction) => {
    const existingSpecialty = await Specialty.findOne({
      where: { name: specialtyName },
      transaction,
    })
    const existingAccounts = new Map()

    for (const account of accounts) {
      const existing = await User.findOne({
        where: { email: account.email },
        transaction,
      })
      if (existing && existing.role !== account.role) {
        throw new Error(`Account ${account.email} already exists with a different role`)
      }
      existingAccounts.set(account.email, existing)
    }

    const planned = {
      specialty: existingSpecialty ? 'exists; unchanged' : 'create',
      accounts: accounts.map((account) => ({
        email: account.email,
        role: account.role,
        action: existingAccounts.get(account.email) ? 'exists; unchanged' : 'create',
      })),
    }
    console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', planned }, null, 2))
    if (!apply) return

    if (!existingSpecialty) {
      await Specialty.create(
        {
          name: specialtyName,
          description: 'Chuyên khoa dữ liệu trình diễn Doctorly.',
          isActive: true,
        },
        { transaction }
      )
    }

    for (const account of accounts) {
      if (existingAccounts.get(account.email)) continue
      const user = await User.create(
        {
          fullName: account.fullName,
          email: account.email,
          passwordHash: await bcrypt.hash(account.password, 10),
          role: account.role,
          status: 'active',
        },
        { transaction }
      )

      if (account.role === 'doctor') {
        await Doctor.create({ userId: user.id }, { transaction })
      } else if (account.role === 'user') {
        await PatientProfile.create(
          {
            userId: user.id,
            fullName: user.fullName,
            relationship: 'self',
            isDefault: true,
          },
          { transaction }
        )
      }
    }
  })
} finally {
  await sequelize.close()
}

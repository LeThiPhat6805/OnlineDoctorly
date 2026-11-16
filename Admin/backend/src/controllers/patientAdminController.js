import { Op } from 'sequelize'
import { User } from '../models/index.js'

// GET /api/admin/patients?search=&status=&page=&limit=
export const listPatients = async (req, res) => {
  const { search, status } = req.query
  const page = Math.max(Number(req.query.page) || 1, 1)
  const limit = Math.min(Number(req.query.limit) || 10, 50)

  const where = { role: 'user' }
  if (status === 'active' || status === 'locked') where.status = status
  if (search?.trim()) {
    const kw = `%${search.trim()}%`
    where[Op.or] = [
      { fullName: { [Op.like]: kw } },
      { email: { [Op.like]: kw } },
      { phone: { [Op.like]: kw } },
    ]
  }

  const { rows, count } = await User.findAndCountAll({
    where,
    attributes: { exclude: ['passwordHash'] },
    order: [['createdAt', 'DESC']],
    limit,
    offset: (page - 1) * limit,
  })

  res.json({ items: rows, total: count, page, totalPages: Math.ceil(count / limit) })
}

// PATCH /api/admin/patients/:id/lock  { locked: true|false }
export const lockPatient = async (req, res) => {
  const user = await User.findOne({ where: { id: req.params.id, role: 'user' } })
  if (!user) return res.status(404).json({ message: 'Không tìm thấy bệnh nhân' })

  await user.update({ status: req.body.locked ? 'locked' : 'active' })
  res.json({ message: req.body.locked ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản' })
}
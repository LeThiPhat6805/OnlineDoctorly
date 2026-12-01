import { Router } from 'express'
import { authenticate, authorize } from '../middlewares/authMiddleware.js'
import { getAdminDashboard } from '../controllers/adminDashboardController.js'

const router = Router()

router.use(authenticate, authorize('admin'))
router.get('/', getAdminDashboard)

export default router

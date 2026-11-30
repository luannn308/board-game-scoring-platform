import express from "express";
import { getCategories, createCategory, updateCategory, deleteCategory } from "../../controllers/category.controller";
import { protect } from '../../middlewares/auth.middleware';
import { checkPermission } from '../../middlewares/permission.middleware';

const router = express.Router();

router.route("/")
  .get(protect, checkPermission('CATEGORY', 'READ'), getCategories)
  .post(protect, checkPermission('CATEGORY', 'CREATE'), createCategory);

router.route("/:id")
  .patch(protect, checkPermission('CATEGORY', 'EDIT'), updateCategory)
  .delete(protect, checkPermission('CATEGORY', 'DELETE'), deleteCategory);

export default router;


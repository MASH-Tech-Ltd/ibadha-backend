import { Router } from "express";
import { ROLES } from "../../config/constants";
import { authGuard } from "../../middleware/auth.middleware";
import { permission } from "../../middleware/permission.middleware";
import { validateQuery } from "../../middleware/validateRequest.middleware";
import { getMyQiblaDirection, getQiblaDirection } from "./qibla.controller";
import { qiblaQuerySchema } from "./qibla.validation";

const router = Router();
const userOrAdmin = permission([ROLES.USER, ROLES.ADMIN]);

router.get("/direction", validateQuery(qiblaQuerySchema), getQiblaDirection);
router.get("/me", authGuard, userOrAdmin, getMyQiblaDirection);

export const qiblaRoute = router;

// POST /api/booking/create. Logic lives in functions/_lib/booking/create.ts. Off unless PUBLIC_FEATURE_BOOKING is "true".
import { handleCreate } from '../../_lib/booking/create.ts';
import { guard, notAllowed, type Ctx } from '../../_lib/booking/http.ts';

export const onRequestPost = (ctx: Ctx) => guard(ctx, () => handleCreate(ctx));
export const onRequest = (ctx: Ctx) => guard(ctx, async () => notAllowed('POST'));

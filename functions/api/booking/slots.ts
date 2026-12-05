// GET /api/booking/slots. Logic lives in functions/_lib/booking/slots.ts. Off unless PUBLIC_FEATURE_BOOKING is "true".
import { guard, notAllowed, type Ctx } from '../../_lib/booking/http.ts';
import { handleSlots } from '../../_lib/booking/slots.ts';

export const onRequestGet = (ctx: Ctx) => guard(ctx, () => handleSlots(ctx));
export const onRequest = (ctx: Ctx) => guard(ctx, async () => notAllowed('GET'));

import { SHOP_TZ } from "@/lib/shop-time";

// Order timestamps are UTC text without a timezone marker.
export const ORDER_SHOP_DAY = `to_char((created_at::timestamp AT TIME ZONE 'UTC') AT TIME ZONE '${SHOP_TZ}', 'YYYY-MM-DD')`;

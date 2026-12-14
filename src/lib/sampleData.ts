import { buildDatasetFromRows } from "@/lib/csv";
import type { Dataset } from "@/types/analytics";

export interface SampleOrderRow {
  order_id: string;
  order_date: string;
  city: "Chennai" | "Bengaluru" | "Mumbai" | "Delhi";
  category: string;
  revenue: number;
  discount_pct: number;
  customer_segment: string;
}

export const SAMPLE_INDIAN_RETAIL_ROWS: SampleOrderRow[] = [
  { order_id: "IND-1001", order_date: "2026-07-03", city: "Bengaluru", category: "Electronics", revenue: 28490, discount_pct: 10, customer_segment: "Enterprise" },
  { order_id: "IND-1002", order_date: "2026-07-06", city: "Mumbai", category: "Fashion", revenue: 4299, discount_pct: 15, customer_segment: "Consumer" },
  { order_id: "IND-1003", order_date: "2026-07-09", city: "Chennai", category: "Home & Kitchen", revenue: 7850, discount_pct: 5, customer_segment: "Prime Member" },
  { order_id: "IND-1004", order_date: "2026-07-12", city: "Delhi", category: "Electronics", revenue: 42900, discount_pct: 12, customer_segment: "Enterprise" },
  { order_id: "IND-1005", order_date: "2026-07-15", city: "Bengaluru", category: "SaaS & Cloud", revenue: 18500, discount_pct: 0, customer_segment: "SMB" },
  { order_id: "IND-1006", order_date: "2026-07-19", city: "Mumbai", category: "Beauty & Care", revenue: 2450, discount_pct: 20, customer_segment: "Consumer" },
  { order_id: "IND-1007", order_date: "2026-07-22", city: "Chennai", category: "Electronics", revenue: 15999, discount_pct: 10, customer_segment: "SMB" },
  { order_id: "IND-1008", order_date: "2026-07-26", city: "Delhi", category: "Fashion", revenue: 6150, discount_pct: 15, customer_segment: "Prime Member" },
  { order_id: "IND-1009", order_date: "2026-07-29", city: "Bengaluru", category: "Fitness", revenue: 11200, discount_pct: 8, customer_segment: "Prime Member" },
  { order_id: "IND-1010", order_date: "2026-08-02", city: "Mumbai", category: "SaaS & Cloud", revenue: 34000, discount_pct: 5, customer_segment: "Enterprise" },
  { order_id: "IND-1011", order_date: "2026-08-05", city: "Chennai", category: "Fashion", revenue: 3190, discount_pct: 10, customer_segment: "Consumer" },
  { order_id: "IND-1012", order_date: "2026-08-08", city: "Delhi", category: "Home & Kitchen", revenue: 9400, discount_pct: 12, customer_segment: "SMB" },
  { order_id: "IND-1013", order_date: "2026-08-11", city: "Bengaluru", category: "Electronics", revenue: 51990, discount_pct: 15, customer_segment: "Enterprise" },
  { order_id: "IND-1014", order_date: "2026-08-14", city: "Mumbai", category: "Home & Kitchen", revenue: 5600, discount_pct: 0, customer_segment: "Prime Member" },
  { order_id: "IND-1015", order_date: "2026-08-18", city: "Chennai", category: "Beauty & Care", revenue: 1890, discount_pct: 25, customer_segment: "Consumer" },
  { order_id: "IND-1016", order_date: "2026-08-21", city: "Delhi", category: "SaaS & Cloud", revenue: 26800, discount_pct: 10, customer_segment: "Enterprise" },
  { order_id: "IND-1017", order_date: "2026-08-25", city: "Bengaluru", category: "Fashion", revenue: 4950, discount_pct: 12, customer_segment: "Prime Member" },
  { order_id: "IND-1018", order_date: "2026-08-28", city: "Mumbai", category: "Electronics", revenue: 21500, discount_pct: 8, customer_segment: "SMB" },
  { order_id: "IND-1019", order_date: "2026-09-01", city: "Chennai", category: "SaaS & Cloud", revenue: 14900, discount_pct: 5, customer_segment: "SMB" },
  { order_id: "IND-1020", order_date: "2026-09-04", city: "Delhi", category: "Fitness", revenue: 8750, discount_pct: 10, customer_segment: "Consumer" },
  { order_id: "IND-1021", order_date: "2026-09-07", city: "Bengaluru", category: "Home & Kitchen", revenue: 12300, discount_pct: 5, customer_segment: "Prime Member" },
  { order_id: "IND-1022", order_date: "2026-09-10", city: "Mumbai", category: "Fashion", revenue: 7490, discount_pct: 20, customer_segment: "Consumer" },
  { order_id: "IND-1023", order_date: "2026-09-14", city: "Chennai", category: "Electronics", revenue: 31200, discount_pct: 10, customer_segment: "Enterprise" },
  { order_id: "IND-1024", order_date: "2026-09-17", city: "Delhi", category: "Beauty & Care", revenue: 3290, discount_pct: 15, customer_segment: "Prime Member" },
  { order_id: "IND-1025", order_date: "2026-09-20", city: "Bengaluru", category: "SaaS & Cloud", revenue: 44500, discount_pct: 0, customer_segment: "Enterprise" },
  { order_id: "IND-1026", order_date: "2026-09-24", city: "Mumbai", category: "Fitness", revenue: 13800, discount_pct: 12, customer_segment: "Prime Member" },
  { order_id: "IND-1027", order_date: "2026-09-27", city: "Chennai", category: "Home & Kitchen", revenue: 6420, discount_pct: 8, customer_segment: "Consumer" },
  { order_id: "IND-1028", order_date: "2026-10-02", city: "Delhi", category: "Electronics", revenue: 38900, discount_pct: 18, customer_segment: "Enterprise" },
  { order_id: "IND-1029", order_date: "2026-10-05", city: "Bengaluru", category: "Beauty & Care", revenue: 2990, discount_pct: 20, customer_segment: "Consumer" },
  { order_id: "IND-1030", order_date: "2026-10-09", city: "Mumbai", category: "Electronics", revenue: 47500, discount_pct: 15, customer_segment: "Enterprise" },
  { order_id: "IND-1031", order_date: "2026-10-13", city: "Chennai", category: "Fitness", revenue: 9600, discount_pct: 10, customer_segment: "Prime Member" },
  { order_id: "IND-1032", order_date: "2026-10-16", city: "Delhi", category: "Fashion", revenue: 5490, discount_pct: 25, customer_segment: "Consumer" },
  { order_id: "IND-1033", order_date: "2026-10-20", city: "Bengaluru", category: "Electronics", revenue: 29800, discount_pct: 12, customer_segment: "SMB" },
  { order_id: "IND-1034", order_date: "2026-10-24", city: "Mumbai", category: "SaaS & Cloud", revenue: 22400, discount_pct: 5, customer_segment: "SMB" },
  { order_id: "IND-1035", order_date: "2026-10-28", city: "Chennai", category: "Fashion", revenue: 4850, discount_pct: 15, customer_segment: "Prime Member" },
  { order_id: "IND-1036", order_date: "2026-11-01", city: "Delhi", category: "SaaS & Cloud", revenue: 39200, discount_pct: 0, customer_segment: "Enterprise" },
  { order_id: "IND-1037", order_date: "2026-11-04", city: "Bengaluru", category: "Home & Kitchen", revenue: 11400, discount_pct: 10, customer_segment: "SMB" },
  { order_id: "IND-1038", order_date: "2026-11-08", city: "Mumbai", category: "Beauty & Care", revenue: 3850, discount_pct: 20, customer_segment: "Prime Member" },
  { order_id: "IND-1039", order_date: "2026-11-11", city: "Chennai", category: "Electronics", revenue: 24750, discount_pct: 15, customer_segment: "Prime Member" },
  { order_id: "IND-1040", order_date: "2026-11-14", city: "Delhi", category: "Home & Kitchen", revenue: 8200, discount_pct: 10, customer_segment: "Consumer" },
  { order_id: "IND-1041", order_date: "2026-11-18", city: "Bengaluru", category: "Fitness", revenue: 16400, discount_pct: 8, customer_segment: "Prime Member" },
  { order_id: "IND-1042", order_date: "2026-11-21", city: "Mumbai", category: "Electronics", revenue: 54200, discount_pct: 12, customer_segment: "Enterprise" },
  { order_id: "IND-1043", order_date: "2026-11-25", city: "Chennai", category: "SaaS & Cloud", revenue: 19800, discount_pct: 5, customer_segment: "Enterprise" },
  { order_id: "IND-1044", order_date: "2026-11-28", city: "Delhi", category: "Fitness", revenue: 10900, discount_pct: 15, customer_segment: "SMB" },
  { order_id: "IND-1045", order_date: "2026-12-01", city: "Bengaluru", category: "SaaS & Cloud", revenue: 48900, discount_pct: 5, customer_segment: "Enterprise" },
  { order_id: "IND-1046", order_date: "2026-12-03", city: "Mumbai", category: "Home & Kitchen", revenue: 7300, discount_pct: 10, customer_segment: "Consumer" },
  { order_id: "IND-1047", order_date: "2026-12-05", city: "Chennai", category: "Beauty & Care", revenue: 2790, discount_pct: 18, customer_segment: "Consumer" },
  { order_id: "IND-1048", order_date: "2026-12-07", city: "Delhi", category: "Electronics", revenue: 33400, discount_pct: 10, customer_segment: "SMB" },
  { order_id: "IND-1049", order_date: "2026-12-09", city: "Bengaluru", category: "Fashion", revenue: 6890, discount_pct: 12, customer_segment: "Prime Member" },
  { order_id: "IND-1050", order_date: "2026-12-11", city: "Mumbai", category: "Electronics", revenue: 41600, discount_pct: 10, customer_segment: "Enterprise" },
];

export function getSampleDataset(): Dataset {
  return buildDatasetFromRows(
    "indian_ecommerce_sales_50.csv",
    SAMPLE_INDIAN_RETAIL_ROWS.map((row) => ({ ...row })),
    "sample"
  );
}

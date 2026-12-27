export declare function prefixSql(sql: string, prefix: string): string;
export declare function withTablePrefix<T>(db: T, prefix: string | undefined): T;
